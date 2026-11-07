const { type } = require('express/lib/response');
const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({

  invoice_no: { type: String, unique: true, index: true }, 
  type: { type: String, enum: ['PERFORMA', 'TAX'] },

  billing_name: { type: String },
  company_address: { type: String },
  gst_number: { type: String },
  state: { type: String },
  state_code: { type: String },
  country: { type: String, default: 'India' },

  description_of_service: { type: String },
  hsn_sac: { type: String },
  quantity: { type: Number, default: 1 },

  invoice_amount: { type: Number },

  with_gst: { type: Boolean, default: true },
  status:{ type: String ,default :"PENDING",enum:['PENDING','SUCCESS'] },
  serial_no:{type:Number},
  gst_amount:{type:Number ,default:0},
  total_amount:{type:Number,default:0},

  // Links and payment tracking
  project_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
  bank_id: { type: mongoose.Schema.Types.ObjectId, ref: 'BankDetails', default: null },
  currency: { type: String, default: 'INR' },
  received_amount: { type: Number, default: 0 },
  // Old invoices whose money was already recorded elsewhere can be marked paid without a new payment
  marked_paid: { type: Boolean, default: false },

}, { timestamps: true,versionKey:false });

module.exports = mongoose.model('Invoice', invoiceSchema);
