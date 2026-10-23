const mongoose = require("mongoose");
const Redis = require('../../utils/redis');
const careerController = require("../services/playerServices")
const careerModel = require("../../models/careerModel")
const constant = require("../../config/const_credential");
class playersController {
  constructor() {
    return {
      viewAllCareer: this.viewAllCareer.bind(this),
      view_career_dataTable: this.view_career_dataTable.bind(this),
      edit_career: this.edit_career.bind(this),
      edit_career_data: this.edit_career_data.bind(this),
      delete_career: this.delete_career.bind(this),
    };
  }
  async viewAllCareer(req, res, next) {
    try {
      const getData = await careerController.viewAllCareer(req);
      let querydata = {};
      if (req.query.role) {
        querydata.role = req.query.role;
      }
      if (req.query.team) {
        querydata.team = req.query.team;
      }
      if (req.query.playername) {
        // querydata.playername = { $regex: new RegExp("^" + req.query.playername.toLowerCase(), "i") }
        querydata.playername = req.query.playername;
      }
      if (getData.status == true) {
        res.render("players/viewAllPlayer", {
          sessiondata: req.session.data,
          teamName: getData.teamName,
          querydata,
        });
      } else if (getData.status == false) {
        req.flash("error", getData.message);
        res.render("players/viewAllPlayer", { sessiondata: req.session.data });
      }
    } catch (error) {
      console.log(error)
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async view_career_dataTable(req, res, next) {
    try {
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};
      if (req.query.playername) {
        conditions.player_name = {
          $regex: new RegExp("^" + req.query.playername.toLowerCase(), "i"),
        };
      }
      if (req.query.role) {
        conditions.role = req.query.role;
      }
      if (req.query.team) {
        conditions.team = req.query.team;
      }

      careerModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        careerModel
          .find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .sort({ createdAt: -1 })
          .exec((err, rows1) => {
            // console.log('--------rows1-------------', rows1);
            if (err) console.log(err);
            rows1.forEach((index) => {
              // console.log('index------------->', index)
              data.push({
                count: count,
                fullname: index.fullname,
                email: index.email,
                phone: index.phone,
                message: index.message,
                profile: index.profile,
                experience: index.experience,
                currentctc: index.currentctc,
                expectedctc: index.expectedctc,
                noticeperiod: index.noticeperiod,
                createdAt: index.createdAt.toLocaleDateString('en-GB'),
                file: `<a href="${constant.BASE_URL}${index.file}" alt="${index.file}" > View File </a>`,
                // action:
                //   `<a href="/delete_career/${index._id}" class="btn btn-sm w-35px h-35px mr-1 mb-1 btn-primary" data-toggle="tooltip" title="Delete Career" id="DeleteCareer${index._id}"><i class="fas fa-trash-alt"></i></a></td>`,

                action:
  `<button class="btn btn-sm w-35px h-35px mr-1 mb-1 btn-danger deleteCareerBtn" 
      data-id="${index._id}" 
      data-toggle="tooltip" 
      title="Delete Career">
      <i class="fas fa-trash-alt"></i>
    </button>`,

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
    } catch (error) { }
  }
  async edit_career(req, res, next) {
    try {
      res.locals.message = req.flash();
      const getData = await careerController.edit_career(req);
      if (getData.status == true) {
        res.render("players/editPlayer", {
          sessiondata: req.session.data,
          playerdata: getData.playerdata,
        });
      } else if (getData.status == false) {
        req.flash("error", getData.message);
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-career");
    }
  }
  async delete_career(req, res, next) {
    try {
      res.locals.message = req.flash();
      const getData = await careerController.delete_career(req);
      if (getData.status == true) {
        res.redirect("/view-all-career");
      } else if (getData.status == false) {
        req.flash("error", getData.message);
        res.redirect("/view-all-career");
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-career");
    }
  }
  async edit_career_data(req, res, next) {
    try {
      const postData = await careerController.edit_career_data(req);
      if (postData.status == true) {
        req.flash("success", postData.message);
        res.redirect(`/edit_career/${req.params.playerId}`);
      } else if (postData.status == false) {
        req.flash("error", postData.message);
        res.redirect(`/edit_career/${req.params.playerId}`);
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-career");
    }
  }
}
module.exports = new playersController();
