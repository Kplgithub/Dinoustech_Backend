const servicesModel = require("../../models/serviceModel")
const solutionModel = require("../../models/solutionModel")
const IndustriesModel = require("../../models/industriesModel")
const blogModel = require("../../models/blogModel")
const testimonialModel = require("../../models/testimonialsModel")
const mongoose = require("mongoose");
const { flushAll } = require("../../utils/redis")

class pageController {
    constructor() {
        return {
            blog_page: this.blog_page.bind(this),
            blogDataTable: this.blogDataTable.bind(this),
            testimonialData_table: this.testimonialData_table.bind(this),
            updateBlogs: this.updateBlogs.bind(this),
            updateTestimonials: this.updateTestimonials.bind(this),
        }
    }

    async blog_page(req, res, next) {
        try {
            let data = []
            res.locals.message = req.flash();
            if (req.query?.category) {
                if (req.query?.category == 'Services') {
                    data = await servicesModel.find({}, {
                        _id: 1,
                        name: 1,
                        path: 1,
                    }).sort({ createdAt: -1 }).lean();
                }
                if (req.query?.category == 'Solutions') {
                    data = await solutionModel.aggregate([{
                        $sort: {
                            createdAt: -1
                        }
                    },
                    {
                        $project: {
                            _id: 1,
                            name: "$title",
                            path: "$link"
                        }
                    }]);
                }
                if (req.query?.category == 'Industries') {
                    data = await IndustriesModel.aggregate([{
                        $sort: {
                            createdAt: -1
                        }
                    },
                    {
                        $project: {
                            _id: 1,
                            name: "$title",
                            path: "$link"
                        }
                    }]);
                }

            }
            res.render("pageManager/blog", {
                sessiondata: req.session.data,
                matchid: "",
                matches: "",
                matches1: "",
                category: req.query?.category,
                data,
                pageId: req.query?.pageId,
            });
        } catch (error) {
            //  next(error);
            req.flash("error", "Something went wrong please try again");
            res.redirect("/showdashboard");
        }
    }


    async blogDataTable(req, res, next) {
        try {
            let limit = req.query.length;
            let start = req.query.start;
            let fantasy_type = req.query?.fantasy_type;
            if (!(req.query?.category && req.query?.pageId)) {
                return res.send({ data: [] })
            }
            let condition = []

            function pushCondition(value) {
                condition.push({
                    $lookup: {
                        from: value,
                        let: { blogId: "$_id" },
                        pipeline: [
                            { $match: { _id: mongoose.Types.ObjectId(req.query?.pageId) } },
                            {
                                $project: {
                                    isAssociated: {
                                        $in: [
                                            "$$blogId",
                                            { $ifNull: ["$blogs", []] } // fallback to empty array
                                        ]
                                    }
                                }
                            }
                        ],
                        as: "association"
                    }
                })
            }


            if (req.query?.category == 'Services') {
                pushCondition("services")
            }
            if (req.query?.category == 'Solutions') {
                pushCondition("solutions")
            }
            if (req.query?.category == 'Industries') {
                pushCondition("industries")
            }


            condition.push({
                $addFields: {
                    isAssociated: {
                        $cond: [
                            { $gt: [{ $size: "$association" }, 0] },
                            { $arrayElemAt: ["$association.isAssociated", 0] },
                            false
                        ]
                    }
                }
            },
                {
                    $project: {
                        title: 1,
                        category: 1,
                        author: 1,
                        date: 1,
                        isAssociated: 1,
                    }
                }, {
                $sort: {
                    date: -1
                }
            })

            blogModel.countDocuments(condition).exec((err, rows) => {
                let totalFiltered = rows;
                let data = [];
                let count = 1;
                let team1 = [];
                blogModel.aggregate(condition).exec((err, rows1) => {
                    // console.log("rows1", rows1)


                    rows1.forEach(async doc => {
                        data.push({
                            count: count,
                            title: doc.title,
                            category: doc.category,
                            author: doc.author,
                            date: doc.date,
                            action: `<div class="form-check mb-3">
                            <input class="form-check-input" type="checkbox" value="${doc._id}" id="blogs" name="blogs[]" onclick="return team1MaxChecked()" ${doc.isAssociated === true ? 'checked' : ' '} >
                            <label class="form-check-label" for="blogs"></label>
                            </div>`
                            // <input type="hidden" id="team1_all" value="${doc._id}" name="blogs[]">
                        })
                        count++
                    })
                    if (count > rows1.length) {
                        let json_data = JSON.stringify({ data })
                        res.send(json_data);
                    }
                })
            })

        } catch (error) {
            console.log(error, "<-----error")
            req.flash('error', 'something is wrong please try again later');
            res.redirect("/blog-manager");
        }
    }



