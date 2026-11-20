const jwt = require("jsonwebtoken");
const employeeModel = require("../../models/employee-model");

exports.authenticateEmployee = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access token missing",
      });
    }

    const decoded = jwt.verify(token, process.env.SECRET_TOKEN);

    // Block tokens of employees who were made inactive or removed after login
    const employee = await employeeModel
      .findById(decoded.id)
      .select("status isDeleted isTeamLead")
      .lean();
    if (!employee || employee.isDeleted || employee.status !== "active") {
      return res.status(401).json({
        success: false,
        message: "Your account is inactive. Please contact HR.",
      });
    }

    req.user = { ...decoded, isTeamLead: !!employee.isTeamLead };

    next();
  } catch (error) {
    console.error("Auth Error:", error.message);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired. Please login again.",
      });
    }

    if (error.name === "JsonWebTokenError" || error.name === "NotBeforeError") {
      return res.status(403).json({
        success: false,
        message: "Invalid access token",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};

// Management actions in the app (send / list / delete announcements):
// team leads only. Admin panel announcements don't use these routes.
exports.requireTeamLead = (req, res, next) => {
  if (!req.user || !req.user.isTeamLead) {
    return res.status(403).json({
      success: false,
      message: "Only team leads can do this",
    });
  }
  next();
};
