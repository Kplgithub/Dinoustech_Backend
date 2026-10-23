const mongoose = require('mongoose');
const portfolioCategoryModel = require('../../models/portfolioCategoryModel');
const Redis = require('../../utils/redis');

class portfolioCategoryService {
    constructor() {
        return {
            addCategory: this.addCategory.bind(this),
            getAllCategories: this.getAllCategories.bind(this),
            getActiveCategories: this.getActiveCategories.bind(this),
            editCategory: this.editCategory.bind(this),
            deleteCategory: this.deleteCategory.bind(this),
            getCategoryById: this.getCategoryById.bind(this),
        }
    }

    async addCategory(req) {
        try {
            const { name, description } = req.body;
            
            // Check if category already exists
            const existingCategory = await portfolioCategoryModel.findOne({ name: name });
            if (existingCategory) {
                return {
                    status: false,
                    message: 'Category with this name already exists'
                };
            }

            const categoryData = {
                name: name,
                description: description,
                status: 'active'
            };

            const newCategory = new portfolioCategoryModel(categoryData);
            const savedCategory = await newCategory.save();

            if (savedCategory) {
                // Clear cache
                await Redis.deletedata('portfolioCategories');
                return {
                    status: true,
                    message: 'Category added successfully',
                    data: savedCategory
                };
            }
        } catch (error) {
            throw error;
        }
    }

    async getAllCategories(req) {
        try {
            const categories = await portfolioCategoryModel.find().sort({ createdAt: -1 });
            return {
                status: true,
                data: categories
            };
        } catch (error) {
            throw error;
        }
    }

    async getActiveCategories(req) {
        try {
            const categories = await portfolioCategoryModel.find({ status: 'active' }).sort({ name: 1 });
            return {
                status: true,
                data: categories
            };
        } catch (error) {
            throw error;
        }
    }

    async editCategory(req) {
        try {
            const { categoryId, name, description, status } = req.body;
            
            // Check if category exists
            const existingCategory = await portfolioCategoryModel.findById(categoryId);
            if (!existingCategory) {
                return {
                    status: false,
                    message: 'Category not found'
                };
            }

            // Check if name is being changed and if new name already exists
            if (name !== existingCategory.name) {
                const nameExists = await portfolioCategoryModel.findOne({ 
                    name: name, 
                    _id: { $ne: categoryId } 
                });
                if (nameExists) {
                    return {
                        status: false,
                        message: 'Category with this name already exists'
                    };
                }
            }

            const updateData = {
                name: name,
                description: description,
                status: status || 'active'
            };

            const updatedCategory = await portfolioCategoryModel.findByIdAndUpdate(
                categoryId, 
                updateData, 
                { new: true }
            );

            if (updatedCategory) {
                // Clear cache
                await Redis.deletedata('portfolioCategories');
                return {
                    status: true,
                    message: 'Category updated successfully',
                    data: updatedCategory
                };
            }
        } catch (error) {
            throw error;
        }
    }

    async deleteCategory(req) {
        try {
            const { categoryId } = req.query;
            
            const deletedCategory = await portfolioCategoryModel.findByIdAndDelete(categoryId);
            if (deletedCategory) {
                // Clear cache
                await Redis.deletedata('portfolioCategories');
                return {
                    status: true,
                    message: 'Category deleted successfully'
                };
            } else {
                return {
                    status: false,
                    message: 'Category not found'
                };
            }
        } catch (error) {
            throw error;
        }
    }

    async getCategoryById(req) {
        try {
            const { categoryId } = req.query;
            const category = await portfolioCategoryModel.findById(categoryId);
            
            if (category) {
                return {
                    status: true,
                    data: category
                };
            } else {
                return {
                    status: false,
                    message: 'Category not found'
                };
            }
        } catch (error) {
            throw error;
        }
    }
}

module.exports = new portfolioCategoryService();
