const mongoose = require('mongoose');

// Draft / Published state of pages whose content is built into the website
// code (hire pages for now). The website (src/lib/sitePages.js there) shows a
// page only when its row is "published", and links it in the header category
// and footer column chosen here.
const sitePageSchema = new mongoose.Schema({
    slug: { type: String, required: true, unique: true },
    title: { type: String },
    type: { type: String, default: 'hire' },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    headerCategory: { type: String, default: '' },
    footerColumn: { type: String, default: '' },
    menuLabel: { type: String, default: '' },
    menuDesc: { type: String, default: '' },
    order: { type: Number, default: 100 },
    publishedAt: { type: Date },
}, { timestamps: true, collection: 'sitepages' });

module.exports = mongoose.models.SitePage || mongoose.model('SitePage', sitePageSchema);
