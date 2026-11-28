const mongoose = require('mongoose');

// LinkedIn posts made in the admin panel. Saving only ever stores a Draft.
// A post goes to LinkedIn only when the super admin presses "Approve and post"
// on its preview page (status Draft/Failed -> Posting -> Posted or Failed).
const STATUSES = ['Draft', 'Posting', 'Posted', 'Failed'];

const mediaSchema = new mongoose.Schema({
    // Path under public/, e.g. linkedin-posts/1732800000000-1.png
    path: { type: String, required: true },
    // image = photo (1 to 9 per post), document = one PDF shown as a carousel
    type: { type: String, enum: ['image', 'document'], default: 'image' },
    originalName: { type: String, default: '' },
}, { _id: false });

const linkedinPostSchema = new mongoose.Schema({
    title: { type: String, default: '' }, // admin-only label; also the PDF carousel title
    text: { type: String, default: '' },  // the post text as it will appear on LinkedIn
    media: { type: [mediaSchema], default: [] },
    altText: { type: String, default: '' },
    plannedFor: { type: Date, default: null }, // reminder only, nothing posts on its own
    status: { type: String, enum: STATUSES, default: 'Draft' },
    approvedBy: { type: String, default: '' },
    approvedAt: { type: Date, default: null },
    postedAt: { type: Date, default: null },
    postedAs: { type: String, default: '' }, // urn:li:organization:... or urn:li:person:...
    linkedinPostUrn: { type: String, default: '' },
    lastError: { type: String, default: '' },
}, { timestamps: true, versionKey: false });

linkedinPostSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('linkedinposts', linkedinPostSchema);
