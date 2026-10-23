const mongoose = require("mongoose");
const leaveBalanceModel = require("../../models/leaveBalanceModel");
const leaveModel = require("../../models/leaveModel");
const salaryModel = require("../../models/salaryLedgerModel");



// =========================
// ✅ HELPER: Parse date string safely as UTC Date
// Handles both "2026-06-18" and "2026-06-18T00:00:00.000Z"
// =========================
const parseUTCDate = (dateStr) => {
  const datePart = dateStr.split("T")[0]; // strip time if present
  return new Date(datePart + "T00:00:00.000Z");
};

// =========================
// ✅ HELPER: Check if a date is a 2nd or 4th Saturday
// =========================
const isSecondOrFourthSaturday = (date) => {
  const day = date.getUTCDay();
  if (day !== 6) return false; // not a Saturday

  const dateOfMonth = date.getUTCDate();
  const weekNumber = Math.ceil(dateOfMonth / 7);

  return weekNumber === 2 || weekNumber === 4;
};

// =========================
// ✅ HELPER: Check if a date is a holiday (Sunday + 2nd/4th Saturday)
// =========================
const isHoliday = (date) => {
  const day = date.getUTCDay();
  if (day === 0) return true;                    // Sunday always off
  if (isSecondOrFourthSaturday(date)) return true; // 2nd & 4th Saturday off
  return false;
};

// =========================
// ✅ APPLY LEAVE
// =========================
exports.applyLeave = async (req, res) => {
  try {
    const employeeId = req.user.id;

    const {
      leaveType,
      durationType,
      fromDate,
      toDate,
      halfDayDate,
      halfDaySession,
      reason,
    } = req.body;

    // 🔹 Basic validation
    if (!leaveType || !durationType || !reason) {
      return {
        success: false,
        message: "leaveType, durationType and reason are required",
      };
    }

    let totalDays = 0;
    let startDate = null;
    let endDate = null;

    // =========================
    // ✅ HALF DAY
    // =========================
    if (durationType === "half-day") {
      if (!halfDayDate || !halfDaySession) {
        return {
          success: false,
          message: "halfDayDate and halfDaySession are required",
        };
      }

      const parsedDate = parseUTCDate(halfDayDate);

      if (isHoliday(parsedDate)) {
        return {
          success: false,
          message: "Cannot apply leave on weekends",
        };
      }

      totalDays = 0.5;
      startDate = parsedDate;
      endDate = parsedDate;
    }

    // =========================
    // ✅ SINGLE DAY
    // =========================
    else if (durationType === "single") {
      if (!fromDate) {
        return {
          success: false,
          message: "fromDate is required for single day leave",
        };
      }

      const parsedDate = parseUTCDate(fromDate);

      if (isHoliday(parsedDate)) {
        return {
          success: false,
          message: "Cannot apply leave on weekends",
        };
      }

      totalDays = 1;
      startDate = parsedDate;
      endDate = parsedDate;
    }

    // =========================
    // ✅ MULTIPLE DAYS
    // =========================
    else if (durationType === "multiple") {
      if (!fromDate || !toDate) {
        return {
          success: false,
          message: "fromDate and toDate are required",
        };
      }

      const from = parseUTCDate(fromDate);
      const to = parseUTCDate(toDate);

      if (to < from) {
        return {
          success: false,
          message: "toDate cannot be before fromDate",
        };
      }

      let count = 0;
      let current = new Date(from);

      while (current <= to) {
        if (!isHoliday(current)) count++;
        current.setUTCDate(current.getUTCDate() + 1);
      }

      if (count === 0) {
        return {
          success: false,
          message: "Selected dates contain only weekends",
        };
      }

      totalDays = count;
      startDate = from;
      endDate = to;
    } else {
      return {
        success: false,
        message: "Invalid durationType",
      };
    }

    // =========================
    // ✅ LEAVE BALANCE CHECK
    // =========================
    const currentYear = new Date().getFullYear();

    let balance = await leaveBalanceModel.findOne({
      employeeId,
      year: currentYear,
    });

    if (!balance) {
      balance = await leaveBalanceModel.create({
        employeeId,
        year: currentYear,
      });
    }

    if (!balance[leaveType] || balance[leaveType].remaining < totalDays) {
      return {
        success: false,
        message: `Insufficient ${leaveType} leave balance. Available: ${
          balance[leaveType]?.remaining || 0
        } days`,
      };
    }

    // =========================
    // ✅ OVERLAP CHECK
    // =========================
    const overlap = await leaveModel.findOne({
      employeeId,
      status: { $in: ["pending", "approved"] },
      fromDate: { $lte: endDate },
      toDate: { $gte: startDate },
    });

    if (overlap) {
      return {
        success: false,
        message: "Overlapping leave exists",
      };
    }

    // =========================
    // ✅ CREATE LEAVE OBJECT
    // =========================
    const leaveData = {
      employeeId,
      leaveType,
      durationType,
      fromDate: startDate,
      toDate: endDate,
      totalDays,
      reason,
      status: "pending",
    };

    if (durationType === "half-day") {
      leaveData.halfDayDate = startDate;
      leaveData.halfDaySession = halfDaySession;
    }

    // =========================
    // ✅ SAVE
    // =========================
    const leave = await leaveModel.create(leaveData);

    return {
      success: true,
      message: "Leave applied successfully",
      data: leave,
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong",
    };
  }
};

