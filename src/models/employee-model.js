const mongoose = require("mongoose");

const EmployeeSchema = new mongoose.Schema(
  {
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",

    },
    employeeId: {
      type: String,
      unique: true,
      required: true
    },

    name: {
      type: String,

      trim: true
    },
    password: {
      type: String,

      trim: true
    },
    email: {
      type: String,

      unique: true,
      lowercase: true,
      trim: true
    },
     personalEmail: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true
    },
    bloodGroup: {
      type: String,
      trim: true
    },

    phone: {
      type: String,
      trim: true
    },

    designation: {
      type: String,
      trim: true
    },

    profilePicture: {
      type: String,
      default: null,
      trim: true
    },
  
    isTeamLead: {
      type: Boolean,
      default: false
    },
  
    teamLeadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    isDeleted: {
      type: Boolean,
      default: false
    },

    deletedAt: {
      type: Date,
      default: null
    },
    joiningDate: {
      type: Date,
      required: true
    },
    documents: [
      {
        title: {
          type: String,
          required: true
        },
        fileName: String,
        filePath: String,
        uploadedAt: {
          type: Date,
          default: Date.now
        }
      }
    ],
    systemAsign: {
      type: Boolean,
      default: false
    },
   
// Shown on the monthly salary slip
panNumber:    { type: String, trim: true, uppercase: true, default: "" },
workLocation: { type: String, trim: true, default: "Jaipur" },

salaryDetails: {
  basicSalary: { type: Number, default: 0 },
  bonus:       { type: Number, default: 0 },
  allowances: {
    hra:    { type: Number, default: 0 },
    travel: { type: Number, default: 0 },
    other:  { type: Number, default: 0 }
  }
},
resetPasswordOtp: {
  type: String,
  default: null
},
resetPasswordExpires: {
  type: Date,
  default: null
}

  },
  { timestamps: true }
);

module.exports = mongoose.model("Employee", EmployeeSchema);
