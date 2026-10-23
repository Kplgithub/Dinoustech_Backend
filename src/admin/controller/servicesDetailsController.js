const mongoose = require("mongoose");
const moment = require("moment");
const servicesModel = require("../../models/serviceModel")
const Redis = require('../../utils/redis');


class seriesDetailsController {
  constructor() {
    return {
      services: this.services.bind(this),
    };
  }


  async services(req, res, next) {
    try {
      // redis
      let keyname = `SeriesData`
      let data = await Redis.getkeydata(keyname);
      // let getseries;
      if (!data) {
        data = await servicesModel.aggregate([
          {
            $match: {
              type: "services"
            },
          },

          {
            $lookup: {
              from: "services",
              localField: "_id",
              foreignField: "serviceId",
              as: "subService",
            },
          },

        ])
        if (data.length > 0) {
          data = await Redis.setkeydata(keyname, data, 60 * 60 * 4);
        }
      }

      // redis end

      if (res) {
        res.json({
          status: true,
          success: true,
          data
        })
      } else {
        return {
          status: true,
          success: true,
          data
        }
      }
    } catch (error) {
      console.log("error", error);
      if (res) {
        next(error);
      } else {
        return {
          status: false,
          success: false,
          message: error.message
        }
      }
      console.log("error", error);
    }
  }
}
module.exports = new seriesDetailsController();
