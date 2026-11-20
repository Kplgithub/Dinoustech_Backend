const employeeModel = require("../../models/employee-model");
const Department = require("../../models/department-model");
const Counter = require("../../models/counterModel");
const assetModel = require("../../models/assetModel");
const workLogModel = require("../../models/workLogModel");
const mongoose = require("mongoose");

// Friendly text for a Mongo duplicate key error (E11000)
function duplicateMessage(error) {
    if (!error || error.code !== 11000) return null;
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || "value";
    const labels = { email: "Email", personalEmail: "Personal email", employeeId: "Employee ID" };
    return `${labels[field] || field} already exists`;
}

// Blank optional text field -> undefined (so it is not saved as "")
const optionalTrim = (v) => {
    const t = String(v == null ? "" : v).trim();
    return t === "" ? undefined : t;
};

exports.employeeInsert = async (req, res, next) => {
    try {
        const {
            name,
            email,
            phone,
            designation,
            departmentId,
            status,
            joiningDate,
            password,
            isTeamLead,
            teamLeadId,
            salaryDetails,
            personalEmail,
            bloodGroup,
            panNumber,
            workLocation
        } = req.body;

        if (!name || !email || !departmentId || !joiningDate) {
            return {
                success: false,
                message: "Please fill all required fields"
            };
        }

        const findDepartment = await Department.findOne({
            _id: departmentId,
            isDeleted: false,
            status: "active"
        });

        if (!findDepartment) {
            return {
                success: false,
                message: "Department not found"
            };
        }

        const existing = await employeeModel.findOne({ email: email.trim() });
        if (existing) {
            return {
                success: false,
                message: "Email already exists"
            };
        }
      

        // ✅ Generate department short code
        const deptName = findDepartment.name.trim();
        const acronymMatch = deptName.match(/\(([A-Z0-9]+)\)/i);

        const deptShort = acronymMatch
            ? acronymMatch[1].toUpperCase()   // "Search Engine Optimization (SEO)" → "SEO"
            : (() => {
                const words = deptName
                    .toUpperCase()
                    .replace(/[^A-Z0-9\s]/g, '')
                    .split(/\s+/)
                    .filter(w => w.length > 0);

                return words.length === 1
                    ? words[0].length <= 5
                        ? words[0]              // "MERN" → "MERN", "IT" → "IT"
                        : words[0].slice(0, 3)  // "Engineering" → "ENG"
                    : words.map(w => w[0]).join(""); // "Human Resources" → "HR"
            })();

        // ✅ Single global counter across all departments
        const counter = await Counter.findOneAndUpdate(
            { key: "employeeSerial" },
            { $inc: { value: 1 } },
            { new: true, upsert: true }
        );

        const serialNumber = counter.value + 99;

        // ✅ Final format: EMP/SEO/100, EMP/HR/101, EMP/MERN/102
        const employeeId = `EMP/${deptShort}/${serialNumber}`;

        let finalIsTeamLead = isTeamLead === "true";
        let finalTeamLeadId = finalIsTeamLead ? null : (teamLeadId || null);

        if (finalTeamLeadId && finalIsTeamLead) {
            finalTeamLeadId = null;
        }

          if (!finalIsTeamLead && finalTeamLeadId) {
            const teamLead = await employeeModel.findOne({
                _id: finalTeamLeadId,
                isDeleted: false,
                status: "active",
                isTeamLead: true
            });

            if (!teamLead) {

                 return {
                success: false,
                message: "Selected team lead not found"
            };
            }

            
            if (String(teamLead.departmentId || "") !== String(departmentId)) {
                return {
                success: false,
                message: `Selected team lead does not belong to the "${findDepartment.name}" department`
            };
            }
        }

        await employeeModel.create({
            employeeId,
            name: name.trim(),
            email: email.trim(),
            phone,
            password,
            designation,
            departmentId,
            status,
            joiningDate,
            isTeamLead: finalIsTeamLead,
            teamLeadId: finalTeamLeadId,
            salaryDetails: {
                basicSalary: salaryDetails?.basicSalary || 0,
                bonus: salaryDetails?.bonus || 0,
                allowances: {
                    hra: salaryDetails?.allowances?.hra || 0,
                    travel: salaryDetails?.allowances?.travel || 0,
                    other: salaryDetails?.allowances?.other || 0,
                }
            },
            personalEmail: optionalTrim(personalEmail),
            bloodGroup: optionalTrim(bloodGroup),
            panNumber: String(panNumber || "").trim().toUpperCase(),
            workLocation: String(workLocation || "").trim() || "Jaipur"
        });

        await Department.findByIdAndUpdate(departmentId, {
            $inc: { totalEmployees: 1 }
        });

        return {
            success: true,
            message: "Employee added successfully"
        };

    } catch (error) {
        console.error(error);
        return {
            success: false,
            message: duplicateMessage(error) || "Something went wrong"
        };
    }
};

