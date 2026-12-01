const mongoose = require('mongoose');

// Header categories and footer columns that Site Pages can be placed in.
const siteMenuSchema = new mongoose.Schema({
    kind: { type: String, enum: ['header', 'footer'], required: true },
    name: { type: String, required: true, trim: true },
    order: { type: Number, default: 100 },
}, { timestamps: true, collection: 'sitemenus' });

siteMenuSchema.index({ kind: 1, name: 1 }, { unique: true });

module.exports = mongoose.models.SiteMenu || mongoose.model('SiteMenu', siteMenuSchema);
