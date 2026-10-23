const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Define schema

let categorySchema = new Schema({ 
    type : {
        type : String,
        required : true
    }
},
{
    timestamps: true,
    versionKey: false,
})

module.exports = mongoose.model('categorys', categorySchema);