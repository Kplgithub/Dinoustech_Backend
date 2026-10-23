const mongoose = require('mongoose');
const Schema = mongoose.Schema;

let profitLossSchema = new Schema({
    pageTitle: {
        type: String,
    },
    status: {
        type: String,
    },
    title: {
        type: String,
    },
    description: {
        type: String,
    },
    image: {
        type: String,
    },
    category: {
        type: String,
    },
    titleTag : {
        type: String,
    },
    author: {
        type: String,
    },
    date: {
        type: String,
    },
    schedule: {
        type: String,
    },
    additionalData: {
        type: String,
    },
    meta: {
        type: String,
    },
    faqs: [
        {
            question: { type: String },
            answer: { type: String }
        }
    ]
}, {
    timestamps: true,
    versionKey: false
})
module.exports = mongoose.model('blogs', profitLossSchema);