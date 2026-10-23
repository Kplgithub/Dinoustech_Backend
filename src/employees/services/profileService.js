const employeeModel = require("../../models/employee-model");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");

exports.getEmployeeProfile = async (req, res) => {
  try {
    const employeeId = req.user.id;

    if (!employeeId) {
      return {
        success: false,
        message: "Employee ID not found in request",
      };
    }

    const employeeData = await employeeModel.aggregate([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(employeeId),
        },
      },
      {
        $lookup: {
          from: "departments",
          localField: "departmentId",
          foreignField: "_id",
          as: "department",
        },
      },
      {
        $unwind: {
          path: "$department",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "employees",
          localField: "teamLeadId",
          foreignField: "_id",
          as: "teamLead",
        },
      },
      {
        $unwind: {
          path: "$teamLead",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          employeeId: 1,
          name: 1,
          email: 1,
          personalEmail: 1,
          phone: 1,
          designation: 1,
          profilePicture: 1,
          bloodGroup: 1,
          joiningDate: 1,
          status: 1,
          isTeamLead: 1,
          documents: 1,
          systemAsign: 1,
          departmentName: "$department.name",
          teamLeadName: "$teamLead.name",
        },
      },
    ]);

    if (!employeeData || employeeData.length === 0) {
      return {
        success: false,
        message: "Employee not found",
      };
    }

    return {
      success: true,
      message: "Profile data fetched successfully",
      data: employeeData[0],
    };
  } catch (error) {
    console.error("Error fetching profile data:", error);
    return {
      success: false,
      message: "Error fetching profile data",
      error: error.message,
    };
  }
};

exports.uploadProfilePicture = async (req, res) => {
  try {
    const employeeId = req.user?.id;
    if (!employeeId) {
      return { success: false, message: "Unauthorized: Employee not authenticated" };
    }

    if (!req.file) {
      return { success: false, message: "No image file provided" };
    }

    const employee = await employeeModel.findById(employeeId);
    if (!employee) {
      return { success: false, message: "Employee not found" };
    }

    // Delete previous profile picture from disk if it was a local upload
    if (employee.profilePicture && employee.profilePicture.startsWith("/uploads/")) {
      const oldFilePath = path.join(__dirname, "../../../public", employee.profilePicture);
      if (fs.existsSync(oldFilePath)) {
        try {
          fs.unlinkSync(oldFilePath);
        } catch (err) {
          console.warn("Failed to delete old avatar file:", err.message);
        }
      }
    }

    const relativePath = `/uploads/employee-profiles/${req.file.filename}`;
    employee.profilePicture = relativePath;
    await employee.save();

    return {
      success: true,
      message: "Profile picture uploaded successfully",
      data: {
        profilePicture: relativePath,
      },
    };
  } catch (error) {
    console.error("Error uploading profile picture:", error);
    return {
      success: false,
      message: error.message || "Failed to upload profile picture",
    };
  }
};

exports.removeProfilePicture = async (req, res) => {
  try {
    const employeeId = req.user?.id;
    if (!employeeId) {
      return { success: false, message: "Unauthorized: Employee not authenticated" };
    }

    const employee = await employeeModel.findById(employeeId);
    if (!employee) {
      return { success: false, message: "Employee not found" };
    }

    if (employee.profilePicture && employee.profilePicture.startsWith("/uploads/")) {
      const oldFilePath = path.join(__dirname, "../../../public", employee.profilePicture);
      if (fs.existsSync(oldFilePath)) {
        try {
          fs.unlinkSync(oldFilePath);
        } catch (err) {
          console.warn("Failed to delete avatar file:", err.message);
        }
      }
    }

    employee.profilePicture = null;
    await employee.save();

    return {
      success: true,
      message: "Profile picture removed successfully",
      data: {
        profilePicture: null,
      },
    };
  } catch (error) {
    console.error("Error removing profile picture:", error);
    return {
      success: false,
      message: error.message || "Failed to remove profile picture",
    };
  }
};
