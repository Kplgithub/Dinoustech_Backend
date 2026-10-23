const res = require('express/lib/response');
const mongoose = require('mongoose');
const randomstring = require("randomstring");

const adminModel = require("../../models/adminModel");
const blogModel = require("../../models/blogModel")
const CategoryModel = require("../../models/categorymodel");
const serviceModel = require('../../models/serviceModel');
const solutionModel = require('../../models/solutionModel');
const Redis = require('../../utils/redis');
class solutionService {
    constructor() {
        return {
            // getPointToDb: this.getPointToDb.bind(this),
            // updatePoint: this.updatePoint.bind(this),
            blogs_page: this.blogs_page.bind(this),
            add_solution_data: this.add_solution_data.bind(this),
            edit_solution: this.edit_solution.bind(this),
            edit_solution_data: this.edit_solution_data.bind(this),
            delete_solution_data: this.delete_solution_data.bind(this),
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


    async add_solution_data(req) {
        try {
            if (req.fileValidationError) {
                return {
                    status: false,
                    message: req.fileValidationError
                }

            } else {
                let dataObj = req.body;
                // console.log("body req---------------->",dataObj);
                if (dataObj) {
                    if (req.file) {
                        dataObj.image = `${req.body?.typename}/${req.file?.filename}`;
                    }
                    let blog = await solutionModel.create({
                        solutionCategory: dataObj.solutionCategory,
                        title: dataObj.title,
                        image: dataObj.image,
                        link: dataObj.link,
                        subCategory: dataObj.subCategory,
                        // author: dataObj.author,
                        // date: dataObj.date,
                        // additionalData: dataObj.additionalData
                    })
                    let keyname = `solution`
                    await Redis.deletedata(keyname)
                    // console.log("Data",blog)
                    return {
                        status: true,
                        message: "Solutions created successfully"
                    }
                };
            }
        } catch (error) {
            throw error;
        }
    }

    async edit_solution(req) {
        try {
            let id = req.query.Id;
            let data = await solutionModel.findById(id)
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

    async edit_solution_data(req) {
        try {
            let id = req.query.Id;
            if (req.file) {
                req.body.image = `${req.body?.typename}/${req.file?.filename}`;
            }
            let data = await solutionModel.updateOne({ _id: id }, {
                $set: {
                    title: req.body.title,
                    solutionCategory: req.body.solutionCategory,
                    link: req.body.link,
                    image: req.body.image,
                    subCategory: req.body.subCategory,
                },
                new: true
            })
            if (data.modifiedCount == 1) {
                let keyname = `solution`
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
    async delete_solution_data(req) {
        try {
            let id = req.query.Id;
            // console.log("Id: " + id);
            let data = await solutionModel.deleteOne({ _id: id })
            if (data.deletedCount == 1) {
                let keyname = `solution`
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


}
module.exports = new solutionService();