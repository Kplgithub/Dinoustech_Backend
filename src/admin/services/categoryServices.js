const res = require('express/lib/response');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const adminModel = require('../../models/adminModel');
const categoryModel = require("../../models/categorymodel");
const fs = require("fs");
const Redis = require('../../utils/redis');
class adminServices {
    constructor() {
        return {

            addCategory: this.addCategory.bind(this),
            editCategory: this.editCategory.bind(this),
            editCategoryData: this.editCategoryData.bind(this),
            deleteCategory: this.deleteCategory.bind(this),
        }
    }


    async addCategory(req) {
        try {
            console.log(req.body)
            let type = req.body.type
            type = type.toLowerCase();
            if (!req.body.type) {
                return {
                    status: false,
                    message: "Type is required"
                }
            };
            let typeData = await categoryModel.findOne({ type: type });
            if (typeData) {
                return {
                    status: false,
                    message: "Type is already in the category"
                }
            }
            let data = await categoryModel.create({
                type: type,
            })
            console.log(data)
            // if (req.fileValidationError) {
            //     return {
            //         status: false,
            //         message: req.fileValidationError
            //     }

            // }
            // console.log("addBanner.....serveice", req.body.adminId);
            // let adminId = '0'
            // let doc = req.body;
            // delete doc.adminId;
            // if (req.file) {
            //     doc.image = `/${doc.typename}/${req.file.filename}`;
            // }
            // delete doc.typename;
            // console.log("doc.......", doc)
            // console.log('----------------------------------req.body', req.body);
            // const addBannerData = await adminModel.updateOne({ role: adminId }, {
            //     $push: {
            //         sidebanner: doc
            //     }
            // // });
            // if (addBannerData.modifiedCount == 1) {
            //     return true;
            // }
            return {
                status: true,
                message: "Banner added successfully"
            }

        } catch (error) {
            throw error;
        }
    }
    async editCategory(req) {
        try {
            // console.log("req edit params data", req.query);
            const data = await categoryModel.findOne({ _id: req.query.Id });
            // console.log(data)
            // let arrayObj = [];
            // for (let key of data) {
            //         arrayObj.push(key)
            //         console.log(key)
            // }
            // console.log("arrobj - .",arrayObj)
            return data;

        } catch (error) {
            throw error;
        }
    }
    async editCategoryData(req) {
        try {
            // console.log("image....", image);
            let data = await categoryModel.findByIdAndUpdate(
                req.query.id,
                {
                    $set: {
                        type: req.body.type,
                    }
                },
                { new: true }
            );



            if (data.type == req.body.type) {
                return true;
            }

        } catch (error) {
            throw error;
        }
    }
    async deleteCategory(req) {
        try {
            let data = await categoryModel.deleteOne({ _id: req.query.Id })
            if (data.acknowledged) {
                return true;
            }
        } catch (error) {
            throw error;
        }
    }
}

module.exports = new adminServices();