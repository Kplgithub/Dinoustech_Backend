const { getApps, initializeApp, getApp, cert } = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");
const path = require("path");
const fs = require("fs");

let firebaseApp = null;
const serviceAccountPath = path.join(__dirname, "firebase-service-account.json");

try {
  if (fs.existsSync(serviceAccountPath)) {
    const serviceAccount = require(serviceAccountPath);
    const existingApps = getApps();
    if (!existingApps.length) {
      firebaseApp = initializeApp({
        credential: cert(serviceAccount),
      });
      console.log("✅ Firebase Admin initialized successfully with project:", serviceAccount.project_id);
    } else {
      firebaseApp = getApp();
    }
  } else {
    console.warn("⚠️ Firebase service account file not found at:", serviceAccountPath);
  }
} catch (error) {
  console.error("❌ Failed to initialize Firebase Admin:", error.message);
}

const messaging = firebaseApp ? getMessaging(firebaseApp) : null;

module.exports = {
  firebaseApp,
  messaging,
  getMessagingInstance: () => (getApps().length ? getMessaging(getApp()) : null),
};
