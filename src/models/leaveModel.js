const mongoose = require("mongoose");

const LeaveSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    leaveType: {
        type: String,
        enum: ["sick", "casual", "earned"],
        required: true
    },
    durationType: {
        type: String,
        enum: ["multiple", "half-day", "single"],
        required: true
    },
    // For multiple days
    fromDate: {
        type: Date,
        required: true
    },
    toDate: {
        type: Date
    },
    // For half day
    halfDayDate: {
        type: Date
    },
    halfDaySession: {
        type: String,
        enum: ["morning", "afternoon"],
    },
    totalDays: {
        type: Number,   // calculated: 0.5 for half-day, N for multiple
        required: true
    },
    reason: {
        type: String,
        required: true,
        trim: true
    },
    status: {
        type: String,
        enum: ["pending", "approved", "rejected", "cancelled"],
        default: "pending"
    },
    adminRemarks: {
        type: String,
        default: null
    },
    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
        default: null
    },
    reviewedAt: {
        type: Date,
        default: null
    }
}, { timestamps: true,
    versionKey:false
 });

module.exports = mongoose.model("Leave", LeaveSchema);