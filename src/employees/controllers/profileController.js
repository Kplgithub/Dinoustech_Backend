const profileService = require("../services/profileService");

exports.getEmployeeProfile = async (req, res) => {
  try {
    const data = await profileService.getEmployeeProfile(req, res);
    if (data.success === true) {
      return res.json({
        success: data.success,
        message: data.message,
        data: data.data,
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

exports.uploadProfilePicture = async (req, res) => {
  try {
    const data = await profileService.uploadProfilePicture(req, res);
    return res.json(data);
  } catch (error) {
    console.error("Error in uploadProfilePicture controller:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

exports.removeProfilePicture = async (req, res) => {
  try {
    const data = await profileService.removeProfilePicture(req, res);
    return res.json(data);
  } catch (error) {
    console.error("Error in removeProfilePicture controller:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};
