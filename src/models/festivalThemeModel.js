const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// One row per festival. The website reads the row that is live (only one at a
// time) and can preview any row with ?festival-preview=<key>.
let festivalThemeSchema = new Schema({
    // Fixed id of the festival look on the website: diwali, holi, christmas ...
    key: {
        type: String,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true
    },
    isLive: {
        type: Boolean,
        default: false
    },
    greeting: {
        type: String,
        default: ''
    },
    showGreeting: {
        type: Boolean,
        default: true
    },
    // Diyas / hat / flag etc. around the header logo
    logoEffect: {
        type: Boolean,
        default: true
    },
    // String of lights hanging under the header
    lights: {
        type: Boolean,
        default: true
    },
    // Floating sparkles / snow / colours over the page
    particles: {
        type: Boolean,
        default: true
    },
    // A few bursts when the page opens
    fireworks: {
        type: Boolean,
        default: true
    },
    intensity: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
    },
    accentColor: {
        type: String,
        default: '#f59e0b'
    },
}, {
    timestamps: true,
    versionKey: false
})
module.exports = mongoose.model('festivalthemes', festivalThemeSchema);
