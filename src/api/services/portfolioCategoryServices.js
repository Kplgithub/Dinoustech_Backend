const mongoose = require("mongoose");
const portfolioCategoryModel = require("../../models/portfolioCategoryModel");
const Redis = require("../../utils/redis");

class portfolioCategoryServices {
  constructor() {
    return {
      getPortfolioCategories: this.getPortfolioCategories.bind(this),
    };
  }

  async getPortfolioCategories(req, res, next) {
    try {
      let keyname = `portfolioCategories`;
      let data = await Redis.getkeydata(keyname);
      
      if (!data) {
        // Get only active categories
        data = await portfolioCategoryModel.find({ status: 'active' })
          .select('categoryId name description')
          .sort({ name: 1 });
        
        if (data.length > 0) {
          let redisdata = await Redis.setkeydata(keyname, data, 60 * 60 * 4); // Cache for 4 hours
        }
      }

      // Format the response with mapped IDs
      const formattedData = data.map(category => ({
        id: category.categoryId, // Map unique categoryId as 'id'
        categoryId: category.categoryId, // Keep original categoryId
        name: category.name,
        description: category.description,
        value: category.categoryId, // For dropdown/select compatibility
        label: category.name // For dropdown/select compatibility
      }));

      if (res) {
        res.json({
          status: true,
          success: true,
          message: "Portfolio categories retrieved successfully",
          data: formattedData,
          count: formattedData.length
        });
      } else {
        return {
          status: true,
          success: true,
          message: "Portfolio categories retrieved successfully",
          data: formattedData,
          count: formattedData.length
        };
      }
    } catch (error) {
      console.log("Portfolio Category API Error:", error);
      if (res) {
        res.status(500).json({
          status: false,
          success: false,
          message: "Failed to retrieve portfolio categories",
          error: error.message
        });
      } else {
        return {
          status: false,
          success: false,
          message: "Failed to retrieve portfolio categories",
          error: error.message
        };
      }
    }
  }
}

module.exports = new portfolioCategoryServices();
