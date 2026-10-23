const mongoose = require('mongoose');
const Schema = mongoose.Schema;

let testimonialsSchema = new Schema({
    author: {
        type: String,
        required: true
    },
    authorPost: {
        type: String,
        required: true
    },
    image: {
        type: String,
        required: true
    },
    // review: {
    //     type: String,
    //     required: true
    // },
    title: {
        type: String,
        required: true
    },
    description: {
        type: String,
    },
    // Shown in the website's lead popup when true
    showInPopup: {
        type: Boolean,
        default: false
    },
}, {
    timestamps: true,
    versionKey: false
})
module.exports = mongoose.model('testimonials', testimonialsSchema);