const mongoose = require("mongoose");

// Single settings document for weekly offs (key: "default").
// Defaults match the old hard-coded rule: every Sunday + 2nd and 4th Saturday.
const officeCalendarSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    sundayOff: { type: Boolean, default: true },
    // Which Saturdays of the month are off: 1..5 (5 = 5th Saturday if the month has one)
    saturdayOffWeeks: { type: [Number], default: [2, 4] },
    updatedBy: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("OfficeCalendarSetting", officeCalendarSettingSchema);
