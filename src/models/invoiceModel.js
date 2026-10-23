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

}, { timestamps: true,versionKey:false });

module.exports = mongoose.model('Invoice', invoiceSchema);
