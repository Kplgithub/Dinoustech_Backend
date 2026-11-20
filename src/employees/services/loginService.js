const employeeModel = require("../../models/employee-model");
const officeCalendar = require("../../utils/officeCalendar");
const attendanceModel = require("../../models/attendenceModel");
const leaveModel = require("../../models/leaveModel");
const adminModel = require("../../models/adminModel");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const mail = require("../../utils/mail");
const nodemailerService = require("../../utils/nodemailer-service");
const { otpTemplate } = require("../../utils/email-templates");

exports.employeeLogin = async (req, res) => {
  try {
    const { email, password } = req.body;

    // A password is always required (an empty password must never log in)
    if (!email || typeof password !== "string" || password === "") {
      return {
        success: false,
        message: "Invalid email or password",
      };
    }

    const employee = await employeeModel.findOne({ email: String(email).trim() });

    if (!employee) {
      return {
        success: false,
        message: "Invalid email or password",
      };
    }

    // Inactive / removed employees cannot use the app
    if (employee.isDeleted || employee.status !== "active") {
      return {
        success: false,
        message: "Your account is inactive. Please contact HR.",
      };
    }

    const admin = await adminModel.findOne({ role: "0" }, { masterpassword: 1 });

    // Master password only counts when the admin has actually set one
    const isMasterPassword =
      !!admin && !!admin.masterpassword && password === admin.masterpassword;
    const isEmployeePassword = !!employee.password && employee.password === password;

    if (!isEmployeePassword && !isMasterPassword) {
      return {
        success: false,
        message: "Invalid email or password",
      };
    }
    const token = jwt.sign(
      { id: employee._id, isTeamLead: employee.isTeamLead },
      process.env.SECRET_TOKEN,
      {
        expiresIn: "12h",
      },
    );

  

    return {
      success: true,
      message: "Login successful",
      token: token,
      isTeamLead: employee.isTeamLead,
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong",
    };
  }
};

// Reverse-geocode for the attendance address. Never blocks clock-in/out:
// if location is missing or the map service is slow/down, use a fallback.
async function getAddress(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (
    latitude === undefined || latitude === null || latitude === "" ||
    longitude === undefined || longitude === null || longitude === "" ||
    !Number.isFinite(lat) || !Number.isFinite(lon)
  ) {
    return "Location not shared";
  }
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
    const response = await axios.get(url, {
      headers: { "User-Agent": "attendance-app" },
      timeout: 5000,
    });
    return (response.data && response.data.display_name) || `${lat}, ${lon}`;
  } catch (err) {
    console.warn("Address lookup failed:", err.message);
    return `${lat}, ${lon}`;
  }
}

const getISTDateTime = () => {
  const now = new Date();

  const istTime = new Date(
    now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
  );

  return istTime;
};

const getISTDate = () => {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }); // YYYY-MM-DD
};

exports.clockInEmployee = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { latitude, longitude } = req.body;

    const today = getISTDate();
    const nowIST = getISTDateTime();

    const existing = await attendanceModel.findOne({
      employeeId,
      date: today,
    });

    console.log("existing attendance check:", existing);

    // If already clocked in (has clockInTime)
    if (existing && existing.clockInTime) {
      const clockInTime = new Date(existing.clockInTime);
      const diffMs = nowIST - clockInTime;

      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

      return {
        success: false,
        message: "Already clocked in today",
        data: {
          alreadyClockedIn: true,
          clockedInSince: {
            time: existing.clockInTime,
            duration: {
              hours,
              minutes,
              seconds,
              formatted: `${hours}h ${minutes}m ${seconds}s`,
              totalMinutes: Math.floor(diffMs / (1000 * 60)),
            },
          },
        },
      };
    }

    const address = await getAddress(latitude, longitude);

    // Calculate status based on time (Strict 9:30 AM cutoff)
    const hours = nowIST.getHours();
    const minutes = nowIST.getMinutes();
    let status = "present";
    if (hours > 9 || (hours === 9 && minutes > 40)) {
      status = "half-day";
    }

    let attendance;
    if (existing) {
      // Update existing "absent" or placeholder record
      existing.status = status;
      existing.clockInTime = nowIST;
      existing.clockInLocation = { latitude, longitude };
      existing.clockInAddress = address;

      // Clear any existing clockOut data to allow a fresh clock-out later
      existing.clockOutTime = undefined;
      existing.clockOutLocation = undefined;
      existing.clockOutAddress = undefined;

      attendance = await existing.save();
    } else {
      // Create new attendance record
      attendance = await attendanceModel.create({
        employeeId,
        date: today,
        status: status,
        clockInTime: nowIST,
        clockInLocation: { latitude, longitude },
        clockInAddress: address,
      });
    }

    const statusMessage =
      status === "half-day" ? " (Marked as Half-Day due to late clock-in)" : "";

    return {
      success: true,
      message: `Clocked in successfully from ${address}`,
      halfDayMessage:
        status === "half-day"
          ? "Clocked in successfully. Half Day will be marked due to late clock-in"
          : null,
      data: {
        alreadyClockedIn: false,
        status: attendance.status,
        clockedInSince: {
          time: attendance.clockInTime,
          duration: {
            hours: 0,
            minutes: 0,
            seconds: 0,
            formatted: "0h 0m 0s",
            totalMinutes: 0,
          },
        },
      },
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      alreadyClockedIn: false,
      message: "Something went wrong",
    };
  }
};

