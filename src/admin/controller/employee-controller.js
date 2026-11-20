const employeeService = require("../services/employee-service");
const employeeModel = require("../../models/employee-model");
const departmentModel = require("../../models/department-model");
const workLogModel = require("../../models/workLogModel");
const assetModel = require("../../models/assetModel");



// GET add employee page
exports.employeeAddPage = async (req, res, next) => {
  try {
    res.locals.message = req.flash();

    const departments = await departmentModel.find({
      isDeleted: false,
      status: "active"
    }).sort({ name: 1 });

    const teamLeads = await employeeModel.aggregate([
      {
        $match: {
          isDeleted: false,
          status: "active",
          isTeamLead: true
        }
      },
      {
        $lookup: {
          from: "departments",   
          localField: "departmentId",
          foreignField: "_id",
          as: "department"
        }
      },
      {
        $unwind: {
          path: "$department",
          preserveNullAndEmptyArrays: true  
        }
      },
      {
        $project: {
          _id: 1,
          name: 1,
          designation: 1,
          "department._id": 1,
          "department.name": 1
        }
      },
      {
        $sort: { name: 1 }
      }
    ]);

    res.render("employee/add-employee", {
      sessiondata: req.session.data,
      departments,
      teamLeads
    });
  } catch (error) {
    console.error(error);
    next(error);
  }
};

exports.employeeInsertData = async (req, res) => {
  try {
    const data = (await employeeService.employeeInsert(req, res)) || {};
    if (data.success == true) {

      req.flash("success", data.message);
      return res.redirect('/employee-view')
    } else {
      req.flash("error", data.message);
      return res.redirect('/employee-view')
    }

  } catch (error) {
    console.log(error)
    req.flash("error", "Something went wrong");
    return res.redirect('/showdashboard')

  }
};

// GET edit employee page
exports.employeeEditPage = async (req, res, next) => {
  try {
    res.locals.message = req.flash();

    const data = await employeeService.employeeEditPage(req, res);
    if (data.success !== true) {
      req.flash("error", data.message);
      return res.redirect("/employee-view");
    }

    res.render("employee/edit-employee", {
      sessiondata: req.session.data,
      employee: data.data.employee,
      departments: data.data.departments,
      teamLeads: data.data.teamLeads
    });

  } catch (error) {
    console.error(error);
    next(error);
  }
};

exports.employeeUpdate = async (req, res) => {
  try {
    const data = (await employeeService.employeeUpdate(req, res)) || {};

    if (data.success === true) {
      req.flash("success", data.message);
      return res.redirect('/employee-view');
    } else {
      req.flash("error", data.message);
      return res.redirect('/employee-view');
    }

  } catch (error) {
    console.log(error);
    req.flash("error", "Something went wrong");
    return res.redirect('/showdashboard');
  }
};


exports.employeeViewPage = async (req, res, next) => {
  try {
    res.locals.message = req.flash();

    const departments = await departmentModel.find({}).lean();

    res.render("employee/view-employee", {
      sessiondata: req.session.data,
      departments
    });
  } catch (error) {
    console.error(error);
    next(error);
  }
};


exports.employeeAssetPage = async (req, res, next) => {
  try {
    res.locals.message = req.flash();
    const data = await employeeService.employeeAssetPage(req, res);

    if (data.success !== true || !data.data.employee) {
      req.flash("error", data.message || "Employee not found");
      return res.redirect("/employee-view");
    }

    res.render("employee/employee-asset", {
      sessiondata: req.session.data,
      employee: data.data.employee,
      assignedAssets: data.data.assignedAssets,
      letters: await require("./employeeLetterController").lettersForEmployee(data.data.employee._id).catch(() => [])
    });

  } catch (error) {
    console.error(error);
    next(error);
  }
};

exports.employeeDataTable = async (req, res) => {
  try {

    const result = await employeeService.employeeDataTable(req, res);

    if (!result.success) {
      return res.json({
        draw: 0,
        recordsTotal: 0,
        recordsFiltered: 0,
        data: []
      });
    }

    res.json({
      draw: result.data.draw,
      recordsTotal: result.data.totalRecords,
      recordsFiltered: result.data.filteredRecords,
      data: result.data.data
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      draw: 0,
      recordsTotal: 0,
      recordsFiltered: 0,
      data: []
    });
  }
};


