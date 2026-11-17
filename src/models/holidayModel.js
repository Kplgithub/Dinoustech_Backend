const mongoose = require("mongoose");

// One document per office holiday (a date the office is closed, paid off-day).
// date is a plain "YYYY-MM-DD" string so it never shifts with time zones.
const holidaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    // custom = marked by admin on the calendar, govt = picked from the Government holiday list
    source: { type: String, enum: ["custom", "govt"], default: "custom" },
    govtType: { type: String, enum: ["gazetted", "restricted", null], default: null },
    createdBy: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Holiday", holidaySchema);