exports.employeeEditPage = async (req, res) => {
    try {
        const employee = await employeeModel.findOne({
            _id: req.params.id,
            isDeleted: false
        });

        if (!employee) {
            return {
                success: false,
                message: "Employee not found"
            }
        }

        //  Departments
        const departments = await Department.find({
            isDeleted: false,
            status: "active"
        }).sort({ name: 1 });

        //  Team Leads (exclude current employee)
        const teamLeads = await employeeModel.find({
            _id: { $ne: employee._id },
            isDeleted: false,
            status: "active",
            isTeamLead: true
        }).select("name");

        return {
            success: true,
            data: {
                employee,
                departments,
                teamLeads
            }
        }

    } catch (error) {
        console.log(error);
        return {
            success: false,
            message: "Something went wrong"
        }
    }
}
exports.employeeAssetPage = async (req, res) => {
    try {

        const employeeId = req.params.employeeId;

        const employee = await employeeModel.findById(employeeId).lean();

        // Get all assigned assets
        const assignedAssets = await assetModel.find({
            employeeId: employeeId,
            status: "assigned"
        }).lean();

        return {
            success: true,
            data: {
                employee,
                assignedAssets
            }
        }

    } catch (error) {
        console.log(error);
        return {
            success: false,
            message: "Something went wrong"
        }
    }
};

