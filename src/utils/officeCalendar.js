// Office calendar: which days are paid off-days (weekly offs + holidays).
// Used by salary generation, leave apply and attendance views so they all agree.
//
// Weekly offs come from OfficeCalendarSetting (default: every Sunday + 2nd and
// 4th Saturday). Holidays are the dates marked in Admin > Office Calendar.

const holidayModel = require("../models/holidayModel");
const settingModel = require("../models/officeCalendarSettingModel");

const DEFAULT_SETTINGS = { sundayOff: true, saturdayOffWeeks: [2, 4] };
const ORDINAL = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th" };

const pad = (n) => String(n).padStart(2, "0");

// Date object -> "YYYY-MM-DD" using local components (same as the old salary code)
function localKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Accepts "YYYY-MM-DD", "YYYY-MM-DDTHH..." or a Date
function toKey(input) {
  if (input instanceof Date) return localKey(input);
  return String(input).slice(0, 10);
}

function parts(key) {
  const [y, m, d] = key.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, dow };
}

async function getSettings() {
  const doc = await settingModel.findOne({ key: "default" }).lean();
  if (!doc) return { ...DEFAULT_SETTINGS };
  return {
    sundayOff: doc.sundayOff !== false,
    saturdayOffWeeks: Array.isArray(doc.saturdayOffWeeks) ? doc.saturdayOffWeeks.map(Number) : [],
  };
}

// Pure rule, no DB: returns null or a reason object
function weeklyOffReason(key, settings) {
  const { d, dow } = parts(key);
  if (dow === 0 && settings.sundayOff) return { type: "sunday", label: "Sunday" };
  if (dow === 6) {
    const week = Math.ceil(d / 7);
    if (settings.saturdayOffWeeks.includes(week)) {
      return { type: "saturday", label: `${ORDINAL[week]} Saturday` };
    }
  }
  return null;
}

/**
 * Load settings + holidays for a date range once, then check days synchronously.
 * from/to: "YYYY-MM-DD" (inclusive) or Date.
 */
async function loadCalendar(from, to) {
  const fromKey = toKey(from);
  const toKeyStr = toKey(to);
  const [settings, holidays] = await Promise.all([
    getSettings(),
    holidayModel.find({ date: { $gte: fromKey, $lte: toKeyStr } }).sort({ date: 1 }).lean(),
  ]);
  const holidayMap = {};
  holidays.forEach((h) => { holidayMap[h.date] = h.title; });

  function offReason(input) {
    const key = toKey(input);
    if (holidayMap[key]) return { type: "holiday", label: holidayMap[key] };
    return weeklyOffReason(key, settings);
  }

  return {
    settings,
    holidays,
    holidayMap,
    offReason,
    isOffDay: (input) => offReason(input) !== null,
    holidayName: (input) => holidayMap[toKey(input)] || null,
  };
}

// Calendar for one month (month is 1-12)
async function loadMonth(year, month) {
  const y = parseInt(year, 10);
  const m = parseInt(month, 10);
  const days = new Date(y, m, 0).getDate();
  const cal = await loadCalendar(`${y}-${pad(m)}-01`, `${y}-${pad(m)}-${pad(days)}`);

  let workingDays = 0;
  let weeklyOffDays = 0;
  let holidayDays = 0;
  for (let d = 1; d <= days; d++) {
    const r = cal.offReason(`${y}-${pad(m)}-${pad(d)}`);
    if (!r) workingDays++;
    else if (r.type === "holiday") holidayDays++;
    else weeklyOffDays++;
  }
  return {
    ...cal,
    totalCalendarDays: days,
    workingDays,
    offDays: days - workingDays,
    weeklyOffDays,
    holidayDays,
    // holidays that fall on a working day (a holiday on a Sunday adds no extra off)
    holidayList: cal.holidays.map((h) => ({ date: h.date, title: h.title })),
  };
}

/**
 * Leave days that actually fall on working days inside [from, to] (keys).
 * Re-counted at salary time so a holiday added later is never charged as leave.
 */
function leaveWorkingDays(leave, cal, fromKey, toKeyExclusive) {
  if (leave.durationType === "half-day") {
    const key = leave.halfDayDate ? isoKey(leave.halfDayDate) : isoKey(leave.fromDate);
    if (key < fromKey || key >= toKeyExclusive) return 0;
    return cal.isOffDay(key) ? 0 : 0.5;
  }
  const start = isoKey(leave.fromDate);
  const end = isoKey(leave.toDate || leave.fromDate);
  let count = 0;
  let cur = new Date(start + "T00:00:00Z");
  const last = new Date(end + "T00:00:00Z");
  while (cur <= last) {
    const key = cur.toISOString().slice(0, 10);
    if (key >= fromKey && key < toKeyExclusive && !cal.isOffDay(key)) count++;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

// Leave dates are stored as UTC midnight (see leaveService.parseUTCDate)
function isoKey(d) {
  return new Date(d).toISOString().slice(0, 10);
}

module.exports = {
  DEFAULT_SETTINGS,
  toKey,
  localKey,
  getSettings,
  weeklyOffReason,
  loadCalendar,
  loadMonth,
  leaveWorkingDays,
};
