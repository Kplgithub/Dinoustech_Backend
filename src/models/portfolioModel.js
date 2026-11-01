const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const constant = require('../config/const_credential');

let Offers = new Schema({
    domain: {
        type: String,
        required: true
    },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    technology: {
        type: String,
        required: true
    },
    image: {
        type: String,
        required: true
    },
    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'portfolioCategory',
        required: true
    },
    // Denormalized fields for quicker reads and stability if category record changes
    categoryId: {
        type: String
    },
    categoryName: {
        type: String
    },
    // Home page "Work Insights" section
    showInWorkInsights: {
        type: Boolean,
        default: false
    },
    workInsightsOrder: {
        type: Number,
        default: 0
    },
}, {
    timestamps: true,
    versionKey: false
})
module.exports = mongoose.model('portfolio', Offers);