const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PortfolioCategory = new Schema({
    categoryId: {
        type: String,
        unique: true,
        required: true,
        default: function() {
            return 'CAT' + Date.now() + Math.random().toString(36).substr(2, 5).toUpperCase();
        }
    },
    name: {
        type: String,
        required: true,
        unique: true
    },
    description: {
        type: String,
    },
    status: {
        type: String,
        enum: ['active', 'inactive'],
        default: 'active'
    },
}, {
    timestamps: true,
    versionKey: false
})

module.exports = mongoose.model('portfolioCategory', PortfolioCategory);
