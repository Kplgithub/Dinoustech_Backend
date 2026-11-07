const mongoose = require('mongoose');

// One document (key "gmail"): the Gmail connection used to sync cold emails
// into the coldemails collection, plus the result of the last sync.
const gmailSyncSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: 'gmail' },
    email: { type: String, default: '' },
    refreshToken: { type: String, default: '' },
    connectedAt: { type: Date, default: null },
    backfillDone: { type: Boolean, default: false },
    lastSyncAt: { type: Date, default: null },
    lastResult: { type: String, default: '' },
    lastError: { type: String, default: '' },
}, { timestamps: true, versionKey: false });

module.exports = mongoose.model('gmailsync', gmailSyncSchema);
