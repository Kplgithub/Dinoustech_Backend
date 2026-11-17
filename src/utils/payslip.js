// Monthly salary slip (payslip) in Dinoustech's format: logo + address header,
// employee details, Earnings (Master / Actual) and Deductions, net pay in
// words, HR signature + company stamp. Built from a saved salary ledger.
//
// Used by Admin (Salary Ledger > Salary Slip) and the employee app
// (GET /employee/employee-salary-slip/:id).

const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");
const employeeModel = require("../models/employee-model");
const departmentModel = require("../models/department-model");

const ASSETS = path.join(__dirname, "../assets/payslip");
const img = (f) => "data:image/png;base64," + fs.readFileSync(path.join(ASSETS, f)).toString("base64");
let IMAGES = null;
function images() {
  if (!IMAGES) {
    IMAGES = { logo: img("logo.png"), sign: img("signature-stamp.png"), watermark: img("watermark.png") };
  }
  return IMAGES;
}

const COMPANY_ADDRESS = [
  "Plot no.2, 4th floor, Ganga",
  "Tower, Tagore Nagar,",
  "Chitrakoot Marg, Ajmer Rd,",
  "Jaipur, Rajasthan 302021",
  "Office No: 9549581582",
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const money = (v) => num(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function longDate(d) {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt)) return "";
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

// Indian numbering: 1,23,45,678 -> "One Crore Twenty Three Lakh ..."
function rupeesInWords(amount) {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (n) => (n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : ""));
  const three = (n) => {
    const h = Math.floor(n / 100), r = n % 100;
    return [h ? ones[h] + " Hundred" : "", r ? two(r) : ""].filter(Boolean).join(" ");
  };
  let n = Math.floor(Math.abs(num(amount)));
  const paise = Math.round((Math.abs(num(amount)) - n) * 100);
  if (n === 0 && !paise) return "Rupees Zero Only";
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(three(crore) + " Crore");
  if (lakh) parts.push(two(lakh) + " Lakh");
  if (thousand) parts.push(two(thousand) + " Thousand");
  if (n) parts.push(three(n));
  let words = "Rupees " + (parts.join(" ") || "Zero");
  if (paise) words += " and " + two(paise) + " Paise";
  return words + " Only";
}

/**
 * Everything the slip shows, from a salary ledger (+ employee + department).
 * Master = the employee's salary structure; Actual = what this ledger pays.
 */
