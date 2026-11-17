const mongoose = require("mongoose");

const SalarySchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    month: {
        type: String,
        required: true
    },
    year: {
        type: String,
        required: true
    },
    basicSalary: {
        type: Number,
        required: true
    },
    allowances: {
        hra:    { type: Number, default: 0 },
        travel: { type: Number, default: 0 },
        other:  { type: Number, default: 0 }
    },
    bonus: {
        type: Number,
        default: 0
    },
    claimedAllowances: [{
        allowanceId:  { type: mongoose.Schema.Types.ObjectId, ref: "Allowance", default: null },
        description:  { type: String, default: "" },
        amount:       { type: Number, default: 0 },
        date:         { type: String, default: null }
    }],
    totalClaimedAllowance: { type: Number, default: 0 },
    grossEarnings:         { type: Number, default: 0 },
    deductions: {
        absentDeduction:  { type: Number, default: 0 },
        leaveDeduction:   { type: Number, default: 0 },
        halfDayDeduction: { type: Number, default: 0 },
        other:            { type: Number, default: 0 }
    },
    totalDeductions: { type: Number, default: 0 },
    attendance: {
        totalCalendarDays:  { type: Number, default: 0 },
        totalWorkingDays:   { type: Number, default: 0 },
        presentDays:        { type: Number, default: 0 },
        halfDays:           { type: Number, default: 0 },
        leaveDays:          { type: Number, default: 0 },
        rawAbsentDays:      { type: Number, default: 0 },
        absentDays:         { type: Number, default: 0 },
        effectiveLeaveDays: { type: Number, default: 0 },
        weekends:           { type: Number, default: 0 }, // all off days (weekly offs + holidays)
        weeklyOffDays:      { type: Number, default: 0 },
        holidayDays:        { type: Number, default: 0 },
        isManualAbsent:     { type: Boolean, default: false }
    },
    // Office holidays in this month (from Admin > Office Calendar), paid off-days
    holidays: [{ date: String, title: String, _id: false }],
    relaxation: {
        absentRelaxation: { type: Number, default: 0 },
        leaveRelaxation:  { type: Number, default: 0 },
        halfDayRelaxation: { type: Number, default: 0 }, // half days made free (count of half days)
        totalRelaxation:  { type: Number, default: 0 }
    },
    perDaySalary:  { type: Number, default: 0 },
    netSalary:     { type: Number, required: true, default: 0 },
    paymentStatus: {
        type:    String,
        enum:    ["paid", "unpaid"],
        default: "unpaid"
    },
    paidDate:    { type: Date,   default: null },
    generatedBy: { type: String, default: null },
    remarks:     { type: String, default: null }

}, { timestamps: true });

SalarySchema.index({ employeeId: 1, month: 1, year: 1 }, { unique: true });

module.exports = mongoose.model("Salary", SalarySchema);