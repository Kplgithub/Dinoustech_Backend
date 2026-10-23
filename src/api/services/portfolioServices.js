
const mongoose = require("mongoose");
const PortfolioModel = require("../../models/portfolioModel");
const Redis = require("../../utils/redis");
// ------------------
class webServices {
  constructor() {
    return {

      portfolio: this.portfolio.bind(this),
      // winnerdeclr:this.winnerdeclr.bind(this),
    };
  }

  async portfolio(req, res, next) {
    try {
      let keyname = `portfolio`
      let data = await Redis.getkeydata(keyname);
      
      if (!data) {
        data = await PortfolioModel.find()
          .populate('category', 'categoryId name description')
          .sort({ createdAt: -1 });
        
        if (data.length > 0) {
          let redisdata = await Redis.setkeydata(keyname, data, 60 * 60 * 4);
        }
      }

      // Format the response to include category information
      const formattedData = data.map(item => ({
        _id: item._id,
        domain: item.domain,
        title: item.title,
        description: item.description,
        technology: item.technology,
        image: item.image,
        category: item.category ? {
          id: item.category.categoryId,
          categoryId: item.category.categoryId,
          name: item.category.name,
          description: item.category.description
        } : null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      }));

      if (res) {
        res.json({
          status: true,
          success: true,
          message: "Portfolio data retrieved successfully",
          data: formattedData,
          count: formattedData.length
        });
      } else {
        return {
          status: true,
          success: true,
          message: "Portfolio data retrieved successfully",
          data: formattedData,
          count: formattedData.length
        };
      }
    }
    catch (error) {
      console.log("Portfolio API Error:", error);
      if (res) {
        res.status(500).json({
          status: false,
          success: false,
          message: "Failed to retrieve portfolio data",
          error: error.message
        });
      } else {
        return {
          status: false,
          success: false,
          message: "Failed to retrieve portfolio data",
          error: error.message
        };
      }
    }
  }





}

module.exports = new webServices();
