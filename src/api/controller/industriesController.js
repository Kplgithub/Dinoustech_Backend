const industriesModel = require("../../models/industriesModel");
const blogs = require("../../models/blogModel");
const solutionModel = require("../../models/solutionModel");
const Redis = require('../../utils/redis');
const servicesDetailsController = require('../../admin/controller/servicesDetailsController');
const portfolioServices = require('../services/portfolioServices');
const testimonialsController = require('../controller/testimonialsController');

class industriesController {
  constructor() {
    return {
      industry: this.industry.bind(this),
      blogs: this.blogs.bind(this),
      user_blogs: this.user_blogs.bind(this),
      solution: this.solution.bind(this),
    };
  }


  async industry(req, res, next) {
    try {
      let keyname = `industry`
      let data = await Redis.getkeydata(keyname);
      // let getseries;
      if (!data) {
        data = await industriesModel.find({})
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
        next();
      } else {
        return {
          status: false,
          success: false,
          message: error.message,
        }
      }
      console.log("error", error);
    }
  }

  async solution(req, res, next) {
    try {
      let keyname = `solution`
      let data = await Redis.getkeydata(keyname);
      // let getseries;
      if (!data) {
        data = await solutionModel.find({})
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
      console.log("error", error);
      if (res) {
        next();
      } else {
        return {
          status: false,
          success: false,
          message: error.message,
        }
      }
    }
  }

  async blogs(req, res, next) {
    try {

      let keyname = `blogs`
      let data = await Redis.getkeydata(keyname);
      // let getseries;
      // Get system's local timezone (where server is running)
      let systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      let todayLocal = new Date().toLocaleString("en-GB", { timeZone: systemTimeZone });
      let [day, month, year] = todayLocal.split(",")[0].split("/");
      let todayStr = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
 
      if (!data) {
        data = await blogs.find({
          status: "checked",
          date: { $lte: todayStr }
        }, {
          additionalData: 0,
          meta: 0,
        })
        .sort({ createdAt: -1 })
        .limit(3); // Only get the latest blog

        if (data.length > 0) {
          let redisdata = await Redis.setkeydata(keyname, data, 60 * 60 * 4);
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
      console.log("error", error);
      if (res) {
        next();
      } else {
        return {
          status: false,
          success: false,
          message: error.message,
        }
      }
    }
  }

  
  async recenetBlogs(req, res, next) {
    try {

      let keyname = `blogs`
      let data = await Redis.getkeydata(keyname);
      // let getseries;
      // Get system's local timezone (where server is running)
      let systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      let todayLocal = new Date().toLocaleString("en-GB", { timeZone: systemTimeZone });
      let [day, month, year] = todayLocal.split(",")[0].split("/");
      let todayStr = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
 
      if (!data) {
        data = await blogs.find({
          status: "checked",
          date: { $lte: todayStr }
        }, {
          additionalData: 0,
          meta: 0,
        })
        .sort({ createdAt: -1 })

        if (data.length > 0) {
          let redisdata = await Redis.setkeydata(keyname, data, 60 * 60 * 4);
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
      console.log("error", error);
      if (res) {
        next();
      } else {
        return {
          status: false,
          success: false,
          message: error.message,
        }
      }
    }
  }


  async user_blogs(req, res, next) {
    try {
      const services = await servicesDetailsController.services();
      const portfolio = await portfolioServices.portfolio();
      const industry = await this.industry();
      const testimonials = await testimonialsController.testimonials();
      const solution = await this.solution(); 
      const recenetBlogs = await this.recenetBlogs(); 
      const blogId = req.params.name;
      let keyname = `blogs-${blogId}`
      let data = await Redis.getkeydata(keyname);
      const recent_added = await blogs.find({
        pageTitle: 1,
        title: 1,
      })
      // let data 
      // let getseries;
      if (!data) {
        data = await blogs.findOne({ pageTitle: blogId })


        if (data) {
          let redisdata = Redis.setkeydata(keyname, data, 60 * 60 * 4);
        }
      }
      if (!data) {
        return res.redirect("/page-not-found")
      }
      return res.render("blogs", {
        data,
        recent_added,
        services, portfolio, industry, testimonials, solution, blog:recenetBlogs.data
      })
    } catch (error) {
      next();
      console.log("error", error);
    }
  }
}
module.exports = new industriesController();