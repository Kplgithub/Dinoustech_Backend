const mongoose = require('mongoose');
const Schema = mongoose.Schema;

let teamSchema = new Schema({
    
    technologyName: {
        type: String
    },
    technologyLogo: {
        type: String
    },
    categorys: {
        type: String
    },
    
}, {
    timestamps: true,
    versionKey: false
})
module.exports = mongoose.model('team', teamSchema);