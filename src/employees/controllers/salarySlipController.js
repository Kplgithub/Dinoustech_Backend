const mongoose = require("mongoose");
const salaryModel = require("../../models/salaryLedgerModel");
const payslip = require("../../utils/payslip");

// GET /employee/employee-salary-slips
// The logged-in employee's salary slips, newest first (one per generated month).
exports.listSlips = async (req, res) => {
  try {
    const employeeId = req.user && req.user.id;
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(401).json({ success: false, message: "Invalid employee" });
    }
    const ledgers = await salaryModel
      .find({ employeeId })
      .sort({ year: -1, month: -1 })
      .select("month year netSalary paymentStatus paidDate createdAt")
      .lean();

    const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
      "August", "September", "October", "November", "December"];
    const slips = ledgers.map((l) => ({
      id: l._id,
      month: l.month,
      year: l.year,
      label: `${MONTHS[parseInt(l.month, 10) - 1]} ${l.year}`,
      netSalary: l.netSalary,
      paymentStatus: l.paymentStatus,
      paidDate: l.paidDate,
      slipUrl: `/employee/employee-salary-slip/${l._id}`,
    }));
    return res.json({ success: true, message: "Salary slips fetched successfully", data: slips });
  } catch (error) {
    console.error("employee listSlips error:", error);
    return res.status(500).json({ success: false, message: "Something went wrong" });
  }
};

// GET /employee/employee-salary-slip/:id  -> PDF (only the employee's own slip)
exports.downloadSlip = async (req, res) => {
  try {
    const employeeId = req.user && req.user.id;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ success: false, message: "Salary slip not found" });
    }
    const ledger = await salaryModel.findById(req.params.id).populate("employeeId").lean();
    if (!ledger || !ledger.employeeId || String(ledger.employeeId._id) !== String(employeeId)) {
      return res.status(404).json({ success: false, message: "Salary slip not found" });
    }
    return payslip.sendPayslip(res, ledger, { download: req.query.download === "1" });
  } catch (error) {
    console.error("employee downloadSlip error:", error);
    return res.status(500).json({ success: false, message: "Something went wrong" });
  }
};
