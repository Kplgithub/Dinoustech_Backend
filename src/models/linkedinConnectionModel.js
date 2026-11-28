const mongoose = require('mongoose');

// One document (key "linkedin"): the LinkedIn login saved when the super admin
// clicks "Connect LinkedIn" in the admin panel. Used only by "Approve and post".
const linkedinConnectionSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true, default: 'linkedin' },
    memberName: { type: String, default: '' },
    memberUrn: { type: String, default: '' }, // urn:li:person:<id> of whoever connected
    accessToken: { type: String, default: '' },
    accessTokenExpiresAt: { type: Date, default: null },
    refreshToken: { type: String, default: '' }, // only some LinkedIn apps get one
    refreshTokenExpiresAt: { type: Date, default: null },
    scope: { type: String, default: '' },
    connectedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

module.exports = mongoose.model('linkedinconnection', linkedinConnectionSchema);
