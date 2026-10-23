// src/employees/services/notificationService.js
const mongoose = require("mongoose");
const Notification = require("../../models/notificationModel");
const DeviceToken = require("../../models/deviceTokenModel");
const NotificationRecipient = require("../../models/notificationRecipientModel");
const employeeModel = require("../../models/employee-model");
const fcmService = require("./fcmService");

/**
 * Register or update an employee's FCM device token.
 */
exports.saveFcmToken = async (
  employeeId,
  fcmToken,
  platform = "unknown",
  deviceName = null,
) => {
  if (!employeeId || !fcmToken) {
    return { success: false, message: "employeeId and fcmToken are required" };
  }

  const tokenStr = String(fcmToken).trim();
  if (!tokenStr) {
    return { success: false, message: "Invalid FCM token" };
  }

  await DeviceToken.findOneAndUpdate(
    { fcmToken: tokenStr },
    {
      employeeId,
      fcmToken: tokenStr,
      platform: platform ? String(platform).toLowerCase() : "unknown",
      deviceName: deviceName || null,
      lastActive: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return { success: true, message: "Device token registered successfully" };
};

/**
 * Remove an employee's FCM device token on logout.
 */
exports.removeFcmToken = async (employeeId, fcmToken = null) => {
  if (!employeeId) {
    return { success: false, message: "employeeId is required" };
  }

  if (fcmToken) {
    await DeviceToken.deleteOne({
      employeeId,
      fcmToken: String(fcmToken).trim(),
    });
  } else {
    await DeviceToken.deleteMany({ employeeId });
  }

  return { success: true, message: "Device token removed successfully" };
};

/**
 * Send an announcement or push notification (broadcast or targeted).
 */
exports.sendNotification = async ({
  title,
  message,
  type = "announcement",
  target = "all",
  targetIds = [],
  departmentIds = [],
  senderId = null,
  senderName = "Management",
  metadata = {},
}) => {
  if (!title || !title.trim()) {
    return { success: false, message: "Notification title is required" };
  }
  if (!message || !message.trim()) {
    return { success: false, message: "Notification message is required" };
  }

  // 1. Determine target employees
  let employeeFilter = { status: "active", isDeleted: false };

  if (target === "department") {
    const deptList = (
      departmentIds && departmentIds.length > 0 ? departmentIds : targetIds
    ).map((id) => new mongoose.Types.ObjectId(id));
    employeeFilter.departmentId = { $in: deptList };
  } else if (target === "employee") {
    const empList = targetIds.map((id) => new mongoose.Types.ObjectId(id));
    employeeFilter._id = { $in: empList };
  }

  const targetEmployees = await employeeModel
    .find(employeeFilter, { _id: 1, departmentId: 1 })
    .lean();
  const targetEmployeeIds = targetEmployees.map((e) => e._id);

  // 2. Save Notification to database
  const notification = await Notification.create({
    title: title.trim(),
    message: message.trim(),
    type: ["announcement", "holiday", "urgent", "general"].includes(type)
      ? type
      : "announcement",
    target: ["all", "department", "employee"].includes(target) ? target : "all",
    targetIds: target === "employee" ? targetEmployeeIds : [],
    departmentIds:
      target === "department"
        ? departmentIds.length
          ? departmentIds
          : targetIds
        : [],
    senderId: senderId || null,
    senderName: senderName || "Management",
    metadata: metadata || {},
  });

  // 3. Find active FCM tokens for the targeted employees
  const deviceTokens = await DeviceToken.find({
    employeeId: { $in: targetEmployeeIds },
  }).distinct("fcmToken");

  // 4. Send FCM Push Notification
  const pushStats = await fcmService.sendMulticastNotification({
    tokens: deviceTokens,
    title: notification.title,
    body: notification.message,
    data: {
      notificationId: notification._id.toString(),
      type: notification.type,
      createdAt: notification.createdAt.toISOString(),
    },
    type: notification.type,
  });

  return {
    success: true,
    message: "Notification sent successfully",
    data: {
      notification,
      recipientCount: targetEmployeeIds.length,
      deviceTokensCount: deviceTokens.length,
      pushStats,
    },
  };
};

/**
 * Get notification feed for an employee with unread count and pagination.
 */
exports.getEmployeeNotifications = async (employeeId, page = 1, limit = 20) => {
  if (!employeeId) {
    return { success: false, message: "employeeId is required" };
  }

  const employee = await employeeModel
    .findById(employeeId, { departmentId: 1 })
    .lean();
  if (!employee) {
    return { success: false, message: "Employee not found" };
  }

  const orConditions = [
    { target: "all" },
    { target: "employee", targetIds: employee._id },
  ];
  if (employee.departmentId) {
    orConditions.push({
      target: "department",
      departmentIds: employee.departmentId,
    });
  }

  const query = {
    isDeleted: false,
    $or: orConditions,
  };

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;

  const [notifications, total] = await Promise.all([
    Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Notification.countDocuments(query),
  ]);

  // Find read statuses for these notifications
  const notificationIds = notifications.map((n) => n._id);
  const readReceipts = await NotificationRecipient.find({
    employeeId,
    notificationId: { $in: notificationIds },
  }).lean();

  const readMap = new Map();
  readReceipts.forEach((r) => {
    readMap.set(r.notificationId.toString(), {
      isRead: r.isRead,
      readAt: r.readAt,
    });
  });

  const formattedNotifications = notifications.map((n) => {
    const receipt = readMap.get(n._id.toString());
    return {
      _id: n._id,
      title: n.title,
      message: n.message,
      type: n.type,
      target: n.target,
      senderName: n.senderName,
      createdAt: n.createdAt,
      isRead: receipt ? receipt.isRead : false,
      readAt: receipt ? receipt.readAt : null,
    };
  });

  // Calculate unread count across all valid notifications
  const allEligibleNotificationIds = await Notification.find(query, {
    _id: 1,
  }).distinct("_id");
  const readCount = await NotificationRecipient.countDocuments({
    employeeId,
    notificationId: { $in: allEligibleNotificationIds },
    isRead: true,
  });
  const unreadCount = Math.max(
    0,
    allEligibleNotificationIds.length - readCount,
  );

  return {
    success: true,
    data: {
      notifications: formattedNotifications,
      unreadCount,
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit) || 1,
    },
  };
};

/**
 * Mark a single notification as read for an employee.
 */
exports.markNotificationAsRead = async (employeeId, notificationId) => {
  if (!employeeId || !notificationId) {
    return {
      success: false,
      message: "employeeId and notificationId are required",
    };
  }

  await NotificationRecipient.findOneAndUpdate(
    {
      employeeId: new mongoose.Types.ObjectId(employeeId),
      notificationId: new mongoose.Types.ObjectId(notificationId),
    },
    {
      isRead: true,
      readAt: new Date(),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

  return { success: true, message: "Notification marked as read" };
};

/**
 * Mark all notifications as read for an employee.
 */
exports.markAllNotificationsAsRead = async (employeeId) => {
  if (!employeeId) {
    return { success: false, message: "employeeId is required" };
  }

  const employee = await employeeModel
    .findById(employeeId, { departmentId: 1 })
    .lean();
  if (!employee) {
    return { success: false, message: "Employee not found" };
  }

  const orConditions = [
    { target: "all" },
    { target: "employee", targetIds: employee._id },
  ];
  if (employee.departmentId) {
    orConditions.push({
      target: "department",
      departmentIds: employee.departmentId,
    });
  }

  const eligibleNotificationIds = await Notification.find(
    { isDeleted: false, $or: orConditions },
    { _id: 1 },
  ).distinct("_id");

  if (eligibleNotificationIds.length > 0) {
    const bulkOps = eligibleNotificationIds.map((nid) => ({
      updateOne: {
        filter: {
          employeeId: new mongoose.Types.ObjectId(employeeId),
          notificationId: nid,
        },
        update: { $set: { isRead: true, readAt: new Date() } },
        upsert: true,
      },
    }));
    await NotificationRecipient.bulkWrite(bulkOps);
  }

  return { success: true, message: "All notifications marked as read" };
};

/**
 * Get notification history for Admin/Management view.
 */
exports.getAdminNotificationHistory = async (page = 1, limit = 20) => {
  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const skip = (parsedPage - 1) * parsedLimit;

  const [notifications, total] = await Promise.all([
    Notification.find({ isDeleted: false })
      .populate("targetIds", "name employeeId email")
      .populate("departmentIds", "name departmentName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Notification.countDocuments({ isDeleted: false }),
  ]);

  return {
    success: true,
    data: {
      notifications,
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages: Math.ceil(total / parsedLimit) || 1,
    },
  };
};

/**
 * Soft delete a notification.
 */
exports.deleteNotification = async (notificationId) => {
  if (!notificationId) {
    return { success: false, message: "notificationId is required" };
  }

  await Notification.findByIdAndUpdate(notificationId, { isDeleted: true });
  return { success: true, message: "Notification deleted successfully" };
};
