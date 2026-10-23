// One-time tool: copies old career applications that the website saved as
// form requests (subject "Career Application: ...") into career requests and
// marks the form entries as moved, so they drop out of the form count/list.
const careerModel = require("../../models/careerModel");
const formModel = require("../../models/formModel");

const NOT_MOVED_CAREER_FORMS = {
  subject: /^Career Application:/,
  movedToCareer: { $ne: true },
};

function parseMessage(message = "") {
  const fields = {};
  // "Note" is last and free text, so it may itself contain " | "
  const noteAt = message.indexOf("Note:");
  if (noteAt !== -1) {
    fields["Note"] = message.slice(noteAt + "Note:".length).trim();
    message = message.slice(0, noteAt);
  }
  message.split(" | ").forEach((part) => {
    const i = part.indexOf(":");
    if (i === -1) return;
    fields[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  });
  return fields;
}

function toCareer(form) {
  const fields = parseMessage(form.message);
  return {
    fullname: form.name || "",
    email: form.email || "",
    phone: form.number || "",
    profile: (form.subject || "").replace(/^Career Application:/, "").trim(),
    expectedctc: fields["Expected CTC"] || "",
    currentctc: fields["Current CTC"] || "",
    noticeperiod: fields["Notice Period"] || "",
    message: fields["Note"] || "",
    file: "",
    createdAt: form.createdAt,
    updatedAt: form.updatedAt || form.createdAt,
  };
}

exports.moveCareerFormsPage = async (req, res) => {
  try {
    const count = await formModel.countDocuments(NOT_MOVED_CAREER_FORMS);
    res.send(`<!doctype html><html><body style="font-family:sans-serif;padding:24px">
      <h3>Move career applications</h3>
      <p>${count} career applications are saved in Form requests.</p>
      ${count > 0 ? `<form method="POST" action="/move-career-forms"><button type="submit">Move ${count} to Career requests</button></form>` : ""}
      <p><a href="/showdashboard">Back to dashboard</a></p>
    </body></html>`);
  } catch (error) {
    console.log(error);
    res.status(500).send("Something went wrong please try again");
  }
};

exports.moveCareerForms = async (req, res) => {
  try {
    const forms = await formModel.find(NOT_MOVED_CAREER_FORMS).lean();
    if (forms.length) {
      // Raw insert keeps the original application dates
      await careerModel.collection.insertMany(forms.map(toCareer));
      await formModel.updateMany(
        { _id: { $in: forms.map((f) => f._id) } },
        { $set: { movedToCareer: true } }
      );
    }
    res.send(`<!doctype html><html><body style="font-family:sans-serif;padding:24px">
      <p>Moved ${forms.length} career applications to Career requests.</p>
      <p><a href="/showdashboard">Back to dashboard</a></p>
    </body></html>`);
  } catch (error) {
    console.log(error);
    res.status(500).send("Something went wrong please try again");
  }
};
