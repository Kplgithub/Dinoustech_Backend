const mongoose = require('mongoose');
const Schema = mongoose.Schema;

let industriesSchema = new Schema({
    title: {
        type: String,
    },
    link: {
        type: String,
    },
    image: {
        type: String,
    },
    coverImage: {
        type: String,
    },
    // category: {
    //     type: String,
    // },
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
module.exports = mongoose.model('industries', industriesSchema);