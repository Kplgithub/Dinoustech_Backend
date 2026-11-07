const { type } = require('express/lib/response');
const mongoose = require('mongoose')

const projectSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
    },

    company_name: {
      type: String,
      trim: true,
    },

    owner_name: {
      type: String,
      trim: true,
    },

    mobile_number: {
      type: String,
    },

    company_email: {
      type: String,
      trim: true,
    },

    owner_email: {
      type: String,
      trim: true,
    },

    company_address: {
      type: String,
    },

    gst_number: {
      type: String,
    },

    state: {
      type: String,
    },

    state_code: {
      type: String,
    },

    country: {
      type: String,
      default: "India",
    },

    project_amount: {
      type: Number,
      
    },
    deposited_amount: {
      type: Number,
    },
    remaining_amount: {
      type: Number,
    },

    with_gst: {
      type: Boolean,
    },
    currency: {
      type: String,
      default: "INR",
    },
    // Saved for reports; always recalculated from project_amount + with_gst
    gst_amount: {
      type: Number,
      default: 0,
    },
    total_amount: {
      type: Number,
      default: 0,
    },
    productOrService :{
      type:String
    },
    productname:{
      type:String
    }
  },
  { timestamps: true,
    versionKey:false
   }
);

projectSchema.pre("findOneAndDelete", async function (next) {
    const deletedProject = await this.model.findOne(this.getQuery());
    if (!deletedProject) return next();
    
    await mongoose.model("amountReceived").deleteMany({
        company_name: deletedProject._id
    });

    next();
});


module.exports = mongoose.model("Project", projectSchema);
