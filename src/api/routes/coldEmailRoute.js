// API for the daily cold email routine to push and read cold email records.
// Protected by an API key: send it in the "x-api-key" header (or
// "Authorization: Bearer <key>"). The key lives in COLD_EMAIL_API_KEY in .env;
// when it is not set, the API answers 503 and nothing can be written.
//
//   GET  /cold-email/records?status=Sent&due=1&email=a@b.com   list records
//   POST /cold-email/records   { "records": [ {...}, ... ] }   create/update by email
//
// Record fields (both spellings work): company, contactName|contact, role, email,
// segment, batch, status, step, subject, emailBody|body, gmailLink, sentOn|sent_on, lastTouch|last_touch,
// nextAction|next_action, nextFollowUp|next_date, lastReply|last_reply, notes.
// On update only the fields you send are changed.
const express = require("express");
const crypto = require("crypto");
const coldEmailModel = require("../../models/coldEmailModel");
const { pickColdEmailFields, normalizeStatus } = require("../../utils/coldEmailFields");

const router = express.Router();
const MAX_RECORDS = 200;
const OPEN_STATUSES = ["Sent", "Follow-up 1", "Follow-up 2", "Follow-up 3"];

function sameKey(given, expected) {
  const a = crypto.createHash("sha256").update(String(given)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

// Ignore copy/paste noise: spaces, quotes and a "Bearer " prefix.
function cleanKey(value) {
  return String(value || "")
    .trim()
    .replace(/^bearer\s+/i, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

function requireApiKey(req, res, next) {
  const expected = cleanKey(process.env.COLD_EMAIL_API_KEY);
  if (!expected || expected.length < 24) {
    return res.status(503).json({ success: false, message: "Cold email API is not configured" });
  }
  const auth = req.header("authorization") || "";
  const given = cleanKey(req.header("x-api-key") || (/^bearer\s/i.test(auth) ? auth : ""));
  if (!given) {
    return res.status(401).json({ success: false, message: "API key missing (send it in the x-api-key header)" });
  }
  if (!sameKey(given, expected)) {
    // Only lengths are shown, never the key, so a copy/paste mismatch is easy to spot.
    return res.status(401).json({
      success: false,
      message: `Invalid API key (got ${given.length} characters, server key has ${expected.length})`,
    });
  }
  next();
}

router.use(requireApiKey);

router.get("/records", async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      const status = normalizeStatus(req.query.status);
      if (!status) return res.status(400).json({ success: false, message: "Unknown status" });
      filter.status = status;
    }
    if (req.query.email) filter.email = String(req.query.email).trim().toLowerCase();
    if (req.query.due === "1") {
      // Follow-ups due today or earlier (end of today, server time)
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      filter.status = filter.status && OPEN_STATUSES.includes(filter.status) ? filter.status : { $in: OPEN_STATUSES };
      filter.nextFollowUp = { $ne: null, $lt: tomorrow };
    }
    const records = await coldEmailModel.find(filter).sort({ sentOn: -1, createdAt: -1 }).limit(1000).lean();
    res.json({ success: true, count: records.length, records });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong" });
  }
});

router.post("/records", async (req, res) => {
  try {
    const body = req.body || {};
    const input = Array.isArray(body.records) ? body.records : Array.isArray(body) ? body : [body];
    if (!input.length) return res.status(400).json({ success: false, message: "No records sent" });
    if (input.length > MAX_RECORDS) {
      return res.status(400).json({ success: false, message: `Send at most ${MAX_RECORDS} records per call` });
    }

    const results = [];
    for (let i = 0; i < input.length; i++) {
      const { fields, errors } = pickColdEmailFields(input[i]);
      if (!fields.email) errors.push("email is required");
      if (errors.length) {
        results.push({ index: i, email: fields.email || null, result: "error", errors });
        continue;
      }
      const existing = await coldEmailModel.findOne({ email: fields.email });
      if (existing) {
        existing.set({ ...fields, source: "api" });
        await existing.save();
        results.push({ index: i, email: fields.email, result: "updated", id: existing._id });
      } else {
        if (!fields.company) {
          results.push({ index: i, email: fields.email, result: "error", errors: ["company is required for a new record"] });
          continue;
        }
        const created = await coldEmailModel.create({ ...fields, source: "api" });
        results.push({ index: i, email: fields.email, result: "created", id: created._id });
      }
    }
    const count = (r) => results.filter((x) => x.result === r).length;
    res.json({
      success: count("error") === 0,
      created: count("created"),
      updated: count("updated"),
      errors: count("error"),
      results,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong" });
  }
});

module.exports = router;
