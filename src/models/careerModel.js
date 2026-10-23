const mongoose = require('mongoose');


const careerSchema = new mongoose.Schema({
   fullname : {
     type: String,
   },
   email : {
     type: String,
   },
   phone : {
     type: String,
   },
   message : {
     type: String,
   },
   profile:{
    type: String,
   },
   experience: {
     type: String,
   },
   expectedctc: {
     type: String,
   },
   currentctc: {
     type: String,
   },
   noticeperiod: {
     type: String,
   },
   file: {
     type: String,
   }

} , {
    timestamps: true,
})


module.exports = mongoose.model('Career', careerSchema);