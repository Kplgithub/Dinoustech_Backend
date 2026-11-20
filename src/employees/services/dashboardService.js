
const attendanceModel = require('../../models/attendenceModel');
const leaveModel = require('../../models/leaveModel');
const salaryLedgerModel = require('../../models/salaryLedgerModel');
const employeeModel = require('../../models/employee-model');
const mongoose = require('mongoose');


exports.getDashboardData = async (req, res) => {
    try {
        const employeeId = req.user.id;
        console.log("Fetching dashboard data for employee ID:", employeeId);
        if (!employeeId) {
            return {
                success: false,
                message: "Employee ID not found in request"
            };
        }

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

        // Days present this month
        // Count by the attendance date (IST), not when the record was created
        const todayIST = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
        const monthPrefix = todayIST.slice(0, 7);
        const presentCount = await attendanceModel.countDocuments({
            employeeId,
            status: { $in: ["present", "half-day"] },
            date: { $gte: `${monthPrefix}-01`, $lte: `${monthPrefix}-31` }
        });

        // Leaves taken this month (approved)
        const leaveTaken = await leaveModel.aggregate([
            {
                $match: {
                    employeeId: new mongoose.Types.ObjectId(employeeId),
                    status: "approved",
                    fromDate: { $gte: startOfMonth, $lte: endOfMonth }
                }
            },
            { $group: { _id: null, totalDays: { $sum: "$totalDays" } } }
        ]);

        // Pending leaves this month
        const pendingLeaves = await leaveModel.countDocuments({
            employeeId,
            status: "pending",
            // fromDate: { $gte: startOfMonth, $lte: endOfMonth }
        });

        // Hours this month — sum of (clockOutTime - clockInTime) per record
        // const hoursData = await attendanceModel.aggregate([
        //     {
        //         $match: {
        //             employeeId: new mongoose.Types.ObjectId(employeeId),
        //             createdAt: { $gte: startOfMonth, $lte: endOfMonth },
        //             clockInTime: { $exists: true },
        //             clockOutTime: { $exists: true }
        //         }
        //     },
        //     {
        //         $project: {
        //             hoursWorked: {
        //                 $divide: [
        //                     { $subtract: ["$clockOutTime", "$clockInTime"] },
        //                     3600000  // ms to hours
        //                 ]
        //             }
        //         }
        //     },
        //     { $group: { _id: null, totalHours: { $sum: "$hoursWorked" } } }
        // ]);

        const hoursData = await attendanceModel.aggregate([
    {
        $match: {
            employeeId: new mongoose.Types.ObjectId(employeeId),
            createdAt: { $gte: startOfMonth, $lte: endOfMonth },
            clockInTime: { $exists: true },
            clockOutTime: { $exists: true }
        }
    },
    {
        $project: {
            hoursWorked: {
                $divide: [
                    { $subtract: ["$clockOutTime", "$clockInTime"] },
                    3600000
                ]
            }
        }
    },
    {
        // Only count valid sessions: between 0 and 24 hours
        $match: {
            hoursWorked: { $gt: 0, $lte: 24 }
        }
    },
    { $group: { _id: null, totalHours: { $sum: "$hoursWorked" } } }
]);

        // Recent attendance — last 10 records
        const recentAttendance = await attendanceModel
            .find({
                employeeId,
                clockInTime: { $exists: true }
            })
            .sort({ createdAt: -1 })
            .limit(10)
            .select("date clockInTime clockOutTime status");

        // Format recent attendance for frontend
        const formattedAttendance = recentAttendance.map(record => {
            const hoursWorked =
                record.clockInTime && record.clockOutTime
                    ? (
                        (new Date(record.clockOutTime) - new Date(record.clockInTime)) /
                        3600000
                      ).toFixed(1)
                    : null;

            return {
                date: record.date,
                clockIn: record.clockInTime,
                clockOut: record.clockOutTime ?? null,
                hours: hoursWorked ? `${hoursWorked}h` : "In Progress",
                status: record.status
            };
        });

        const employee = await employeeModel.findById(employeeId).select("name isTeamLead profilePicture");

        return {
            success: true,
            message: "Dashboard data fetched successfully",
            data: {
                employeeName: employee?.name,
                isTeamLead: employee?.isTeamLead,
                profilePicture: employee?.profilePicture ?? null,
                daysPresent: presentCount,
                leavesTaken: leaveTaken[0]?.totalDays ?? 0,
                hoursThisMonth: `${(hoursData[0]?.totalHours ?? 0).toFixed(1)}h`,
                pendingLeaves,
                recentAttendance: formattedAttendance
            }
        };

    } catch (error) {
        console.error("Error fetching dashboard data:", error);
        return {
            success: false,
            message: "Error fetching dashboard data",
            error: error.message
        };
    }
};