// HR letters in Dinoustech's own Word formats: Offer, Relieving, Experience.
// Same header (logo + office address), Ref No / Date line, watermark, HR
// signature + company stamp added automatically.

const payslip = require("./payslip");

const { esc } = payslip;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const TYPES = {
  offer: { label: "Offer Letter", subject: "Offer Letter" },
  relieving: { label: "Relieving Letter", subject: "Relieving Letter" },
  experience: { label: "Experience Letter", subject: "Experience Letter" },
};

// Fields the admin fills per letter (auto-filled from the employee first)
const FIELDS = {
  offer: [
    ["designation", "Position / Designation", "text"],
    ["location", "Based at (city)", "text"],
    ["reportingTo", "Reports to", "text"],
    ["startDate", "Start (joining) date", "date"],
    ["salary", "Monthly salary (INR)", "number"],
    ["bonus", "Add-on bonus (INR, 0 = none)", "number"],
    ["workHours", "Working hours", "text"],
    ["workDays", "Working days", "text"],
    ["probationMonths", "Probation (months)", "number"],
    ["acceptBy", "Sign and return by", "date"],
  ],
  relieving: [
    ["designation", "Designation", "text"],
    ["resignationDate", "Resignation effective from", "date"],
    ["relievingDate", "Relieved at close of business on", "date"],
  ],
  experience: [
    ["designation", "Designation", "text"],
    ["fromDate", "Worked from", "date"],
    ["toDate", "Worked till", "date"],
  ],
};

