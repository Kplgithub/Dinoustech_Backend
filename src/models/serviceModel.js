const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Define schema

let serviceSchema = new Schema({ 
    name : {
        type : String,
        required : true
    },
    image: {
        type: String,
    },
    type : {
        type : String,
        required : true
    },
    subCategory:{
        type: String,
    },
    path:{
        type: String,
    },
    serviceId : {
        type : mongoose.Schema.Types.ObjectId,
        ref: 'services'
    },
    blogs : [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'blogs'
    }],
    testimonials : [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'testimonials'
    }],
},
{
    timestamps: true,
    versionKey: false,
})

module.exports = mongoose.model('services', serviceSchema);