// =========================
// ✅ EDIT LEAVE
// =========================
exports.editLeave = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const leaveId = req.params.id;

    const {
      leaveType,
      durationType,
      fromDate,
      toDate,
      halfDayDate,
      halfDaySession,
      reason,
    } = req.body;

    // 🔹 Basic validation
    if (!leaveType || !durationType || !reason) {
      return {
        success: false,
        message: "leaveType, durationType and reason are required",
      };
    }

    // 🔹 Find the existing leave
    const existingLeave = await leaveModel.findOne({
      _id: leaveId,
      employeeId,
    });
    if (!existingLeave) {
      return {
        success: false,
        message: "Leave not found",
      };
    }

    // 🔹 Only pending leaves can be edited
    if (existingLeave.status !== "pending") {
      return {
        success: false,
        message: `Leave cannot be edited as it is already ${existingLeave.status}`,
      };
    }

    let totalDays = 0;
    let startDate = null;
    let endDate = null;

    // =========================
    // ✅ HALF DAY
    // =========================
    if (durationType === "half-day") {
      if (!halfDayDate || !halfDaySession) {
        return {
          success: false,
          message: "halfDayDate and halfDaySession are required",
        };
      }

      const parsedDate = parseUTCDate(halfDayDate);

      if (isHoliday(parsedDate)) {
        return {
          success: false,
          message: "Cannot apply leave on weekends",
        };
      }

      totalDays = 0.5;
      startDate = parsedDate;
      endDate = parsedDate;
    }

    // =========================
    // ✅ SINGLE DAY
    // =========================
    else if (durationType === "single") {
      if (!fromDate) {
        return {
          success: false,
          message: "fromDate is required for single day leave",
        };
      }

      const parsedDate = parseUTCDate(fromDate);

      if (isHoliday(parsedDate)) {
        return {
          success: false,
          message: "Cannot apply leave on weekends",
        };
      }

      totalDays = 1;
      startDate = parsedDate;
      endDate = parsedDate;
    }

    // =========================
    // ✅ MULTIPLE DAYS
    // =========================
    else if (durationType === "multiple") {
      if (!fromDate || !toDate) {
        return {
          success: false,
          message: "fromDate and toDate are required",
        };
      }

      const from = parseUTCDate(fromDate);
      const to = parseUTCDate(toDate);

      if (to < from) {
        return {
          success: false,
          message: "toDate cannot be before fromDate",
        };
      }

      let count = 0;
      let current = new Date(from);

      while (current <= to) {
        if (!isHoliday(current)) count++;
        current.setUTCDate(current.getUTCDate() + 1);
      }

      if (count === 0) {
        return {
          success: false,
          message: "Selected dates contain only weekends",
        };
      }

      totalDays = count;
      startDate = from;
      endDate = to;
    } else {
      return {
        success: false,
        message: "Invalid durationType",
      };
    }

    // =========================
    // ✅ LEAVE BALANCE CHECK
    // =========================
    const currentYear = new Date().getFullYear();
    const balance = await leaveBalanceModel.findOne({
      employeeId,
      year: currentYear,
    });

    if (!balance) {
      return {
        success: false,
        message: "Leave balance not found",
      };
    }

    const currentUsedForType = await leaveModel.aggregate([
      {
        $match: {
          employeeId,
          _id: { $ne: new mongoose.Types.ObjectId(leaveId) },
          status: { $in: ["pending", "approved"] },
          leaveType: leaveType,
          fromDate: {
            $gte: new Date(`${currentYear}-01-01T00:00:00.000Z`),
            $lte: new Date(`${currentYear}-12-31T23:59:59.999Z`),
          },
        },
      },
      {
        $group: {
          _id: null,
          totalUsed: { $sum: "$totalDays" },
        },
      },
    ]);

    const totalUsed =
      currentUsedForType.length > 0 ? currentUsedForType[0].totalUsed : 0;
    const totalAllowed = balance[leaveType]?.total || 0;
    const available = totalAllowed - totalUsed;

    if (available < totalDays) {
      return {
        success: false,
        message: `Insufficient ${leaveType} leave balance. Available: ${available} days`,
      };
    }

    // =========================
    // ✅ OVERLAP CHECK (EXCLUDING CURRENT LEAVE)
    // =========================
    const overlap = await leaveModel.findOne({
      _id: { $ne: leaveId },
      employeeId,
      status: { $in: ["pending", "approved"] },
      fromDate: { $lte: endDate },
      toDate: { $gte: startDate },
    });

    if (overlap) {
      return {
        success: false,
        message: "Overlapping leave exists",
      };
    }

    // =========================
    // ✅ UPDATE LEAVE OBJECT
    // =========================
    existingLeave.leaveType = leaveType;
    existingLeave.durationType = durationType;
    existingLeave.fromDate = startDate;
    existingLeave.toDate = endDate;
    existingLeave.totalDays = totalDays;
    existingLeave.reason = reason;

    if (durationType === "half-day") {
      existingLeave.halfDayDate = startDate;
      existingLeave.halfDaySession = halfDaySession;
    } else {
      existingLeave.halfDayDate = undefined;
      existingLeave.halfDaySession = undefined;
    }

    await existingLeave.save();

    return  {
      success: true,
      message: "Leave updated successfully",
      data: existingLeave,
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong",
    };
  }
};

