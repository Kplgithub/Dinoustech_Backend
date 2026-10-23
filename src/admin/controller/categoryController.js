const categoryServices = require("../services/categoryServices");
const mongoose = require("mongoose");
const categoryModel = require("../../models/categorymodel");
const Redis = require('../../utils/redis');
request = require("request");
class adminPanelController {
  constructor() {
    return {
      addCategory: this.addCategory.bind(this),
      addCategoryData: this.addCategoryData.bind(this),
      viewAllCategory: this.viewAllCategory.bind(this),
      viewAllCategoryData: this.viewAllCategoryData.bind(this),
      editCategory: this.editCategory.bind(this),
      editCategoryData: this.editCategoryData.bind(this),
      deleteCategory: this.deleteCategory.bind(this),
    };
  }



async addCategory(req, res, next) {
    try {
      res.locals.message = req.flash();
      // let emailId=req.session.emailId;
      let adminId = "0";
      res.render("banner/addSideBanner", {
        sessiondata: req.session.data,
        adminId,
      });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addCategoryData(req, res, next) {
    try {
      res.locals.message = req.flash();
      // console.log("banner body............",req.body,req.file);
      const addBanner = await categoryServices.addCategory(req);
      // console.log("addBanner...controller",addBanner)

      if (addBanner) {
        res.redirect("/view-all-category");
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/add-Category");
    }
  }
  async viewAllCategory(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("banner/viewSideBanner", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async viewAllCategoryData(req, res, next) {
    try {
      // -------------
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};

      categoryModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        categoryModel
          .find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            // console.log('--------rows1-------------', rows1);
            if (err) console.log(err);
            let newcount = 1;
            rows1.forEach(async (index) => {
                data.push({
                  newcount: `${newcount}`,
                  type: index.type,
                  Action: `<a class="btn btn-sm text-uppercase mr-2 btn-primary w-35px h-35px" title="Edit" href="/edit-category?Id=${index._id}"> <i class="fas fa-pencil" aria-hidden="true"></i></a>
                                <a class="btn btn-sm text-uppercase mr-2 btn-danger w-35px h-35px" onclick="delete_sweet_alert('/delete-category?Id=${index._id}', 'Are you sure you want to delete this data?')" title="Delete"><i class="fal fa-trash-alt"></i></a>`,
                });
                newcount++;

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

      // --------------
    } catch (error) {
      next(error);
    }
  }
  async editCategory(req, res, next) {
    try {
      res.locals.message = req.flash();
      // let emailId=req.session.emailId;
      let adminId = "0";
      const editSideBannerData = await categoryServices.editCategory(req);
      // console.log("editSideBanner........",editSideBannerData);
      if (editSideBannerData) {
        res.render("banner/editSideBanner", {
          sessiondata: req.session.data,
          data: editSideBannerData,
          adminId,
        });
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-category-data");
    }
  }
  async editCategoryData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const editBanner = await categoryServices.editCategoryData(req);
      if (editBanner) {
        res.redirect("/view-all-category");
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-category-data");
    }
  }
  async deleteCategory(req, res, next) {
    try {
      res.locals.message = req.flash();
      const deleteData = await categoryServices.deleteCategory(req);
      if (deleteData) {
        res.redirect("/view-all-category");
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-category-data");
    }
  }

}


module.exports = new adminPanelController();