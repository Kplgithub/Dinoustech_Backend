const solutionService = require("../services/solutionServices");
const mongoose = require("mongoose");
const blogModel = require("../../models/blogModel");
const constent = require("../../config/const_credential");
const solutionModel = require("../../models/solutionModel");
const industriesService = require("../services/industriesService");
const industriesModel = require("../../models/industriesModel");
const Redis = require('../../utils/redis');
class industriesController {
  constructor() {
    return {
    addIndustriesData: this.addIndustriesData.bind(this),
    industries_page: this.industries_page.bind(this),
    viewIndustries_page: this.viewIndustries_page.bind(this),
    viewIndustries_page_data: this.viewIndustries_page_data.bind(this),
    edit_industries: this.edit_industries.bind(this),
    edit_industries_data: this.edit_industries_data.bind(this),
    delete_industries_data: this.delete_industries_data.bind(this),
    };
  }



  async industries_page(req, res, next) {
    try {
    //   const category = await solutionService.blogs_page(req);
      res.render("industries/addIndustries", {
        sessiondata: req.session.data,
        // category
      });
    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addIndustriesData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const updatepoint = await industriesService.add_industries_data(req);
      if (updatepoint.status == true) {
        req.flash("success", updatepoint.message);
        res.redirect("/view-industries-page");
      } else {
        req.flash("error", updatepoint.message);
        res.redirect("/industries");
      }
    } catch (error) {
      next(error);
    }
  }


  async viewIndustries_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("industries/viewIndustries", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }


  async viewIndustries_page_data(req, res, next) {
    try {
      // -------------
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};

      industriesModel.countDocuments(conditions).exec((err, rows) => {
        console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        industriesModel.find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            if (err);
            let newcount = 1;
            rows1.forEach(async (doc) => {
            //   console.log("doc....iiiiiiiiiiiiiiiiiiiiii....nnnnnnn....",doc);
              data.push({
                newcount: `${newcount}`,
                title: doc.title,
                link: doc.link,
                image: `${doc.image
                  ? `<img src="${doc.image}" class="w-80px h-80px rounded-full shadow border border-primary">`
                  : ""
                  }`,
                coverImage : `${doc.coverImage
                  ? `<img src="${doc.coverImage}" class="w-80px h-80px rounded-full shadow border border-primary">`
                  : ""
                }`,
                Action: `<a class="btn btn-sm text-uppercase mr-2 btn-primary w-35px h-35px" title="Edit" href="/editIndustries?Id=${doc._id}"> <i class="fas fa-pencil" aria-hidden="true"></i></a>
                                <a class="btn btn-sm text-uppercase mr-2 btn-danger w-35px h-35px" onclick="delete_sweet_alert('/deleteIndustries?Id=${doc._id}', 'Are you sure you want to delete this data?')" title="Delete"><i class="fal fa-trash-alt"></i></a>`,
              });
              newcount++;
              count++;
            });

            console.log("Count",count,rows1.length)
            if (count >= rows1.length) {
              let json_data = JSON.stringify({
                recordsTotal: rows,
                recordsFiltered: totalFiltered,
                data: data,
              });

              res.send(json_data);
            }
          });
      });

      // --------------
    } catch (error) {
      next(error);
    }
  }


  async edit_industries(req, res, next) {
    try {
    //   console.log(req.query)
      const data = await industriesService.edit_industries(req);
      if (data) {
        res.render("industries/editIndustries", {
          sessiondata: req.session.data,
          data: data.data,
          category: data.category,
        })
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
    //   console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }

  async edit_industries_data(req, res, next) {
    try {
    //   console.log(req.query)
      const data = await industriesService.edit_industries_data(req);
      if (data.status == true) {
        res.redirect("/view-industries-page")
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
    //   console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async delete_industries_data(req, res, next) {
    try {
    //   console.log("query",req.query)
      const data = await industriesService.delete_industries_data(req);
    //   console.log("data Status",data.status)
      if (data.status == true) {
        res.redirect("/view-industries-page")
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
    //   console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
}
module.exports = new industriesController();
