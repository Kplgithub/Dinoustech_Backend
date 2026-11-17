const holidayModel = require("../../models/holidayModel");
const settingModel = require("../../models/officeCalendarSettingModel");
const officeCalendar = require("../../utils/officeCalendar");
const govtHolidays = require("../../data/indiaGovtHolidays.json").holidays;

// Admin > Office Calendar
// Mark office holidays and choose weekly offs (Sunday, which Saturdays).
// Salary generation reads the same calendar, so these days are paid off-days.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(key) {
  if (!DATE_RE.test(key)) return false;
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

exports.page = async (req, res) => {
  try {
    res.render("officeCalendar/officeCalendar", { sessiondata: req.session.data });
  } catch (err) {
    console.error("officeCalendar page error:", err);
    res.status(500).send("Something went wrong");
  }
};

// GET /office-calendar-data?year=2026
exports.data = async (req, res) => {
  try {
    const year = parseInt(req.query.year, 10) || new Date().getFullYear();
    const [settings, holidays] = await Promise.all([
      officeCalendar.getSettings(),
      holidayModel
        .find({ date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } })
        .sort({ date: 1 })
        .select("date title source govtType")
        .lean(),
    ]);

    // Government holiday list for the year; selected = already an office holiday
    const byDate = {};
    holidays.forEach((h) => { byDate[h.date] = h; });
    const govt = govtHolidays
      .filter((g) => g.date.startsWith(`${year}-`))
      .map((g) => ({
        ...g,
        selected: !!byDate[g.date] && byDate[g.date].title === g.title,
        dateTaken: !!byDate[g.date] && byDate[g.date].title !== g.title ? byDate[g.date].title : null,
      }));

    res.json({ success: true, year, settings, holidays, govtHolidays: govt });
  } catch (err) {
    console.error("officeCalendar data error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// POST /office-calendar/holiday  { date: "YYYY-MM-DD", title }
exports.saveHoliday = async (req, res) => {
  try {
    const date = String(req.body.date || "").trim();
    const title = String(req.body.title || "").trim().slice(0, 120);
    if (!isRealDate(date)) return res.status(400).json({ success: false, message: "Valid date is required" });
    if (!title) return res.status(400).json({ success: false, message: "Holiday name is required" });

    const source = req.body.source === "govt" ? "govt" : "custom";
    const govtType = source === "govt" && ["gazetted", "restricted"].includes(req.body.govtType) ? req.body.govtType : null;
    const holiday = await holidayModel.findOneAndUpdate(
      { date },
      { date, title, source, govtType, createdBy: req.session?.data?.email || null },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, holiday: { date: holiday.date, title: holiday.title } });
  } catch (err) {
    console.error("officeCalendar saveHoliday error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// POST /office-calendar/holiday/delete  { date }
exports.deleteHoliday = async (req, res) => {
  try {
    const date = String(req.body.date || "").trim();
    if (!DATE_RE.test(date)) return res.status(400).json({ success: false, message: "Valid date is required" });
    await holidayModel.deleteOne({ date });
    res.json({ success: true });
  } catch (err) {
    console.error("officeCalendar deleteHoliday error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// POST /office-calendar/settings  { sundayOff: bool, saturdayOffWeeks: [2,4] }
exports.saveSettings = async (req, res) => {
  try {
    const sundayOff = req.body.sundayOff === true || req.body.sundayOff === "true";
    let weeks = req.body.saturdayOffWeeks;
    if (!Array.isArray(weeks)) weeks = weeks === undefined || weeks === "" ? [] : [weeks];
    const saturdayOffWeeks = [...new Set(weeks.map(Number).filter((n) => n >= 1 && n <= 5))].sort();

    const doc = await settingModel.findOneAndUpdate(
      { key: "default" },
      { key: "default", sundayOff, saturdayOffWeeks, updatedBy: req.session?.data?.email || null },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, settings: { sundayOff: doc.sundayOff, saturdayOffWeeks: doc.saturdayOffWeeks } });
  } catch (err) {
    console.error("officeCalendar saveSettings error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
