const adminServices = require("../services/adminServices");
const adminModel = require("../../models/adminModel");
const mongoose = require("mongoose");
const constent = require("../../config/const_credential");
const categoryModel = require("../../models/categorymodel");
const Redis = require('../../utils/redis');
request = require("request");
class adminPanelController {
  constructor() {
    return {
      registerAdminPage: this.registerAdminPage.bind(this),
      registerAdminData: this.registerAdminData.bind(this),
      loginAdminPage: this.loginAdminPage.bind(this),
      loginAdminData: this.loginAdminData.bind(this),
      logout: this.logout.bind(this),
      changePasswordPage: this.changePasswordPage.bind(this),
      changePassword: this.changePassword.bind(this),
      adminProfilePage: this.adminProfilePage.bind(this),
      updateProfileData: this.updateProfileData.bind(this),
      // ---------------------

      viewGeneralTab: this.viewGeneralTab.bind(this),
      generalTabData: this.generalTabData.bind(this),
      generalTabTable: this.generalTabTable.bind(this),
      generalTabDelete: this.generalTabDelete.bind(this),

      viewLevel: this.viewLevel.bind(this),
      levelData: this.levelData.bind(this),
      levelDatatable: this.levelDatatable.bind(this),
      levelDelete: this.levelDelete.bind(this),
    };
  }

