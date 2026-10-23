const mongoose = require("mongoose");

const AttendanceSchema = new mongoose.Schema({
  employeeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Employee",
    required: true
  },

  date: {
    type: String,
    required: true
  },

  clockInTime: {
    type: Date
  },

  clockOutTime: {
    type: Date
  },

  clockInLocation: {
    latitude: Number,
    longitude: Number
  },

  clockOutLocation: {
    latitude: Number,
    longitude: Number
  },
  clockInAddress: String,
  clockOutAddress: String,
  status: {
    type: String,
    enum: ["present", "absent", "half-day"],
    default: "present"
  }

}, { timestamps: true });

module.exports = mongoose.model("Attendance", AttendanceSchema);