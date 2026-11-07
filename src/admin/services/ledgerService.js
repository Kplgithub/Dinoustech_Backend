// Money ledger for projects, invoices and payments.
// Every payment is one row in amountReceived (the "transaction"). After any change the
// project's received / remaining and the invoice's received amount are recalculated here,
// so all pages show the same numbers.
const mongoose = require("mongoose");
const projectModel = require("../../models/projectModel");
const invoiceModel = require("../../models/invoiceModel");
const amountReceivedModel = require("../../models/amountReceivedModel");
const invoiceCalc = require("../../utils/invoiceCalc");

const { round2 } = invoiceCalc;

function isId(v) {
  return v && mongoose.Types.ObjectId.isValid(String(v));
}

// Re-save GST / total / remaining on the project from its amount and received money
async function syncProject(projectId) {
  if (!isId(projectId)) return null;
  const p = await projectModel.findById(projectId).lean();
  if (!p) return null;
  const t = invoiceCalc.projectTotals(p);
  await projectModel.updateOne(
    { _id: p._id },
    { $set: { gst_amount: t.gst, total_amount: t.total, remaining_amount: t.remaining, deposited_amount: t.received } }
  );
  return t;
}

// Invoice received = sum of payments recorded against that invoice
async function syncInvoice(invoiceId) {
  if (!isId(invoiceId)) return null;
  const rows = await amountReceivedModel.aggregate([
    { $match: { invoice_id: new mongoose.Types.ObjectId(String(invoiceId)) } },
    { $group: { _id: null, sum: { $sum: "$amount" } } },
  ]);
  const received = round2(rows[0] ? rows[0].sum : 0);
  await invoiceModel.updateOne({ _id: invoiceId }, { $set: { received_amount: received } });
  return received;
}

function invoiceTotals(inv) {
  const calc = invoiceCalc.calcInvoice(inv);
  const total = round2(calc.total);
  const received = inv.marked_paid ? total : round2(Number(inv.received_amount) || 0);
  const pending = round2(total - received);
  let payStatus = "Unpaid";
  if (total > 0 && pending <= 0) payStatus = "Paid";
  else if (received > 0) payStatus = "Partly paid";
  return { calc, total, received, pending, payStatus, currency: calc.currency };
}

// Find the project an invoice belongs to (linked id, else same company name)
async function projectForInvoice(inv) {
  if (inv.project_id) {
    const p = await projectModel.findById(inv.project_id).lean();
    if (p) return p;
  }
  const name = String(inv.billing_name || "").trim();
  if (!name) return null;
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = await projectModel.find({ company_name: { $regex: `^${esc}$`, $options: "i" } }).sort({ createdAt: -1 }).lean();
  // Prefer a project that still has money pending
  return matches.find((p) => invoiceCalc.projectTotals(p).remaining > 0) || matches[0] || null;
}

// Record a payment. Checks it is not more than what is pending on the invoice / project.
async function recordPayment(opts) {
  const amount = round2(Number(opts.amount) || 0);
  if (!(amount > 0)) return { success: false, message: "Amount must be more than 0" };

  let invoice = null;
  if (opts.invoiceId) {
    invoice = await invoiceModel.findById(opts.invoiceId).lean();
    if (!invoice) return { success: false, message: "Invoice not found" };
    const it = invoiceTotals(invoice);
    if (amount > it.pending + 0.01) {
      return { success: false, message: `Amount is more than the pending amount on this invoice (${invoiceCalc.money(it.pending, it.currency)})` };
    }
  }

  let project = null;
  if (opts.projectId) project = await projectModel.findById(opts.projectId).lean();
  if (!project && invoice) project = await projectForInvoice(invoice);
  if (!project) return { success: false, message: "No project found for this client. Add the project first (Project Manager > Add Project) or link it on the invoice." };

  const pt = invoiceCalc.projectTotals(project);
  if (amount > pt.remaining + 0.01) {
    return { success: false, message: `Amount is more than the project's remaining amount (${invoiceCalc.money(pt.remaining, pt.currency)})` };
  }

  const payment = await amountReceivedModel.create({
    date: opts.date || new Date(),
    company_name: project._id,
    client_name: opts.clientName || project.owner_name || project.company_name || "-",
    amount,
    total: amount,
    account_type: opts.accountType || "",
    product: opts.product || project.productname || project.productOrService || "",
    payment_mode: opts.paymentMode || "Bank Transfer",
    transaction_id: opts.transactionId || "",
    notes: opts.notes || "",
    bank_id: isId(opts.bankId) ? opts.bankId : null,
    invoice_id: invoice ? invoice._id : null,
  });

  await projectModel.updateOne({ _id: project._id }, { $inc: { deposited_amount: amount } });
  await syncProject(project._id);
  if (invoice) {
    if (!invoice.project_id) await invoiceModel.updateOne({ _id: invoice._id }, { $set: { project_id: project._id } });
    await syncInvoice(invoice._id);
  }
  return { success: true, message: "Payment recorded", payment, project };
}

// Undo a payment (used by delete)
async function reversePayment(payment) {
  if (!payment) return;
  if (payment.company_name) {
    await projectModel.updateOne({ _id: payment.company_name }, { $inc: { deposited_amount: -(Number(payment.amount) || 0) } });
    await syncProject(payment.company_name);
  }
  if (payment.invoice_id) await syncInvoice(payment.invoice_id);
}

