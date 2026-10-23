// src/models/deviceTokenModel.js
const mongoose = require("mongoose");

const DeviceTokenSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    fcmToken: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    platform: {
      type: String,
      enum: ["android", "ios", "web", "unknown"],
      default: "unknown",
    },
    deviceName: {
      type: String,
      default: null,
      trim: true,
    },
    lastActive: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true, versionKey: false }
);

DeviceTokenSchema.index({ employeeId: 1, platform: 1 });

module.exports = mongoose.model("DeviceToken", DeviceTokenSchema);