async function buildPayslipData(ledger) {
  const employee = ledger.employeeId && ledger.employeeId._id
    ? ledger.employeeId
    : await employeeModel.findById(ledger.employeeId).lean();
  if (!employee) throw new Error("Employee not found");

  let department = "";
  if (employee.departmentId) {
    const dep = await departmentModel.findById(employee.departmentId._id || employee.departmentId).lean().catch(() => null);
    department = dep ? (dep.name || dep.departmentName || dep.title || "") : "";
  }

  const m = parseInt(ledger.month, 10);
  const y = parseInt(ledger.year, 10);
  const master = employee.salaryDetails || {};
  const mAllow = master.allowances || {};
  const lAllow = ledger.allowances || {};
  const att = ledger.attendance || {};
  const ded = ledger.deductions || {};
  const claimed = num(ledger.totalClaimedAllowance);

  const earnings = [
    { label: "BASIC", master: num(master.basicSalary), actual: num(ledger.basicSalary) },
    { label: "DA", master: 0, actual: 0 },
    { label: "HRA", master: num(mAllow.hra), actual: num(lAllow.hra) },
    { label: "VARIABLE PAY BONUS  (CASH)", master: num(master.bonus), actual: num(ledger.bonus) },
    { label: "MEDICAL ALLOWANCE", master: 0, actual: 0 },
    // other allowance + approved expense claims for the month
    { label: "SPECIAL ALLOWANCE", master: num(mAllow.other), actual: num(lAllow.other) + claimed },
    { label: "LEAVE TRAVEL ALLOWANCE", master: num(mAllow.travel), actual: num(lAllow.travel) },
    { label: "COMMUNICATION ALLOWANCE", master: 0, actual: 0 },
  ];
  const totalMaster = earnings.reduce((s, e) => s + e.master, 0);
  const totalActual = earnings.reduce((s, e) => s + e.actual, 0);

  // Leave = unpaid absent days + unpaid leave + half days (after the monthly relaxation)
  const leaveDeduction = num(ded.absentDeduction) + num(ded.leaveDeduction) + num(ded.halfDayDeduction);
  const deductions = [
    { label: "LEAVE", actual: leaveDeduction },
    { label: "OTHER DEDUCTION", actual: num(ded.other) },
  ];
  const totalDeductions = deductions.reduce((s, d) => s + d.actual, 0);

  const halfDayRelax = num(ledger.relaxation && ledger.relaxation.halfDayRelaxation);
  const unpaidHalfDays = Math.max(0, num(att.halfDays) - halfDayRelax);
  const lop = num(att.absentDays) + num(att.effectiveLeaveDays) + unpaidHalfDays / 2;
  const calendarDays = num(att.totalCalendarDays) || new Date(y, m, 0).getDate();

  const net = num(ledger.netSalary);

  return {
    monthLabel: `${MONTHS[m - 1]} ${y}`,
    month: m,
    year: y,
    employee: {
      name: employee.name || "",
      employeeNo: employee.employeeId || "",
      joiningDate: longDate(employee.joiningDate),
      pan: employee.panNumber || "",
      department,
      designation: employee.designation || "",
      location: employee.workLocation || "Jaipur",
    },
    payslipDate: longDate(new Date(Date.UTC(y, m, 0, 12))),
    effectiveWorkDays: +(calendarDays - lop).toFixed(1),
    lop: +lop.toFixed(1),
    earnings,
    totalMaster,
    totalActual,
    deductions,
    totalDeductions,
    netPay: net,
    netPayWords: rupeesInWords(net),
    printDate: new Date().toLocaleString("en-IN", {
      day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
    }).replace(" at ", ", ").replace(/am|pm/, (x) => x.toUpperCase()),
    fileName: `Payslip_${MONTHS[m - 1]}_${y}_${String(employee.employeeId || "EMP").replace(/[^A-Za-z0-9]+/g, "_")}.pdf`,
  };
}

