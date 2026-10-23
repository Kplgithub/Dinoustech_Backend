const subAdminServices = require("../services/subAdminServices");
const adminModel = require("../../models/adminModel");
class subAdminController {
  constructor() {
    return {
      addSubAdminPage: this.addSubAdminPage.bind(this),
      addSubAdminData: this.addSubAdminData.bind(this),
      viewSubAdminPage: this.viewSubAdminPage.bind(this),
      viewSubAdminData: this.viewSubAdminData.bind(this),
      viewPermisionPage: this.viewPermisionPage.bind(this),
      updateSubAdminPage: this.updateSubAdminPage.bind(this),
      updateSubAdmin: this.updateSubAdmin.bind(this),
      deleteSubAdmin: this.deleteSubAdmin.bind(this)
    };
  }


  async addSubAdminPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("subAdmin/addSubAdmin", {
        sessiondata: req.session.data,
        imageURL: process.env.BASE_URL,
        userdata: req.session.data.permissions,
      });
    } catch (error) {
      console.log(error);
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }

  async addSubAdminData(req, res, next) {
    try {
      const addData = await subAdminServices.addSubAdminData(req);
      if (addData.status == false) {
        res.redirect("/add-sub-admin-page");
      } else if (addData.status == true) {
        res.redirect("/view-sub-admin");
      }
    } catch (error) {
      console.log(error);
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }


  async viewSubAdminPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      const { name, email, mobile } = req.query;
      res.render("subAdmin/viewSubAdmin", {
        sessiondata: req.session.data,
        name,
        email,
        mobile,
        imageURL: process.env.BASE_URL,
        userdata: req.session.data.permissions,
      });
    } catch (error) {
      console.log(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }

 async viewSubAdminData(req, res, next) {
  try {
    let limit = parseInt(req.query.length) || 10;
    let start = parseInt(req.query.start) || 0;
    let sortObj = {};
    
    let condition = {
      role: {
        $not: {
          $eq: "0",
        },
      },
    };

    // Build search conditions
    if (req.query.name) {
      condition.name = {
        $regex: new RegExp("^" + req.query.name.toLowerCase(), "i"),
      };
    }
    if (req.query.email) {
      condition.email = {
        $regex: new RegExp("^" + req.query.email.toLowerCase(), "i"),
      };
    }
    if (req.query.mobile) {
      condition.mobile = { $regex: req.query.mobile };
    }

    // Get total count
    const totalRecords = await adminModel.countDocuments({
      role: { $not: { $eq: "0" } }
    });

    // Get filtered count
    const totalFiltered = await adminModel.countDocuments(condition);

    // Get data
    const data = await adminModel.find(condition)
      .skip(start)
      .limit(limit)
      .lean();

    // Format response data
    const formattedData = data.map((doc, index) => ({
      count: start + index + 1,
      name: doc.name || 'N/A',
      email: doc.email || 'N/A',
      mobile: doc.mobile || 'N/A',
      password: "******",
      permissions: `<a href="/view-permissions/${doc._id}" data-toggle="tooltip" title="Permission" class="btn w-35px h-35px mr-1 btn-primary text-uppercase btn-sm"><i class="fas fa-user-shield"></i></a>`,
      action: `<a class="btn w-35px h-35px mr-1 btn-orange text-uppercase btn-sm" data-toggle="tooltip" title="Edit" href="/update-sub-admin/${doc._id}"><i class="fas fa-pencil"></i></a> 
              <a class="btn w-35px h-35px mr-1 btn-danger text-uppercase btn-sm" data-toggle="tooltip" title="Delete" onclick="delete_sweet_alert('/delete-sub-admin/${doc._id}', 'Are you sure?')"><i class="far fa-trash-alt"></i></a>`,
    }));

    // Send response
    res.json({
      draw: parseInt(req.query.draw) || 1,
      recordsTotal: totalRecords,
      recordsFiltered: totalFiltered,
      data: formattedData
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({
      draw: parseInt(req.query.draw) || 1,
      recordsTotal: 0,
      recordsFiltered: 0,
      data: [],
      error: "Error fetching data"
    });
  }
}

  async viewPermisionPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      const adminData = await adminModel.findById({
        _id: req.params.id,
      });

      res.render("subAdmin/viewPermission", {
        sessiondata: req.session.data,
        imageURL: process.env.BASE_URL,
        userdata: req.session.data.permissions,
        name: adminData.name,
        email: adminData.email,
        mobile: adminData.mobile,
       career_manager: adminData.permissions.career_manager,
        form_manager: adminData.permissions.form_manager,
        category_manager: adminData.permissions.category_manager,
        solution_manager: adminData.permissions.solution_manager,
        blogs_manager: adminData.permissions.blogs_manager,
        portfolio_manager:
          adminData.permissions.portfolio_manager,
        service_manager: adminData.permissions.service_manager,
        technology_manager: adminData.permissions.technology_manager,
        industries_manager: adminData.permissions.industries_manager,
        testimonial_manager: adminData.permissions.testimonial_manager,
        page_manager: adminData.permissions.page_manager,
        subadmin_manager: adminData.permissions.subadmin_manager,
        project_manager: adminData.permissions.project_manager,
        
      });
    } catch (error) {
      console.log(error);
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-sub-admin");
    }
  }

  async updateSubAdminPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      const adminData = await adminModel.findById({
        _id: req.params.id,
      });
      res.render("subAdmin/updateSubAdmin", {
        sessiondata: req.session.data,
        userdata: req.session.data.permissions,
        id: adminData._id,
        name: adminData.name,
        email: adminData.email,
        mobile: adminData.mobile,
        career_manager: adminData.permissions.career_manager,
        form_manager: adminData.permissions.form_manager,
        category_manager: adminData.permissions.category_manager,
        solution_manager: adminData.permissions.solution_manager,
        blogs_manager: adminData.permissions.blogs_manager,
        portfolio_manager:
          adminData.permissions.portfolio_manager,
        service_manager: adminData.permissions.service_manager,
        technology_manager: adminData.permissions.technology_manager,
        industries_manager: adminData.permissions.industries_manager,
        testimonial_manager: adminData.permissions.testimonial_manager,
        page_manager: adminData.permissions.page_manager,
        subadmin_manager: adminData.permissions.subadmin_manager,
        project_manager: adminData.permissions.project_manager,
        employee_manager: adminData.permissions.employee_manager,
      });
    } catch (error) {
      console.log(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-sub-admin");
    }
  }

  async updateSubAdmin(req, res, next) {
    try {
      const subAdminData = await adminModel.findById({
        _id: req.params.id,
      });
      const updateData = await subAdminServices.updateSubAdminData(req);
      if (updateData.status == false) {
        res.redirect(`/update-sub-admin/${subAdminData._id}`);
      } else if (updateData.status == true) {
        res.redirect("/view-sub-admin");
      }
    } catch (error) {
      // next(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-sub-admin");
    }
  }

  async deleteSubAdmin(req, res, next) {
    try {
      await adminModel.findByIdAndRemove(req.params.id);
      res.redirect("/view-sub-admin");
    } catch (error) {
      console.log(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-sub-admin");
    }
  }

}

module.exports = new subAdminController();
