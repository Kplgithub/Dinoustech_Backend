const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// One document per blog page view (collection "blogreads"). Written by the
// website's /api/blog-read beacon (dinoustech_website), read here by the
// admin Blog Analytics page. Keep the fields in sync with the website model.
const blogReadSchema = new Schema({
    viewId: { type: String, required: true, unique: true },
    blogId: { type: Schema.Types.ObjectId, ref: 'blogs', index: true },
    slug: { type: String },
    visitorId: { type: String, index: true },
    newVisitor: { type: Boolean, default: false },
    startedAt: { type: Date, default: Date.now, index: true },
    lastSeenAt: { type: Date, default: Date.now },
    activeSeconds: { type: Number, default: 0 },
    maxScroll: { type: Number, default: 0 },
    source: { type: String },
    sourceDetail: { type: String },
    country: { type: String },
    timeZone: { type: String },
    device: { type: String },
    language: { type: String },
}, { versionKey: false, collection: 'blogreads' });

blogReadSchema.index({ blogId: 1, startedAt: -1 });

module.exports = mongoose.models.blogreads || mongoose.model('blogreads', blogReadSchema);