exports.employeeDataTable = async (req, res) => {
    try {
        const draw = parseInt(req.body.draw);
        const start = parseInt(req.body.start);
        const length = parseInt(req.body.length);

        const searchValue = req.body.searchValue || "";
        const departmentId = req.body.departmentId || "";
        const status = req.body.status || "";

        const match = {
            isDeleted: false,
            // isTeamLead: false
        };


        if (searchValue) {
            match.$or = [
                { name: { $regex: searchValue, $options: "i" } },
                { email: { $regex: searchValue, $options: "i" } },
                { designation: { $regex: searchValue, $options: "i" } },
                { employeeId: { $regex: searchValue, $options: "i" } }
            ];
        }


        if (departmentId) match.departmentId = departmentId;
        if (status) match.status = status;

        const totalRecords = await employeeModel.countDocuments({ isDeleted: false });
        const filteredRecords = await employeeModel.countDocuments(match);

        const employees = await employeeModel.find(match)
            .populate("departmentId", "name")
            .sort({ createdAt: -1 })
            .skip(start)
            .limit(length)
            .lean();

        let count = start + 1;

        const data = employees.map(emp => {

            const systemBadge = emp.systemAsign
                ? `<span class="badge badge-success">Assigned</span>`
                : `<span class="badge badge-secondary">Not Assigned</span>`;

            // const systemActionBtn = emp.systemAsign
            //   ? `<button class="btn btn-sm btn-danger unassignSystem" data-id="${emp._id}">
            //        Unassign
            //      </button>`
            //   : `<button class="btn btn-sm btn-success openSystemModal" data-id="${emp._id}">
            //        Assign
            //      </button>`;

            return {
                count: count++,
                name: emp.name,
                employeeId: emp.employeeId,
                isTeamLead: emp.isTeamLead ? "Team Lead" : "-",
                email: emp.email,
                phone: emp.phone || "-",
                designation: emp.designation || "-",
                department: emp.departmentId?.name || "-",
                status: emp.status,
                joiningDate: emp.joiningDate
                    ? new Date(emp.joiningDate).toLocaleDateString("en-IN")
                    : "N/A",
                systemStatus: systemBadge,
                action: `
          <div class="d-flex flex-wrap gap-1" style="gap:4px;">
        
            <!-- View Button -->
            <a href="/employee-assets/${emp._id}" 
               class="btn btn-xs btn-primary" 
               title="View Assets">
              <i class="fas fa-eye"></i> View
            </a>
        
            <!-- Edit -->
            <a href="/employee-edit/${emp._id}" 
               class="btn btn-xs btn-warning" 
               title="Edit Employee">
              <i class="fas fa-edit"></i> Edit
            </a>
        
            <!-- Upload Docs -->
            <a href="/employee-upload/${emp._id}" 
               class="btn btn-xs btn-info" 
               title="Upload Documents">
              <i class="fas fa-file-upload"></i> Docs
            </a>

            <!-- Letters -->
            <a href="/employee-letters?employee=${emp._id}" 
               class="btn btn-xs btn-secondary" 
               title="Offer / Relieving / Experience Letters">
              <i class="fas fa-file-signature"></i> Letters
            </a>
        
          </div>`
            };
        });

        return {
            success: true,
            data: {
                draw,
                totalRecords,
                filteredRecords,
                data
            }
        };



    } catch (error) {
        console.error(error);
        return {
            success: false,
            message: "Something went wrong"
        }
    }
}

exports.employeeUpdate = async (req, res) => {
    try {
        let {
            name,
            email,
            phone,
            designation,
            departmentId,
            status,
            joiningDate,
            password,
            employeeId,
            isTeamLead,
            teamLeadId,
            salaryDetails,
            personalEmail,
            bloodGroup,
            panNumber,
            workLocation
        } = req.body;

        const currentEmployeeId = req.params.id;

        //  Fix designation array issue
        if (Array.isArray(designation)) {
            designation = designation[0];
        }

        //  Check duplicate email
        if (!name || !email) {
            return {
                success: false,
                message: "Name and email are required"
            };
        }

        const existingEmail = await employeeModel.findOne({
            email: email.trim(),
            _id: { $ne: currentEmployeeId }
        });

        if (existingEmail) {
            return {
                success: false,
                message: "Email already exists"
            }
        }

        //  Check duplicate employeeId
        const existingEmployeeId = await employeeModel.findOne({
            employeeId,
            _id: { $ne: currentEmployeeId }
        });

        if (existingEmployeeId) {
            return {
                success: false,
                message: "Employee ID already exists"
            }
        }

        //  Get current employee (for department compare)
        const currentEmployee = await employeeModel.findById(currentEmployeeId);
        if (!currentEmployee) {
            return {
                success: false,
                message: "Employee not found"
            };
        }

        //  Team Lead Logic
        let finalIsTeamLead = isTeamLead === "true";
        let finalTeamLeadId = finalIsTeamLead ? null : (teamLeadId || null);

        // ❌ Prevent self assignment
        if (finalTeamLeadId && String(finalTeamLeadId) === String(currentEmployeeId)) {
            return {
                success: false,
                message: "Employee cannot be their own team lead"
            };
        }

        //  Optional: Same department validation
        if (finalTeamLeadId) {
            const lead = await employeeModel.findById(finalTeamLeadId);
            if (lead && String(lead.departmentId || "") !== String(departmentId)) {
                return {
                    success: false,
                    message: "Team Lead must be in the same department"
                }

            }
        }

        //  Update Employee
        await employeeModel.findByIdAndUpdate(currentEmployeeId, {
            name: name.trim(),
            email: email.trim(),
            phone,
            designation,
            departmentId,
            status,
            ...(password ? { password } : {}),
            employeeId,
            joiningDate,
            isTeamLead: finalIsTeamLead,
            teamLeadId: finalTeamLeadId,
            salaryDetails: {
                basicSalary: salaryDetails?.basicSalary || 0,
                bonus: salaryDetails?.bonus || 0,
                allowances: {
                    hra: salaryDetails?.allowances?.hra || 0,
                    travel: salaryDetails?.allowances?.travel || 0,
                    other: salaryDetails?.allowances?.other || 0,
                }
            },
            ...(optionalTrim(personalEmail)
                ? { personalEmail: optionalTrim(personalEmail) }
                : { $unset: { personalEmail: 1 } }),
            bloodGroup: optionalTrim(bloodGroup) || "",
            panNumber: String(panNumber || "").trim().toUpperCase(),
            workLocation: String(workLocation || "").trim() || "Jaipur"
        }, { runValidators: false });

        //  FIX: Department count update (only if changed)
        if (String(currentEmployee.departmentId || "") !== String(departmentId)) {
            await Department.findByIdAndUpdate(currentEmployee.departmentId, {
                $inc: { totalEmployees: -1 }
            });

            await Department.findByIdAndUpdate(departmentId, {
                $inc: { totalEmployees: 1 }
            });
        }

        return {
            success: true,
            message: "Employee updated successfully"
        }
    } catch (error) {
        console.error(error);
        return {
            success: false,
            message: duplicateMessage(error) || "Something went wrong"
        };
    }
};

