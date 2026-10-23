const testimonialsModel = require('../../models/testimonialsModel')
const Redis = require('../../utils/redis');

class testimonialsController {
  constructor() {
    return {
      testimonials: this.testimonials.bind(this),

    };
  }
  async testimonials(req, res, next) {
    try {
      let keyname = `testimonials`
      let data = await Redis.getkeydata(keyname);
      // let getseries;
      if (!data) {
        data = await testimonialsModel.find({})
        if (data.length > 0) {
          let redisdata =await Redis.setkeydata(keyname, data, 60 * 60 * 4);
        }
      }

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
      if (res) {
        next(error);
      }
      else {
        return {
          status: false,
          success: false,
          message: error.message,
        }
      }
      console.log("error", error);
    }
  }
}
module.exports = new testimonialsController();