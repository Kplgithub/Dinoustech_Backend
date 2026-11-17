const mongoose = require("mongoose");
const employeeModel = require("../../models/employee-model");
const letterModel = require("../../models/employeeLetterModel");
const hrLetters = require("../../utils/hrLetters");
const { sendEmail } = require("../../utils/nodemailer-service");

// Admin > Employee Letters: Offer, Relieving and Experience letters in
// Dinoustech's own formats. Details auto-fill from the employee, signature +
// stamp are added automatically, preview as PDF, then email to the employee's
// email(s) and/or any extra address.

const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isId = (id) => mongoose.Types.ObjectId.isValid(String(id || ""));
const who = (req) => req.session?.data?.email || null;

async function activeEmployees() {
  return employeeModel
    .find({ isDeleted: false })
    .select("_id name employeeId designation status")
    .sort({ name: 1 })
    .lean();
}

// GET /employee-letters?employee=&type=
exports.listPage = async (req, res) => {
  try {
    const filter = {};
    if (hrLetters.TYPES[req.query.type]) filter.type = req.query.type;
    let employee = null;
    if (isId(req.query.employee)) {
      filter.employeeId = req.query.employee;
      employee = await employeeModel.findById(req.query.employee).select("name employeeId").lean();
    }
    const letters = await letterModel.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    res.render("employeeLetters/list", {
      sessiondata: req.session.data,
      letters,
      employees: await activeEmployees(),
      employee,
      type: filter.type || "",
      TYPES: hrLetters.TYPES,
      success: req.flash("success")[0] || null,
      error: req.flash("error")[0] || null,
    });
  } catch (err) {
    console.error("employeeLetters list error:", err);
    res.status(500).send("Something went wrong");
  }
};

// GET /employee-letter/new?type=offer&employee=ID   and   /employee-letter/:id/edit
async function renderForm(req, res, letter) {
  const type = letter ? letter.type : req.query.type;
  if (!hrLetters.TYPES[type]) {
    req.flash("error", "Choose a letter type");
    return res.redirect("/employee-letters");
  }
  let values;
  let employeeId = letter ? letter.employeeId : (isId(req.query.employee) ? req.query.employee : null);
  if (letter) {
    values = { ...letter.fields, name: letter.name, refNo: letter.refNo, letterDate: letter.letterDate };
  } else {
    const emp = employeeId ? await employeeModel.findById(employeeId).lean() : null;
    if (!emp) employeeId = null;
    values = hrLetters.defaultsFor(type, emp);
  }
  res.render("employeeLetters/form", {
    sessiondata: req.session.data,
    letter: letter || null,
    type,
    typeLabel: hrLetters.TYPES[type].label,
    fields: hrLetters.FIELDS[type],
    values,
    employeeId: employeeId ? String(employeeId) : "",
    employees: await activeEmployees(),
    error: req.flash("error")[0] || null,
  });
}

exports.newPage = async (req, res) => {
  try { await renderForm(req, res, null); } catch (err) {
    console.error("employeeLetters new error:", err);
    res.redirect("/employee-letters");
  }
};

exports.editPage = async (req, res) => {
  try {
    const letter = isId(req.params.id) ? await letterModel.findById(req.params.id).lean() : null;
    if (!letter) { req.flash("error", "Letter not found"); return res.redirect("/employee-letters"); }
    await renderForm(req, res, letter);
  } catch (err) {
    console.error("employeeLetters edit error:", err);
    res.redirect("/employee-letters");
  }
};

// POST /employee-letter/save  (create, or update when body.id is set)
exports.save = async (req, res) => {
  try {
    const type = req.body.type;
    if (!hrLetters.TYPES[type]) { req.flash("error", "Invalid letter type"); return res.redirect("/employee-letters"); }
    const name = String(req.body.name || "").trim();
    const letterDate = String(req.body.letterDate || "").trim();
    const back = req.body.id ? `/employee-letter/${req.body.id}/edit` : `/employee-letter/new?type=${type}`;
    if (!name) { req.flash("error", "Name is required"); return res.redirect(back); }
    if (!DATE_RE.test(letterDate)) { req.flash("error", "Letter date is required"); return res.redirect(back); }

    const fields = { salutation: String(req.body.salutation || "Mr.").trim() };
    for (const [key, , kind] of hrLetters.FIELDS[type]) {
      const v = String(req.body[key] == null ? "" : req.body[key]).trim();
      if (kind === "date" && v && !DATE_RE.test(v)) { req.flash("error", `Invalid date: ${key}`); return res.redirect(back); }
      fields[key] = kind === "number" ? (v === "" ? 0 : Number(v)) : v;
    }
    const doc = {
      type,
      employeeId: isId(req.body.employeeId) ? req.body.employeeId : null,
      name,
      refNo: String(req.body.refNo || "").trim(),
      letterDate,
      fields,
      updatedBy: who(req),
    };

    let letter;
    if (isId(req.body.id)) {
      letter = await letterModel.findByIdAndUpdate(req.body.id, doc, { new: true });
      if (!letter) { req.flash("error", "Letter not found"); return res.redirect("/employee-letters"); }
    } else {
      letter = await letterModel.create({ ...doc, createdBy: who(req) });
    }
    req.flash("success", `${hrLetters.TYPES[type].label} saved. Check the preview, then send it.`);
    return res.redirect(`/employee-letter/${letter._id}`);
  } catch (err) {
    console.error("employeeLetters save error:", err);
    req.flash("error", "Could not save: " + err.message);
    return res.redirect("/employee-letters");
  }
};

