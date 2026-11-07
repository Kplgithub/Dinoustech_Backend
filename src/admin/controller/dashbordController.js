const mongoose = require("mongoose");
const dashboardService = require("../services/dashbordService");
const Redis = require('../../utils/redis');
const careerModel = require("../../models/careerModel")
const formModel = require("../../models/formModel");
const leaveModel = require("../../models/leaveModel");
const coldEmailModel = require("../../models/coldEmailModel");

const REPLY_STATUSES = ["Replied", "Meeting Booked"];
const NEW_REPLY_DAYS = 7;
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
      // Cold email replies: only for the super admin (same as Cold Email Manager)
      let emailReplies = null;
      if (String(req.session.data?.role) === "0") {
        const since = new Date(Date.now() - NEW_REPLY_DAYS * 24 * 60 * 60 * 1000);
        const [latest, total, newCount, meetings] = await Promise.all([
          coldEmailModel.find({ status: { $in: REPLY_STATUSES } })
            .sort({ lastTouch: -1, updatedAt: -1 })
            .limit(10)
            .select("company contactName email status lastReply lastTouch gmailLink segment")
            .lean(),
          coldEmailModel.countDocuments({ status: { $in: REPLY_STATUSES } }),
          coldEmailModel.countDocuments({ status: { $in: REPLY_STATUSES }, lastTouch: { $gte: since } }),
          coldEmailModel.countDocuments({ status: "Meeting Booked" }),
        ]);
        emailReplies = { latest, total, newCount, meetings, since };
      }
      res.render("dashboard", {
        sessiondata: req.session.data,
        userdata: req.session.data.permissions,
        data :{
          career : careerData,
          form : formData,
          leave : leaveData
        },
        emailReplies
      });
    } catch (error) {
      next(error);
    }
  }

}
module.exports = new dashboardController();