const pad = (n) => String(n).padStart(2, "0");
function parts(key) {
  if (!key) return null;
  const m = String(key).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
const dmy = (key) => { const p = parts(key); return p ? `${pad(p.d)}/${pad(p.m)}/${p.y}` : ""; };
const dMonY = (key) => { const p = parts(key); return p ? `${pad(p.d)} ${MON[p.m - 1]} ${p.y}` : ""; };
const inr = (n) => Number(n || 0).toLocaleString("en-IN");
const rsWords = (n) => payslip.rupeesInWords(n).replace(/^Rupees /, "Rs. ");

// "9.5 Months" style duration between two dates (rounded to half a month)
function duration(fromKey, toKey) {
  const a = parts(fromKey), b = parts(toKey);
  if (!a || !b) return "";
  let months = (b.y - a.y) * 12 + (b.m - a.m) + (b.d - a.d) / 30;
  months = Math.max(0, Math.round(months * 2) / 2);
  if (months >= 12) {
    const y = Math.floor(months / 12), m = months - y * 12;
    return `${y} Year${y > 1 ? "s" : ""}${m ? ` ${m} Month${m === 1 ? "" : "s"}` : ""}`;
  }
  return `${months} Month${months === 1 ? "" : "s"}`;
}

function pronouns(salutation) {
  const female = /^(ms|mrs|miss)/i.test(String(salutation || ""));
  return { his: female ? "her" : "his", him: female ? "her" : "him", he: female ? "she" : "he" };
}

const b = (s) => `<b>${esc(s)}</b>`;

function bodyOffer(L, f) {
  const name = L.name;
  const bonus = Number(f.bonus) > 0
    ? ` and Add on ${b(`INR ${inr(f.bonus)}`)} Bonus ${b(`(${rsWords(f.bonus)})`)}`
    : "";
  return `
  <p>Dear ${esc(name)},</p>
  <p>Employment with <b>Dinoustech Pvt. Ltd.</b></p>
  <p>This is in reference to your application and the subsequent interview with Dinoustech Pvt. Ltd. We are pleased to offer you
  a position as ${b(`${f.designation}, Dinoustech Pvt. Ltd`)}. based on the following terms and conditions:</p>
  <p>1. <b>Position:</b></p>
  <p>You are appointed to the position of ${b(`${f.designation},`)} for our operations in India based at ${esc(f.location)}. Though, the position is based at ${b(f.location)}. It is transferable anywhere in India based on Company’s requirements. And in this capacity, you will report to ${b(String(f.reportingTo || "").toUpperCase())}. This is an operational position, and as discussed &amp; agreed with you, your start date in the position will be ${b(dmy(f.startDate))}.</p>
  <p>2. <b>Remuneration:</b></p>
  <p>A. Your consolidated salary terms are as follows-<br>
  (i) You will receive a salary of ${b(`INR ${inr(f.salary)} (${rsWords(f.salary)})`)}${bonus}.</p>
  <p>B. Your hours of work are based on the IST timings and are expected to be ${esc(f.workHours)}, ${esc(f.workDays)}</p>
  <p><b>Assessment Period:</b></p>
  <p><b>FOR APPOINTMENTS TO PERMANENT &amp; SEASONAL POSITIONS</b>: Consistent with Dinoustech, Probationary Period for Permanent &amp; Seasonal Appointments, the first ${esc(f.probationMonths)} months of your appointment to this position is a probationary period. We will review your progress in the position on a regular basis and provide you with regular feedback. We will be in a position to confirm continuous employment upon successful completion of the probationary period.</p>
  <p>3. <b>Effective Date:</b><br>The terms of this offer shall come into effect on your first day of employment with the Dinoustech.</p>
  <p>4. <b>Terms and Conditions:</b></p>
  <p>Your employment is subject to the terms and conditions set out in the collective agreement with the Dinoustech, as well as other applicable policies approved by the Dinoustech.<br>
  By accepting this offer, you also acknowledge and agree that you shall abide by the following terms and conditions, and that such terms and conditions are reasonable:</p>
  <p><b>Confidentiality</b>: If <b>Dinoustech</b> management found any criminal activity of any emp./irregular working culture/wrong behavior then Dinoustech has the right to dismiss that employee immediately without any notice.<br>
  I would ask that you review the contents of this offer carefully. If the terms of employment as set out in this agreement are acceptable to you, please sign and date one (1) copy and return a fully signed copy to my attention by ${b(dmy(f.acceptBy || f.startDate))}.</p>
  <p>${b(`${name},`)} I wish to convey my sincere enthusiasm about the possibility of your joining in the Dinoustech Pvt.Ltd.<br>
  I hope that you find the terms of this offer reasonable and attractive.</p>
  <p class="keep">Yours truly,</p>
  <div class="sign keep"><img src="__SIGN__" alt="Authorized Signatory"></div>
  <p><b>Authorized Signatory</b></p>
  <p><b>HR Department( Dinoustech Pvt. Ltd.)</b></p>
  <p style="margin-top:22px">I agree to accept the conditions of employment indicated above, and will join on the given date.</p>
  <p style="margin-top:46px"><b>(${esc(name)})</b></p>`;
}

function bodyRelieving(L, f) {
  return `
  <h2>TO WHOMSOEVER IT MAY CONCERN</h2>
  <div class="ind">
  <p><b>Dear ${esc(L.name)},</b></p>
  <p><b>Sub-Relieving Letter</b></p>
  <p>With reference to your resignation letter effective from ${b(dmy(f.resignationDate))}, We are relieving you from all your duties and responsibilities from Dinoustech Private Limited.</p>
  <p>Based on acceptance, you hereby get relieved from all duties and responsibilities as an ${b(`"${f.designation}"`)} effective at the close of business hours of ${b(dmy(f.relievingDate))}.</p>
  <p>During the tenure of your employment, we observed that you are hardworking and sincere, and Committed to your work. We would like to appreciate your contribution and we would currently wish you the best in your future endeavours.</p>
  ${closing()}
  </div>`;
}

function bodyExperience(L, f) {
  const sal = f.salutation || "Mr.";
  const p = pronouns(sal);
  const full = `${sal} ${L.name}`;
  return `
  <h2>TO WHOMSOEVER IT MAY CONCERN</h2>
  <div class="ind">
  <p><b>Sub- Experience Letter</b></p>
  <p>This is to certify that ${b(`${full},`)} was working with Dinoustech Private Limited. as "${esc(f.designation)}" for the period from ${b(`${dMonY(f.fromDate)} to ${dMonY(f.toDate)}`)}. ${b(`(${duration(f.fromDate, f.toDate)})`)}</p>
  <p>During the employment, ${esc(full)} fulfilled ${p.his} diverse tasks to our full satisfaction. ${p.his.charAt(0).toUpperCase() + p.his.slice(1)} performance with regard to ${p.his} duties was superior, and ${p.his} co-operation with the team was without complaints</p>
  <p>We thank ${esc(full)} for ${p.his} services rendered to the organisation and wish ${p.him} best of luck for betterment of ${p.his} future and success in ${p.his} coming life endeavours</p>
  ${closing()}
  </div>`;
}

function closing() {
  return `
  <p style="margin-top:40px">For</p>
  <p><b>Authorized Signatory</b></p>
  <div class="sign keep"><img src="__SIGN__" alt="Authorized Signatory"></div>
  <p><b>HR Department( Dinoustech Pvt. Ltd.)</b></p>`;
}

function renderLetterHtml(letter) {
  const im = payslip.images();
  const f = letter.fields || {};
  const body = letter.type === "offer" ? bodyOffer(letter, f)
    : letter.type === "relieving" ? bodyRelieving(letter, f)
    : bodyExperience(letter, f);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${esc(TYPES[letter.type].label)} - ${esc(letter.name)}</title>
<style>
  @page { size: A4; margin: 12mm 18mm 16mm 18mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Times New Roman", Times, serif; font-size: 14.5px; line-height: 1.38; color: #000; }
  .page { max-width: 760px; margin: 0 auto; position: relative; }
  .wm { position: fixed; left: 50%; top: 52%; transform: translate(-50%, -50%); width: 640px; opacity: .07; z-index: -1; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 26px; }
  .head img { width: 220px; margin-top: 16px; }
  .addr { font-size: 15px; line-height: 1.3; width: 215px; }
  .ref { display: flex; justify-content: space-between; margin: 0 6px 18px; }
  h2 { text-align: center; font-size: 16px; margin: 28px 0 30px; }
  .ind { padding: 0 6px; }
  p { margin: 0 0 13px; text-align: justify; }
  .sign img { width: 215px; display: block; margin: 4px 0 8px -6px; }
  .keep { page-break-inside: avoid; break-inside: avoid; }
</style></head>
<body><div class="page">
  <img class="wm" src="${im.watermark}" alt="">
  <div class="head">
    <img src="${im.logo}" alt="Dinoustech">
    <div class="addr">${payslip.COMPANY_ADDRESS.map(esc).join("<br>")}</div>
  </div>
  <div class="ref"><span>Ref No: - ${esc(letter.refNo)}</span><span>Date: - ${esc(dmy(letter.letterDate))}</span></div>
  ${body.replace(/__SIGN__/g, im.sign)}
</div></body></html>`;
}

async function letterPdf(letter) {
  return payslip.htmlToPdf(renderLetterHtml(letter));
}

function fileName(letter) {
  const label = TYPES[letter.type].label.replace(/ /g, "_");
  return `${label}_${String(letter.name || "").replace(/[^A-Za-z0-9]+/g, "_")}.pdf`;
}

// Auto-fill from the employee record (admin can change anything after)
function defaultsFor(type, emp) {
  const today = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  const join = emp && emp.joiningDate ? new Date(emp.joiningDate).toISOString().slice(0, 10) : "";
  const base = {
    name: emp ? emp.name : "",
    refNo: emp ? emp.employeeId : "",
    letterDate: today,
    salutation: "Mr.",
    designation: emp ? emp.designation || "" : "",
  };
  if (type === "offer") {
    return {
      ...base,
      location: (emp && emp.workLocation) || "Jaipur",
      reportingTo: "Mr. Kapil Sharma",
      startDate: join,
      salary: emp ? Number(emp.salaryDetails?.basicSalary) || "" : "",
      bonus: emp ? Number(emp.salaryDetails?.bonus) || 0 : 0,
      workHours: "9:00 AM. To 6:30 P.M. IST",
      workDays: "Monday to Saturday (2nd and 4th Saturday off)",
      probationMonths: 3,
      acceptBy: join,
    };
  }
  if (type === "relieving") return { ...base, resignationDate: today, relievingDate: today };
  return { ...base, fromDate: join, toDate: today };
}

module.exports = { TYPES, FIELDS, renderLetterHtml, letterPdf, fileName, defaultsFor, duration };
