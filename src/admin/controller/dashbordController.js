const mongoose = require("mongoose");
const dashboardService = require("../services/dashbordService");
const Redis = require('../../utils/redis');
const careerModel = require("../../models/careerModel")
const formModel = require("../../models/formModel");
const leaveModel = require("../../models/leaveModel");
class dashboardController {
  constructor() {
    return {
      showdashboard: this.showdashboard.bind(this),
    };
  }
  async showdashboard(req, res, next) {
    try {
      res.locals.message = req.flash();
      const careerData = await careerModel.countDocuments()
      const formData = await formModel.countDocuments({ movedToCareer: { $ne: true } })
      const leaveData = await leaveModel.countDocuments({status : "pending"})
      res.render("dashboard", {
        sessiondata: req.session.data,
        userdata: req.session.data.permissions,
        data :{
          career : careerData,
          form : formData,
          leave : leaveData
        }
      });
    } catch (error) {
      next(error);
    }
  }

}
module.exports = new dashboardController();
