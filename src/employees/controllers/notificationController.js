// src/employees/controllers/notificationController.js
const notificationService = require("../services/notificationService");

exports.saveFcmToken = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { fcmToken, platform, deviceName } = req.body;

    const result = await notificationService.saveFcmToken(
      employeeId,
      fcmToken,
      platform,
      deviceName,
    );

    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in saveFcmToken:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.removeFcmToken = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { fcmToken } = req.body;

    const result = await notificationService.removeFcmToken(
      employeeId,
      fcmToken,
    );
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in removeFcmToken:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.sendNotification = async (req, res) => {
  try {
    const senderId = req.user?.id || null;
    const {
      title,
      message,
      type,
      target,
      targetIds,
      departmentIds,
      senderName,
      metadata,
    } = req.body;

    const result = await notificationService.sendNotification({
      title,
      message,
      type,
      target,
      targetIds,
      departmentIds,
      senderId,
      senderName: senderName || "Management",
      metadata,
    });

    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in sendNotification:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.getEmployeeNotifications = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { page, limit } = req.query;

    const result = await notificationService.getEmployeeNotifications(
      employeeId,
      page,
      limit,
    );

    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in getEmployeeNotifications:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.markNotificationAsRead = async (req, res) => {
  try {
    const employeeId = req.user.id;
    const { id } = req.params;

    const result = await notificationService.markNotificationAsRead(
      employeeId,
      id,
    );
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in markNotificationAsRead:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.markAllNotificationsAsRead = async (req, res) => {
  try {
    const employeeId = req.user.id;

    const result =
      await notificationService.markAllNotificationsAsRead(employeeId);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in markAllNotificationsAsRead:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.getAdminNotifications = async (req, res) => {
  try {
    const { page, limit } = req.query;
    const result = await notificationService.getAdminNotificationHistory(
      page,
      limit,
    );
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in getAdminNotifications:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await notificationService.deleteNotification(id);
    return res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    console.error("Error in deleteNotification:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};