exports.uploadEmployeeDocument = async (req, res) => {
    try {

        const employeeId = req.params.id;
        const { title } = req.body;

        if (!title || !req.file) {
            return {
                success: false,
                message: "Document title and file are required"
            };
        }

        await employeeModel.findByIdAndUpdate(employeeId, {
            $push: {
                documents: {
                    title: title.trim(),
                    fileName: req.file.originalname,
                    filePath: `/uploads/employee-documents/${req.file.filename}`
                }
            }
        });
        return {
            success: true,
            message: "Document uploaded successfully"
        }

    } catch (error) {
        console.error(error);
        return {
            success: false,
            message: "Document upload failed"
        }
    }
};

exports.createAndAssignAsset = async (req, res) => {
    try {
        const {
            employeeId,
            name,
            category,
            assetTag,
            serialNumber,
            description
        } = req.body;

        const employee = await employeeModel.findById(employeeId);

        if (!employee) {
            return {
                success: false,
                message: "Employee not found"
            };
        }

        // ✅ NO restriction now (multiple assets allowed)

        const asset = await assetModel.create({
            employeeId,
            name,
            category,
            assetTag,
            serialNumber,
            description,
            status: "assigned"
        });

        //     // after assetModel.create(...)
        // await employeeModel.findByIdAndUpdate(employeeId, {
        //   systemAsign: true
        // });

        return {
            success: true,
            message: "Asset created and assigned successfully",
            data: asset
        };

    } catch (error) {
        console.error(error);

        return {
            success: false,
            message: error.message || "Something went wrong"
        };
    }
};

exports.unassignSystem = async (req, res) => {
    try {
        const { assetId } = req.body;

        const asset = await assetModel.findById(assetId);

        if (!asset) {
            return {
                success: false,
                message: "Asset not found"
            };
        }

        const employeeId = asset.employeeId;

        // Unassign asset
        asset.employeeId = null;
        asset.status = "available";
        await asset.save();

        // 🔥 Check if any assets still assigned
        const remainingAssets = await assetModel.countDocuments({
            employeeId: employeeId,
            status: "assigned"
        });

        // ✅ Update systemAsign based on count
        await employeeModel.findByIdAndUpdate(employeeId, {
            systemAsign: remainingAssets > 0
        });

        return {
            success: true,
            message: "Asset unassigned successfully"
        };

    } catch (error) {
        console.error(error);

        return {
            success: false,
            message: "Something went wrong"
        };
    }
};

