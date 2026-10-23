const testimonialsModel = require('../../models/testimonialsModel');
const testimonialsServices = require('../services/testimonialsServices')
const Redis = require('../../utils/redis');
class testimonialsController {
  constructor() {
    return {
    testimonials_page: this.testimonials_page.bind(this),
    addTestimonialsData: this.addTestimonialsData.bind(this),
    viewTestimonials_page: this.viewTestimonials_page.bind(this),
    viewTestimonials_page_data: this.viewTestimonials_page_data.bind(this),
    edit_testimonials: this.edit_testimonials.bind(this),
    edit_testimonials_data: this.edit_testimonials_data.bind(this),
    delete_testimonials_data: this.delete_testimonials_data.bind(this),
    testimonial_popup_change: this.testimonial_popup_change.bind(this),
   
    };
  }



  async testimonials_page(req, res, next) {
    try {
      res.render("testimonials/addTestimonials", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }
  async addTestimonialsData(req, res, next) {
    try {
      res.locals.message = req.flash();
      const updatepoint = await testimonialsServices.add_testimonials_data(req);
      console.log(updatepoint, "updatepoint");
      if (updatepoint.status == true) {
        req.flash("success", updatepoint.message);
        res.redirect("/view-testimonials-page");
      } else {
        req.flash("error", updatepoint.message);
        res.redirect("/testimonials");
      }
    } catch (error) {
      console.log(error)
      next(error);
    }
  }


  async viewTestimonials_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      res.render("testimonials/viewTestimonials", {
        sessiondata: req.session.data,
      });
    } catch (error) {
      //  next(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }


  async viewTestimonials_page_data(req, res, next) {
    try {
      // console.log("hitttttttttttttttttttttttttttttttt")
      let limit1 = req.query.length;
      let start = req.query.start;
      let sortObject = {},
        dir,
        join;
      let conditions = {};

      testimonialsModel.countDocuments(conditions).exec((err, rows) => {
        // console.log("rows....................",rows)
        let totalFiltered = rows;
        let data = [];
        let count = 1;
        testimonialsModel.find(conditions)
          .skip(Number(start) ? Number(start) : "")
          .limit(Number(limit1) ? Number(limit1) : "")
          .exec((err, rows1) => {
            if (err);
            let newcount = 1;
            // console.log(rows1,"rajjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjjj")
            rows1.forEach(async (doc) => {
              // console.log("doc....iiiiiiiiiiiiiiiiiiiiii....nnnnnnn....",doc);
              data.push({
                newcount: `${newcount}`,
                author: doc.author,
                authorPost: doc.authorPost,
                image: `${doc.image
                  ? `<img src="${doc.image}" class="w-80px h-80px rounded-full shadow border border-primary">`
                  : ""
                  }`,
                // review: doc.review,
                title: doc.title,
                description: doc.description,
                showInPopup: doc.showInPopup === true,
                id: doc._id,
                Action: `<a class="btn btn-sm text-uppercase mr-2 btn-primary w-35px h-35px" title="Edit" href="/editTestimonials?Id=${doc._id}"> <i class="fas fa-pencil" aria-hidden="true"></i></a>
                                <a class="btn btn-sm text-uppercase mr-2 btn-danger w-35px h-35px" onclick="delete_sweet_alert('/deleteTestimonials?Id=${doc._id}', 'Are you sure you want to delete this data?')" title="Delete"><i class="fal fa-trash-alt"></i></a>`,
              });
              newcount++;
              count++;
            });

            // console.log("Count",count,rows1.length)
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


  async edit_testimonials(req, res, next) {
    try {
    //   console.log(req.query)
      const data = await testimonialsServices.edit_testimonials(req);
      if (data) {
        res.render("testimonials/editTestimonials", {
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

  async edit_testimonials_data(req, res, next) {
    try {
    //   console.log(req.query)
      const data = await testimonialsServices.edit_testimonial_data(req);
      if (data.status == true) {
        res.redirect("/view-testimonials-page")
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
  async delete_testimonials_data(req, res, next) {
    try {
      const data = await testimonialsServices.delete_testimonials_data(req);
      if (data.status == true) {
        res.redirect("/view-testimonials-page")
      } else {
        req.flash("error", "Something went wrong please try again");
        res.redirect("/showdashboard");
      }
    } catch (error) {
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }

  async testimonial_popup_change(req, res, next) {
    try {
      const { id, showInPopup } = req.body;
      const data = await testimonialsModel.updateOne(
        { _id: id },
        { $set: { showInPopup: showInPopup === true || showInPopup === "true" } }
      );
      if (data.matchedCount == 1) {
        res.json({ status: true, message: "Popup setting updated" });
      } else {
        res.status(404).json({ status: false, message: "Testimonial not found" });
      }
    } catch (error) {
      console.log(error);
      res.status(500).json({ status: false, message: "Something went wrong please try again" });
    }
  }
}
module.exports = new testimonialsController();
