const { type } = require('express/lib/response');
const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const depositSchema = new Schema(
    {
        name : {
            type: String,
        },
        email : {
            type: String,
            required: true
        },
        country : {
            type: String,
            default: "+91",
        },
        number : {
            type : String,
        },
        subject : {
            type: String,
        },
        message : {
            type: String,
        },
        pagefrom:{
            type: String,
        },
        assignedTo:{
            type:String,
            default:""
        },
        assignedAt:{
            type:Date,
            default:""
        },
        movedToCareer:{
            type:Boolean,
            default:false
        }
   
    },
    {
        timestamps: true,
        versionKey: false
    }
);

module.exports = mongoose.model('formData', depositSchema);
