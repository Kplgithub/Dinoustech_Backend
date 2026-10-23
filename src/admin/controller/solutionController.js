const solutionService = require("../services/solutionServices");
const mongoose = require("mongoose");
const blogModel = require("../../models/blogModel");
const constent = require("../../config/const_credential");
const solutionModel = require("../../models/solutionModel");
const Redis = require('../../utils/redis');
class solutionController {
  constructor() {
    return {
    //   point_page: this.point_page.bind(this),
    //   addPointData: this.addPointData.bind(this),
    addSolutionData: this.addSolutionData.bind(this),
    solution_page: this.solution_page.bind(this),
    viewSolution_page: this.viewSolution_page.bind(this),
    viewSolution_page_data: this.viewSolution_page_data.bind(this),
    edit_solution: this.edit_solution.bind(this),
    edit_solution_data: this.edit_solution_data.bind(this),
    delete_solution_data: this.delete_solution_data.bind(this),
    };
  }
//   async point_page(req, res, next) {
//     try {
//       const getPointToDb = await pointServices.edit_blog(req);
//       // console.log("getPointToDb.......",getPointToDb)
//       res.render("points/addPointer", {
//         sessiondata: req.session.data,
//         data: getPointToDb,
//       });
//     } catch (error) {
//       // next(error);
//       req.flash("error", "Something went wrong please try again");
//       res.redirect("/showdashboard");
//     }
//   }
//   async addPointData(req, res, next) {
//     try {
//       const updatepoint = await pointServices.updatePoint(req);
//       if (updatepoint.status == true) {
//         req.flash("success", updatepoint.message);
//         res.redirect("/point");
//       } else {
//         req.flash("error", updatepoint.message);
//         res.redirect("/point");
//       }
//     } catch (error) {
//       next(error);
//     }
//   }


  async solution_page(req, res, next) {
    try {
    //   const category = await solutionService.blogs_page(req);
      res.render("solutions/addSolutions", {
        sessiondata: req.session.data,
        // category
      });
    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addSolutionData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const updatepoint = await solutionService.add_solution_data(req);
      if (updatepoint.status == true) {
        req.flash("success", updatepoint.message);
        res.redirect("/view-solution-page");
      } else {
        req.flash("error", updatepoint.message);
        res.redirect("/blog");
      }
    } catch (error) {
      next(error);
    }
  }


  async viewSolution_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("solutions/viewSolutions", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }


  async viewSolution_page_data(req, res, next) {
    try {
      // -------------
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};

      solutionModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        solutionModel.find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            if (err);
            let newcount = 1;
            rows1.forEach(async (doc) => {
            //   console.log("doc....iiiiiiiiiiiiiiiiiiiiii....nnnnnnn....",doc);
              data.push({
                newcount: `${newcount}`,
                solutionCategory: doc.solutionCategory,
                title: doc.title,
                link: doc.link,
                image: `${doc.image
                  ? `<img src="/${doc.image}" class="w-80px h-80px rounded-full shadow border border-primary">`
                  : ""
                  }`,
                  subCategory: doc.subCategory,
                Action: `<a class="btn btn-sm text-uppercase mr-2 btn-primary w-35px h-35px" title="Edit" href="/editSolution?Id=${doc._id}"> <i class="fas fa-pencil" aria-hidden="true"></i></a>
                                <a class="btn btn-sm text-uppercase mr-2 btn-danger w-35px h-35px" onclick="delete_sweet_alert('/deleteSolution?Id=${doc._id}', 'Are you sure you want to delete this data?')" title="Delete"><i class="fal fa-trash-alt"></i></a>`,
              });
              newcount++;
              count++;
            });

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


  async edit_solution(req, res, next) {
    try {
    //   console.log(req.query)
      const data = await solutionService.edit_solution(req);
      if (data) {
        res.render("solutions/editSolutions", {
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

  async edit_solution_data(req, res, next) {
    try {
    //   console.log(req.query)
      const data = await solutionService.edit_solution_data(req);
      if (data.status == true) {
        res.redirect("/view-solution-page")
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
  async delete_solution_data(req, res, next) {
    try {
    //   console.log("query",req.query)
      const data = await solutionService.delete_solution_data(req);
    //   console.log("data Status",data.status)
      if (data.status == true) {
        res.redirect("/view-solution-page")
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
module.exports = new solutionController();
