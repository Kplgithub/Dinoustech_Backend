const employeeModel    = require('../../models/employee-model');
const salaryModel      = require('../../models/salaryLedgerModel');
const attendanceModel  = require('../../models/attendenceModel');
const leaveModel       = require('../../models/leaveModel');
const leaveBalanceModel = require('../../models/leaveBalanceModel');
const AllowanceModel   = require('../../models/allowanceModel');
const officeCalendar   = require('../../utils/officeCalendar');
const payslip          = require('../../utils/payslip');

// ============================================================
// SHARED UTILITIES
// ============================================================

// Off days (Sundays, chosen Saturdays, holidays) come from Admin > Office Calendar.
// They are paid: per-day salary uses calendar days and only working days can be
// absent, so an office-off day never causes a deduction.

// Approved leave days that fall on working days of the month (holidays and
// weekly offs inside a leave are not charged, even if marked after the leave).
function countLeaveDays(leaves, cal, from, to) {
  return leaves.reduce((sum, l) => sum + officeCalendar.leaveWorkingDays(l, cal, from, to), 0);
}

function safeAttendanceDateKey(dateVal) {
  return dateVal.toString().slice(0, 10);
}

function processAttendanceWithRules(attendanceRecords) {
  let presentDays = 0;
  let halfDays    = 0;

  attendanceRecords.forEach(record => {
    if (record.status === "present") {
      presentDays++;
    } else if (record.status === "half-day") {
      halfDays++;
    }
  });

  return { presentDays, halfDays };
}

// Safe number helper
const safeNum = (val) => {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
};

// ============================================================
// calculateSalary - SINGLE source of truth
// ============================================================
// RELAXATION PRIORITY: LEAVE FIRST, THEN ABSENT
// ============================================================
exports.calculateSalary = ({
  basicSalary       = 0,
  allowances        = {},
  bonus             = 0,
  attendance        = {},
  totalWorkingDays  = 0,
  totalCalendarDays = 0,
  absentDays        = 0,
  claimedAllowances = []
}) => {

  
  const { presentDays = 0, halfDays = 0, leaveDays = 0 } = attendance;

  // Per day salary based on calendar days
  const perDaySalary = totalCalendarDays > 0
    ? parseFloat((basicSalary / totalCalendarDays).toFixed(2))
    : 0;

  // ══════════════════════════════════════════════════════
  // 1-DAY RELAXATION LOGIC
  // Priority: LEAVE first, then ABSENT
  // This ensures if employee has 1 leave, it becomes free
  // ══════════════════════════════════════════════════════
  const RELAXATION = 1;

  // Step 1: Apply relaxation to LEAVE first
  const leaveRelaxation     = Math.min(leaveDays, RELAXATION);
  const effectiveLeaveDays  = Math.max(0, leaveDays - leaveRelaxation);

  // Step 2: Remaining relaxation goes to ABSENT
  const remainingRelaxation = RELAXATION - leaveRelaxation;
  const absentRelaxation    = Math.min(absentDays, remainingRelaxation);
  const effectiveAbsentDays = Math.max(0, absentDays - absentRelaxation);

  // Step 3: Still left? It covers half days (1 day = 2 half days)
  const halfDayRelaxation   = Math.min(halfDays, Math.floor((remainingRelaxation - absentRelaxation) * 2));
  const effectiveHalfDays   = Math.max(0, halfDays - halfDayRelaxation);

  const totalRelaxation     = leaveRelaxation + absentRelaxation + halfDayRelaxation / 2;

  // Deductions
  const absentDeduction  = Math.round(perDaySalary * effectiveAbsentDays);
  const leaveDeduction   = Math.round(perDaySalary * effectiveLeaveDays);
  const halfDayDeduction = Math.round((perDaySalary / 2) * effectiveHalfDays);

  // Claimed allowances total
  const totalClaimedAllowance = claimedAllowances.reduce(
    (sum, a) => sum + (safeNum(a.amount)), 0
  );

  // Gross earnings
  const grossEarnings = safeNum(basicSalary)
    + safeNum(bonus)
    + safeNum(allowances.hra)
    + safeNum(allowances.travel)
    + safeNum(allowances.other)
    + totalClaimedAllowance;

  const totalDeductions = absentDeduction + leaveDeduction + halfDayDeduction;
  const netSalary       = Math.max(0, grossEarnings - totalDeductions);

  return {
    perDaySalary,
    presentDays,
    halfDays,
    leaveDays,
    effectiveAbsentDays,
    effectiveLeaveDays,
    absentRelaxation,
    leaveRelaxation,
    halfDayRelaxation,
    effectiveHalfDays,
    totalRelaxation,
    absentDeduction,
    leaveDeduction,
    halfDayDeduction,
    totalDeductions,
    totalClaimedAllowance,
    grossEarnings,
    netSalary
  };
};

