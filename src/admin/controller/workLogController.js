// controllers/admin/taskController.js
const taskModel = require("../../models/taskModel");
const employeeModel = require("../../models/employee-model");


// Show Add OR Edit page
exports.getTaskForm = async (req, res) => {
    try {
        const taskId = req.params.id;

        let task = null;

        if (taskId) {
            task = await taskModel.findById(taskId);
        }

        const teamleads = await employeeModel.find({isTeamLead: true}).select("name email");

        res.render("employee/addTask", {
            sessiondata: req.session.data,
            title: task ? "Edit Task" : "Add Task",
            task,
            teamLeads: teamleads,
            error: req.flash("error"),
            success: req.flash("success")
        });

    } catch (error) {
        console.log(error);
        req.flash("error", "Something went wrong");
        return res.redirect("/view-all-tasks");
    }
};

//  Create OR Update Task
exports.saveTask = async (req, res) => {
    try {
        const { id, name, description, isActive, teamLead } = req.body;
        const adminId = req.session.data._id;

        if (!name) {
            req.flash("error", "Task name is required");
            return res.redirect("back");
        }

        // Check duplicate (ignore same ID while editing)
        const existing = await taskModel.findOne({
            name: name.trim(),
            ...(id && { _id: { $ne: id } })
        });

        if (existing) {
            req.flash("error", "Task with this name already exists");
            return res.redirect("back");
        }

        if (id) {
            // 👉 UPDATE
            await taskModel.findByIdAndUpdate(id, {
                name: name.trim(),
                description: description?.trim(),
                isActive: isActive === "true",
                teamLead
            });

            req.flash("success", "Task updated successfully");

        } else {
            // 👉 CREATE
            await taskModel.create({
                name: name.trim(),
                description: description?.trim(),
                isActive: isActive === "true",
                createdBy: adminId,
                teamLead
            });

            req.flash("success", "Task created successfully");
        }

        return res.redirect("/view-all-tasks");

    } catch (error) {
        console.error(error);
        req.flash("error", error.message || "Something went wrong");
        return res.redirect("back");
    }
};

exports.getAllTaskPage = async (req, res) => {
try {
     res.locals.message = req.flash();
     const tasks = await taskModel.aggregate([
  {
    $lookup: {
      from: "employees",
      localField: "teamLead",
      foreignField: "_id",
      as: "teamLead"
    }
  },
  {
    $unwind: {
      path: "$teamLead",
      preserveNullAndEmptyArrays: true
    }
  },
  {
    $lookup: {
      from: "admins",
      localField: "createdBy",
      foreignField: "_id",
      as: "adminData"
    }
  },
  {
    $unwind: {
      path: "$adminData",
      preserveNullAndEmptyArrays: true
    }
  },
  {
    $addFields: {
      teamlead: "$teamLead.name",
      adminname: "$adminData.name"
    }
  }
])
    
     res.render("employee/viewAllTasks", {
        sessiondata: req.session.data,
        title: "View All Tasks",
        error: req.flash("error"),
        success: req.flash("success"),
        tasks
    });
} catch (error) {
    console.error(error);
    req.flash("error", "Something went wrong");
    return res.redirect("/add-task");
}

}


// Get all tasks
exports.getAllTasks = async (req, res) => {
    try {
        const projects = await taskModel
            .find()
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            data: projects
        });

    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// Toggle task active/inactive
exports.toggleTaskStatus = async (req, res) => {
    try {
        const { taskId } = req.params;

        const task = await taskModel.findById(taskId);
        if (!task) {
            return res.status(404).json({ success: false, message: "Task not found" });
        }

        task.isActive = !task.isActive;
        await task.save();

        return res.status(200).json({
            success: true,
            message: `Task marked as ${task.isActive ? "active" : "inactive"}`,
            data: task
        });

    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};