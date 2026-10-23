const mongoose = require('mongoose');
const Schema = mongoose.Schema;

let solutionSchema = new Schema({
    solutionCategory: {
        type: String,
        required: true
    },
    title: {
        type: String,
    },
    link: {
        type: String,
    },
    image: {
        type: String,
    },
    subCategory: {
        type: String,
    },
    // author: {
    //     type: String,
    // },
    // date: {
    //     type: String,
    // },
    // additionalData: {
    //     type: String,
    // }
     blogs : [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'blogs'
        }],
        testimonials : [{
            type: mongoose.Schema.Types.ObjectId,
            ref: 'testimonials'
        }],
}, {
    timestamps: true,
    versionKey: false
})
module.exports = mongoose.model('solution', solutionSchema);