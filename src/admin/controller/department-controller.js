const departmentService = require('../services/department-service');
const Department = require('../../models/department-model');


exports.deparmentcreate = async (req, res) => {
  try {
    res.locals.message = req.flash();
    res.render("department/department-create", {
      sessiondata: req.session.data,
    });
  } catch (error) {
    console.log(error)
    next(error);
  }
}



exports.deparmentInsertData = async (req, res) => {
  try {
    const data = await departmentService.deparmentInsertData(req, res);
    if (data.success == true) {
      req.flash("succes", "Department Added Succesfully");
      return res.redirect('/department-view')
    }
    req.flash("error", data.message);
    return res.redirect('/department-view')

  } catch (error) {
    console.log(error)
    req.flash("error", "Something went wrong");
    return res.redirect('/showdashboard')

  }
}

exports.departmentView = async(req,res)=>{
  try {
    res.locals.message = req.flash();
    res.render("department/department-view", {
      sessiondata: req.session.data,
    });
  } catch (error) {
    console.log(error)
    next(error);
  }
}

// view department datatable
exports.departmentDataTable = async (req, res) => {
  try {
    const draw = parseInt(req.body.draw);
    const start = parseInt(req.body.start);
    const length = parseInt(req.body.length);

    const { name, status, fromDate, toDate } = req.body;

    let query = {
      isDeleted: false,
    };

    // ✅ Name filter
    if (name) {
      query.name = { $regex: name, $options: "i" };
    }

    // ✅ Status filter
    if (status) {
      query.status = status;
    }

    // ✅ Date filter
    if (fromDate || toDate) {
      query.createdAt = {};

      if (fromDate) {
        query.createdAt.$gte = new Date(fromDate);
      }

      if (toDate) {
        const endDate = new Date(toDate);
        endDate.setHours(23, 59, 59, 999); // include full day
        query.createdAt.$lte = endDate;
      }
    }

    const totalRecords = await Department.countDocuments({ isDeleted: false });
    const filteredRecords = await Department.countDocuments(query);

    const departments = await Department.find(query)
      .sort({ createdAt: -1 })
      .skip(start)
      .limit(length)
      .lean();

    let count = start + 1;

    const data = departments.map((dept) => ({
      count: count++,
      name: dept.name,
      description: dept.description || "-",
      status: dept.status,
      totalEmployees: dept.totalEmployees,
      createdAt: new Date(dept.createdAt).toLocaleDateString("en-IN"),
      action: `
        <a href="/department-edit/${dept._id}" class="btn btn-sm btn-warning mr-1">Edit</a>
        <button class="btn btn-sm btn-danger deleteDepartment" data-id="${dept._id}">
          Delete
        </button>
      `,
    }));

    res.json({
      draw,
      recordsTotal: totalRecords,
      recordsFiltered: filteredRecords,
      data,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


// GET edit department page
exports.departmentEditPage = async (req, res, next) => {
  try {
    res.locals.message = req.flash();
    const department = await Department.findOne({
      _id: req.params.id,
      isDeleted: false
    });

    if (!department) {
      req.flash("error", "Department not found");
      return res.redirect("/department-view");
    }

    res.render("department/edit-department", {
      sessiondata: req.session.data,
      department
    });
  } catch (error) {
    console.error(error);
    next(error);
  }
};

exports.departmentUpdate = async (req, res) => {
  try {
    const data = await departmentService.departmentUpdate(req, res);
    if (data.success == true) {
      req.flash("success", "Department updated successfully");
      return res.redirect("/department-view");

    }
    req.flash("error", data.message);
    return res.redirect('/department-view')

  } catch (error) {
    console.log(error)
    req.flash("error", "Something went wrong");
    return res.redirect('/showdashboard')

  }
};

// DELETE (soft delete) department
exports.departmentDelete = async (req, res) => {
  try {
    const department = await Department.findOne({
      _id: req.params.id,
      isDeleted: false
    });

    if (!department) {
      return res.status(404).json({
        success: false,
        message: "Department not found"
      });
    }

    department.isDeleted = true;
    department.deletedAt = new Date();
    await department.save();

    res.json({
      success: true,
      message: "Department deleted successfully"
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong"
    });
  }
};
