const express = require("express");
const router = express.Router();

const employeeController = require("../controllers/loginController");
const leaveController = require("../controllers/leaveController");
const allowanceController = require("../controllers/allowanceController");
const dashboardController = require("../controllers/dashboardController");
const profileController = require("../controllers/profileController");
const notificationController = require("../controllers/notificationController");
const profileUpload = require("../../middlewares/profileUpload");
const { authenticateEmployee, requireTeamLead } = require("../middlewares/employeeAuth");
const workLogController = require("../controllers/workLogController");
const holidayController = require("../controllers/holidayController");
const salarySlipController = require("../controllers/salarySlipController");
router.use((req, res, next) => {
  console.log(`Route Hit: ${req.method} ${req.originalUrl}`);
  next();
});
// Work Log Routes
router.get(
  "/employee-created-tasks",
  authenticateEmployee,
  workLogController.getCreatedTasks,
);
router.get(
  "/employee-team-lead-tasks",
  authenticateEmployee,
  workLogController.getTeamLeadTasks,
);
router.post(
  "/employee-create-project",
  authenticateEmployee,
  workLogController.createProject,
);
router.post(
  "/employee-submit-worklog",
  authenticateEmployee,
  workLogController.submitWorkLog,
);
router.put(
  "/employee-update-worklog/:workLogId",
  authenticateEmployee,
  workLogController.updateWorkLog,
);
router.get(
  "/employee-my-worklogs",
  authenticateEmployee,
  workLogController.getMyWorkLogs,
);
router.get(
  "/employee-team-employees",
  authenticateEmployee,
  workLogController.getTeamEmployees,
);
router.get(
  "/employee-subordinate-worklogs/:employeeId",
  authenticateEmployee,
  workLogController.getSubordinateWorkLogs,
);

router.post("/employee-login", employeeController.employeeLogin);
router.post("/employee-forgot-password", employeeController.forgotPassword);
router.post("/employee-verify-otp", employeeController.verifyOtp);
router.post("/employee-reset-password", employeeController.resetPassword);
router.post(
  "/employee-clock-in",
  authenticateEmployee,
  employeeController.clockInEmployee,
);
router.post(
  "/employee-clock-out",
  authenticateEmployee,
  employeeController.clockOutEmployee,
);
router.post(
  "/employee-logout",
  authenticateEmployee,
  employeeController.employeeLogout,
);
router.get(
  "/employee-attendance",
  authenticateEmployee,
  employeeController.getEmployeeAttendanceByMonth,
);
router.post(
  "/employee-applyLeave",
  authenticateEmployee,
  leaveController.applyLeave,
);
router.put(
  "/employee-editLeave/:id",
  authenticateEmployee,
  leaveController.editLeave,
);
// Monthly salary slips (PDF in the HR payslip format)
router.get(
  "/employee-salary-slips",
  authenticateEmployee,
  salarySlipController.listSlips,
);
router.get(
  "/employee-salary-slip/:id",
  authenticateEmployee,
  salarySlipController.downloadSlip,
);

// Office holiday calendar (holidays chosen in Admin > Office Calendar + weekly offs)
router.get(
  "/employee-holidays",
  authenticateEmployee,
  holidayController.getHolidays,
);
router.get(
  "/employee-getMyLeaves",
  authenticateEmployee,
  leaveController.getMyLeaves,
);
router.get(
  "/employee-mysalary/:employeeId",
  authenticateEmployee,
  leaveController.myOwnSalaryLedger,
);
router.get(
  "/employee-dashboard",
  authenticateEmployee,
  dashboardController.getDashboardData,
);
router.get(
  "/employee-get-allowances",
  authenticateEmployee,
  allowanceController.getAllowances,
);
router.post(
  "/employee-add-allowance",
  authenticateEmployee,
  allowanceController.addAllowance,
);

router.get(
  "/employee-get-profile",
  authenticateEmployee,
  profileController.getEmployeeProfile,
);
router.post(
  "/employee-upload-profile-picture",
  authenticateEmployee,
  (req, res, next) =>
    profileUpload.single("profilePicture")(req, res, (err) => {
      if (!err) return next();
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "Image is too large (max 5 MB)"
          : err.message || "Image upload failed";
      return res.status(400).json({ success: false, message });
    }),
  profileController.uploadProfilePicture,
);
router.delete(
  "/employee-remove-profile-picture",
  authenticateEmployee,
  profileController.removeProfilePicture,
);

// Mobile Push Notification & In-App Notification Center Routes
router.post(
  "/employee-save-fcm-token",
  authenticateEmployee,
  notificationController.saveFcmToken,
);
router.post(
  "/employee-remove-fcm-token",
  authenticateEmployee,
  notificationController.removeFcmToken,
);
router.get(
  "/employee-notifications",
  authenticateEmployee,
  notificationController.getEmployeeNotifications,
);
router.patch(
  "/employee-mark-notification-read/:id",
  authenticateEmployee,
  notificationController.markNotificationAsRead,
);
router.post(
  "/employee-mark-all-notifications-read",
  authenticateEmployee,
  notificationController.markAllNotificationsAsRead,
);

// Admin / Management Notification Dispatch & History Routes
router.post(
  "/employee-send-notification",
  authenticateEmployee,
  requireTeamLead,
  notificationController.sendNotification,
);
router.get(
  "/employee-admin-notifications",
  authenticateEmployee,
  requireTeamLead,
  notificationController.getAdminNotifications,
);
router.delete(
  "/employee-delete-notification/:id",
  authenticateEmployee,
  requireTeamLead,
  notificationController.deleteNotification,
);

module.exports = router;
