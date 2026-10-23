const res = require('express/lib/response');
const mongoose = require('mongoose');
const randomstring = require("randomstring");

const adminModel = require("../../models/adminModel");
const blogModel = require("../../models/blogModel")
const CategoryModel = require("../../models/categorymodel");
const serviceModel = require('../../models/serviceModel');
const solutionModel = require('../../models/solutionModel');
const industrieModel = require('../../models/industriesModel');
const industriesModel = require('../../models/industriesModel');
const Redis = require('../../utils/redis');
class industriesService {
    constructor() {
        return {
            // getPointToDb: this.getPointToDb.bind(this),
            // updatePoint: this.updatePoint.bind(this),
            industries_page: this.industries_page.bind(this),
            add_industries_data: this.add_industries_data.bind(this),
            edit_industries: this.edit_industries.bind(this),
            edit_industries_data: this.edit_industries_data.bind(this),
            delete_industries_data: this.delete_industries_data.bind(this),
        }
    }
    // --------------------
    // async updatePoint(req) {
    //     try {
    //         let doc = { updation_points: req.body.updation_points }

    //         const updatePoint = await adminModel.updateOne({ role: 0 }, {
    //             $set: {
    //                 androidversion: doc
    //             }
    //         });
    //         // console.log("updatePoint........",updatePoint);
    //         if (updatePoint.modifiedCount == 1) {
    //             return {
    //                 status: true,
    //                 message: 'point update successfully'
    //             }
    //         } else {
    //             return {
    //                 status: false,
    //                 message: 'point can not update'
    //             }
    //         }


    //     } catch (error) {
    //         throw error;
    //     }
    // }
    // async getPointToDb(req) {
    //     try {
    //         const getPointData = await adminModel.findOne({ role: 0 });
    //         if (getPointData) {
    //             let data = getPointData.androidversion.updation_points
    //             return data
    //         }

    //     } catch (error) {
    //         throw error;
    //     }
    // }

    async industries_page(req) {
        try {
            const data = await CategoryModel.find();
            if (data) {
                return data
            }

        } catch (error) {
            throw error;
        }
    }


    async add_industries_data(req) {
        try {
            if (req.fileValidationError) {
                return {
                    status: false,
                    message: req.fileValidationError
                }

            } else {
                let dataObj = req.body;
                
                console.log("body req---------------->",dataObj);
                if (dataObj) {
                    if (req.files['image']) {
                        dataObj.image = `${process.env.BASE_URL}${req.body?.typename}/${req.files['image'][0]?.filename}`;
                    }

                    if (req.files['coverImage']){
                        dataObj.coverImage = `${process.env.BASE_URL}${req.body?.typename}/${req.files['coverImage'][0]?.filename}`;
                    }
                    let blog = await industrieModel.create({
                        title: dataObj.title,
                        image: dataObj.image,
                        link: dataObj.link,
                        coverImage: dataObj.coverImage,
                        // author: dataObj.author,
                        // category: dataObj.category,
                        // date: dataObj.date,
                        // additionalData: dataObj.additionalData
                    })
                    let keyname = `industry`
                    await Redis.deletedata(keyname)
                    // console.log("Data",blog)
                    return {
                        status: true,
                        message: "Industries created successfully"
                    }
                };
            }
        } catch (error) {
            throw error;
        }
    }

    async edit_industries(req) {
        try {
            let id = req.query.Id;
            let data = await industriesModel.findById(id)
            // let category = await CategoryModel.find()
            if (data) {
                return {
                    data: data,
                    // category: category
                };
            }
            if (!data) {
                return false
            }
        } catch (error) {
            throw error;
        }
    }

    async edit_industries_data(req) {
        try {
            let id = req.query.Id;
            if (req.files['image']) {
                req.body.image = `${process.env.BASE_URL}${req.body?.typename}/${req.files['image'][0]?.filename}`;
            }

            if (req.files['coverImage']){
                req.body.coverImage = `${process.env.BASE_URL}${req.body?.typename}/${req.files['coverImage'][0]?.filename}`;
            }
            let data = await industriesModel.updateOne({ _id: id }, {
                $set: {
                    title: req.body.title,
                    link: req.body.link,
                    image: req.body.image,
                    coverImage: req.body.coverImage,
                    // author: req.body.author,
                    // category: req.body.category,
                    // date: req.body.date,
                    // additionalData: req.body.additionalData
                },
                new: true
            })
            if (data.modifiedCount == 1) {
                let keyname = `industry`
                await Redis.deletedata(keyname)
                return {
                    status: true,
                };
            }
            if (!data) {
                return {
                    status: false,
                    message: "Industries not found",
                }
            }
        } catch (error) {
            throw error;
        }
    }
    async delete_industries_data(req) {
        try {
            let id = req.query.Id;
            // console.log("Id: " + id);
            let data = await industriesModel.deleteOne({ _id: id })
            if (data.deletedCount == 1) {
                let keyname = `industry`
                await Redis.deletedata(keyname)
                return {
                    status: true,
                };
            }
            if (!data) {
                return {
                    status: false,
                    message: "Industries not found",
                }
            }
        } catch (error) {
            throw error;
        }
    }


}
module.exports = new industriesService();