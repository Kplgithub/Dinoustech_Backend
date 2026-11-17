// Monthly auto-generate (Kapil, 2026-11-17): on the 16th of every month at
// 10:00 AM IST, create last month's salary ledger (and so the salary slip) for
// every active employee who doesn't have one yet. Uses exactly the same maths
// as Admin > Generate Salary Ledger (attendance, leaves, Office Calendar
// holidays, 1-day relaxation). Ledgers the admin already made are never touched.

const employeeModel = require("../models/employee-model");
const salaryModel = require("../models/salaryLedgerModel");
const AllowanceModel = require("../models/allowanceModel");

const pad = (n) => String(n).padStart(2, "0");

// Previous month in IST, e.g. on 16 Dec 2026 -> { year: 2026, month: 11 }
function previousMonthIST(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  let y = ist.getUTCFullYear();
  let m = ist.getUTCMonth(); // 0-based current month = 1-based previous month
  if (m === 0) { m = 12; y -= 1; }
  return { year: y, month: m };
}

async function autoGenerateSalaries({ year, month } = previousMonthIST()) {
  // required lazily: the controller pulls in admin-only modules
  const { buildLedgerPayload } = require("../admin/controller/salaryLedgerControllers");
  const monthStr = pad(month);
  const yearStr = String(year);
  const from = `${yearStr}-${monthStr}-01`;
  const next = new Date(year, month, 1);
  const to = `${next.getFullYear()}-${pad(next.getMonth() + 1)}-01`;
  const monthEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  const employees = await employeeModel
    .find({ status: "active", isDeleted: false, joiningDate: { $lte: monthEnd } })
    .lean();

  const result = { year, month, created: [], skippedExisting: 0, skippedNoSalary: 0, failed: [] };

  for (const emp of employees) {
    try {
      const basic = Number(emp.salaryDetails?.basicSalary) || 0;
      if (basic <= 0) { result.skippedNoSalary++; continue; }
      const exists = await salaryModel.exists({ employeeId: emp._id, month: monthStr, year: yearStr });
      if (exists) { result.skippedExisting++; continue; }

      // Approved expense claims of that month are included, as on the Generate form
      const claims = await AllowanceModel.find({
        employeeId: emp._id, status: "approved", date: { $gte: from, $lt: to },
      }).lean();

      const built = await buildLedgerPayload({
        employeeId: emp._id,
        month: monthStr,
        year: yearStr,
        basicSalary: basic,
        allowances: {
          hra: Number(emp.salaryDetails?.allowances?.hra) || 0,
          travel: Number(emp.salaryDetails?.allowances?.travel) || 0,
          other: Number(emp.salaryDetails?.allowances?.other) || 0,
        },
        bonus: Number(emp.salaryDetails?.bonus) || 0,
        otherDeductions: 0,
        remarks: "Auto-generated on the 16th",
        parsedClaimedAllowances: claims.map((a) => ({
          allowanceId: a._id, description: a.description || "", amount: Number(a.amount) || 0, date: a.date || null,
        })),
        paymentStatus: "unpaid",
        generatedBy: "auto (16th)",
      });
      if (built.error) { result.failed.push({ employee: emp.employeeId, error: built.error }); continue; }

      await salaryModel.create(built.payload);
      result.created.push(emp._id);
    } catch (e) {
      result.failed.push({ employee: emp.employeeId, error: e.message });
    }
  }

  // Tell those employees their slip is ready (best effort)
  if (result.created.length) {
    try {
      const notificationService = require("../employees/services/notificationService");
      const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];
      await notificationService.sendNotification({
        title: "Salary slip ready",
        message: `Your salary slip for ${MONTHS[month - 1]} ${year} is ready. Open My Salary to view or download it.`,
        type: "general",
        target: "employee",
        targetIds: result.created.map(String),
        senderName: "HR Department",
        metadata: { kind: "salary-slip", month: monthStr, year: yearStr },
      });
    } catch (e) {
      console.error("Salary auto-generate: notification failed:", e.message);
    }
  }

  return { ...result, created: result.created.length };
}

module.exports = { autoGenerateSalaries, previousMonthIST };
