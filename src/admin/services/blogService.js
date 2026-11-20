const res = require('express/lib/response');
const mongoose = require('mongoose');
const randomstring = require("randomstring");

const adminModel = require("../../models/adminModel");
const blogModel = require("../../models/blogModel")
const CategoryModel = require("../../models/categorymodel");
const Redis = require('../../utils/redis');
const IndexNow = require('../../utils/indexNow');

// Coerce various HTML form checkbox representations to boolean
function toBoolean(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') {
        const v = value.trim().toLowerCase();
        return v === 'true' || v === 'on' || v === '1';
    }
    if (typeof value === 'number') return value === 1;
    return !!value;
}

function parseFaqsFromBody(body) {
    if (!body) return [];

    if (Array.isArray(body.faqs)) {
        return body.faqs
            .map((item) => ({
                question: String(item?.question || '').trim(),
                answer: String(item?.answer || '').trim(),
            }))
            .filter((item) => item.question && item.answer);
    }

    if (body.faqs && typeof body.faqs === 'object') {
        return Object.values(body.faqs)
            .map((item) => ({
                question: String(item?.question || '').trim(),
                answer: String(item?.answer || '').trim(),
            }))
            .filter((item) => item.question && item.answer);
    }

    const faqsMap = {};
    const faqRegex = /^faqs\[(\d+)\]\[(question|answer)\]$/i;

    for (const key of Object.keys(body)) {
        const match = key.match(faqRegex);
        if (match) {
            const index = match[1];
            const field = match[2].toLowerCase();
            if (!faqsMap[index]) {
                faqsMap[index] = {};
            }
            faqsMap[index][field] = String(body[key] || '').trim();
        }
    }

    const indices = Object.keys(faqsMap).sort((a, b) => Number(a) - Number(b));
    return indices
        .map((i) => ({
            question: faqsMap[i].question || '',
            answer: faqsMap[i].answer || '',
        }))
        .filter((item) => item.question && item.answer);
}
class offerServices {
    constructor() {
        return {
            getPointToDb: this.getPointToDb.bind(this),
            updatePoint: this.updatePoint.bind(this),
            blogs_page: this.blogs_page.bind(this),
            add_blog_data: this.add_blog_data.bind(this),
            edit_blog: this.edit_blog.bind(this),
            edit_blog_data: this.edit_blog_data.bind(this),
            delete_blog_data: this.delete_blog_data.bind(this),
            blog_Status_Change: this.blog_Status_Change.bind(this),
        }
    }
    // --------------------
    async updatePoint(req) {
        try {
            let doc = { updation_points: req.body.updation_points }

            const updatePoint = await adminModel.updateOne({ role: 0 }, {
                $set: {
                    androidversion: doc
                }
            });
            // console.log("updatePoint........",updatePoint);
            if (updatePoint.modifiedCount == 1) {
                return {
                    status: true,
                    message: 'point update successfully'
                }
            } else {
                return {
                    status: false,
                    message: 'point can not update'
                }
            }


        } catch (error) {
            throw error;
        }
    }
    async getPointToDb(req) {
        try {
            const getPointData = await adminModel.findOne({ role: 0 });
            if (getPointData) {
                let data = getPointData.androidversion.updation_points
                return data
            }

        } catch (error) {
            throw error;
        }
    }

    async blogs_page(req) {
        try {
            const data = await CategoryModel.find();
            if (data) {
                return data
            }

        } catch (error) {
            throw error;
        }
    }


    async add_blog_data(req) {
        try {
            if (req.fileValidationError) {
                return {
                    status: false,
                    message: req.fileValidationError
                }

            } else {
                let dataObj = req.body;
                if (dataObj) {
                    if (req.file) {
                        // if (data[0].image) {
                        //     let filePath = `public/${data[0].image}`;
                        //     if (fs.existsSync(filePath) == true) {
                        //         fs.unlinkSync(filePath);
                        //     };
                        // };
                        dataObj.image = `${req.body?.typename}/${req.file?.filename}`;
                    }
                    const isChecked = toBoolean(dataObj.status);
                    let status = isChecked ? 'checked' : 'unchecked';
                    let blog = await blogModel.create({
                        title: dataObj.title,
                        status: status,
                        description: dataObj.description,
                        image: dataObj.image,
                        author: dataObj.author,
                        category: dataObj.category,
                        date: dataObj.date,
                        additionalData: dataObj.additionalData,
                        pageTitle: dataObj?.pageTitle.trim(),
                        meta: dataObj.meta,
                        titleTag: dataObj.titleTag,
                        faqs: parseFaqsFromBody(dataObj)
                    })
                    let keyname = `blogs`
                    await Redis.deletedata(keyname)
                    IndexNow.submitBlog(blog)
                    return {
                        status: true,
                        message: "Blog created successfully"
                    }
                };
            }
        } catch (error) {
            console.log(error)
            throw error;
        }
    }

    async edit_blog(req) {
        try {
            let id = req.query.Id;
            let data = await blogModel.findById(id)
            let category = await CategoryModel.find()
            if (data) {
                return {
                    data: data,
                    category: category
                };
            }
            if (!data) {
                return false
            }
        } catch (error) {
            throw error;
        }
    }

    async edit_blog_data(req) {
        console.log("req.status", typeof (req.body.status))
        try {
            let id = req.query.Id;
            if (req.file) {
                req.body.image = `${req.body?.typename}/${req.file?.filename}`;
            }
            const isChecked = toBoolean(req.body.status);
            let status = isChecked ? 'checked' : 'unchecked';
            let data = await blogModel.updateOne({ _id: id }, {
                $set: {
                    title: req.body.title,
                    status: status,
                    description: req.body.description,
                    image: req.body.image,
                    author: req.body.author,
                    category: req.body.category,
                    date: req.body.date,
                    additionalData: req.body.additionalData,
                    pageTitle: req?.body.pageTitle.trim(),
                    meta: req.body.meta,
                    titleTag: req.body.titleTag,
                    faqs: parseFaqsFromBody(req.body)
                },
                new: true
            })
            if (data.modifiedCount == 1) {
                let keyname = `blogs`
                await Redis.deletedata(keyname)
                if (req.body.pageTitle) {
                    let individualKey = `blogs-${req.body.pageTitle.trim()}`;
                    await Redis.deletedata(individualKey);
                }
                IndexNow.submitBlog({ pageTitle: req.body.pageTitle, status })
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
    async delete_blog_data(req) {
        try {
            let id = req.query.Id;
            let data = await blogModel.deleteOne({ _id: id })
            console.log(data)
            if (data.deletedCount == 1) {
                let keyname = `blogs`
                await Redis.deletedata(keyname)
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

    async blog_Status_Change(req) {  
        try {  
            let title = req.body.title;
            const isChecked = toBoolean(req.body.status);
            let status = isChecked ? 'checked' : 'unchecked';
            if (req.file) {
                req.body.image = `${req.body?.typename}/${req.file?.filename}`;
            }
            // Ensure 'status' field exists for old data
            let data = await blogModel.findOne({ title: title });
            if (data && typeof data.status === 'undefined') {
                data.status = status;
                await data.save();
            } else {
                data = await blogModel.findOneAndUpdate(
                    { title: title },
                    { $set: { status: status } },
                    { new: true }
                );
            }
            if (!data) {
                return {
                    status: false,
                    message: "Blog not found",
                }
            }else{ 
                IndexNow.submitBlog(data)
                return {
                    status: true,
                    message: "Blog status updated successfully",
                };
            }
        } catch (error) {
            console.log("sdfgwergergwergwe",  error)
            throw error;
        }
    }

}
module.exports = new offerServices();