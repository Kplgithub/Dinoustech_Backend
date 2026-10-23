const mongoose = require("mongoose");

const LeaveBalanceSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true,
        unique: true
    },
    year: {
        type: Number,
        required: true
    },
    sick: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 },
        remaining: { type: Number, default: 12 }
    },
    casual: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 },
        remaining: { type: Number, default: 12 }
    },
    earned: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 },
        remaining: { type: Number, default: 12 }
    }
}, { timestamps: true });

module.exports = mongoose.model("LeaveBalance", LeaveBalanceSchema);