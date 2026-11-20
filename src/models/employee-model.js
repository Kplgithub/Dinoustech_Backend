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

// Personal email is optional: unique only when filled in. (A plain unique
// index made a second employee with a blank personal email fail to save.)
EmployeeSchema.index(
  { personalEmail: 1 },
  { unique: true, partialFilterExpression: { personalEmail: { $gt: "" } } }
);

const Employee = mongoose.model("Employee", EmployeeSchema);

// Replace the old plain unique index on personalEmail, once, when the DB connects.
async function fixPersonalEmailIndex() {
  try {
    const indexes = await Employee.collection.indexes();
    const old = indexes.find(
      (i) => i.unique && i.key && i.key.personalEmail === 1 && !i.partialFilterExpression
    );
    if (old) {
      await Employee.collection.dropIndex(old.name);
      console.log("Employee: dropped old personalEmail index", old.name);
    }
    await Employee.createIndexes();
  } catch (err) {
    if (err.codeName !== "NamespaceNotFound") {
      console.error("Employee index fix failed:", err.message);
    }
  }
}
if (mongoose.connection.readyState === 1) fixPersonalEmailIndex();
else mongoose.connection.once("open", fixPersonalEmailIndex);

module.exports = Employee;
