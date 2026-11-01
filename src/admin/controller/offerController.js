const portfolioServices = require("../services/portfolioService");
const portfolioModel = require("../../models/portfolioModel");
const portfolioCategoryModel = require("../../models/portfolioCategoryModel");
const moment = require("moment");
const mongoose = require("mongoose");
const config = require("../../config/const_credential");
const TechnologyModel = require("../../models/TechnologyModel");
const Redis = require('../../utils/redis');
class offerController {
  constructor() {
    return {
      addportfolio: this.addportfolio.bind(this),
      addportfolioData: this.addportfolioData.bind(this),
      viewAllportfolio: this.viewAllportfolio.bind(this),
      viewAllportfolioDataTable: this.viewAllportfolioDataTable.bind(this),
      editportfolio_page: this.editportfolio_page.bind(this),
      editOfferData: this.editOfferData.bind(this),
      deleteportfolio: this.deleteportfolio.bind(this),
    };
  }
  async addportfolio(req, res, next) {
    try {
      // Get technologies
      let techno = await TechnologyModel.aggregate([
        {
          "$group": {
            "_id": "$categorys",
            "technologies": {
              "$push": {
                "technologyName": "$technologyName",
                "technologyLogo": "$technologyLogo",
                "createdAt": "$createdAt",
                "updatedAt": "$updatedAt"
              }
            }
          }
        }
      ])
      
      // Get active portfolio categories
      let categories = await portfolioCategoryModel.find({ status: 'active' }).sort({ name: 1 });
      
      res.locals.message = req.flash();
      res.render("offers/addOffer", {
        sessiondata: req.session.data,
        msg: undefined,
        techno,
        categories,
      });

    } catch(error) {
      console.log(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addportfolioData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const addOfferData = await portfolioServices.addportfolioData(req);
      console.log("addOfferData////////////////////......",addOfferData)
      if (addOfferData.status == true) {
        req.flash("success", addOfferData.message);
        res.redirect("/view-all-portfolio");
      } else {
        // req.flash("error",addOfferData.message);
        res.render("offers/addOffer", {
          sessiondata: req.session.data,
          msg: addOfferData.message,
        });
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/add-portfolio");
    }
  }
  async viewAllportfolio(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("offers/viewAllOffer", { sessiondata: req.session.data });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async viewAllportfolioDataTable(req, res, next) {
    try {
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};

      portfolioModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        portfolioModel
          .find(conditions)
          .populate('category', 'name')
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            // console.log('--------rows1-------------', rows1);
            if (err) console.log(err);

            rows1.forEach((index) => {
              console.log(index,"view all documents")
              data.push({
                count: count,
                title: index.title, 
                description: index.description,
                domain: index.domain,
                technology: index.technology,
                category: index.category ? index.category.name : 'No Category',
                image: index.image ? `<img src="/portfolio/${index.image}" style="width:50px;height:50px;object-fit:cover;" />` : 'No Image',
                workInsights: index.showInWorkInsights ? `<span class="badge badge-success">Yes (Order ${index.workInsightsOrder || 0})</span>` : `<span class="badge badge-light">No</span>`,
                action: ` <a href="/editportfolio?offerId=${index._id}" class="btn btn-sm btn-primary w-35px h-35px text-uppercase"><i class ='fas fa-pencil'></i></a>
                            <a  onclick="delete_sweet_alert('/deleteportfolio?offerId=${index._id}', 'Are you sure you want to delete this data?')" class="btn btn-sm btn-danger w-35px h-35px text-uppercase"><i class='fas fa-trash-alt'></i></a></div>`,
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
    } catch (error) {}
  }
  async editportfolio_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      const editportfolio = await portfolioServices.editportfolio_page(req);
      
      // Get active portfolio categories
      let categories = await portfolioCategoryModel.find({ status: 'active' }).sort({ name: 1 });

      if (editportfolio) {
        res.render("offers/editOffer", {
          sessiondata: req.session.data,
          data: editportfolio[0],
          categories,
          msg: undefined,
        });
      }
    } catch (error) {
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-portfolio");
    }
  }
  async editOfferData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const editOfferData = await portfolioServices.editportfolioData(req);
      if (editOfferData.status == true) {
        req.flash("success", editOfferData.message);
        res.redirect("/view-all-portfolio");
      } else {
        req.flash("error", editOfferData.message);
        res.redirect(`/editportfolio?offerId=${req.body.offerId}`);
        // res.render('offers/editOffer', { sessiondata: req.session.data, data: editOfferData.data, msg: editOfferData.message });
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-portfolio");
    }
  }
  async deleteportfolio(req, res, next) {
    try {
      const deleteportfolio = await portfolioServices.deleteportfolio(req);
      if (deleteportfolio.status == true) {
        req.flash("success", deleteportfolio.message);
        res.redirect("/view-all-portfolio");
      } else {
        req.flash("error", deleteportfolio.message);
        res.redirect("/view-all-portfolio");
      }
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/view-all-portfolio");
    }
  }
}

module.exports = new offerController();
