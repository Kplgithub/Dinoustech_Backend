const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// One row per company/contact we cold-emailed. Filled from the admin panel
// (Cold Email Manager) and by the daily cold email routine through the
// API-key protected /cold-email API (see src/api/routes/coldEmailRoute.js).
const STATUSES = [
    'Draft',
    'Sent',
    'Follow-up 1',
    'Follow-up 2',
    'Follow-up 3',
    'Replied',
    'Meeting Booked',
    'Not Interested',
    'Bounced',
];

let coldEmailSchema = new Schema({
    company: { type: String, required: true, trim: true },
    contactName: { type: String, default: '', trim: true },
    role: { type: String, default: '', trim: true },
    // Lowercased; used as the key when the routine pushes updates
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    segment: { type: String, default: '', trim: true },
    batch: { type: String, default: '', trim: true },
    status: { type: String, enum: STATUSES, default: 'Sent' },
    // Last email step sent: E1 (first email), F1, F2, F3 (follow-ups)
    step: { type: String, default: '', trim: true },
    sentOn: { type: Date, default: null },
    lastTouch: { type: Date, default: null },
    nextAction: { type: String, default: '', trim: true },
    nextFollowUp: { type: Date, default: null },
    // The email we sent (first email): subject, full text, link to the Gmail thread
    subject: { type: String, default: '', trim: true },
    emailBody: { type: String, default: '' },
    gmailLink: { type: String, default: '', trim: true },
    lastReply: { type: String, default: '' },
    notes: { type: String, default: '' },
    // Where the last change came from: admin panel or the routine (api)
    source: { type: String, enum: ['admin', 'api', 'seed'], default: 'admin' },
}, {
    timestamps: true,
    versionKey: false
});

coldEmailSchema.index({ status: 1, nextFollowUp: 1 });

const coldEmailModel = mongoose.model('coldemails', coldEmailSchema);
coldEmailModel.STATUSES = STATUSES;
module.exports = coldEmailModel;
