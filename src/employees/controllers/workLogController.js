const worklogService = require("../services/workLogService");

exports.getCreatedTasks = async (req, res) => {
  try {
    const result = await worklogService.getCreatedTasks(req, res);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in getCreatedTasks controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching created tasks.",
    });
  }
};

exports.getTeamLeadTasks = async (req, res) => {
  try {
    const result = await worklogService.getTeamLeadTasks(req, res);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in getTeamLeadTasks controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching team lead tasks.",
    });
  }
};

exports.createProject = async (req, res) => {
  try {
    const result = await worklogService.createProject(req, res);
    if (result.success) {
      return res.status(201).json(result);
    } else {
      return res.status(result.status || 400).json(result);
    }
  } catch (error) {
    console.error("Error in createProject controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while creating the project.",
    });
  }
};

exports.submitWorkLog = async (req, res) => {
  try {
    const result = await worklogService.submitWorkLog(req, res);
    if (result.success) {
      return res.status(201).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in submitWorkLog controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while submitting the work log.",
    });
  }
};

exports.updateWorkLog = async (req, res) => {
  try {
    const result = await worklogService.updateWorkLog(req, res);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in updateWorkLog controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while updating the work log.",
    });
  }
};

exports.getMyWorkLogs = async (req, res) => {
  try {
    const result = await worklogService.getMyWorkLogs(req, res);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in getMyWorkLogs controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching the work logs.",
    });
  }
};

exports.getTeamEmployees = async (req, res) => {
  try {
    const result = await worklogService.getTeamEmployees(req, res);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in getTeamEmployees controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching team employees.",
    });
  }
};

exports.getSubordinateWorkLogs = async (req, res) => {
  try {
    const result = await worklogService.getSubordinateWorkLogs(req, res);
    if (result.success) {
      return res.status(200).json(result);
    } else {
      return res.status(result.status || 500).json(result);
    }
  } catch (error) {
    console.error("Error in getSubordinateWorkLogs controller:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while fetching subordinate work logs.",
    });
  }
};
