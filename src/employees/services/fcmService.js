// src/employees/services/fcmService.js
const { getMessagingInstance } = require("../../config/firebase");
const DeviceToken = require("../../models/deviceTokenModel");

/**
 * Sends FCM push notification to a list of device tokens.
 * Automatically handles stale/unregistered token cleanup.
 *
 * @param {Object} params
 * @param {string[]} params.tokens - Target FCM device tokens
 * @param {string} params.title - Notification title
 * @param {string} params.body - Notification body/message
 * @param {Object} [params.data] - Additional string key-value payload
 * @param {string} [params.type] - Category (announcement, holiday, urgent, etc.)
 * @returns {Promise<{ successCount: number, failureCount: number }>}
 */
exports.sendMulticastNotification = async ({
  tokens = [],
  title,
  body,
  data = {},
  type = "announcement",
}) => {
  if (!tokens || tokens.length === 0) {
    return { successCount: 0, failureCount: 0 };
  }

  const messaging = getMessagingInstance();
  if (!messaging) {
    console.warn("⚠️ Firebase Messaging not initialized. Skipping push notification.");
    return { successCount: 0, failureCount: tokens.length };
  }

  // Deduplicate tokens
  const uniqueTokens = [...new Set(tokens.filter(Boolean))];
  if (uniqueTokens.length === 0) {
    return { successCount: 0, failureCount: 0 };
  }

  // Ensure all data values are strings (FCM requirement)
  const stringData = {
    type: String(type || "announcement"),
    click_action: "FLUTTER_NOTIFICATION_CLICK",
  };
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined && value !== null) {
      stringData[key] = typeof value === "object" ? JSON.stringify(value) : String(value);
    }
  }

  const message = {
    tokens: uniqueTokens,
    notification: {
      title: title,
      body: body,
    },
    data: stringData,
    android: {
      priority: "high",
      notification: {
        sound: "default",
        channelId: "high_importance_channel",
        priority: "high",
        defaultSound: true,
        defaultVibrateTimings: true,
      },
    },
    apns: {
      payload: {
        aps: {
          sound: "default",
          badge: 1,
          contentAvailable: true,
        },
      },
      headers: {
        "apns-priority": "10",
      },
    },
  };

  try {
    const response = await messaging.sendEachForMulticast(message);
    console.log(
      `📢 FCM push sent: ${response.successCount} successful, ${response.failureCount} failed out of ${uniqueTokens.length} devices.`
    );

    // Identify stale / invalid tokens and clean them up
    if (response.failureCount > 0) {
      const staleTokens = [];
      response.responses.forEach((resp, idx) => {
        if (!resp.success && resp.error) {
          const errorCode = resp.error.code;
          if (
            errorCode === "messaging/invalid-registration-token" ||
            errorCode === "messaging/registration-token-not-registered"
          ) {
            staleTokens.push(uniqueTokens[idx]);
          }
        }
      });

      if (staleTokens.length > 0) {
        console.log(`🧹 Removing ${staleTokens.length} stale FCM tokens from database.`);
        await DeviceToken.deleteMany({ fcmToken: { $in: staleTokens } }).catch((err) =>
          console.error("Error cleaning stale tokens:", err.message)
        );
      }
    }

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
    };
  } catch (error) {
    console.error("❌ Error sending FCM multicast notification:", error);
    return { successCount: 0, failureCount: uniqueTokens.length };
  }
};