    async testimonialData_table(req, res, next) {
        try {
            if (!(req.query?.category && req.query?.pageId)) {
                return res.send({ data: [] })
            }
            let limit = req.query.length;
            let start = req.query.start;
            let fantasy_type = req.query?.fantasy_type;
            let condition = []


            function pushCondition(value) {
                condition.push({
                    $lookup: {
                        from: "services",
                        let: { testiId: "$_id" },
                        pipeline: [
                            { $match: { _id: mongoose.Types.ObjectId(req.query?.pageId) } },
                            {
                                $project: {
                                    isAssociated: {
                                        $in: [
                                            "$$testiId",
                                            { $ifNull: ["$testimonials", []] } // fallback to empty array
                                        ]
                                    }
                                }
                            }
                        ],
                        as: "association"
                    }
                })
            }


            if (req.query?.category == 'Services') {
                pushCondition("services")
            }
            if (req.query?.category == 'Solutions') {
                pushCondition("solutions")
            }
            if (req.query?.category == 'Industries') {
                pushCondition("industries")
            }




            condition.push({
                $addFields: {
                    isAssociated: {
                        $cond: [
                            { $gt: [{ $size: "$association" }, 0] },
                            { $arrayElemAt: ["$association.isAssociated", 0] },
                            false
                        ]
                    }
                }
            },
                {
                    $project: {
                        title: 1,
                        category: 1,
                        author: 1,
                        date: 1,
                        isAssociated: 1,
                    }
                }, {
                $sort: {
                    date: -1
                }
            })

            testimonialModel.countDocuments(condition).exec((err, rows) => {
                let totalFiltered = rows;
                let data = [];
                let count = 1;
                let team1 = [];
                testimonialModel.aggregate(condition).exec((err, rows1) => {
                    // console.log("rows1", rows1)


                    rows1.forEach(async doc => {
                        data.push({
                            count: count,
                            author: doc.author,
                            authorPost: doc.authorPost,
                            title: doc.title,
                            action: `<div class="form-check mb-3">
                            <input class="form-check-input" type="checkbox" value="${doc._id}" id="testimonial" name="testimonial[]" onclick="return team2MaxChecked()" ${doc.isAssociated === true ? 'checked' : ' '}>
                            <label class="form-check-label" for="blogs"></label>
                            </div>`
                            // <input type="hidden" id="team1_all" value="${doc._id}" name="blogs[]">
                        })
                        count++
                    })
                    if (count > rows1.length) {
                        let json_data = JSON.stringify({ data })
                        res.send(json_data);
                    }
                })
            })

        } catch (error) {
            console.log(error, "<-----error")
            req.flash('error', 'something is wrong please try again later');
            res.redirect("/blog-manager");
        }
    }



    async updateBlogs(req, res, next) {
        try {
            let data = []
            if (req.query?.category) {
                if (req.query?.category == 'Services') {
                    data = await servicesModel.findOneAndUpdate({
                        _id: req.query?.pageId
                    }, {
                        blogs: req.body?.blogs
                    })

                }
                if (req.query?.category == 'Solutions') {
                    data = await solutionModel.findOneAndUpdate({
                        _id: req.query?.pageId
                    }, {
                        blogs: req.body?.blogs
                    });
                }
                if (req.query?.category == 'Industries') {
                    data = await IndustriesModel.findOneAndUpdate({
                        _id: req.query?.pageId
                    }, {
                        blogs: req.body?.blogs
                    })
                }
            }
            await flushAll()
            if (data) {
                req.flash("success", "Blogs updated successfully");
            } else {
                req.flash("error", "Something went wrong please try again");
            }
            return res.redirect("/blog-manager?category=" + req.query?.category + "&pageId=" + req.query?.pageId);
        } catch (error) {
            console.log(error);
            req.flash("error", "Something went wrong please try again");
            return res.redirect("/blog-manager");
        }
    }


    async updateTestimonials(req, res, next) {
        try {
            let data = []
            if (req.query?.category) {
                if (req.query?.category == 'Services') {
                    data = await servicesModel.findOneAndUpdate({
                        _id: req.query?.pageId
                    }, {
                        testimonials: req.body?.testimonial
                    })

                }
                if (req.query?.category == 'Solutions') {
                    data = await solutionModel.findOneAndUpdate({
                        _id: req.query?.pageId
                    }, {
                        testimonials: req.body?.testimonial
                    });
                }
                if (req.query?.category == 'Industries') {
                    data = await IndustriesModel.findOneAndUpdate({
                        _id: req.query?.pageId
                    }, {
                        testimonials: req.body?.testimonial
                    })
                }
            }
            await flushAll()
            if (data) {
                req.flash("success", "Testimonials updated successfully");
            } else {
                req.flash("error", "Something went wrong please try again");
            }
            return res.redirect("/blog-manager?category=" + req.query?.category + "&pageId=" + req.query?.pageId);
        } catch (error) {
            console.log(error);
            req.flash("error", "Something went wrong please try again");
            return res.redirect("/blog-manager");
        }
    }

}


module.exports = new pageController();