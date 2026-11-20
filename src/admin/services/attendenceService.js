const attendenceModel = require("../../models/attendenceModel");
const officeCalendar = require("../../utils/officeCalendar");
const leaveModel = require("../../models/leaveModel");
const mongoose = require("mongoose");

exports.getTodayAttendancePage = async (req, res) => {
  try {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // IST, same as app clock-in

    const attendance = await attendenceModel.aggregate([
      {
        $match: { date: today }
      },
      {
        $lookup: {
          from: "employees",
          localField: "employeeId",
          foreignField: "_id",
          as: "employee"
        }
      },
      {
        $unwind: "$employee"
      },

    ]);

    return {
      success: true,
      attendance
    }
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong"
    }
  }
}

exports.getTodayAttendance = async (req, res) => {
  try {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // IST, same as app clock-in

    const attendance = await attendenceModel.aggregate([
      {
        $match: { date: today }
      },
      {
        $lookup: {
          from: "employees",
          localField: "employeeId",
          foreignField: "_id",
          as: "employee"
        }
      },
      {
        $unwind: "$employee"
      },
      {
        $addFields: {
          employeeName: "$employee.name",
          email: "$employee.email",
          designation: "$employee.designation"

        }
      }
    ]);


    return {
      success: true,
      attendance
    }
  }
  catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong"
    }
  }
}