  async registerAdminPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("admin/registerAdmin", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      next(error);
    }
  }
  
  async registerAdminData(req, res, next) {
    try {
      const registerData = await adminServices.registerAdminData(req);
      if (registerData.status == false) {
        res.redirect("/register-admin");
      } else if (registerData.status == true) {
        res.redirect("/login-admin");
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/register-admin");
    }
  }
  async loginAdminPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render('admin/adminLogin');
  } catch (error) {
      next(error)
  }
  }

  async loginAdminData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const loginData = await adminServices.loginAdminData(req);
      if (loginData.status === true) {
          const { password, ...rest } = loginData.data[0]._doc;
          req.session.regenerate(() => {
              req.session.admin = true;
              req.session.data = rest;
              res.redirect(`/showdashboard`);
          });
          // console.log('session data --> ', rest, '<-- session data');
      } else {
          req.flash("error", loginData.message);
          res.redirect(`/login-admin`);
      }
  } catch (error) {
    console.log(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect(`/login-admin`);
  }
  }
  async adminProfilePage(req, res, next) {
    try {
      const adminData = await adminModel.findOne({
        role: req.session.data.role,
      });
      req.session.data = adminData;
      res.locals.message = req.flash();
      res.render("admin/adminProfile", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      console.log(error);
    }
  }
  async updateProfileData(req, res, next) {
    try {
      const updateData = await adminServices.updateProfileData(req);
      if (updateData.status == true) {
        req.flash("success", updateData.message);
        res.redirect("/showdashboard");
      } else {
        req.flash("error", updateData.message);
        res.redirect("/admin-profile-page");
      }
    } catch (error) {
      console.log(error);
    }
  }
  // --------------------------------------------------

  async viewGeneralTab(req, res, next) {
    try {
      res.locals.message = req.flash();
      let adminId = "0";
      let data = await adminModel.findOne({_id:mongoose.Types.ObjectId("6490220722e4ae098d77321a")})


      res.render("generalTabs/generalTab", {
        sessiondata: req.session.data,
        adminId,generalTab:data.general_tabs
      });
    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async generalTabData(req, res, next) {
    try {
      // console.log("req.body...generalTb", req.body, req.params.id)
      const addGenralTab = await adminServices.addGenralTab(req);
      if (addGenralTab) {
        res.redirect("/view-general-tab");
      }
    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-general-tab");
    }
  }
  async generalTabTable(req, res, next) {
    try {
      // -------------

      // console.log('req------DATATABLE-------controller');
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};
      adminModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        adminModel
          .find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            // console.log('--------rows1-------------', rows1);
            if (err) console.log(err);
            rows1.forEach(async (index) => {

              let newcount = 1;
              index.general_tabs.forEach(async (doc) => {
                data.push({
                  newcount: `${newcount}`,
                  Type: doc.type,
                  bonus: `<div class="text-center">${doc.amount2?doc.amount2:0}</div>`,
                  amount: `<div class="text-center">${doc.amount}</div>`,
                  Action: `<div class="text-center"><a onclick="delete_sweet_alert('/general_delete?generalTabId=${doc._id}&Id=${index._id}', 'Are you sure you want to delete this data?')" class="btn btn-sm btn-danger w-35px h-35px text-uppercase" data-toggle="tooltip" title="Delete"><i class ='far fa-trash-alt'></i></a></div>`,
                });
                newcount++;
              });

              count++;

              if (count > rows1.length) {
                let json_data = JSON.stringify({
                  recordsTotal: rows,
                  recordsFiltered: totalFiltered,
                  data: data,
                });
                res.send(json_data);
              }
            });
          });
      });

      // -------------------
    } catch (error) {
      console.log(error);
    }
  }
  async generalTabDelete(req, res, next) {
    try {
      res.locals.message = req.flash();
      const deleteData = await adminServices.generalTabDelete(req);
      if (deleteData) {
        res.redirect("/view-general-tab");
      }
    } catch (error) {
      // console.log(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-general-tab");
    }
  }

  // ------------------------------banner-------------------------------------------------


  // ----------------------- logout ----------------------------
  async logout(req, res, next) {
    try {
      res.locals.message = req.flash();
      req.session.destroy();
      res.clearCookie("url");
      res.redirect("/showdashboard");
    } catch (error) {
      next(error);
    }
  }

  // ------------------------- change password ------------------------
  async changePasswordPage(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("admin/changePassword", {
        changePasswordData: undefined,
      });
    } catch (error) {
      next(error);
    }
  }
  async changePassword(req, res, next) {
    try {
      res.locals.message = req.flash();
      const changePasswordData = await adminServices.changePasswordData(req);
      if (changePasswordData.status == false) {
        res.render("admin/changePassword", {
          changePasswordData,
        });
      } else if (changePasswordData.status == true) {
        res.redirect("/showdashboard");
      }
    } catch (error) {
      next(error);
    }
  }
    // -----------------------level working---------------------------

    async viewLevel(req, res, next) {
      try {
        res.locals.message = req.flash();
        let adminId = "0";
        let data = await referLevelModel.find({})
  
  
        res.render("levels/viewLevel", {
          sessiondata: req.session.data,
          adminId,levelData:data
        });
      } catch (error) {
        // next(error);
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    }
    async levelData(req, res, next) {
      try {
        // console.log("req.body...generalTb", req.body, req.params.id)
        const addLevel = await adminServices.addLevel(req);
        if (addLevel) {
          res.redirect("/viewLevel");
        }
      } catch (error) {
        // next(error);
        req.flash("error", "Something went wrong please try again");
        res.redirect("/viewLevel");
      }
    }
    async levelDatatable(req, res, next) {
      try {
        // -------------
  
        // console.log('req------DATATABLE-------controller');
        let limit1 = req.query.length;
        let start = req.query.start;
        let sortObject = {},
          dir,
          join;
        let conditions = { is_deleted:false };
        referLevelModel.countDocuments(conditions).exec((err, rows) => {
          // console.log("rows....................",rows)
          let totalFiltered = rows;
          let data = [];
          let count = 1;
          referLevelModel
            .find(conditions)
            .skip(Number(start) ? Number(start) : "")
            .limit(Number(limit1) ? Number(limit1) : "")
            .exec((err, rows1) => {
              // console.log('--------rows1-------------', rows1);
              if (err) console.log(err);
              rows1.forEach(async (index) => {
                  data.push({
                    newcount: `${count}`,
                    level: index.level+1,
                    percentage: `<div class="text-center">${index.percentage}</div>`,
                    Action: `<div class="text-center"><a onclick="delete_sweet_alert('/levelDelete?generalTabId=${index._id}&Id=${index._id}', 'Are you sure you want to delete this data?')" class="btn btn-sm btn-danger w-35px h-35px text-uppercase" data-toggle="tooltip" title="Delete"><i class ='far fa-trash-alt'></i></a></div>`,
                  });
                count++;
                if (count > rows1.length) {
                  let json_data = JSON.stringify({
                    recordsTotal: rows,
                    recordsFiltered: totalFiltered,
                    data: data,
                  });
                  res.send(json_data);
                }
              });
            });
        });
  
        // -------------------
      } catch (error) {
        console.log(error);
      }
    }
    async levelDelete(req, res, next) {
      try {
        res.locals.message = req.flash();
        const deleteData = await adminServices.levelDelete(req);
        if (deleteData) {
          res.redirect("/viewLevel");
        }
      } catch (error) {
        // console.log(error)
        req.flash("error", "Something went wrong please try again");
        res.redirect("/viewLevel");
      }
    }
}
module.exports = new adminPanelController();
