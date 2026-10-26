const blogService = require("../services/blogService");
const mongoose = require("mongoose");
const blogModel = require("../../models/blogModel");
const constent = require("../../config/const_credential")
const Redis = require('../../utils/redis');

// Short plain-text preview of a blog's HTML description for the admin list
function descriptionExcerpt(html, maxLength = 120) {
  const text = String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  const short = text.length > maxLength ? text.slice(0, maxLength).trim() + "..." : text;
  return short.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
class pointController {
  constructor() {
    return {
      point_page: this.point_page.bind(this),
      addPointData: this.addPointData.bind(this),
      addBlogData: this.addBlogData.bind(this),
      blog_page: this.blog_page.bind(this),
      viewBlog_page: this.viewBlog_page.bind(this),
      viewBlog_page_data: this.viewBlog_page_data.bind(this),
      edit_blog: this.edit_blog.bind(this),
      edit_blog_data: this.edit_blog_data.bind(this),
      delete_blog_data: this.delete_blog_data.bind(this),
      blog_Status_Change: this.blog_Status_Change.bind(this),
    };
  }
  async point_page(req, res, next) {
    try {
      const getPointToDb = await blogService.edit_blog(req);
      // console.log("getPointToDb.......",getPointToDb)
      res.render("points/addPointer", {
        sessiondata: req.session.data,
        data: getPointToDb,
      });
    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addPointData(req, res, next) {
    try {
      const updatepoint = await blogService.updatePoint(req);
      if (updatepoint.status == true) {
        req.flash("success", updatepoint.message);
        res.redirect("/point");
      } else {
        req.flash("error", updatepoint.message);
        res.redirect("/point");
      }
    } catch (error) {
      next(error);
    }
  }


  async blog_page(req, res, next) {
    try {
      const category = await blogService.blogs_page(req);
      res.render("blogs/addBlog", {
        sessiondata: req.session.data,
        category
      });
    } catch (error) {
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addBlogData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const updatepoint = await blogService.add_blog_data(req);
      if (updatepoint.status == true) {
        req.flash("success", updatepoint.message);
        res.redirect("/view-blog-page");
      } else {
        req.flash("error", updatepoint.message);
        res.redirect("/blog");
      }
    } catch (error) {
      console.log(error)
      req.flash("error", "Something went wrong please try again");
      res.redirect("/blog");
    }
  }


  async viewBlog_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("blogs/viewBlog", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }


  async viewBlog_page_data(req, res, next) {
    try {
      // -------------
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};

      blogModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        blogModel.find(conditions)
          .sort({ _id: -1 })
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            if (err) console.log(err);
            let newcount = 1;
            rows1.forEach(async (doc) => {
              // console.log("doc....iiiiiiiiiiiiiiiiiiiiii....nnnnnnn....",doc);
              data.push({
                newcount: `${newcount}`,
                status: doc.status,
                title: doc.title,
                description: descriptionExcerpt(doc.description),
                image: `${doc.image
                  ? `<img src="/${doc.image}" class="w-80px h-80px rounded-10 shadow border border-primary">`
                  : ""
                  }`,
                category: doc.category,
                author: doc.author,
                date: doc.date,
                Action: `<a class="btn btn-sm text-uppercase mr-2 btn-primary w-35px h-35px" title="Edit" href="/editBlog?Id=${doc._id}"> <i class="fas fa-pencil" aria-hidden="true"></i></a>
                                <a class="btn btn-sm text-uppercase mr-2 btn-danger w-35px h-35px" onclick="delete_sweet_alert('/deleteBlog?Id=${doc._id}', 'Are you sure you want to delete this data?')" title="Delete"><i class="fal fa-trash-alt"></i></a>`,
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


  async edit_blog(req, res, next) {
    try {
      console.log(req.query)
      const data = await blogService.edit_blog(req);
      if (data) {
        res.render("blogs/editBlog", {
          sessiondata: req.session.data,
          data: data.data,
          category: data.category,
        })
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
      console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }

  async edit_blog_data(req, res, next) {
    try { 
      const data = await blogService.edit_blog_data(req);
      if (data.status == true) {
        res.redirect("/view-blog-page")
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
      console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async delete_blog_data(req, res, next) {
    try {
      console.log(req.query)
      const data = await blogService.delete_blog_data(req);
      if (data.status == true) {
        res.redirect("/view-blog-page")
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
      console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async blog_Status_Change(req, res, next) {
    try { 
      const data = await blogService.blog_Status_Change(req);
      if (data.status == true) {
        req.flash("success", data.message);
        res.redirect("/view-blog-page")
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
      console.log(error)
      // next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
}
module.exports = new pointController();
