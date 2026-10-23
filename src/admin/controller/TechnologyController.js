const moment = require("moment");

const TechnologyServices = require("../services/TechnologyServices");
const TechnologyModel = require("../../models/TechnologyModel");
const categoryModel = require("../../models/categorymodel");
const Redis = require('../../utils/redis');

class teamsController {
  constructor() {
    return {
      viewTechnology: this.viewTechnology.bind(this),
      TechnologyDataTable: this.TechnologyDataTable.bind(this),
      editTechnology: this.editTechnology.bind(this),
      edit_Technology_Data: this.edit_Technology_Data.bind(this),
      addTechnologyPage: this.addTechnologyPage.bind(this),
      addTechnologyData: this.addTechnologyData.bind(this),
      deleteTechnology: this.deleteTechnology.bind(this),
      
    };
  }

  async viewTechnology(req, res, next) {
    try {
      res.locals.message = req.flash();
      // console.log("req.body from view teams apge render.............",req.query);
      res.render("viewTeam/viewTeams", {
        sessiondata: req.session.data,
        teamName: req.query.teamName,
      });
    } catch (error) {
      // next(error);\
      req.flash("error", "something is wrong please try again later");
      res.redirect("/showdashboard");
    }
  }

  async TechnologyDataTable(req, res, next) {
    try {
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};
      if (req.query.teamName) {
        conditions.technologyName = {
          $regex: new RegExp("^" + req.query.teamName.toLowerCase(), "i"),
      };
    }

      TechnologyModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        TechnologyModel
          .find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            // console.log('--------rows1-------------', rows1);
            if (err) console.log(err);
            rows1.forEach((index) => {
              let logo;
              if (index.technologyLogo) {
                logo = `<img src="${index.technologyLogo}" class="w-40px view_team_table_images h-40px rounded-pill">`;
              } else {
                logo = `<img src="/team_image.png" class="w-40px view_team_table_images h-40px rounded-pill">`;
              }
              data.push({
                count: count,
                // teamName: index.teamName,
                technologyName: index.technologyName,
                // short_name: index.short_name,
                logo: logo,
                Action: `<a href="/edit-Technology-name/${index._id}" class="btn btn-sm btn-orange w-35px h-35px text-uppercase text-nowrap" data-toggle="tooltip" title="Edit"><i class="fad fa-pencil"></i></a>
                <a class="btn btn-sm text-uppercase mr-2 btn-danger w-35px h-35px" onclick="delete_sweet_alert('/deleteTechnology?Id=${index._id}', 'Are you sure you want to delete this data?')" title="Delete"><i class="fal fa-trash-alt"></i></a>`,
                
              });
              count++;

              if (count > rows1.length) {
                // console.log(`data------SERVICES---------`, data);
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
    } catch (error) {}
  }

  async editTechnology(req, res, next) {
    try {
      let category = await categoryModel.find();

      res.locals.message = req.flash();
      
      const data = await TechnologyServices.editTechnology(req);
      // console.log('data---controller',data);
      // console.log("categorys------------------>",category)
      if (data) {
        res.render("viewTeam/editTeam", {
          sessiondata: req.session.data,
          msg: undefined,
          data,
          category,

        });
      }
    } catch (error) {
      // next(error);
      req.flash("error", "something is wrong please try again later");
      res.redirect("/view-Technology");
    }
  }

  async edit_Technology_Data(req, res, next) {
    try {
      // req.body = JSON.parse(JSON.stringify(req.body));
      // console.log("controller body ---", req.body, req.params, req.file);
      const data = await TechnologyServices.edit_Technology_Data(req);

      if (data.status == true) {
        req.flash("success", data.message);
        res.redirect("/view-Technology");
      }
      if (data.status == false) {
        req.flash("error", data.message);
        return res.redirect(`/edit-Technology-name/${req.params.id}`);
      }
    } catch (error) {
      // next(error);
      req.flash("error", "something is wrong please try again later");
      res.redirect("/view-Technology");
    }
  }
  async addTechnologyPage(req, res, next) {
    try {
      let category = await categoryModel.find();
      res.locals.message = req.flash();
      res.render("viewTeam/addTeam", {
        sessiondata: req.session.data,
        msg: undefined,
        category,
      });
    } catch (error) {
      console.log(error);
    }
  }
  async addTechnologyData(req, res, next) {
    try {
      let data = await TechnologyServices.addTechnologyData(req);
      if (data.status) {
        req.flash("success", data.message);
        res.redirect("/add_Technology_page");
      } else {
        req.flash("error", data.message);
        res.redirect("/add_Technology_page");
      }
    } catch (error) {
      console.log(error);
      req.flash("error", "soething wrong please try again letter");
    }
  }
  async deleteTechnology(req, res, next) {
    try {
      res.locals.message = req.flash();
      const deleteData = await TechnologyServices.deleteTechnology(req);
      if (deleteData) {
        res.redirect("/view-Technology");
      }
    } catch (error) {
      //  next(error);
      console.log(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-Technology");
    }
  }
}
module.exports = new teamsController();