exports.getMyLeaves = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { status, leaveType } = req.query;

    const filter = { employeeId };
    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;
    console.log("Filter for fetching leaves:", filter);

    // 🔹 Get all leaves (for listing)
    const leaves = await leaveModel.find(filter).sort({ updatedAt: -1 });

    // =========================
    // ✅ GET CURRENT YEAR BALANCE
    // =========================
    const currentYear = new Date().getFullYear();

    let balance = await leaveBalanceModel.findOne({
      employeeId,
      year: currentYear,
    });

    if (!balance) {
      balance = await leaveBalanceModel.create({
        employeeId,
        year: currentYear,
      });
    }

    // =========================
    // ✅ RECALCULATE USED LEAVES
    // =========================
    const usedLeaves = await leaveModel.aggregate([
      {
        $match: {
          employeeId,
          status: { $in: ["pending", "approved"] },
          fromDate: {
            $gte: new Date(`${currentYear}-01-01`),
            $lte: new Date(`${currentYear}-12-31`),
          },
        },
      },
      {
        $group: {
          _id: "$leaveType",
          totalUsed: { $sum: "$totalDays" },
        },
      },
    ]);

    // Convert aggregation result to object
    const usedMap = {};
    usedLeaves.forEach((item) => {
      usedMap[item._id] = item.totalUsed;
    });

    // =========================
    // ✅ CALCULATE REMAINING
    // =========================
    const recalculatedBalance = {};

    Object.keys(balance.toObject()).forEach((key) => {
      if (
        key === "_id" ||
        key === "employeeId" ||
        key === "year" ||
        key === "__v"
      )
        return;

      const total = balance[key]?.total || 0;
      const used = usedMap[key] || 0;

      recalculatedBalance[key] = {
        total,
        used,
        remaining: total - used,
      };
    });

    // =========================
    // ✅ RESPONSE
    // =========================
    return {
      success: true,
      data: {
        leaves,
        balance: recalculatedBalance,
      },
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong",
    };
  }
};

exports.myOwnSalaryLedger = async (req, res) => {
  try {
    const employeeId = req.params.employeeId;
    const { month, year } = req.query;

    const filter = { employeeId };
    if (month) filter.month = String(month).padStart(2, "0");
    if (year) filter.year = String(year);

    // Fetch own salary records
    const salaryRecords = await salaryModel
      .find(filter)
      .sort({ year: -1, month: -1 });

    // Summary of own records
    const allOwnRecords = await salaryModel.find({ employeeId });
    const summary = {
      total: allOwnRecords.length,
      paid: allOwnRecords.filter((s) => s.paymentStatus === "paid").length,
      unpaid: allOwnRecords.filter((s) => s.paymentStatus === "unpaid").length,
      pending: allOwnRecords.filter((s) => s.paymentStatus === "pending")
        .length,
      totalEarned: allOwnRecords
        .filter((s) => s.paymentStatus === "paid")
        .reduce((sum, s) => sum + s.netSalary, 0),
    };

    // Leave balance
    const currentYear = new Date().getFullYear();
    const leaveBalance = await leaveBalanceModel.findOne({
      employeeId,
      year: currentYear,
    });

    console.log("salaryRecords", salaryRecords);
    console.log("summary", summary);
    console.log("leaveBalance", leaveBalance);

    //  Return everything together
    return {
      success: true,
      data: {
        salaryRecords,
        summary,
        leaveBalance,
      },
    };
  } catch (error) {
    console.error(error);
    return { success: false, message: "Something went wrong" };
  }
};