exports.getAllAttendancePage = async (req) => {
  try {
    const { employee, status, month } = req.query;

    const matchStage = {};

    if (employee) {
      matchStage.employeeId = new mongoose.Types.ObjectId(employee);
    }

    let selectedMonth = month;

    if (!selectedMonth) {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      selectedMonth = `${y}-${String(m).padStart(2, "0")}`;
    }

    const [y, m] = selectedMonth.split("-");
    const startDate = new Date(y, m - 1, 1);
    const endDate = new Date(y, m, 0);

    // =======================
    // EMPLOYEE LIST MODE
    // =======================
    if (!employee) {
      const employees = await attendenceModel.aggregate([
        {
          $lookup: {
            from: "employees",
            localField: "employeeId",
            foreignField: "_id",
            as: "employee"
          }
        },
        { $unwind: "$employee" },
        {
          $group: {
            _id: "$employeeId",
            employeeName: { $first: "$employee.name" },
            email: { $first: "$employee.email" },
            designation: { $first: "$employee.designation" }
          }
        },
        {
          $project: {
            employeeId: "$_id",
            employeeName: 1,
            email: 1,
            designation: 1
          }
        }
      ]);

      return { type: "employee", data: employees };
    }

    // =======================
    // ATTENDANCE MODE
    // =======================
    const pipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: "employees",
          localField: "employeeId",
          foreignField: "_id",
          as: "employee"
        }
      },
      { $unwind: "$employee" },
      {
        $addFields: {
          dateObj: {
            $dateFromString: {
              dateString: "$date",
              onError: null,
              onNull: null
            }
          }
        }
      },
      {
        $match: {
          dateObj: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $addFields: {
          dayOfWeek: { $dayOfWeek: "$dateObj" },
          dayOfMonth: { $dayOfMonth: "$dateObj" }
        }
      },
      {
        $project: {
          date: 1,
          clockInTime: 1,
          clockOutTime: 1,
          status: 1,
          clockInAddress: { $ifNull: ["$clockInAddress", "-"] },
          clockOutAddress: { $ifNull: ["$clockOutAddress", "-"] },
          employeeName: "$employee.name",
          email: "$employee.email",
          designation: "$employee.designation",
          dayOfWeek: 1,
          dayOfMonth: 1
        }
      },
      { $sort: { dateObj: 1 } }
    ];

    const attendance = await attendenceModel.aggregate(pipeline);

    // ── FETCH APPROVED LEAVES FOR THIS EMPLOYEE IN THIS MONTH ──
    const leaveRecords = employee
      ? await leaveModel.find({
        employeeId: new mongoose.Types.ObjectId(employee),
        status: "approved",
        $or: [
          {
            fromDate: { $lte: endDate },
            toDate: { $gte: startDate }
          },
          {
            halfDayDate: { $gte: startDate, $lte: endDate }
          }
        ]
      }).lean()
      : [];

    // ── BUILD A DATE → LEAVE MAP ──
    function toKey(d) {
      const dt = new Date(d);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    const leaveMap = {};
    leaveRecords.forEach(leave => {
      if (leave.durationType === "half-day" && leave.halfDayDate) {
        const key = toKey(leave.halfDayDate);
        leaveMap[key] = leave;
      } else {
        const from = new Date(leave.fromDate);
        const to = new Date(leave.toDate || leave.fromDate);
        const cur = new Date(from);
        while (cur <= to) {
          leaveMap[toKey(cur)] = leave;
          cur.setDate(cur.getDate() + 1);
        }
      }
    });

    // Office off days: weekly offs + holidays from Admin > Office Calendar
    const officeCal = await officeCalendar.loadCalendar(startDate, endDate);

    // ── BUILD FULL MONTH DATE LIST ──
    const allDates = [];
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      allDates.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    // ── MAP EXISTING ATTENDANCE RECORDS BY DATE KEY ──
    const recordMap = {};
    attendance.forEach(rec => {
      recordMap[toKey(new Date(rec.date))] = rec;
    });

    // ── EMPLOYEE DETAILS ──
    let employeeDetails = null;
    if (attendance.length > 0) {
      employeeDetails = {
        name: attendance[0].employeeName,
        email: attendance[0].email,
        designation: attendance[0].designation
      };
    }

    // ── MERGE ──
    let mergedData = allDates.map(dateObj => {
      const key = toKey(dateObj);
      const dow = dateObj.getDay();
      const mongoDow = dow + 1;
      const domNum = dateObj.getDate();
      const weekNum = Math.ceil(domNum / 7);
      const offReason = officeCal.offReason(dateObj);
      const isWeekend = !!offReason;
      const holidayName = offReason && offReason.type === "holiday" ? offReason.label : null;

      const leave = leaveMap[key] || null;

      let leaveInfo = null;
      if (leave) {
        leaveInfo = {
          leaveId: leave._id,
          leaveType: leave.leaveType,
          durationType: leave.durationType,
          halfDaySession: leave.halfDaySession || null,
          reason: leave.reason,
          totalDays: leave.totalDays
        };
      }

      if (recordMap[key]) {
        return {
          ...recordMap[key],
          dayOfWeek: mongoDow,
          dayOfMonth: domNum,
          isWeekend,
          holidayName,
          isFilled: false,
          leave: leaveInfo
        };
      }

      let syntheticStatus = "no-record";
      if (isWeekend) syntheticStatus = "weekend";
      if (leaveInfo) syntheticStatus = "on-leave";

      return {
        _id: null,
        date: `${dateObj.getFullYear()}-${String(dateObj.getMonth()+1).padStart(2,'0')}-${String(dateObj.getDate()).padStart(2,'0')}`,
        clockInTime: null,
        clockOutTime: null,
        status: syntheticStatus,
        clockInAddress: "-",
        clockOutAddress: "-",
        employeeName: employeeDetails?.name || "",
        email: employeeDetails?.email || "",
        designation: employeeDetails?.designation || "",
        dayOfWeek: mongoDow,
        dayOfMonth: domNum,
        isWeekend,
        holidayName,
        isFilled: true,
        leave: leaveInfo
      };
    });

    // ── APPLY STATUS FILTER TO MERGED DATA ──
    if (status) {
      mergedData = mergedData.filter(record => {
        switch (status) {
          case "present":
            return record.status === "present";
          case "half-day":
            return record.status === "half-day";
          case "absent":
            // Include absent + no-record, but exclude weekends and leaves
            return record.status === "absent" || record.status === "no-record" || record.status === "on-leave";
          default:
            return true;
        }
      });
    }

    return {
      type: "attendance",
      data: mergedData,
      employee: employeeDetails
    };
  } catch (err) {
    console.log(err);
    return { type: "employee", data: [] };
  }
};
exports.getAttendanceSummary = async (req) => {
  try {
    const { month, employee } = req.query;

    const matchStage = {};


    if (month) {
      const start = new Date(month + "-01");
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);

      matchStage.date = {
        $gte: start.toISOString().split("T")[0],
        $lt: end.toISOString().split("T")[0],
      };
    }


    if (employee) {
      matchStage.employeeId = new mongoose.Types.ObjectId(employee);
    }

    const data = await attendenceModel.aggregate([
      { $match: matchStage },


      {
        $lookup: {
          from: "employees",
          localField: "employeeId",
          foreignField: "_id",
          as: "employee",
        },
      },
      { $unwind: "$employee" },


      {
        $addFields: {
          workHours: {
            $cond: [
              { $and: ["$clockInTime", "$clockOutTime"] },
              {
                $divide: [
                  { $subtract: ["$clockOutTime", "$clockInTime"] },
                  1000 * 60 * 60,
                ],
              },
              0,
            ],
          },
        },
      },


      {
        $group: {
          _id: "$employeeId",
          name: { $first: "$employee.name" },
          email: { $first: "$employee.email" },
          designation: { $first: "$employee.designation" },

          totalDays: { $sum: 1 },

          present: {
            $sum: { $cond: [{ $eq: ["$status", "present"] }, 1, 0] },
          },
          halfday: {
            $sum: { $cond: [{ $eq: ["$status", "half-day"] }, 1, 0] },
          },
          absent: {
            $sum: { $cond: [{ $eq: ["$status", "absent"] }, 1, 0] },
          },

          totalHours: { $sum: "$workHours" },
        },
      },

      { $sort: { totalDays: -1 } },
    ]);

    return { success: true, data };
  } catch (error) {
    console.error(error);
    return { success: false, data: [] };
  }
};

