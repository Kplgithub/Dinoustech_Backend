// controllers/employee/workLogController.js
const workLogModel = require("../../models/workLogModel");
const taskModel = require("../../models/taskModel");
const employeeModel = require("../../models/employee-model");
const mongoose = require("mongoose");

const MAX_HOURS_PER_DAY = 24;

// Hours already logged by an employee on a date (optionally excluding one log)
const hoursLoggedOn = async (employeeId, date, excludeId = null) => {
  const match = { employeeId: new mongoose.Types.ObjectId(String(employeeId)), date };
  if (excludeId) match._id = { $ne: new mongoose.Types.ObjectId(String(excludeId)) };
  const rows = await workLogModel.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$hoursSpent" } } },
  ]);
  return rows.length ? rows[0].total : 0;
};

const overLimitMessage = (already) =>
  `Total hours for a day cannot be more than ${MAX_HOURS_PER_DAY}. Already logged: ${already} hours.`;

// Projects an employee can log work on: their team lead's active projects,
// plus (for a team lead) the projects they lead themselves.
exports.getCreatedTasks = async (req, res) => {
  try {
    const employee = await employeeModel
      .findById(req.user.id)
      .select("teamLeadId isTeamLead")
      .lean();
    if (!employee) {
      return { success: false, status: 404, message: "Employee not found" };
    }

    const leads = [];
    if (employee.teamLeadId) leads.push(employee.teamLeadId);
    if (employee.isTeamLead) leads.push(employee._id);
    if (!leads.length) return { success: true, data: [] };

    const specifiedtasks = await taskModel
      .find({ teamLead: { $in: leads }, isActive: true })
      .select("_id name description")
      .sort({ name: 1 })
      .lean();

    return {
      success: true,
      data: specifiedtasks,
    };
  } catch (error) {
    console.error("Error fetching created tasks:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};

exports.getTeamLeadTasks = async (req, res) => {
  try {
    const teamLeadId = req.user.id;

    const projects = await taskModel
      .find({
        teamLead: new mongoose.Types.ObjectId(teamLeadId),
      })
      .select("_id name description isActive createdBy createdAt")
      .sort({ createdAt: -1 })
      .lean();

    return {
      success: true,
      data: projects,
    };
  } catch (error) {
    console.error("Error fetching team lead tasks:", error);
    return { success: false, error: error.message };
  }
};

exports.createProject = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { projectName, description } = req.body;
    console.log("Creating project with data:", req.body);

    if (!projectName) {
      return {
        success: false,
        status: 400,
        message: "Project name is required",
      };
    }

    const employee = await employeeModel.findById(employeeId);
    if (!employee || !employee.isTeamLead) {
      return {
        success: false,
        status: 403,
        message: "Only team leaders are allowed to create projects.",
      };
    }

    // Check for duplicate name
    const existing = await taskModel.findOne({ name: projectName.trim() });
    if (existing) {
      return {
        success: false,
        status: 400,
        message: "A project with this name already exists.",
      };
    }

    const newProject = await taskModel.create({
      name: projectName.trim(),
      description: description?.trim(),
      isActive: true,
      createdBy: employeeId,
      creatorType: "team-lead",
      teamLead: employeeId,
    });

    return {
      success: true,
      message: "Project created successfully",
      data: newProject,
    };
  } catch (error) {
    console.error("Error creating project:", error);
    return { success: false, error: error.message };
  }
};

// Submit today's work log
exports.submitWorkLog = async (req, res) => {
  try {
    const employeeId = req.user.id;
    let { projectId, description, hoursSpent, status, date } = req.body;
    console.log("Submitting work log with data:", req.body);

    if (projectId === "") projectId = null;

    // Use provided date or default to today
    // Today in IST (a UTC date put early-morning logs on the previous day)
    const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    const targetDate = date ? String(date).slice(0, 10) : todayIST;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || isNaN(new Date(targetDate).getTime())) {
      return { success: false, status: 400, message: "Invalid date" };
    }

    // Check if already submitted for this date
    const alreadyLogged = await workLogModel.findOne({
      employeeId,
      date: targetDate,
    });
    // if (alreadyLogged) {
    //   return {
    //     success: false,
    //     message: `Work log already submitted for ${targetDate}. Use update instead.`,
    //   };
    // }
    const employee = await employeeModel.findById(employeeId);
    if (!employee) {
      return {
        success: false,
        message: "Employee not found",
      };
    }
    if (!projectId) {
      return {
        success: false,
        message: "Project selection is mandatory",
      };
    }

    // Several logs a day are fine (one per project), but the day's total is capped
    const loggedHours = await hoursLoggedOn(employeeId, targetDate);
    if (loggedHours + (Number(hoursSpent) || 0) > MAX_HOURS_PER_DAY) {
      return { success: false, status: 400, message: overLimitMessage(loggedHours) };
    }

    // Validate project exists and is active
    const project = await taskModel.findOne({
      _id: projectId,
      isActive: true,
    });
    if (!project) {
      return {
        success: false,
        message: "Project not found or inactive",
      };
    }

    const workLog = await workLogModel.create({
      employeeId,
      projectId,
      date: targetDate,
      description,
      hoursSpent,
      status: status ?? "in-progress",
    });

    return {
      success: true,
      message: "Work log submitted successfully",
      data: workLog,
    };
  } catch (error) {
    console.log("Error submitting work log:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};

// Update today's work log
exports.updateWorkLog = async (req, res) => {
  try {
    console.log("Updating work log with data:", req.body);
    const employeeId = req.user.id;
    const today = new Date().toISOString().split("T")[0];
    const { projectId, description, hoursSpent, status } = req.body;
    const { workLogId } = req.params;

    const workLog = await workLogModel.findOne({ _id: workLogId, employeeId });

    if (!workLog) {
      return {
        success: false,
        message: "Work log not found",
      };
    }

    if (projectId) {
      const project = await taskModel.findOne({
        _id: projectId,
        isActive: true,
      });
      if (!project) {
        return {
          success: false,
          message: "Project not found or inactive",
        };
      }
      workLog.projectId = projectId;
    }

    if (description) workLog.description = description;
    if (hoursSpent) {
      const otherHours = await hoursLoggedOn(employeeId, workLog.date, workLog._id);
      if (otherHours + (Number(hoursSpent) || 0) > MAX_HOURS_PER_DAY) {
        return { success: false, status: 400, message: overLimitMessage(otherHours) };
      }
      workLog.hoursSpent = hoursSpent;
    }
    if (status) workLog.status = status;

    await workLog.save();

    return {
      success: true,
      message: "Work log updated successfully",
      data: workLog,
    };
  } catch (error) {
    console.error("Error updating work log:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};

// Get employee's work log history
exports.getMyWorkLogs = async (req, res) => {
  try {
    console.log("Fetching work logs for employee:", req.user.id);
    const employeeId = req.user.id;
    const { page = 1, limit = 10 } = req.query;

    const workLogs = await workLogModel.aggregate([
      { $match: { employeeId: new mongoose.Types.ObjectId(employeeId) } },
      { $sort: { date: -1 } },
      { $skip: (Number(page) - 1) * Number(limit) },
      { $limit: Number(limit) },
      {
        $lookup: {
          from: "tasks",
          localField: "projectId",
          foreignField: "_id",
          as: "project",
        },
      },

      {
        $unwind: {
          path: "$project",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          date: 1,
          description: 1,
          hoursSpent: 1,
          status: 1,
          projectName: "$project.name",
        },
      },
    ]);

    const total = await workLogModel.countDocuments({ employeeId });

    return {
      success: true,
      data: {
        workLogs,
        pagination: {
          total,
          page: Number(page),
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};

// Get employees reporting to the current Team Leader
exports.getTeamEmployees = async (req, res) => {
  try {
    const teamLeadId = req.user.id;

    const subordinates = await employeeModel.find({
      teamLeadId: new mongoose.Types.ObjectId(teamLeadId),
      isDeleted: false,
      status: "active",
    }).select("name employeeId designation email").lean();

    return {
      success: true,
      data: subordinates,
    };
  } catch (error) {
    console.error("Error fetching team employees:", error);
    return { success: false, error: error.message };
  }
};

// Get work logs for a specific subordinate with filtering
exports.getSubordinateWorkLogs = async (req, res) => {
  try {
    const teamLeadId = req.user.id;
    const { employeeId } = req.params;
    const { month, year, page = 1, limit = 20 } = req.query;

    // 1. Security Check: Is this employee a subordinate?
    const employee = await employeeModel.findOne({
      _id: employeeId,
      teamLeadId: new mongoose.Types.ObjectId(teamLeadId),
    });

    if (!employee) {
      return {
        success: false,
        status: 403,
        message: "Access denied. This employee does not report to you.",
      };
    }

    // 2. Build Filter
    const filter = { employeeId: new mongoose.Types.ObjectId(employeeId) };

    // Default to current month/year if not provided
    const now = new Date();
    const filterYear = year || now.getFullYear();
    const filterMonth = month || (now.getMonth() + 1).toString().padStart(2, "0");
    
    // Match date string starting with YYYY-MM
    const datePrefix = `${filterYear}-${filterMonth.toString().padStart(2, "0")}`;
    filter.date = { $regex: new RegExp(`^${datePrefix}`) };

    // 3. Fetch Logs
    const workLogs = await workLogModel.aggregate([
      { $match: filter },
      { $sort: { date: -1 } },
      { $skip: (Number(page) - 1) * Number(limit) },
      { $limit: Number(limit) },
      {
        $lookup: {
          from: "tasks",
          localField: "projectId",
          foreignField: "_id",
          as: "project",
        },
      },
      {
        $unwind: {
          path: "$project",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          date: 1,
          description: 1,
          hoursSpent: 1,
          status: 1,
          projectName: "$project.name",
        },
      },
    ]);

    const total = await workLogModel.countDocuments(filter);

    return {
      success: true,
      data: {
        employeeName: employee.name,
        workLogs,
        pagination: {
          total,
          page: Number(page),
          totalPages: Math.ceil(total / limit),
        },
      },
    };
  } catch (error) {
    console.error("Error fetching subordinate work logs:", error);
    return { success: false, error: error.message };
  }
};
