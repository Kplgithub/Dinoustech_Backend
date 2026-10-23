const loginService = require("../services/loginService");

exports.employeeLogin = async (req, res) => {
  try {
    const data = await loginService.employeeLogin(req, res);
    if (data.success == true) {
      return res.json({
        success: data.success,
        message: data.message,
        token: data.token,
        isTeamLead: data.isTeamLead,
      });
    }
    return res.json({
      success: data.success,
      message: data.message,
    });
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.clockInEmployee = async (req, res) => {
  try {
    const data = await loginService.clockInEmployee(req, res);
    return res.json({
      success: data.success,
      message: data.message,
      halfDayMessage: data.halfDayMessage,
      data: data.data,
    });
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.clockOutEmployee = async (req, res) => {
  try {
    const data = await loginService.clockOutEmployee(req, res);
    return res.json({
      success: data.success,
      message: data.message,
      halfDayMessage: data.halfDayMessage,
      data: data.data,
    });
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.employeeLogout = async (req, res) => {
  try {
    const data = await loginService.employeeLogout(req, res);
    return res.json({
      success: data.success,
      message: data.message,
    });
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.getEmployeeAttendanceByMonth = async (req, res) => {
  try {
    const data = await loginService.getEmployeeAttendanceByMonth(req, res);
    return res.json({
      success: data.success,
      message: data.message,
      data: data.data,
    });
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const data = await loginService.forgotPassword(req, res);
    return res.json(data);
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const data = await loginService.verifyOtp(req, res);
    return res.json(data);
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const data = await loginService.resetPassword(req, res);
    return res.json(data);
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong",
    });
  }
};