// GET /employee-letter/:id  (preview + send)
exports.previewPage = async (req, res) => {
  try {
    const letter = isId(req.params.id) ? await letterModel.findById(req.params.id).lean() : null;
    if (!letter) { req.flash("error", "Letter not found"); return res.redirect("/employee-letters"); }
    const emp = letter.employeeId ? await employeeModel.findById(letter.employeeId).select("email personalEmail name").lean() : null;
    const emails = [];
    if (emp?.personalEmail) emails.push({ email: emp.personalEmail, label: "Personal email" });
    if (emp?.email && emp.email !== emp?.personalEmail) emails.push({ email: emp.email, label: "Office email" });
    res.render("employeeLetters/preview", {
      sessiondata: req.session.data,
      letter,
      typeLabel: hrLetters.TYPES[letter.type].label,
      emails,
      success: req.flash("success")[0] || null,
      error: req.flash("error")[0] || null,
    });
  } catch (err) {
    console.error("employeeLetters preview error:", err);
    res.redirect("/employee-letters");
  }
};

// GET /employee-letter/:id/pdf  (?download=1 to save)
exports.pdf = async (req, res) => {
  try {
    const letter = isId(req.params.id) ? await letterModel.findById(req.params.id).lean() : null;
    if (!letter) return res.status(404).send("Letter not found");
    let pdf;
    try {
      pdf = await hrLetters.letterPdf(letter);
    } catch (e) {
      console.error("Letter PDF failed, sending HTML:", e.message);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(hrLetters.renderLetterHtml(letter));
    }
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `${req.query.download === "1" ? "attachment" : "inline"}; filename=${hrLetters.fileName(letter)}`);
    res.setHeader("Content-Length", pdf.length);
    return res.end(pdf);
  } catch (err) {
    console.error("employeeLetters pdf error:", err);
    return res.status(500).send("Could not create the PDF");
  }
};

// POST /employee-letter/:id/send  { emails: [..] , extraEmails: "a@b.com, c@d.com" }
exports.send = async (req, res) => {
  const back = `/employee-letter/${req.params.id}`;
  try {
    const letter = isId(req.params.id) ? await letterModel.findById(req.params.id) : null;
    if (!letter) { req.flash("error", "Letter not found"); return res.redirect("/employee-letters"); }

    let picked = req.body.emails || [];
    if (!Array.isArray(picked)) picked = [picked];
    const extra = String(req.body.extraEmails || "").split(/[\s,;]+/).filter(Boolean);
    const all = [...new Set([...picked, ...extra].map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
    const bad = all.filter((e) => !EMAIL_RE.test(e));
    if (bad.length) { req.flash("error", `Invalid email: ${bad.join(", ")}`); return res.redirect(back); }
    if (!all.length) { req.flash("error", "Pick or add at least one email"); return res.redirect(back); }

    const label = hrLetters.TYPES[letter.type].label;
    const pdf = await hrLetters.letterPdf(letter.toObject());
    const first = String(letter.name).split(" ")[0];
    const html = `<p>Dear ${first},</p>
<p>Please find attached your ${label.toLowerCase()} from Dinoustech Private Limited.</p>
${letter.type === "offer" ? "<p>Please sign and return a copy to confirm that you accept the offer.</p>" : ""}
<p>Regards,<br>HR Department<br>Dinoustech Private Limited<br>Office No: 9549581582</p>`;

    const result = await sendEmail({
      to: all.join(", "),
      subject: `${label} - ${letter.name} - Dinoustech Private Limited`,
      html,
      text: `Dear ${first},\n\nPlease find attached your ${label.toLowerCase()} from Dinoustech Private Limited.\n\nRegards,\nHR Department\nDinoustech Private Limited`,
      fromName: "Dinoustech HR",
      attachments: [{ filename: hrLetters.fileName(letter), content: pdf, contentType: "application/pdf" }],
    });
    if (!result.success) {
      req.flash("error", "Email not sent: " + result.error);
      return res.redirect(back);
    }
    letter.sentLog.push({ to: all, at: new Date(), by: who(req) });
    await letter.save();
    req.flash("success", `${label} sent to ${all.join(", ")}`);
    return res.redirect(back);
  } catch (err) {
    console.error("employeeLetters send error:", err);
    req.flash("error", "Could not send: " + err.message);
    return res.redirect(back);
  }
};

// POST /employee-letter/:id/delete
exports.remove = async (req, res) => {
  try {
    if (isId(req.params.id)) await letterModel.findByIdAndDelete(req.params.id);
    req.flash("success", "Letter deleted");
  } catch (err) {
    console.error("employeeLetters delete error:", err);
    req.flash("error", "Could not delete");
  }
  return res.redirect(req.get("referer") && /employee-letters/.test(req.get("referer")) ? req.get("referer") : "/employee-letters");
};

// For the employee View page: that employee's letters
exports.lettersForEmployee = (employeeId) =>
  letterModel.find({ employeeId }).sort({ createdAt: -1 }).select("type name letterDate sentLog createdAt").lean();