exports.employeeUploadPage = async (req, res) => {
  try {
    res.locals.message = req.flash();
    const employee = await employeeModel.findById(req.params.id);

    if (!employee) {
      req.flash("error", "Employee not found");
      return res.redirect("/employee-view");
    }

    res.render("employee/upload-document", {
      sessiondata: req.session.data,
      employee
    });

  } catch (error) {
    console.error(error);
    req.flash("error", "Something went wrong");
    res.redirect("/employee-view");
  }
};


exports.uploadEmployeeDocument = async (req, res) => {
  try {

    const data = await employeeService.uploadEmployeeDocument(req, res);
    console.log("Upload Result:", data);

    if (data.success == true) {
      req.flash("success", data.message);
      return res.redirect("/employee-upload/" + req.params.id);
    }
    req.flash("error", data.message);
    return res.redirect("/employee-view");

  } catch (error) {
    console.error(error);
    req.flash("error", "Document upload failed");
    return res.redirect("/employee-view");
  }
};

exports.createAndAssignAsset = async (req, res) => {
  try {
    const data = await employeeService.createAndAssignAsset(req, res);

    if (data.success !== true) {

      req.flash("error", data.message);
      return res.redirect(`/employee-assets/${req.body.employeeId}`);

    }
    req.flash("success", data.message);
    return res.redirect(`/employee-assets/${req.body.employeeId}`);
  } catch (error) {
    console.log(error)
    req.flash("error", "Something went wrong");
    return res.redirect(`/employee-assets/${req.body.employeeId || ""}`);
  }
};

exports.unassignSystem = async (req, res) => {
  try {
    const data = await employeeService.unassignSystem(req, res);

    const employeeId = req.params.employeeId;

    if (data.success !== true) {
      req.flash("error", data.message);
      return res.redirect(`/employee-assets/${employeeId}`);
    }

    req.flash("success", data.message);
    return res.redirect(`/employee-assets/${employeeId}`);

  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "Something went wrong"
    });
  }
};

exports.employeeWorkStatusPage = async (req, res) => {
  try {
    res.locals.message = req.flash();
    const employees = await employeeModel.find({ isDeleted: false }).sort({ name: 1 });
    res.render("employee/employee-work-status", {
      sessiondata: req.session.data,
      employees
    });
  }
  catch (error) {
    console.error(error);
    req.flash("error", "Something went wrong");
    res.redirect("/employee-view");
  }
};


exports.getEmployeeWorkStatusTable = async (req, res) => {
  try {
    const result = await employeeService.getEmployeeWorkStatusTable(req);

    res.json({
      total: result.data.length,
      data: result.data
    });

  } catch (error) {
    res.status(500).json({ data: [] });
  }
};

exports.viewTeamLeadPage = async (req, res, next) => {
  try {
    res.locals.message = req.flash();

    const departments = await departmentModel.find({}).lean();

    res.render("employee/view-team-lead", {
      sessiondata: req.session.data,
      departments
    });

  } catch (error) {
    console.error(error);
    next(error);
  }
};

exports.viewTeamLeadDataTable = async (req, res) => {
  try {
    const result = await employeeService.viewTeamLeadDataTable(req, res);

    const draw = result.data.draw || 0;
    const totalRecords = result.data.totalRecords || 0;
    const filteredRecords = result.data.filteredRecords || 0;
    const data = result.data.data || [];


    return res.json({
      draw,
      recordsTotal: totalRecords,
      recordsFiltered: filteredRecords,
      data
    });

  } catch (error) {
    console.error("DataTable Error:", error);
    return res.json({
      draw: 0,
      recordsTotal: 0,
      recordsFiltered: 0,
      data: []
    });
  }
};

exports.employeeWorkDetailPage = async (req, res) => {
  try {
    res.locals.message = req.flash();
    const employee = await employeeModel.findById(req.params.id).lean();

    if (!employee) {
      req.flash("error", "Employee not found");
      return res.redirect("/employee-work-status");
    }

    res.render("employee/employee-work-detail", {
       sessiondata: req.session.data,
      employeeId: req.params.id,
      employee
    });
  } catch (err) {
    console.error(err);
    res.redirect("/employee-work-status");
  }
};

exports.getEmployeeWorkDetailTable = async (req, res) => {
  try {
    const result = await employeeService.getEmployeeWorkDetailTable(req);

    res.json({
      total: result.data.length,
      data: result.data
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ data: [] });
  }
};