function renderPayslipHtml(d) {
  const im = images();
  const rows = (arr, cols) => arr.map((r) => `<div class="li">${cols(r)}</div>`).join("");
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${esc(d.fileName)}</title>
<style>
  @page { size: A4; margin: 14mm 15mm 14mm 15mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Times New Roman", Times, serif; font-size: 12px; color: #000; }
  .page { width: 100%; max-width: 760px; margin: 0 auto; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; padding: 0 8px 26px 48px; }
  .head img { width: 210px; margin-top: 18px; }
  .addr { font-size: 14px; line-height: 1.32; margin-top: 10px; width: 210px; }
  table.slip { width: 100%; border-collapse: collapse; }
  table.slip td { border: 1px solid #000; padding: 6px 6px; vertical-align: top; }
  .title { text-align: center; font-weight: bold; font-size: 13px; padding: 8px !important; }
  .w55 { width: 55%; }
  .gap td { height: 26px; }
  .sub { font-weight: bold; }
  .num { text-align: right; white-space: nowrap; }
  .grid { display: grid; grid-template-columns: 1fr 74px 74px; column-gap: 6px; }
  .grid2 { display: grid; grid-template-columns: 1fr 74px; column-gap: 6px; }
  .li { display: contents; }
  .body td { height: 138px; position: relative; }
  .wm { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 250px; opacity: .08; }
  .foot { display: flex; justify-content: space-between; margin-top: 30px; padding: 0 20px 0 22px; }
  .net { font-size: 12px; }
  .net b { margin-left: 30px; }
  .words { font-style: italic; margin-top: 16px; }
  .sign { text-align: center; width: 230px; }
  .sign img { width: 210px; display: block; margin: 0 auto; }
  .print { color: #9a9a9a; margin: 70px 0 0 30px; }
</style></head>
<body><div class="page">
  <div class="head">
    <img src="${im.logo}" alt="Dinoustech">
    <div class="addr">${COMPANY_ADDRESS.map(esc).join("<br>")}</div>
  </div>
  <table class="slip">
    <tr><td colspan="2" class="title">Payslip for the month of ${esc(d.monthLabel)}</td></tr>
    <tr><td class="w55">Name: ${esc(d.employee.name)}</td><td>Employee No: ${esc(d.employee.employeeNo)}</td></tr>
    <tr><td>Joining Date: ${esc(d.employee.joiningDate)}</td><td>PAN No: ${esc(d.employee.pan)}</td></tr>
    <tr><td>Payslip Date: ${esc(d.payslipDate)}</td><td>Department: ${esc(d.employee.department)}</td></tr>
    <tr><td>Designation: ${esc(d.employee.designation)}</td><td>Location: ${esc(d.employee.location)}</td></tr>
    <tr><td>Effective Work Days: ${esc(d.effectiveWorkDays)}</td><td>LOP: ${esc(d.lop)}</td></tr>
    <tr class="gap"><td colspan="2"></td></tr>
    <tr>
      <td><div class="grid sub"><span>Earnings</span><span class="num">Master</span><span class="num">Actual</span></div></td>
      <td><div class="grid2 sub"><span>Deductions</span><span class="num">Actual</span></div></td>
    </tr>
    <tr class="body">
      <td><div class="grid">${rows(d.earnings, (e) => `<span>${esc(e.label)}</span><span class="num">${money(e.master)}</span><span class="num">${money(e.actual)}</span>`)}</div></td>
      <td><img class="wm" src="${im.watermark}" alt=""><div class="grid2">${rows(d.deductions, (x) => `<span>${esc(x.label)}</span><span class="num">${money(x.actual)}</span>`)}</div></td>
    </tr>
    <tr>
      <td><div class="grid"><span>Total Earnings:INR.</span><span class="num">${money(d.totalMaster)}</span><span class="num">${money(d.totalActual)}</span></div></td>
      <td><div class="grid2"><span>Total Deductions:</span><span class="num">INR. ${money(d.totalDeductions)}</span></div></td>
    </tr>
  </table>
  <div class="foot">
    <div>
      <div class="net">Net Pay for the month: <b>${money(d.netPay)}/-</b></div>
      <div class="words">(${esc(d.netPayWords)})</div>
    </div>
    <div class="sign">
      <div>HR Department</div>
      <img src="${im.sign}" alt="Authorized Signatory">
    </div>
  </div>
  <div class="print">Print Date: ${esc(d.printDate)}</div>
</div></body></html>`;
}

// Chrome for the PDF: puppeteer's own download, else a Chrome/Chromium on the server
function chromeCandidates() {
  const list = [process.env.PUPPETEER_EXECUTABLE_PATH, process.env.CHROME_PATH,
    "/usr/bin/chromium-browser", "/usr/bin/chromium", "/usr/bin/google-chrome-stable", "/usr/bin/google-chrome", "/snap/bin/chromium"];
  const seen = new Set();
  return list.filter((p) => {
    if (!p || !fs.existsSync(p)) return false;
    let real = p;
    try { real = fs.realpathSync(p); } catch (e) { /* keep p */ }
    if (seen.has(real)) return false;
    seen.add(real);
    return true;
  });
}

async function htmlToPdf(html) {
  const args = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--no-zygote"];
  let lastError;
  for (const executablePath of [undefined, ...chromeCandidates()]) {
    let browser;
    try {
      browser = await puppeteer.launch({ headless: true, args, executablePath, timeout: 30000 });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "load", timeout: 30000 });
      return Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
    } catch (e) {
      lastError = e;
      console.error("Payslip PDF via Chrome failed" + (executablePath ? ` (${executablePath})` : "") + ":", e.message);
    } finally {
      if (browser) await browser.close().catch(() => {});
    }
  }
  throw lastError || new Error("No Chrome available");
}

/**
 * Send the slip for a ledger: PDF when Chrome works, else the same slip as a
 * printable HTML page (so the employee still gets it).
 */
async function sendPayslip(res, ledger, { download = false } = {}) {
  const data = await buildPayslipData(ledger);
  const html = renderPayslipHtml(data);
  try {
    const pdf = await htmlToPdf(html);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename=${data.fileName}`);
    res.setHeader("Content-Length", pdf.length);
    return res.end(pdf);
  } catch (e) {
    console.error("Payslip: sending HTML instead of PDF:", e.message);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(html.replace("</body>", "<script>window.print && setTimeout(function(){window.print()},400)</script></body>"));
  }
}

module.exports = { buildPayslipData, renderPayslipHtml, htmlToPdf, sendPayslip, rupeesInWords, images, COMPANY_ADDRESS, esc, longDate };
