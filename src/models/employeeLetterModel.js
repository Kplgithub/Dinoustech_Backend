const mongoose = require("mongoose");

// Offer / Relieving / Experience letters made in Admin > Employee Letters.
// fields holds what the admin filled in (auto-filled from the employee first).
const employeeLetterSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["offer", "relieving", "experience"], required: true, index: true },
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", default: null, index: true },
    name: { type: String, trim: true, required: true },
    refNo: { type: String, trim: true, default: "" },
    letterDate: { type: String, required: true }, // YYYY-MM-DD
    fields: { type: mongoose.Schema.Types.Mixed, default: {} },
    sentLog: [
      {
        to: [String],
        at: { type: Date, default: Date.now },
        by: { type: String, default: null },
        _id: false,
      },
    ],
    createdBy: { type: String, default: null },
    updatedBy: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("EmployeeLetter", employeeLetterSchema);
