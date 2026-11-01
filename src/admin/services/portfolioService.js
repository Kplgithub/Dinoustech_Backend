const mongoose = require('mongoose');
const randomstring = require("randomstring");
let fs = require('fs');
const moment = require("moment");
const adminModel = require("../../models/adminModel");
const offerModel = require("../../models/portfolioModel");
const portfolioCategoryModel = require("../../models/portfolioCategoryModel");
const res = require('express/lib/response');
const Redis = require('../../utils/redis');

class offerServices {
    constructor() {
        return {
            addportfolioData: this.addportfolioData.bind(this),
            editportfolio_page: this.editportfolio_page.bind(this),
            editportfolioData: this.editportfolioData.bind(this),
            deleteportfolio: this.deleteportfolio.bind(this),
        }
    }
    // --------------------
    async addportfolioData(req) {
        try {
            // console.log("Portfolio Data",req.body)
            // console.log("File Data",req.file)
            let wherePortfolio = {
                title: req.body.title
            }
            const checkPortfolio = await offerModel.find(wherePortfolio);
            if (checkPortfolio.length > 0) {
                return {
                    message: "Portfolio with this title already exists",
                    status: false
                };
            } else {
                // Fetch category to store denormalized fields
                const selectedCategory = await portfolioCategoryModel.findById(req.body.category);
                let obj = {
                    domain: req.body.domain,
                    title: req.body.title,
                    description: req.body.description,
                    technology: req.body.technology,
                    image: req.file ? req.file.filename : '',
                    category: req.body.category,
                    categoryId: selectedCategory ? selectedCategory.categoryId : undefined,
                    categoryName: selectedCategory ? selectedCategory.name : undefined,
                    showInWorkInsights: !!req.body.showInWorkInsights,
                    workInsightsOrder: Number(req.body.workInsightsOrder) || 0,
                }
                const insertPortfolio = new offerModel(obj)
                let savePortfolio = await insertPortfolio.save();
                let keyname = `portfolio`
                Redis.deletedata(keyname)
                if (savePortfolio) {
                    return {
                        status: true,
                        message: 'Portfolio added successfully'
                    };
                }
            }
        } catch (error) {
            // Clean up uploaded file if there's an error
            if (req.file && req.file.filename) {
                let filePath = `public/${req.body.typename}/${req.file.filename}`;
                if (fs.existsSync(filePath) == true) {
                    fs.unlinkSync(filePath);
                }
            }
            throw error
        }
    }
    async editportfolio_page(req) {
        try {
            let whereObj = {}
            if (req.query.offerId) {
                whereObj._id = req.query.offerId
            } else {
                whereObj._id = req.body.offerId
            }
            // console.log("whereObj..........",whereObj)
            const getOfferData = await offerModel.find(whereObj);

            return getOfferData;


        } catch (error) {
            throw error;
        }
    }
    async editportfolioData(req) {
        try {
            let whereObj = {}
            if (req.query.offerId) {
                whereObj._id = req.query.offerId
            } else {
                whereObj._id = req.body.offerId
            }
            // Fetch category to store denormalized fields
            const selectedCategory = await portfolioCategoryModel.findById(req.body.category);
            let obj = {
                domain: req.body.domain,
                title: req.body.title,
                description: req.body.description,
                technology: req.body.technology,
                category: req.body.category,
                categoryId: selectedCategory ? selectedCategory.categoryId : undefined,
                categoryName: selectedCategory ? selectedCategory.name : undefined,
                showInWorkInsights: !!req.body.showInWorkInsights,
                workInsightsOrder: Number(req.body.workInsightsOrder) || 0,
            }
            
            // Only update image if a new one is uploaded
            if (req.file && req.file.filename) {
                obj.image = req.file.filename;
            }
            
            const updatePortfolio = await offerModel.updateOne(whereObj, obj);
            if (updatePortfolio.modifiedCount == 1) {
                let keyname = `portfolio`
                await Redis.deletedata(keyname)
                return {
                    status: true,
                    message: 'Portfolio updated successfully'
                }
            } else {
                return {
                    status: false,
                    message: 'Update Error'
                }
            }

        } catch (error) {
            // Clean up uploaded file if there's an error
            if (req.file && req.file.filename) {
                let filePath = `public/${req.body.typename}/${req.file.filename}`;
                if (fs.existsSync(filePath) == true) {
                    fs.unlinkSync(filePath);
                }
            }
            throw error;
        }
    }
    async deleteportfolio(req) {
        try {
            const deleteOffer = await offerModel.deleteOne({ _id: req.query.offerId });
            if (deleteOffer.deletedCount > 0) {
                let keyname = `portfolio`
                await Redis.deletedata(keyname)
                return {
                    status: true,
                    message: 'deleted successfully'
                };
            } else {
                return {
                    status: false,
                    message: 'Item can not delete --error'
                }
            }

        } catch (error) {
            throw error;
        }
    }


}
module.exports = new offerServices();