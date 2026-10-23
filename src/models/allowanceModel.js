const mongoose = require("mongoose");

const AllowanceSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    date: {
        type: String, // Storing as YYYY-MM-DD string for consistency
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    }
}, { timestamps: true, versionKey: false });

module.exports = mongoose.model("Allowance", AllowanceSchema);
