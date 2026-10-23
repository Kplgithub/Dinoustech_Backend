const mongoose = require('mongoose');

const bankDetailsSchema = new mongoose.Schema({
    account_type: {
        type: String,
        enum: ['Business', 'Personal', 'Corporate', 'Savings', 'Current'],
        required: true
    },
    account_holder_name: {
        type: String,
        required: true
    },
    account_number: {
        type: String,
        required: true,
        unique: true
    },
    bank_name: {
        type: String,
        required: true
    },
    branch_name: {
        type: String,
        default: ''
    },
    ifsc_code: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['active', 'inactive'],
        default: 'active'
    },
    created_at: {
        type: Date,
        default: Date.now
    },
    updated_at: {
        type: Date,
        default: Date.now
    }
});

// Update the updated_at timestamp before saving
bankDetailsSchema.pre('save', function(next) {
    this.updated_at = Date.now();
    next();
});

const BankDetails = mongoose.model('BankDetails', bankDetailsSchema);

module.exports = BankDetails;