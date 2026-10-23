// models/workLogModel.js
const mongoose = require("mongoose");

const WorkLogSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
       
        default: null
    },
    date: {
        type: String,   
        required: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    hoursSpent: {
        type: Number,
        required: true,
        min: 0.5,
        max: 24
    },
    status: {
        type: String,
        enum: ["in-progress", "completed"],
        default: "in-progress"
    }
}, { timestamps: true, versionKey: false });

// Prevent duplicate log for same employee on same day
WorkLogSchema.index({ employeeId: 1, date: 1 });

module.exports = mongoose.model("WorkLog", WorkLogSchema);