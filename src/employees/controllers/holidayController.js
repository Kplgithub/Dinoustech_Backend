const holidayModel = require("../../models/holidayModel");
const officeCalendar = require("../../utils/officeCalendar");

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };

// GET /employee/employee-holidays?year=2026
// Office holiday calendar for the employee app: only holidays the admin marked
// or selected in Admin > Office Calendar, plus the weekly off rule.
exports.getHolidays = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const [settings, holidays] = await Promise.all([
      officeCalendar.getSettings(),
      holidayModel
        .find({ date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } })
        .sort({ date: 1 })
        .select("date title")
        .lean(),
    ]);

    const list = holidays.map((h) => {
      const [y, m, d] = h.date.split("-").map(Number);
      return { date: h.date, title: h.title, day: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
    });

    const parts = [];
    if (settings.sundayOff) parts.push("Every Sunday");
    if (settings.saturdayOffWeeks.length) {
      parts.push(settings.saturdayOffWeeks.slice().sort().map((w) => ORDINAL[w]).join(" & ") + " Saturday");
    }

    return res.json({
      success: true,
      message: "Holidays fetched successfully",
      data: {
        year,
        weeklyOff: {
          sundayOff: settings.sundayOff,
          saturdayOffWeeks: settings.saturdayOffWeeks,
          text: parts.length ? parts.join(", ") + " off" : "No weekly off",
        },
        totalHolidays: list.length,
        holidays: list,
      },
    });
  } catch (error) {
    console.error("employee getHolidays error:", error);
    return res.status(500).json({ success: false, message: "Something went wrong" });
  }
};