exports.updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { clockInTime, clockOutTime, status } = req.body;

    // Find existing record to get the date
    const existingRecord = await attendenceModel.findById(id);
    if (!existingRecord) {
      return { success: false, message: "Attendance record not found" };
    }

    // Get the date from existing record
    const dateOnly = typeof existingRecord.date === 'string' 
      ? existingRecord.date 
      : existingRecord.date.toISOString().split("T")[0];

    // Simple datetime creation - NO timezone conversion needed
    const getUTCDateTime = (dateStr, timeStr) => {
      const [year, month, day] = dateStr.split('-').map(Number);
      const [hours, minutes] = timeStr.split(':').map(Number);
      
      // Just create the date as-is in UTC
      return new Date(Date.UTC(year, month - 1, day, hours, minutes, 0, 0));
    };

    // Create proper datetime objects
    const update = {
      status
    };

    // Only update clockInTime if provided
    if (clockInTime && clockInTime.trim() !== "") {
      update.clockInTime = getUTCDateTime(dateOnly, clockInTime);
    }

    // Only update clockOutTime if provided
    if (clockOutTime && clockOutTime.trim() !== "") {
      update.clockOutTime = getUTCDateTime(dateOnly, clockOutTime);
    } else {
      update.clockOutTime = null;
    }

    // Update the record
    const updatedRecord = await attendenceModel.findByIdAndUpdate(
      id,
      update,
      { new: true }
    );

    console.log("Attendance updated:", updatedRecord._id);
    return { 
      success: true, 
      message: "Attendance record updated successfully",
      data: updatedRecord
    };
  } catch (error) {
    console.error("Update attendance error:", error);
    return { success: false, message: "Something went wrong" };
  }
};

exports.createAttendance = async (req) => {
  try {
   
    const { 
      employeeId, 
      date, 
      clockInTime, 
      clockOutTime, 
      status,
      clockInLocation, 
      clockOutLocation, 
      clockInAddress, 
      clockOutAddress 
    } = req.body;

    // Validate required fields
    if (!employeeId || !date || !clockInTime) {
      throw new Error("Employee ID, date, and clock in time are required");
    }

    // Parse date string (YYYY-MM-DD format)
    const dateOnly = date.includes("T") 
      ? date.split("T")[0] 
      : date;

    // Simple datetime creation - NO timezone conversion needed
    const getUTCDateTime = (dateStr, timeStr) => {
      const [year, month, day] = dateStr.split('-').map(Number);
      const [hours, minutes] = timeStr.split(':').map(Number);
      
      // Just create the date as-is in UTC
      return new Date(Date.UTC(year, month - 1, day, hours, minutes, 0, 0));
    };

    const clockIn = getUTCDateTime(dateOnly, clockInTime);

    // Create clock out datetime (only if provided)
    let clockOut = null;
    if (clockOutTime && clockOutTime.trim() !== "") {
      clockOut = getUTCDateTime(dateOnly, clockOutTime);
    }

    // Check if record already exists for this employee and date
    const existingRecord = await attendenceModel.findOne({
      employeeId: new mongoose.Types.ObjectId(employeeId),
      date: dateOnly
    });

    if (existingRecord) {
      throw new Error("Attendance record already exists for this date");
    }

    // Create the record
    const record = await attendenceModel.create({
      employeeId: new mongoose.Types.ObjectId(employeeId),
      date: dateOnly,
      clockInTime: clockIn,
      clockOutTime: clockOut,
      clockInAddress: clockInAddress || null,
      clockOutAddress: clockOutAddress || null,
      clockInLocation: clockInLocation
        ? { 
            latitude: parseFloat(clockInLocation.latitude), 
            longitude: parseFloat(clockInLocation.longitude) 
          }
        : null,
      clockOutLocation: clockOutLocation
        ? { 
            latitude: parseFloat(clockOutLocation.latitude), 
            longitude: parseFloat(clockOutLocation.longitude) 
          }
        : null,
      status: status || "present"
    });

    console.log("Attendance record created successfully:", record._id);
    return record;
  } catch (err) {
    console.error("Create attendance error:", err);
    throw new Error(err.message || "Something went wrong");
  }
};