function clientKey(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

// Everything about one client (by company name): projects, invoices, payments, timeline
async function clientLedger(name) {
  const key = clientKey(name);
  const allProjects = await projectModel.find({}).sort({ date: 1, createdAt: 1 }).lean();
  const projects = allProjects.filter((p) => clientKey(p.company_name) === key);
  const ids = projects.map((p) => p._id);
  const idSet = new Set(ids.map(String));

  const invoices = (await invoiceModel.find({}).sort({ createdAt: 1 }).lean()).filter(
    (i) => (i.project_id && idSet.has(String(i.project_id))) || clientKey(i.billing_name) === key
  );
  const payments = await amountReceivedModel.find({ company_name: { $in: ids } }).sort({ date: 1, createdAt: 1 }).lean();
  const invNo = {};
  invoices.forEach((i) => { invNo[String(i._id)] = i.invoice_no; });

  const events = [];
  projects.forEach((p) => {
    const t = invoiceCalc.projectTotals(p);
    events.push({ kind: "project", date: p.date || p.createdAt, title: `Project added: ${p.productname || p.productOrService || "Project"}`, detail: t.withGst ? `${invoiceCalc.money(t.base, t.currency)} + 18% GST ${invoiceCalc.money(t.gst, t.currency)}` : "Without GST", amount: t.total, currency: t.currency, effect: t.total });
  });
  invoices.forEach((i) => {
    const it = invoiceTotals(i);
    events.push({ kind: "invoice", date: i.createdAt, title: `${i.type === "TAX" ? "Tax invoice" : "Proforma invoice"} ${i.invoice_no || ""} generated`, detail: it.payStatus, amount: it.total, currency: it.currency, effect: 0, id: i._id });
  });
  payments.forEach((pay) => {
    const proj = projects.find((p) => String(p._id) === String(pay.company_name));
    const cur = proj ? invoiceCalc.currencyOf(proj.currency) : "INR";
    const parts = [pay.payment_mode, pay.transaction_id ? `Ref ${pay.transaction_id}` : "", pay.invoice_id && invNo[String(pay.invoice_id)] ? `against ${invNo[String(pay.invoice_id)]}` : "", pay.notes].filter(Boolean);
    events.push({ kind: "payment", date: pay.date || pay.createdAt, title: "Payment received", detail: parts.join(" · "), amount: Number(pay.amount) || 0, currency: cur, effect: -(Number(pay.amount) || 0), id: pay._id });
  });
  const order = { project: 0, invoice: 1, payment: 2 };
  // Same day: project first, then invoice, then payments (payment dates have no time)
  const day = (x) => new Date(x).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  events.sort((a, b) => day(a.date).localeCompare(day(b.date)) || order[a.kind] - order[b.kind] || new Date(a.date) - new Date(b.date));
  const balance = {};
  events.forEach((e) => {
    balance[e.currency] = round2((balance[e.currency] || 0) + e.effect);
    e.balance = balance[e.currency];
  });

  const totals = projects.map((p) => ({ p, t: invoiceCalc.projectTotals(p) }));
  const sum = (field) => invoiceCalc.formatSums(invoiceCalc.sumByCurrency(totals.map(({ t }) => ({ currency: t.currency, value: t[field] }))));
  return {
    name: projects[0] ? projects[0].company_name : name,
    projects: totals,
    invoices: invoices.map((i) => ({ i, t: invoiceTotals(i) })),
    payments,
    events,
    summary: { total: sum("total"), received: sum("received"), remaining: sum("remaining") },
  };
}

// One row per client for the Client Payments list
async function clientSummaries() {
  const projects = await projectModel.find({}).lean();
  const invoices = await invoiceModel.find({}, { billing_name: 1, project_id: 1, createdAt: 1 }).lean();
  const payments = await amountReceivedModel.find({}, { company_name: 1, date: 1, amount: 1 }).lean();
  const byKey = {};
  const projKey = {};
  projects.forEach((p) => {
    const k = clientKey(p.company_name);
    if (!k) return;
    projKey[String(p._id)] = k;
    const t = invoiceCalc.projectTotals(p);
    const c = byKey[k] || (byKey[k] = { name: p.company_name, owner: p.owner_name, mobile: p.mobile_number, projects: 0, rows: [], invoices: 0, lastInvoice: null, lastPayment: null });
    c.projects += 1;
    c.rows.push(t);
  });
  invoices.forEach((i) => {
    const k = (i.project_id && projKey[String(i.project_id)]) || clientKey(i.billing_name);
    const c = byKey[k];
    if (!c) return;
    c.invoices += 1;
    if (!c.lastInvoice || new Date(i.createdAt) > c.lastInvoice) c.lastInvoice = new Date(i.createdAt);
  });
  payments.forEach((pay) => {
    const c = byKey[projKey[String(pay.company_name)]];
    if (!c) return;
    const d = new Date(pay.date);
    if (!c.lastPayment || d > c.lastPayment) c.lastPayment = d;
  });
  return Object.values(byKey).map((c) => {
    const s = (f) => invoiceCalc.sumByCurrency(c.rows.map((t) => ({ currency: t.currency, value: t[f] })));
    const remaining = s("remaining");
    return {
      ...c,
      total: s("total"),
      received: s("received"),
      remaining,
      pendingInr: remaining.INR || 0,
      hasPending: Object.values(remaining).some((v) => v > 0.009),
    };
  }).sort((a, b) => (b.hasPending - a.hasPending) || (b.pendingInr - a.pendingInr) || a.name.localeCompare(b.name));
}

module.exports = {
  syncProject,
  syncInvoice,
  invoiceTotals,
  projectForInvoice,
  recordPayment,
  reversePayment,
  clientLedger,
  clientSummaries,
  clientKey,
};
