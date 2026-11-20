const express = require("express");
const app = express();
const path = require("path");
const cors = require("cors");
app.use(cors());
const { connectDB } = require("./src/db/dbconnection");
const constant = require("./src/config/const_credential");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "/src/api/views"));
app.use(express.static(path.join(__dirname, "/public")));

const flash = require("connect-flash");
app.use(flash());

// api.dinoustech.com is not a website: keep its own responses (JSON, health
// check, forms) out of Google. Redirects to www still pass their SEO value.
app.use((req, res, next) => {
  res.set("X-Robots-Tag", "noindex");
  next();
});

// health check
app.get("/", (req, res) =>
  res.json({ service: "dinoustech-api", status: "ok" })
);

// legacy marketing pages (*.html) now live on the main site — 301 to keep SEO value
const OLD_PAGE = /^\/([a-z0-9-]+)\.html$/i;
app.get(OLD_PAGE, (req, res) => {
  const slug = req.path.match(OLD_PAGE)[1];
  if (["index", "company"].includes(slug)) {
    return res.redirect(301, "https://www.dinoustech.com/");
  }
  res.redirect(301, `https://www.dinoustech.com/${slug}`);
});
app.get("/page-not-found", (req, res) =>
  res.redirect(301, "https://www.dinoustech.com/")
);

// blog pages now live on the main site (it also hides drafts) — 301 to keep SEO value
// Strip .html here so Google gets one redirect instead of two.
app.get("/blog/:name", (req, res) => {
  const name = req.params.name.replace(/\.html?$/i, "");
  res.redirect(301, `https://www.dinoustech.com/blog/${encodeURIComponent(name)}`);
});
app.get(/^\/blog(?:\.html)?$/i, (req, res) => {
  const page = Number.parseInt(req.query.page, 10);
  res.redirect(301, `https://www.dinoustech.com/blog${page > 1 ? `?page=${page}` : ""}`);
});

// Cold email records for the daily outreach routine (API key protected)
app.use("/cold-email", require("./src/api/routes/coldEmailRoute"));

// API routes
// app.use("/api", require("./src/api/routes/route"));
app.use("/", require("./src/api/routes/route"));

app.use((req, res, next) => {
  if (req.path.startsWith("/.well-known/")) {
    return res.sendStatus(204); // No Content
  }
  next();
});

// JSON 404 for anything unmatched
app.use((req, res) => res.status(404).json({ error: "Not found" }));

const port = constant.PORT_api;
connectDB();

// Gmail -> Cold Email Manager: sent emails and replies, every hour (does
// nothing until Gmail is connected from the admin panel).
const { CronJob } = require("cron");
const gmailColdSync = require("./src/utils/gmailColdSync");
new CronJob("17 * * * *", () => {
  gmailColdSync.sync().then((r) => r && !r.skipped && console.log("Gmail cold email sync:", JSON.stringify(r)));
}, null, true, "Asia/Kolkata");

// Salary: on the 16th of every month at 10:00 AM IST, generate last month's
// salary ledger + slip for every active employee who doesn't have one yet.
const { autoGenerateSalaries } = require("./src/utils/salaryAutoGenerate");
new CronJob("0 10 16 * *", () => {
  autoGenerateSalaries()
    .then((r) => console.log("Salary auto-generate:", JSON.stringify(r)))
    .catch((e) => console.error("Salary auto-generate failed:", e));
}, null, true, "Asia/Kolkata");

app.listen(port, () => {
  console.log(`server started on port ${port}`);
});