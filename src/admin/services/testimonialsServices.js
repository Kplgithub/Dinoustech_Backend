const testimonialsModel = require("../../models/testimonialsModel");
const Redis = require('../../utils/redis');

class testimonialsServices {
    constructor() {
        return {
            add_testimonials_data: this.add_testimonials_data.bind(this),
            edit_testimonials: this.edit_testimonials.bind(this),
            edit_testimonial_data: this.edit_testimonial_data.bind(this),
            delete_testimonials_data: this.delete_testimonials_data.bind(this),
        }
    }
    async add_testimonials_data(req) {
        try {
            if (req.fileValidationError) {
                return {
                    status: false,
                    message: req.fileValidationError
                }

            } else {
                let dataObj = req.body;
                // console.log(req.body,"BODDYDYDYDYDYDYD")
                if (dataObj) {
                    if (req.file) {
                        dataObj.image = `${process.env.BASE_URL}${req.body?.typename}/${req.file?.filename}`;
                    }
                    let blog = await testimonialsModel.create({
                        author: dataObj.author,
                        authorPost: dataObj.authorPost,
                        image: dataObj.image,
                        // review: dataObj.review,
                        title: dataObj.title,
                        description: dataObj.description,
                        showInPopup: dataObj.showInPopup === "true",

                    })
                    // let keyname = `testimonials`
                    // await Redis.deletedata(keyname)
                    return {
                        status: true,
                        message: "Testimonials created successfully",
                        data: blog,
                    }
                };
            }
        } catch (error) {
            console.log(error)
            throw error;
        }
    }
    async edit_testimonials(req) {
        try {
            let id = req.query.Id;
            let data = await testimonialsModel.findById(id)
            if (data) {
                return {
                    data: data,
                };
            }
            if (!data) {
                return false
            }
        } catch (error) {
            throw error;
        }
    }
    async edit_testimonial_data(req) {
        try {
            let id = req.query.Id;
            if (req.file) {
                req.body.image = `${process.env.BASE_URL}/${req.body?.typename}/${req.file?.filename}`;
            }
            let data = await testimonialsModel.updateOne({ _id: id }, {
                $set: {
                    author: req.body.author,
                    authorPost: req.body.authorPost,
                    title: req.body.title,
                    description: req.body.description,
                    image: req.body.image,
                    review: req.body.review,
                    showInPopup: req.body.showInPopup === "true",
                },
                new: true
            })
            if (data.modifiedCount == 1) {
                // let keyname = `testimonials`
                // await Redis.deletedata(keyname)
                return {
                    status: true,
                };
            }
            if (!data) {
                return {
                    status: false,
                    message: "Testimonial not found",
                }
            }
        } catch (error) {
            throw error;
        }
    }
    async delete_testimonials_data(req) {
        try {
            let id = req.query.Id;
            let data = await testimonialsModel.deleteOne({ _id: id })
            if (data.deletedCount == 1) {
                // let keyname = `testimonials`
                // await Redis.deletedata(keyname)
                return {
                    status: true,
                };
            }
            if (!data) {
                return {
                    status: false,
                    message: "Blog not found",
                }
            }
        } catch (error) {
            throw error;
        }
    }
}
module.exports = new testimonialsServices();