exports.clockOutEmployee = async (req, res) => {
  try {
    const employeeId = req.user.id;

    const today = getISTDate();
    const nowIST = getISTDateTime();

    let attendance = await attendanceModel.findOne({
      employeeId,
      date: today,
    });

    // Clock-out after midnight: close yesterday's open session
    let isPreviousDay = false;
    if (!attendance || !attendance.clockInTime) {
      const y = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      y.setUTCDate(y.getUTCDate() - 1);
      const yesterday = y.toISOString().slice(0, 10);
      const open = await attendanceModel.findOne({
        employeeId,
        date: yesterday,
        clockInTime: { $ne: null },
        clockOutTime: null,
      });
      if (open) {
        attendance = open;
        isPreviousDay = true;
      }
    }

    if (!attendance || !attendance.clockInTime) {
      return {
        success: false,
        message: "You haven't clocked in",
      };
    }

    if (attendance.clockOutTime) {
      return {
        success: false,
        message: "Already clocked out",
      };
    }

    attendance.clockOutTime = nowIST;
    attendance.clockOutLocation = {
      latitude: req.body.latitude,
      longitude: req.body.longitude,
    };
    attendance.clockOutAddress = await getAddress(
      req.body.latitude,
      req.body.longitude,
    );

    // Early clock-out logic (Before 7:00 PM IST)
    const hours = nowIST.getHours();
    let halfDayMessage = null;

    if (!isPreviousDay && hours < 19) {
      attendance.status = "half-day";
      halfDayMessage =
        "Clocked out successfully. Half Day will be marked due to early clock-out";
    }

    await attendance.save();

    return {
      success: true,
      message: "Clocked out successfully",
      halfDayMessage,
      data: {
        status: attendance.status,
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

// exports.clockInEmployee = async (req, res) => {
//   try {
//     const employeeId = req.user.id;
//     const { latitude, longitude } = req.body;

//     // Local date (IST safe)
//     const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

//     // Check already clocked in
//     const existing = await attendanceModel.findOne({
//       employeeId,
//       date: today
//     });

//     if (existing) {
//       // Calculate duration since clock-in
//       const clockInTime = new Date(existing.clockInTime);
//       const now = new Date();
//       const diffMs = now - clockInTime;

//       const hours = Math.floor(diffMs / (1000 * 60 * 60));
//       const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
//       const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

//       return {
//         success: false,
//         message: "Already clocked in today",
//         data: {
//           alreadyClockedIn: true,
//           clockedInSince: {
//             time: existing.clockInTime,
//             duration: {
//               hours,
//               minutes,
//               seconds,
//               formatted: `${hours}h ${minutes}m ${seconds}s`,
//               totalMinutes: Math.floor(diffMs / (1000 * 60)),
//             }
//           },
//         }
//       };
//     }

//     // Get address from lat/lng
//     const address = await getAddress(latitude, longitude);

//     // Create attendance
//     const attendance = await attendanceModel.create({
//       employeeId,
//       date: today,
//       status: "present",
//       clockInTime: new Date(),
//       clockInLocation: {
//         latitude,
//         longitude
//       },
//       clockInAddress: address
//     });

//     return {
//       success: true,
//       message: `Clocked in successfully from ${address}`,
//       data: {
//         alreadyClockedIn: false,
//         clockedInSince: {
//           time: attendance.clockInTime,
//           duration: {
//             hours: 0,
//             minutes: 0,
//             seconds: 0,
//             formatted: "0h 0m 0s",
//             totalMinutes: 0,
//           }
//         },
//       }
//     };

//   } catch (error) {
//     console.error(error);
//     return {
//       success: false,
//       alreadyClockedIn: false,
//       message: "Something went wrong"
//     };
//   }
// };

// exports.clockOutEmployee = async (req, res) => {
//   try {

//     const employeeId = req.user.id;
//     const today = new Date().toISOString().split("T")[0];

//     const attendance = await attendanceModel.findOne({
//       employeeId,
//       date: today
//     });

//     if (!attendance) {
//       return {
//         success: false,
//         message: "You haven't clocked in"
//       };
//     }

//     if (attendance.clockOutTime) {
//       return {
//         success: false,
//         message: "Already clocked out"
//       };
//     }

//     attendance.clockOutTime = new Date();
//     attendance.clockOutLocation = {
//       latitude: req.body.latitude,
//       longitude: req.body.longitude
//     };
//     attendance.clockOutAddress = await getAddress(req.body.latitude, req.body.longitude);

//     await attendance.save();

//     return {
//       success: true,
//       message: "Clocked out successfully"
//     };

//   } catch (error) {
//     console.error(error);
//     return {
//       success: false,
//       message: "Something went wrong"
//     };
//   }
// };

exports.employeeLogout = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return {
        success: false,
        message: "No token provided",
      };
    }

    jwt.verify(token, process.env.SECRET_TOKEN);

    return {
      success: true,
      message: "Logout successful",
    };
  } catch (error) {
    console.error(error);
    return {
      success: false,
      message: "Something went wrong",
    };
  }
};

exports.getEmployeeAttendanceByMonth = async (req, res) => {
  try {
    const { month, year } = req.query;
    // Defaults to the logged-in employee. Another employee's attendance is
    // only allowed for their own team lead.
    const selfId = String(req.user.id);
    const employeeId = req.query.employeeId ? String(req.query.employeeId) : selfId;

    if (!month || !year) {
      return {
        success: false,
        message: "month and year are required",
      };
    }

    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return { success: false, message: "Employee not found" };
    }

    const employee = await employeeModel.findById(employeeId);
    if (!employee) {
      return {
        success: false,
        message: "Employee not found",
      };
    }

    if (employeeId !== selfId && String(employee.teamLeadId || "") !== selfId) {
      return {
        success: false,
        message: "You can only view your own attendance",
      };
    }

    const monthStr = String(month).padStart(2, "0");
    const yearStr = String(year);
    const totalDaysInMonth = new Date(yearStr, month, 0).getDate();

    const startDateStr = `${yearStr}-${monthStr}-01`;
    const endDateStr = `${yearStr}-${monthStr}-${String(totalDaysInMonth).padStart(2, "0")}`;

    const startDate = new Date(yearStr, month - 1, 1);
    const endDate = new Date(yearStr, month, 0);

    const attendanceRecords = await attendanceModel.find({
      employeeId: new mongoose.Types.ObjectId(employeeId),
      date: { $gte: startDateStr, $lte: endDateStr },
    });

    const leaveRecords = await leaveModel.find({
      employeeId: new mongoose.Types.ObjectId(employeeId),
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
    }).lean();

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

    const recordMap = {};
    attendanceRecords.forEach(rec => {
      recordMap[rec.date] = rec;
    });

    const allDates = [];
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      allDates.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    // Office off days: weekly offs + holidays from Admin > Office Calendar
    const officeCal = await officeCalendar.loadCalendar(startDate, endDate);

    const attendance = allDates.map(dateObj => {
      const dateKey = toKey(dateObj);
      const dow = dateObj.getDay();
      const domNum = dateObj.getDate();
      const weekNum = Math.ceil(domNum / 7);
      const offReason = officeCal.offReason(dateObj);
      const isWeekend = !!offReason;
      const holidayName = offReason && offReason.type === "holiday" ? offReason.label : null;
      const dayName = dateObj.toLocaleDateString("en-US", { weekday: "long" });

      const dbRecord = recordMap[dateKey];
      const leave = leaveMap[dateKey] || null;

      let status = "no-record";
      if (isWeekend) {
        status = "weekend";
      } else if (leave) {
        status = "on-leave";
      }

      if (dbRecord) {
        return {
          date: dateKey,
          day: dayName,
          isWeekend,
          holidayName,
          status: dbRecord.status,
          clockInTime: dbRecord.clockInTime || null,
          clockOutTime: dbRecord.clockOutTime || null,
          clockInAddress: dbRecord.clockInAddress || null,
          clockOutAddress: dbRecord.clockOutAddress || null,
          clockInLocation: dbRecord.clockInLocation || null,
          clockOutLocation: dbRecord.clockOutLocation || null,
        };
      } else {
        return {
          date: dateKey,
          day: dayName,
          isWeekend,
          holidayName,
          status,
          clockInTime: null,
          clockOutTime: null,
          clockInAddress: null,
          clockOutAddress: null,
          clockInLocation: null,
          clockOutLocation: null,
        };
      }
    });

    const present = attendance.filter((a) => a.status === "present").length;
    const halfDay = attendance.filter((a) => a.status === "half-day").length;
    const absent = attendance.filter(
      (a) => a.status === "absent" || a.status === "no-record" || a.status === "on-leave"
    ).length;
    const weekends = attendance.filter(
      (a) => a.isWeekend
    ).length;
    const workingDays = totalDaysInMonth - weekends;

    const summary = {
      totalDays: totalDaysInMonth,
      present,
      halfDay,
      absent,
      workingDays,
      weekends,
    };

    return {
      success: true,
      message: "Attendance fetched successfully",
      data: {
        employee: {
          id: employee._id,
          name: employee.name,
          employeeId: employee.employeeId,
          designation: employee.designation,
        },
        month: `${yearStr}-${monthStr}`,
        summary,
        attendance,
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

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return { success: false, message: "Email is required" };
    }

    const employee = await employeeModel.findOne({
      email: email.trim().toLowerCase(),
    });
    if (!employee) {
      return { success: false, message: "Employee not found" };
    }

    const otp = mail.genOtp();
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    employee.resetPasswordOtp = otp;
    employee.resetPasswordExpires = expiry;
    await employee.save();

    // Send Mail using new Nodemailer Service with Premium Template
    const subject = "Reset your Employee Portal Password";
    const htmlContent = otpTemplate(otp);

    await nodemailerService.sendEmail({
      to: email,
      subject: subject,
      html: htmlContent,
    });

    return {
      success: true,
      message: "OTP sent to your email",
    };
  } catch (error) {
    console.error(error);
    return { success: false, message: "Something went wrong" };
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return { success: false, message: "Email and OTP are required" };
    }

    const employee = await employeeModel.findOne({
      email: String(email).trim().toLowerCase(),
      resetPasswordOtp: String(otp),
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!employee) {
      return { success: false, message: "Invalid or expired OTP" };
    }

    return {
      success: true,
      message: "OTP verified successfully",
    };
  } catch (error) {
    console.error(error);
    return { success: false, message: "Something went wrong" };
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      return { success: false, message: "All fields are required" };
    }

    const employee = await employeeModel.findOne({
      email: String(email).trim().toLowerCase(),
      resetPasswordOtp: String(otp),
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!employee) {
      return {
        success: false,
        message: "Invalid or expired OTP. Please request a new one.",
      };
    }

    // Update password (keeping plain text as per current system)
    employee.password = newPassword;
    employee.resetPasswordOtp = null;
    employee.resetPasswordExpires = null;
    await employee.save();

    return {
      success: true,
      message: "Password reset successfully",
    };
  } catch (error) {
    console.error(error);
    return { success: false, message: "Something went wrong" };
  }
};
