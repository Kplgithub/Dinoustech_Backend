const mongoose = require("mongoose");

const AssetSchema = new mongoose.Schema(
    {
        employeeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Employee",
        },
        name: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            enum: ["hardware", "software", "accessory", "other"],
            default: "hardware"
        },

        assetTag: {
            type: String,
            trim: true
        },

        serialNumber: {
            type: String,
            trim: true
        },

        status: {
            type: String,
            enum: ["available", "assigned", "maintenance", "retired"],
            default: "available"
        },

        description: {
            type: String,
            trim: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Asset", AssetSchema);