
const attendenceService = require("../services/attendenceService");

exports.getTodayAttendancePage = async (req, res) => {
  try {
   
    const result = await attendenceService.getTodayAttendancePage();
   
    if (result.success) {
      res.render("attendence/employeeAttendence", { 
      sessiondata: req.session.data,
        attendance: result.attendance
       });
    } else {
      res.status(500).send(result.message);
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("Something went wrong");
  }
}

exports.getTodayAttendance = async (req, res) => {
  try {
    const result = await attendenceService.getTodayAttendance();
  
    if (result.success) {
      return res.json({
        success: true,
        attendance: result.attendance
      });
    } else {
      return res.json({
        success: false,
        message: result.message
      });
    }
  } catch (error) {
    console.error(error);
    return res.json({
      success: false,
      message: "Something went wrong"
    });
  }
}

exports.getAllAttendancePage = async (req, res) => {
  try {
    res.locals.message = req.flash();
    const { status, month } = req.query;
   
    res.render("attendence/allAttendence", {
      sessiondata: req.session.data,
      employee: req.query.employee || null,
      status,
      month
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Something went wrong");
  }
};

exports.getAllAttendanceData = async (req, res) => {
  try {
    const result = await attendenceService.getAllAttendancePage(req);
  

    res.json({
      type: result.type,
      data: result.data,
      employee: result.employee || null
    });

  } catch (err) {
    res.json({ type: "employee", data: [] });
  }
};

exports.getAttendanceSummaryPage = async (req, res) => {
  try {
    res.render("attendence/attendanceSummary", {
      sessiondata: req.session.data,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Error loading page");
  }
};

exports.getAttendanceSummaryData = async (req, res) => {
  try {
    const result = await attendenceService.getAttendanceSummary(req);

    res.json({
      data: result.data || [],
    });
  } catch (error) {
    console.error(error);
    res.json({ data: [] });
  }
};

exports.updateAttendance = async (req, res) => {
  try {
    const result = await attendenceService.updateAttendance(req);
    console.log(result);

    if (result.success) {
      return res.json({ success: true });
    } else {
      return res.status(400).json({ success: false, message: result.message || "Update failed" });
    }

  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Something went wrong" });
  }
};

exports.createAttendance = async (req, res) => {
  try {
    const result = await attendenceService.createAttendance(req);
    res.json({ success: true, data: result });
  } catch (err) {
    console.error(err);
    res.json({ success: false, message: err.message });
  }
};