// ============================================================
// generateSalaryLedgerPage
// ============================================================
exports.generateSalaryLedgerPage = async (req, res) => {
  try {
    res.locals.message = req.flash();

    const employees = await employeeModel.find({
      isDeleted: false,
      status: "active"
    }).select("_id name employeeId designation");

    res.render("attendence/generateSalaryLedgerPage", {
      sessiondata: req.session.data,
      employees,
      error:    req.flash("error")[0]   || null,
      success:  req.flash("success")[0] || null,
      formData: null
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Something went wrong");
  }
};

// ============================================================
// getSalaryPreview - API for frontend
// ============================================================
exports.getSalaryPreview = async (req, res) => {
  try {
    const { employeeId, month, year } = req.query;

    if (!employeeId || !month || !year) {
      return res.status(400).json({ error: "Missing params" });
    }

    const employee = await employeeModel
      .findById(employeeId)
      .select("salaryDetails name");

    if (!employee) {
      return res.status(404).json({ error: "Employee not found" });
    }

    const monthStr = String(month).padStart(2, "0");
    const from     = `${year}-${monthStr}-01`;
    const toDate   = new Date(parseInt(year), parseInt(month), 1);
    const to       = `${toDate.getFullYear()}-${String(toDate.getMonth() + 1).padStart(2, "0")}-01`;

    const cal               = await officeCalendar.loadMonth(year, month);
    const totalCalendarDays = cal.totalCalendarDays;
    const totalWorkingDays  = cal.workingDays;

    // Attendance
    const attendanceRecords = await attendanceModel.find({
      employeeId,
      date: { $gte: from, $lt: to }
    });

    const filteredAttendance = attendanceRecords.filter(a => !cal.isOffDay(safeAttendanceDateKey(a.date)));
    const { presentDays, halfDays } = processAttendanceWithRules(filteredAttendance);

    // Leaves
    const leaves = await leaveModel.find({
      employeeId,
      status:   "approved",
      fromDate: { $gte: new Date(from) },
      toDate:   { $lt:  new Date(to) }
    });

    const leaveDays   = countLeaveDays(leaves, cal, from, to);
    const weekendDays = totalCalendarDays - totalWorkingDays;
    const absentDays  = Math.max(0, totalWorkingDays - presentDays - halfDays - leaveDays);

    // Approved claimed allowances
    const claimedAllowances = await AllowanceModel.find({
      employeeId,
      status: "approved",
      date:   { $gte: from, $lt: to }
    });

    // Pending allowances for alert
    const pendingAllowances = await AllowanceModel.find({
      employeeId,
      status: "pending",
      date:   { $gte: from, $lt: to }
    });

    const result = exports.calculateSalary({
      basicSalary:       safeNum(employee.salaryDetails?.basicSalary),
      allowances:        employee.salaryDetails?.allowances  || {},
      bonus:             safeNum(employee.salaryDetails?.bonus),
      attendance:        { presentDays, halfDays, leaveDays },
      totalWorkingDays,
      totalCalendarDays,
      absentDays,
      claimedAllowances
    });

    return res.json({
      basicSalary:           safeNum(employee.salaryDetails?.basicSalary),
      bonus:                 safeNum(employee.salaryDetails?.bonus),
      allowances:            employee.salaryDetails?.allowances || {},
      totalCalendarDays,
      totalWorkingDays,
      weekendDays,
      weeklyOffDays:         cal.weeklyOffDays,
      holidayDays:           cal.holidayDays,
      holidays:              cal.holidayList,
      presentDays,
      halfDays,
      leaveDays,
      absentDays,
      absentRelaxation:      result.absentRelaxation,
      leaveRelaxation:       result.leaveRelaxation,
      halfDayRelaxation:     result.halfDayRelaxation,
      totalRelaxationUsed:   result.totalRelaxation,
      effectiveAbsentDays:   result.effectiveAbsentDays,
      effectiveLeaveDays:    result.effectiveLeaveDays,
      claimedAllowances,
      pendingAllowances,
      totalClaimedAllowance: result.totalClaimedAllowance,
      perDaySalary:          result.perDaySalary,
      absentDeduction:       result.absentDeduction,
      leaveDeduction:        result.leaveDeduction,
      halfDayDeduction:      result.halfDayDeduction,
      netSalary:             result.netSalary
    });

  } catch (err) {
    console.error("getSalaryPreview error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

// ============================================================
// buildLedgerPayload - all salary maths for one employee + month
// Used by the Generate form and by the monthly auto-generate job.
// ============================================================
async function buildLedgerPayload({
  employeeId, month, year,
  basicSalary, allowances, bonus,
  otherDeductions = 0, remarks = null, manualAbsentDays = null,
  parsedClaimedAllowances = [],
  paymentStatus = "unpaid", paidDate = null,
  generatedBy = null
}) {
  // Date range
  const monthStr = String(month).padStart(2, "0");
  const yearStr  = String(year);
  const from     = `${yearStr}-${monthStr}-01`;
  const toDate   = new Date(parseInt(yearStr), parseInt(monthStr), 1);
  const to       = `${toDate.getFullYear()}-${String(toDate.getMonth() + 1).padStart(2, "0")}-01`;

  // Days
  const cal               = await officeCalendar.loadMonth(yearStr, monthStr);
  const totalCalendarDays = cal.totalCalendarDays;
  const totalWorkingDays  = cal.workingDays;

  // Attendance
  const attendanceRecords = await attendanceModel.find({
    employeeId,
    date: { $gte: from, $lt: to }
  });

  const filteredAttendance = attendanceRecords.filter(a => !cal.isOffDay(safeAttendanceDateKey(a.date)));
  const { presentDays, halfDays } = processAttendanceWithRules(filteredAttendance);

  // Leaves
  const leaves = await leaveModel.find({
    employeeId,
    status:   "approved",
    fromDate: { $gte: new Date(from) },
    toDate:   { $lt:  new Date(to) }
  });

  const leaveDays = countLeaveDays(leaves, cal, from, to);

  // Raw absent days
  const rawAbsentDays = manualAbsentDays !== null
    ? Math.max(0, manualAbsentDays)
    : Math.max(0, totalWorkingDays - presentDays - halfDays - leaveDays);

  if (rawAbsentDays > totalWorkingDays) {
    return { error: "Absent days cannot exceed total working days" };
  }

  // ══════════════════════════════════════════════════════
  // 1-day relaxation - LEAVE FIRST, then ABSENT
  // ══════════════════════════════════════════════════════
  const RELAXATION          = 1;
  
  // Step 1: Apply to leave first
  const leaveRelaxation     = Math.min(leaveDays, RELAXATION);
  const effectiveLeaveDays  = Math.max(0, leaveDays - leaveRelaxation);
  
  // Step 2: Remaining goes to absent
  const remainingRelaxation = RELAXATION - leaveRelaxation;
  const absentRelaxation    = Math.min(rawAbsentDays, remainingRelaxation);
  const effectiveAbsentDays = Math.max(0, rawAbsentDays - absentRelaxation);
  
  // Step 3: Still left? It covers half days (1 day = 2 half days)
  const halfDayRelaxation   = Math.min(halfDays, Math.floor((remainingRelaxation - absentRelaxation) * 2));
  const effectiveHalfDays   = Math.max(0, halfDays - halfDayRelaxation);

  const totalRelaxation     = leaveRelaxation + absentRelaxation + halfDayRelaxation / 2;

  // Per day salary
  const perDaySalary = totalCalendarDays > 0
    ? parseFloat((basicSalary / totalCalendarDays).toFixed(2))
    : 0;

  // Deductions
  const absentDeduction  = Math.round(perDaySalary * effectiveAbsentDays);
  const leaveDeduction   = Math.round(perDaySalary * effectiveLeaveDays);
  const halfDayDeduction = Math.round((perDaySalary / 2) * effectiveHalfDays);

  // Claimed allowances
  const totalClaimedAllowance = parsedClaimedAllowances.reduce(
    (sum, a) => sum + safeNum(a.amount), 0
  );

  // Gross earnings
  const grossEarnings = basicSalary
    + bonus
    + allowances.hra
    + allowances.travel
    + allowances.other
    + totalClaimedAllowance;

  // Net salary
  const totalDeductions = absentDeduction
    + leaveDeduction
    + halfDayDeduction
    + otherDeductions;

  const netSalary = Math.max(0, grossEarnings - totalDeductions);

  // Off days (weekly offs + holidays)
  const weekendCount = cal.offDays;

  // Build payload
  const payload = {
    employeeId,
    month: monthStr,
    year:  yearStr,
    basicSalary:  safeNum(basicSalary),
    allowances: {
      hra:    safeNum(allowances.hra),
      travel: safeNum(allowances.travel),
      other:  safeNum(allowances.other)
    },
    bonus:                 safeNum(bonus),
    claimedAllowances:     parsedClaimedAllowances,
    totalClaimedAllowance: safeNum(totalClaimedAllowance),
    grossEarnings:         safeNum(grossEarnings),
    deductions: {
      absentDeduction:  safeNum(absentDeduction),
      leaveDeduction:   safeNum(leaveDeduction),
      halfDayDeduction: safeNum(halfDayDeduction),
      other:            safeNum(otherDeductions)
    },
    totalDeductions: safeNum(totalDeductions),
    attendance: {
      totalCalendarDays:  safeNum(totalCalendarDays),
      totalWorkingDays:   safeNum(totalWorkingDays),
      presentDays:        safeNum(presentDays),
      halfDays:           safeNum(halfDays),
      leaveDays:          safeNum(leaveDays),
      rawAbsentDays:      safeNum(rawAbsentDays),
      absentDays:         safeNum(effectiveAbsentDays),
      effectiveLeaveDays: safeNum(effectiveLeaveDays),
      weekends:           safeNum(weekendCount),
      weeklyOffDays:      safeNum(cal.weeklyOffDays),
      holidayDays:        safeNum(cal.holidayDays),
      isManualAbsent:     manualAbsentDays !== null
    },
    holidays: cal.holidayList,
    relaxation: {
      absentRelaxation: safeNum(absentRelaxation),
      leaveRelaxation:  safeNum(leaveRelaxation),
      halfDayRelaxation: safeNum(halfDayRelaxation),
      totalRelaxation:  safeNum(totalRelaxation)
    },
    perDaySalary: safeNum(perDaySalary),
    netSalary:    safeNum(netSalary),
    paymentStatus: paymentStatus === "paid" ? "paid" : "unpaid",
    paidDate: (paymentStatus === "paid" && paidDate && paidDate !== "")
      ? new Date(paidDate)
      : null,
    generatedBy: generatedBy || null,
    remarks:     remarks || null
  };

  return { payload, monthStr, yearStr };
}
exports.buildLedgerPayload = buildLedgerPayload;

// ============================================================
// generateSalaryLedgerdata - save to DB
// ============================================================
exports.generateSalaryLedgerdata = async (req, res) => {
  try {
    let {
      employeeId, month, year,
      basicSalary, allowances, bonus,
      otherDeductions, remarks, manualAbsentDays,
      claimedAllowancesData,
      paymentStatus, paidDate
    } = req.body;

    // Sanitize numbers
    basicSalary     = safeNum(basicSalary);
    bonus           = safeNum(bonus);
    otherDeductions = safeNum(otherDeductions);

    allowances = {
      hra:    safeNum(allowances?.hra),
      travel: safeNum(allowances?.travel),
      other:  safeNum(allowances?.other)
    };

    manualAbsentDays = (
      manualAbsentDays === "" ||
      manualAbsentDays === undefined ||
      manualAbsentDays === null
    ) ? null : safeNum(manualAbsentDays);

    // Parse claimed allowances
    let parsedClaimedAllowances = [];
    try {
      const raw = JSON.parse(claimedAllowancesData || "[]");
      parsedClaimedAllowances = raw
        .filter(a => a.included === true)
        .map(a => ({
          allowanceId: a._id         || null,
          description: a.description || "",
          amount:      safeNum(a.amount),
          date:        a.date        || null
        }));
    } catch (e) {
      parsedClaimedAllowances = [];
    }

    // Validation
    if (!employeeId || !month || !year) {
      req.flash("error", "Employee, month and year are required");
      return res.redirect("/generate-salary-ledger");
    }

    if (basicSalary <= 0) {
      req.flash("error", "Basic salary must be greater than 0");
      return res.redirect("/generate-salary-ledger");
    }

    if (bonus < 0 || otherDeductions < 0) {
      req.flash("error", "Negative values are not allowed");
      return res.redirect("/generate-salary-ledger");
    }

    const employee = await employeeModel.findById(employeeId);
    if (!employee) {
      req.flash("error", "Employee not found");
      return res.redirect("/generate-salary-ledger");
    }

    const built = await buildLedgerPayload({
      employeeId, month, year,
      basicSalary, allowances, bonus,
      otherDeductions, remarks, manualAbsentDays,
      parsedClaimedAllowances,
      paymentStatus, paidDate,
      generatedBy: req.session?.data?.email || null
    });
    if (built.error) {
      req.flash("error", built.error);
      return res.redirect("/generate-salary-ledger");
    }
    const { payload, monthStr, yearStr } = built;

    // Save or update
    const existing = await salaryModel.findOne({
      employeeId,
      month: monthStr,
      year:  yearStr
    });

    if (existing) {
      await salaryModel.findByIdAndUpdate(
        existing._id,
        payload,
        { new: true, runValidators: true }
      );
      req.flash("success", "Salary ledger updated successfully");
    } else {
      await salaryModel.create(payload);
      req.flash("success", "Salary ledger generated successfully");
    }

    return res.redirect("/salary-ledger-list");

  } catch (error) {
    console.error("generateSalaryLedgerdata error:", error);
    req.flash("error", "Something went wrong: " + error.message);
    return res.redirect("/generate-salary-ledger");
  }
};

// ============================================================
// updatePaymentStatus
// ============================================================
exports.updatePaymentStatus = async (req, res) => {
  try {
    const { salaryId } = req.params;
    const { paymentStatus } = req.body;

    if (!["paid", "unpaid"].includes(paymentStatus)) {
      return res.json({ success: false, message: "Invalid payment status" });
    }

    const salary = await salaryModel.findByIdAndUpdate(
      salaryId,
      {
        paymentStatus,
        paidDate: paymentStatus === "paid" ? new Date() : null
      },
      { new: true }
    );

    if (!salary) {
      return res.json({ success: false, message: "Salary record not found" });
    }

    return res.json({
      success: true,
      message: "Payment status updated successfully",
      data: salary
    });

  } catch (error) {
    console.error("updatePaymentStatus error:", error);
    return res.json({ success: false, message: "Something went wrong" });
  }
};

// ============================================================
// salaryLedgerListPage
// ============================================================
exports.salaryLedgerListPage = async (req, res) => {
  try {
    res.locals.message = req.flash();

    const employees = await employeeModel.find({
      isDeleted: false,
      status: "active"
    }).select("_id name employeeId").sort({ name: 1 });

    res.render("attendence/salaryLedgerList", {
      sessiondata: req.session.data,
      employees
    });
  } catch (error) {
    console.error(error);
    res.send("Something went wrong");
  }
};

// ============================================================
// getSalaryLedgerList
// ============================================================
exports.getSalaryLedgerList = async (req, res) => {
  try {
    const { month, year, employeeId, name } = req.query;
    const filter = {};

    if (month && month !== "") filter.month = month;
    if (year  && year  !== "") filter.year  = year;

    if (employeeId && employeeId !== "") {
      const emp = await employeeModel.findOne({ employeeId: employeeId.trim() });
      if (emp) filter.employeeId = emp._id;
      else return res.json({ data: [] });
    }

    if (name && name.trim() !== "") {
      const matchingEmps = await employeeModel.find({
        name: { $regex: name.trim(), $options: "i" }
      }).select("_id");
      filter.employeeId = { $in: matchingEmps.map(e => e._id) };
    }

    const data = await salaryModel.find(filter)
      .populate("employeeId", "name employeeId designation")
      .sort({ year: -1, month: -1, createdAt: -1 });

    res.json({ data });
  } catch (error) {
    console.error("getSalaryLedgerList error:", error);
    res.json({ data: [] });
  }
};

// ============================================================
// viewSalaryLedger
// ============================================================
exports.viewSalaryLedger = async (req, res) => {
  try {
    const { id } = req.params;

    const salary = await salaryModel.findById(id).populate("employeeId");
    if (!salary) {
      req.flash("error", "Salary not found");
      return res.redirect("/salary-ledger-list");
    }

    const month = String(salary.month).padStart(2, "0");
    const year  = salary.year;

    const totalDays = new Date(parseInt(year), parseInt(month), 0).getDate();
    const cal       = await officeCalendar.loadMonth(year, month);

    const from = `${year}-${month}-01`;
    const toDate = new Date(parseInt(year), parseInt(month), 1);
    const to = `${toDate.getFullYear()}-${String(toDate.getMonth() + 1).padStart(2, "0")}-01`;

    const attendanceRecords = await attendanceModel.find({
      employeeId: salary.employeeId._id,
      date: { $gte: from, $lt: to }
    });

    const attendanceMap = {};
    attendanceRecords.forEach(a => {
      const key = safeAttendanceDateKey(a.date);
      attendanceMap[key] = a.status || "absent";
    });

    const fullMonthDates = [];
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(parseInt(year), parseInt(month) - 1, d);
      const dateStr = `${year}-${month}-${String(d).padStart(2, "0")}`;

      fullMonthDates.push({
        date:   dateStr,
        status: attendanceMap[dateStr] || (cal.isOffDay(dateStr) ? "weekend" : "absent"),
        holiday: cal.holidayName(dateStr)
      });
    }

    res.render("attendence/viewSalaryLedger", {
      salary,
      fullMonthDates,
      sessiondata: req.session.data
    });

  } catch (error) {
    console.error("viewSalaryLedger error:", error);
    res.redirect("/salary-ledger-list");
  }
};

// ============================================================
// salarySlip - payslip PDF for one ledger (same format as HR's Word slip)
// ============================================================
exports.salarySlip = async (req, res) => {
  try {
    const ledger = await salaryModel.findById(req.params.id).populate("employeeId").lean();
    if (!ledger || !ledger.employeeId) {
      req.flash("error", "Salary ledger not found");
      return res.redirect("/salary-ledger-list");
    }
    return payslip.sendPayslip(res, ledger, { download: req.query.download === "1" });
  } catch (err) {
    console.error("salarySlip error:", err);
    req.flash("error", "Could not create salary slip: " + err.message);
    return res.redirect("/salary-ledger-list");
  }
};

// ============================================================
// editSalaryLedgerPage
// ============================================================
exports.editSalaryLedgerPage = async (req, res) => {
  try {
    const { id } = req.params;

    const ledger = await salaryModel.findById(id);
    if (!ledger) {
      req.flash("error", "Salary ledger not found");
      return res.redirect("/salary-ledger-list");
    }

    const employees = await employeeModel.find({
      isDeleted: false,
      status: "active"
    }).select("_id name employeeId");

    const month = String(ledger.month).padStart(2, "0");
    const year  = ledger.year;

    const totalDays = new Date(parseInt(year), parseInt(month), 0).getDate();
    const cal       = await officeCalendar.loadMonth(year, month);

    const from   = `${year}-${month}-01`;
    const toDate = new Date(parseInt(year), parseInt(month), 1);
    const to     = `${toDate.getFullYear()}-${String(toDate.getMonth() + 1).padStart(2, "0")}-01`;

    const attendanceRecords = await attendanceModel.find({
      employeeId: ledger.employeeId,
      date: { $gte: from, $lt: to }
    });

    const attendanceMap = {};
    attendanceRecords.forEach(a => {
      attendanceMap[safeAttendanceDateKey(a.date)] = a.status;
    });

    const fullMonthDates = [];
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(parseInt(year), parseInt(month) - 1, d);
      const dateStr = `${year}-${month}-${String(d).padStart(2, "0")}`;
      fullMonthDates.push({
        date:   dateStr,
        status: attendanceMap[dateStr] || (cal.isOffDay(dateStr) ? "weekend" : "absent"),
        holiday: cal.holidayName(dateStr)
      });
    }

    res.render("attendence/editSalaryLedger", {
      sessiondata: req.session.data,
      employees,
      ledger,
      fullMonthDates,
      error:   req.flash("error")[0]   || null,
      success: req.flash("success")[0] || null
    });

  } catch (err) {
    console.error("editSalaryLedgerPage error:", err);
    req.flash("error", "Something went wrong");
    res.redirect("/salary-ledger-list");
  }
};

// ============================================================
// updateSalaryLedger
// ============================================================
exports.updateSalaryLedger = async (req, res) => {
  try {
    const { id } = req.params;

    let {
      basicSalary, allowances, bonus,
      otherDeductions, remarks, manualAbsentDays,
      attendance, paymentStatus, paidDate
    } = req.body;

    basicSalary     = safeNum(basicSalary);
    bonus           = safeNum(bonus);
    otherDeductions = safeNum(otherDeductions);

    manualAbsentDays = (
      manualAbsentDays === "" ||
      manualAbsentDays === undefined ||
      manualAbsentDays === null
    ) ? null : safeNum(manualAbsentDays);

    allowances = {
      hra:    safeNum(allowances?.hra),
      travel: safeNum(allowances?.travel),
      other:  safeNum(allowances?.other)
    };

    const ledger = await salaryModel.findById(id);
    if (!ledger) {
      req.flash("error", "Ledger not found");
      return res.redirect("/salary-ledger-list");
    }

    const month = String(ledger.month).padStart(2, "0");
    const year  = ledger.year;

    const cal               = await officeCalendar.loadMonth(year, month);
    const totalCalendarDays = cal.totalCalendarDays;
    const totalWorkingDays  = cal.workingDays;

    // Off days (weekly offs + holidays)
    const weekendCount = cal.offDays;

    // Process attendance updates
    let presentDays = 0;
    let halfDays    = 0;

    if (attendance && typeof attendance === "object") {
      for (const date in attendance) {
        const status  = attendance[date]?.toLowerCase().trim();
        if (cal.isOffDay(date)) continue;

        if (status === "present")   presentDays++;
        if (status === "half-day")  halfDays++;

        await attendanceModel.findOneAndUpdate(
          { employeeId: ledger.employeeId, date },
          { employeeId: ledger.employeeId, date, status },
          { upsert: true, new: true }
        );
      }
    }

    // Leaves
    const from   = `${year}-${month}-01`;
    const toDate = new Date(parseInt(year), parseInt(month), 1);
    const to     = `${toDate.getFullYear()}-${String(toDate.getMonth() + 1).padStart(2, "0")}-01`;

    const leaves = await leaveModel.find({
      employeeId: ledger.employeeId,
      status:     "approved",
      fromDate:   { $gte: new Date(from) },
      toDate:     { $lt:  new Date(to) }
    });
    const leaveDays = countLeaveDays(leaves, cal, from, to);

    // Raw absent days
    const rawAbsentDays = manualAbsentDays !== null
      ? Math.max(0, manualAbsentDays)
      : Math.max(0, totalWorkingDays - presentDays - halfDays - leaveDays);

    // ══════════════════════════════════════════════════════
    // 1-day relaxation - LEAVE FIRST, then ABSENT
    // ══════════════════════════════════════════════════════
    const RELAXATION          = 1;
    
    // Step 1: Apply to leave first
    const leaveRelaxation     = Math.min(leaveDays, RELAXATION);
    const effectiveLeaveDays  = Math.max(0, leaveDays - leaveRelaxation);
    
    // Step 2: Remaining goes to absent
    const remainingRelaxation = RELAXATION - leaveRelaxation;
    const absentRelaxation    = Math.min(rawAbsentDays, remainingRelaxation);
    const effectiveAbsentDays = Math.max(0, rawAbsentDays - absentRelaxation);
    
    // Step 3: Still left? It covers half days (1 day = 2 half days)
    const halfDayRelaxation   = Math.min(halfDays, Math.floor((remainingRelaxation - absentRelaxation) * 2));
    const effectiveHalfDays   = Math.max(0, halfDays - halfDayRelaxation);

    const totalRelaxation     = leaveRelaxation + absentRelaxation + halfDayRelaxation / 2;

    // Per day salary
    const perDaySalary = totalCalendarDays > 0
      ? parseFloat((basicSalary / totalCalendarDays).toFixed(2))
      : 0;

    // Deductions
    const absentDeduction  = Math.round(perDaySalary * effectiveAbsentDays);
    const leaveDeduction   = Math.round(perDaySalary * effectiveLeaveDays);
    const halfDayDeduction = Math.round((perDaySalary / 2) * effectiveHalfDays);

    // Keep existing claimed allowances
    const existingClaimedAllowances = ledger.claimedAllowances || [];
    const totalClaimedAllowance = existingClaimedAllowances.reduce(
      (sum, a) => sum + safeNum(a.amount), 0
    );

    // Gross earnings
    const grossEarnings = basicSalary
      + bonus
      + allowances.hra
      + allowances.travel
      + allowances.other
      + totalClaimedAllowance;

    // Total deductions & net salary
    const totalDeductions = absentDeduction
      + leaveDeduction
      + halfDayDeduction
      + otherDeductions;

    const netSalary = Math.max(0, grossEarnings - totalDeductions);

    // Build update payload
    const updatePayload = {
      basicSalary:  safeNum(basicSalary),
      allowances,
      bonus:        safeNum(bonus),
      totalClaimedAllowance: safeNum(totalClaimedAllowance),
      grossEarnings: safeNum(grossEarnings),
      deductions: {
        absentDeduction:  safeNum(absentDeduction),
        leaveDeduction:   safeNum(leaveDeduction),
        halfDayDeduction: safeNum(halfDayDeduction),
        other:            safeNum(otherDeductions)
      },
      totalDeductions: safeNum(totalDeductions),
      attendance: {
        totalCalendarDays:  safeNum(totalCalendarDays),
        totalWorkingDays:   safeNum(totalWorkingDays),
        presentDays:        safeNum(presentDays),
        halfDays:           safeNum(halfDays),
        leaveDays:          safeNum(leaveDays),
        rawAbsentDays:      safeNum(rawAbsentDays),
        absentDays:         safeNum(effectiveAbsentDays),
        effectiveLeaveDays: safeNum(effectiveLeaveDays),
        weekends:           safeNum(weekendCount),
        weeklyOffDays:      safeNum(cal.weeklyOffDays),
        holidayDays:        safeNum(cal.holidayDays),
        isManualAbsent:     manualAbsentDays !== null
      },
      holidays: cal.holidayList,
      relaxation: {
        absentRelaxation: safeNum(absentRelaxation),
        leaveRelaxation:  safeNum(leaveRelaxation),
        halfDayRelaxation: safeNum(halfDayRelaxation),
        totalRelaxation:  safeNum(totalRelaxation)
      },
      perDaySalary: safeNum(perDaySalary),
      netSalary:    safeNum(netSalary),
      remarks:      remarks || null,
      paymentStatus: paymentStatus === "paid" ? "paid" : "unpaid",
      paidDate: (paymentStatus === "paid" && paidDate && paidDate !== "")
        ? new Date(paidDate)
        : null
    };

    await salaryModel.findByIdAndUpdate(id, updatePayload, { runValidators: true });

    req.flash("success", "Salary ledger updated successfully");
    res.redirect("/salary-ledger-list");

  } catch (err) {
    console.error("updateSalaryLedger error:", err);
    req.flash("error", "Update failed: " + err.message);
    res.redirect("/salary-ledger-list");
  }
};

// ============================================================
// Employee Leave Functions
// ============================================================
exports.employeeLeaveListPage = async (req, res) => {
  try {
    res.locals.message = req.flash();

    const { status, leaveType, month, year, search } = req.query;
    const filter = {};

    if (status)    filter.status    = status;
    if (leaveType) filter.leaveType = leaveType;

    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end   = new Date(year, month, 0);
      filter.fromDate = { $gte: start, $lte: end };
    }

    if (search) {
      const matchingEmployees = await employeeModel.find({
        name: { $regex: search, $options: "i" }
      }).select("_id");
      filter.employeeId = { $in: matchingEmployees.map(e => e._id) };
    }

    const leaves = await leaveModel
      .find(filter)
      .populate("employeeId", "name employeeId designation")
      .sort({ createdAt: -1 });

    const allLeaves = await leaveModel.find({});
    const summary = {
      total:    allLeaves.length,
      pending:  allLeaves.filter(l => l.status === "pending").length,
      approved: allLeaves.filter(l => l.status === "approved").length,
      rejected: allLeaves.filter(l => l.status === "rejected").length
    };

    res.render("employee/employeeLeaveList", {
      sessiondata: req.session.data,
      leaves,
      summary,
      filters: {
        status:    status    || '',
        leaveType: leaveType || '',
        month:     month     || '',
        year:      year      || '',
        search:    search    || ''
      }
    });

  } catch (error) {
    console.error("employeeLeaveListPage error:", error);
    res.send("Something went wrong");
  }
};

exports.getAllLeaves = async (req, res) => {
  try {
    const { status, leaveType, employeeId, month, year } = req.query;
    const filter = {};

    if (status)     filter.status     = status;
    if (leaveType)  filter.leaveType  = leaveType;
    if (employeeId) filter.employeeId = employeeId;

    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end   = new Date(year, month, 0);
      filter.fromDate = { $gte: start, $lte: end };
    }

    const leaves = await leaveModel
      .find(filter)
      .populate("employeeId", "name employeeId designation department")
      .populate("reviewedBy", "name")
      .sort({ createdAt: -1 });

    const summary = {
      total:     leaves.length,
      pending:   leaves.filter(l => l.status === "pending").length,
      approved:  leaves.filter(l => l.status === "approved").length,
      rejected:  leaves.filter(l => l.status === "rejected").length,
      cancelled: leaves.filter(l => l.status === "cancelled").length
    };

    return res.json({ success: true, data: { summary, leaves } });

  } catch (error) {
    console.error("getAllLeaves error:", error);
    return res.json({ success: false, message: "Something went wrong" });
  }
};

exports.reviewLeave = async (req, res) => {
  try {
    const { leaveId }                = req.params;
    const { status, adminRemarks }   = req.body;

    if (!["approved", "rejected"].includes(status)) {
      req.flash("error", "Status must be approved or rejected");
      return res.redirect("/employee-leave-list");
    }

    const leave = await leaveModel.findById(leaveId);
    if (!leave) {
      req.flash("error", "Leave not found");
      return res.redirect("/employee-leave-list");
    }

    if (!["pending", "rejected"].includes(leave.status)) {
      req.flash("error", "Only pending or rejected leaves can be reviewed");
      return res.redirect("/employee-leave-list");
    }

    if (leave.status === "cancelled") {
      req.flash("error", "Cancelled leaves cannot be reviewed");
      return res.redirect("/employee-leave-list");
    }

    leave.status       = status;
    leave.adminRemarks = adminRemarks || null;
    leave.reviewedBy   = req.session.data._id;
    leave.reviewedAt   = new Date();
    await leave.save();

    if (status === "approved") {
      const currentYear = new Date().getFullYear();
      await leaveBalanceModel.findOneAndUpdate(
        { employeeId: leave.employeeId, year: currentYear },
        {
          $inc: {
            [`${leave.leaveType}.used`]:      leave.totalDays,
            [`${leave.leaveType}.remaining`]: -leave.totalDays
          }
        }
      );
    }

    req.flash("success", `Leave ${status} successfully`);
    return res.redirect("/employee-leave-list");

  } catch (error) {
    console.error("reviewLeave error:", error);
    req.flash("error", "Something went wrong");
    return res.redirect("/employee-leave-list");
  }
};