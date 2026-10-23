const mongoose = require('mongoose');
const Schema = mongoose.Schema;
let andriodVersion = new Schema({
  version: {
    type: Number,
    default: 1,
  },
  updation_points: {
    type: String,
    default: '<p>Dinous-Tech</p>',
  },
});

let general_tabs = new Schema({
  type: {
    type: String,
  },
  amount: {
    type: String,
  },
  amount2: {
    type: String,
  },
});

let sidebanner = new Schema({
  type: {
    type: String,
  },
  bannerType: {
    type: String,
  },
  image: {
    type: String,
  },
  url: {
    type: String,
  },
});

let permissions = new Schema({
  career_manager: { type: Array },
  form_manager: { type: Array },
  category_manager: { type: Array },
  solution_manager: { type: Array },
  blogs_manager: { type: Array },
  portfolio_manager: { type: Array },
  service_manager: { type: Array },
  technology_manager: { type: Array },
  industries_manager: { type: Array },
  testimonial_manager: { type: Array },
  page_manager: { type: Array },
  subadmin_manager: { type: Array },
  project_manager:{type:Array},
  employee_manager:{type:Array},
});

let adminSchema = new Schema(
  {
    name: {
      type: String,
    },
    email: {
      type: String,
    },
    password: {
      type: String,
    },
    mobile: {
      type: String,
      default: '',
    },
    image: {
      default: '',
      type: String,
    },
    role: {
      type: String,
      default: '0',
    },
    permissions: permissions,
    remember_token: {
      type: String,
      default: '',
    },
    masterpassword: {
      type: String,
      default: '',
    },
    androidversion: andriodVersion,
    general_tabs: [general_tabs],
    sidebanner: [sidebanner],
    popup_notify_image:{
      type:String,
      default:''
    },
    popup_notify_title:{
      type:String,
      default:''
    },
    
    paymentDetails:{
      type:Array,
      default:''
    },
    is_deleted: {
      type: Boolean,
      default: false,
    },
    is_active:{
      type:Boolean,
      default:true
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);
module.exports = mongoose.model('admin', adminSchema);