exports.getEmployeeWorkStatusTable = async (req, res) => {
  try {
    const { from, to, employeeId, employeeName } = req.query;

    const dateFilter = {};
    if (from) dateFilter.$gte = from;
    if (to) dateFilter.$lte = to;

    const matchStage = {
      ...(from || to ? { date: dateFilter } : {}),
    };

    const workLogs = await workLogModel.aggregate([

      // DATE FILTER
      { $match: matchStage },

      // EMPLOYEE JOIN
      {
        $lookup: {
          from: "employees",
          localField: "employeeId",
          foreignField: "_id",
          as: "employee",
        },
      },
      { $unwind: "$employee" },

      // ✅ FILTER BY EMPLOYEE CODE (EMP2)
      ...(employeeId
        ? [{
            $match: {
              "employee.employeeId": employeeId
            }
          }]
        : []),

      // ✅ FILTER BY NAME
      ...(employeeName
        ? [{
            $match: {
              "employee.name": { $regex: employeeName, $options: "i" }
            }
          }]
        : []),

      // PROJECT JOIN
      {
        $lookup: {
          from: "tasks",
          localField: "projectId",
          foreignField: "_id",
          as: "project",
        },
      },
      { $unwind: "$project" },

      // GROUP BY EMPLOYEE + PROJECT
      {
        $group: {
          _id: {
            employeeId: "$employeeId",
            projectId: "$projectId",
          },
          employeeName: { $first: "$employee.name" },
          employeeCode: { $first: "$employee.employeeId" },
          designation: { $first: "$employee.designation" },
          departmentId: { $first: "$employee.departmentId" },
          projectName: { $first: "$project.name" },
          projectworklog: { $first: "$description" },
          projectHours: { $sum: "$hoursSpent" },
          logCount: { $sum: 1 },
          lastWorkedDate: { $max: "$date" },
          statuses: { $addToSet: "$status" },
        },
      },

      // GROUP BY EMPLOYEE
      {
        $group: {
          _id: "$_id.employeeId",
          employeeName: { $first: "$employeeName" },
          employeeCode: { $first: "$employeeCode" },
          designation: { $first: "$designation" },
          departmentId: { $first: "$departmentId" },
          totalHours: { $sum: "$projectHours" },
          totalLogs: { $sum: "$logCount" },
          lastWorkedDate: { $max: "$lastWorkedDate" },
          projects: {
            $push: {
              projectId: "$_id.projectId",
              projectName: "$projectName",
              hoursSpent: "$projectHours",
              logCount: "$logCount",
              lastWorkedDate: "$lastWorkedDate",
              statuses: "$statuses",
              projectworklog: "$projectworklog"
            },
          },
        },
      },

      // DEPARTMENT JOIN
      {
        $lookup: {
          from: "departments",
          localField: "departmentId",
          foreignField: "_id",
          as: "department",
        },
      },
      {
        $addFields: {
          department: { $arrayElemAt: ["$department.name", 0] },
        },
      },

      { $sort: { employeeName: 1 } },
    ]);

    const data = workLogs.map((emp, index) => ({
      count: index + 1,
      employeeId: emp._id,
      employeeCode: emp.employeeCode,
      name: emp.employeeName,
      designation: emp.designation || "-",
      department: emp.department || "-",
      summary: {
        totalHours: emp.totalHours,
        totalLogs: emp.totalLogs,
        totalProjects: emp.projects.length,
        lastWorkedDate: emp.lastWorkedDate || "-",
      },
      projects: emp.projects.map(p => ({
        projectId: p.projectId,
        projectName: p.projectName,
        hoursSpent: p.hoursSpent,
        logCount: p.logCount,
        lastWorkedDate: p.lastWorkedDate,
        projectworklog: p.projectworklog,
        status: p.statuses.includes("in-progress") ? "in-progress" : "completed",
      })),
    }));

    return { success: true, data };

  } catch (error) {
    console.error(error);
    return { success: false, data: [] };
  }
};

