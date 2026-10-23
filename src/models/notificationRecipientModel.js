// src/models/notificationRecipientModel.js
const mongoose = require("mongoose");

const NotificationRecipientSchema = new mongoose.Schema(
  {
    notificationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Notification",
      required: true,
      index: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false }
);

NotificationRecipientSchema.index({ notificationId: 1, employeeId: 1 }, { unique: true });
NotificationRecipientSchema.index({ employeeId: 1, isRead: 1 });

module.exports = mongoose.model("NotificationRecipient", NotificationRecipientSchema);
