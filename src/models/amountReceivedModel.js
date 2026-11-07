const { type } = require('express/lib/response');
const mongoose = require('mongoose');

const amountreceivedSchema = new mongoose.Schema({
    // Basic fields from your requirements
    date: {
        type: Date,
        required: true
    },
    company_name: {
        type: mongoose.Types.ObjectId
    },
    client_name: {
        type: String,
        required: true,
        trim: true
    },
    amount: {
        type: Number,
        required: true
    },
    account_type: {
        type: String,
        default:""
        
    },
    gst_percentage: {
        type: Number,
         default:0
       
    },
    total: {
        type: Number,
         default:0
      
    },
    product: {
        type: String,
         default:""
       
    },
    
    // Additional useful fields
    payment_mode: {
        type: String,
        default: 'Cash'
    },
    transaction_id:{
     type: String,
     default:""
    },
    status: {
        type: String,
        default: 'Received'
    },
    notes:{
        type:String,
        default:""
    },
    invoice_id:{
        type: mongoose.Types.ObjectId,
        default:null,
        ref:'Invoice'
    },
    bank_id:{
        type: mongoose.Types.ObjectId,
        default:null,
        ref:'BankDetails'
    }
},{ 
    timestamps:true,
    versionKey:false
});

// Auto-calculate total before saving
amountreceivedSchema.pre('save', function(next) {
    if (this.isModified('amount') || this.isModified('gst_percentage')) {
        const gstAmount = (Number(this.amount) * (Number(this.gst_percentage) || 0)) / 100;
        this.total = Math.round((Number(this.amount) + gstAmount) * 100) / 100;
    }
    next();
});

const Payment = mongoose.model('amountReceived', amountreceivedSchema);
module.exports = Payment;