exports.viewTeamLeadDataTable = async (req, res) => {
    try {
        const draw = parseInt(req.body.draw) || 1;
        const start = parseInt(req.body.start) || 0;
        const length = parseInt(req.body.length) || 10;

        const searchValue = req.body.searchValue || "";
        const departmentId = req.body.departmentId || "";
        const status = req.body.status || "";

        const match = {
            isDeleted: false,
            isTeamLead: true
        };

        /* SEARCH */
        if (searchValue) {
            match.$or = [
                { name: { $regex: searchValue, $options: "i" } },
                { email: { $regex: searchValue, $options: "i" } },
                { designation: { $regex: searchValue, $options: "i" } },
                { employeeId: { $regex: searchValue, $options: "i" } }
            ];
        }

        /* FILTER */
        if (departmentId) match.departmentId = departmentId;
        if (status) match.status = status;

        const totalRecords = await employeeModel.countDocuments({
            isDeleted: false,
            isTeamLead: true
        });

        const filteredRecords = await employeeModel.countDocuments(match);

        const teamLeads = await employeeModel.find(match)
            .populate("departmentId", "name")
            .sort({ createdAt: -1 })
            .skip(start)
            .limit(length)
            .lean();

        const data = teamLeads.map((item, index) => {
            const systemBadge = item.systemAsign
                ? `<span class="badge badge-success">Assigned</span>`
                : `<span class="badge badge-secondary">Not Assigned</span>`;

            // const systemActionBtn = item.systemAsign
            //   ? `<button class="btn btn-sm btn-danger unassignSystem" data-id="${item._id}">
            //        Unassign
            //      </button>`
            //   : `<button class="btn btn-sm btn-success openSystemModal" data-id="${item._id}">
            //        Assign
            //      </button>`;

            return {
                count: start + index + 1,
                name: item.name,
                employeeId: item.employeeId,
                email: item.email,
                phone: item.phone || "-",
                designation: item.designation || "-",
                department: item.departmentId?.name || "-",
                status: item.status,
                joiningDate: item.joiningDate
                    ? new Date(item.joiningDate).toLocaleDateString("en-IN")
                    : "N/A",
                systemStatus: systemBadge,
                action: `
                  <a href="/employee-edit/${item._id}" class="btn btn-sm btn-warning mr-1">Edit</a>
                 <a href="/employee-assets/${item._id}" 
               class="btn btn-xs btn-primary" 
               title="View Assets">
              <i class="fas fa-eye"></i> View
            </a>
                `
            };
        });

        return {
            success: true,
            data: {
                draw,
                totalRecords,
                filteredRecords,
                data
            }
        };

    } catch (error) {
        console.error(error);
        return {
            success: false,
            message: "Something went wrong"
        }
    }
};

exports.getEmployeeWorkDetailTable = async (req) => {
  try {
    const { id } = req.params;

    const logs = await workLogModel.aggregate([
      {
        $match: {
          employeeId: new mongoose.Types.ObjectId(id)
        }
      },

      {
        $lookup: {
          from: "tasks",
          localField: "projectId",
          foreignField: "_id",
          as: "project"
        }
      },
      { $unwind: "$project" },

      {
        $project: {
          date: 1,
          hoursSpent: 1,
          description: 1,
          status: 1,
          projectName: "$project.name"
        }
      },

      { $sort: { date: -1 } }
    ]);

    const data = logs.map((log, i) => ({
      count: i + 1,
      date: log.date,
      projectName: log.projectName,
      hoursSpent: log.hoursSpent,
      description: log.description,
      status: log.status
    }));

    return { success: true, data };

  } catch (err) {
    console.error(err);
    return { success: false, data: [] };
  }
};