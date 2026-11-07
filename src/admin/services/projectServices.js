const { default: mongoose } = require('mongoose');
const projectModel = require('../../models/projectModel');
const invoiceModel = require('../../models/invoiceModel');
const amountReceivedModel = require('../../models/amountReceivedModel')
const invoiceCalc = require('../../utils/invoiceCalc');
const geo = require('../../utils/geo');
const ledger = require('./ledgerService');

// -----------------PROJECT SERVICES----------------

exports.getAllProjectsService = async (query = {}) => {
  return await projectModel.find(query).sort({ createdAt: -1 });
};

// Clean project fields from the form: country (default India), state + GST state code,
// currency, amount and GST choice. Money received is never taken from the form.
function projectFieldsFromForm(body) {
  const country = String(body.country || '').trim() || 'India';
  const india = geo.isIndia(country);
  const state = String(body.state || '').trim();
  const out = {
    date: body.date || new Date(),
    company_name: String(body.company_name || '').trim(),
    owner_name: String(body.owner_name || '').trim(),
    mobile_number: String(body.mobile_number || '').trim(),
    company_email: String(body.company_email || '').trim(),
    owner_email: String(body.owner_email || '').trim(),
    company_address: String(body.company_address || '').trim(),
    gst_number: String(body.gst_number || '').trim().toUpperCase(),
    state,
    state_code: india ? (geo.stateCode(state) || String(body.state_code || '').trim()) : '',
    country: india ? 'India' : country,
    currency: india ? 'INR' : invoiceCalc.currencyOf(body.currency || 'USD'),
    project_amount: invoiceCalc.round2(Math.max(0, Number(body.project_amount) || 0)),
    with_gst: invoiceCalc.isTrue(body.with_gst),
    productOrService: body.productOrService,
    productname: body.productname,
  };
  return out;
}
exports.projectFieldsFromForm = projectFieldsFromForm;

exports.addProjectData = async (req, res) => {
  try {
    const fields = projectFieldsFromForm(req.body);
    if (!fields.company_name) return { success: false, message: "Company name is required" };
    const totals = invoiceCalc.projectTotals(fields);

    // Advance: only when the toggle is on
    const hasAdvance = invoiceCalc.isTrue(req.body.advance_received);
    const advance = hasAdvance ? invoiceCalc.round2(Number(req.body.advance_amount) || 0) : 0;
    if (advance < 0 || advance > totals.total + 0.01) {
      return { success: false, message: `Advance cannot be more than the total project amount (${invoiceCalc.money(totals.total, totals.currency)})` };
    }

    const project = await projectModel.create({
      ...fields,
      deposited_amount: 0,
      gst_amount: totals.gst,
      total_amount: totals.total,
      remaining_amount: totals.total,
    });

    if (advance > 0) {
      const r = await ledger.recordPayment({
        projectId: project._id,
        amount: advance,
        date: req.body.advance_date || fields.date,
        paymentMode: req.body.advance_mode || 'Bank Transfer',
        bankId: req.body.advance_bank_id,
        transactionId: req.body.advance_txn,
        notes: 'Advance',
        clientName: fields.owner_name || fields.company_name,
        product: fields.productname || fields.productOrService,
      });
      if (!r.success) return { success: true, message: "Project created, but advance was not saved: " + r.message, data: project };
    }

    return {
      success: true,
      message: "Project created successfully",
      data: project,
    };

  } catch (error) {
    console.log(error);
    return {
      success: false,
      message: "Something went wrong"
    }
  }
};

exports.updateProjectDetails = async (req, res) => {
  try {

    const existing = await projectModel.findById(req.params.id).lean();
    if (!existing) {
      return { success: false, message: "Project not found" };
    }
    // Received money only changes through payments, so it is not taken from the form;
    // GST, total and remaining are recalculated.
    const fields = projectFieldsFromForm({ ...existing, ...req.body, with_gst: req.body.with_gst !== undefined ? req.body.with_gst : existing.with_gst });
    delete fields.date;
    if (req.body.date) fields.date = req.body.date;
    const totals = invoiceCalc.projectTotals({ ...fields, deposited_amount: existing.deposited_amount });
    if (totals.remaining < -0.01) {
      return { success: false, message: `Project amount cannot be less than the money already received (${invoiceCalc.money(totals.received, totals.currency)})` };
    }
    const updateData = await projectModel.findByIdAndUpdate(
      { _id: req.params.id },
      { $set: fields },
      { new: true }
    );
    await ledger.syncProject(req.params.id);

    return {
      success: true,
      message: "Project updated",
      data: updateData
    }


  } catch (error) {
    console.log(error);
    return {
      success: false,
      message: "Something went wrong"
    }
  }
}

exports.deleteProjectService = async (id) => {
  try {
    const deleted = await projectModel.findByIdAndDelete(id);

    if (!deleted) {
      return { success: false, message: "Project not found" };
    }

    return { success: true, message: "Project deleted successfully" };

  } catch (error) {
    console.log(error);
    return { success: false, message: "Server error" };
  }
};

// -------------------INVOICE SERVICE --------------------

exports.creatInvoiceData = async (req, res) => {
  try {
    const data = await exports.invoiceFieldsFromForm(req.body);
    const serial_no = Number(String(data.invoice_no || '').split("/").pop()) || null;
    const exists = data.invoice_no && await invoiceModel.findOne({ invoice_no: data.invoice_no }).lean();
    if (exists) return { success: false, message: `Invoice number ${data.invoice_no} is already used` };
    const createInvoice = await invoiceModel.create({ ...data, serial_no });

    return {
      success: true,
      message: `Invoice ${createInvoice.invoice_no} created`,
      data: createInvoice
    };

  } catch (error) {
    console.log(error);
    return { success: false, message: "Server error" };
  }
};

// Invoice fields from the form. Amount can be typed as the final total incl. GST
// (11800 -> 10000 + 1800) or as the amount before GST.
exports.invoiceFieldsFromForm = async (b) => {
  const with_gst = invoiceCalc.isTrue(b.with_gst);
  const quantity = Math.max(1, Number(b.quantity) || 1);
  const typed = Math.max(0, Number(b.invoice_amount) || 0);
  const invoice_amount = b.amount_mode === 'before_gst' ? invoiceCalc.round2(typed) : invoiceCalc.taxableFromInclusive(typed, with_gst);
  let project = null;
  if (b.project_id && mongoose.Types.ObjectId.isValid(String(b.project_id))) {
    project = await projectModel.findById(b.project_id).lean();
  }
  const country = String(b.country || (project && project.country) || 'India').trim() || 'India';
  const india = geo.isIndia(country);
  const state = String(b.state || '').trim();
  const data = {
    invoice_no: String(b.invoice_no || '').trim(),
    type: b.type === 'PERFORMA' ? 'PERFORMA' : 'TAX',
    billing_name: String(b.billing_name || (project && project.company_name) || '').trim(),
    company_address: String(b.company_address || '').trim(),
    gst_number: String(b.gst_number || '').trim().toUpperCase(),
    state,
    state_code: india ? (geo.stateCode(state) || String(b.state_code || '').trim()) : '',
    country: india ? 'India' : country,
    currency: india ? 'INR' : invoiceCalc.currencyOf(b.currency || (project && project.currency) || 'USD'),
    description_of_service: String(b.description_of_service || '').trim(),
    hsn_sac: String(b.hsn_sac || '').trim() || invoiceCalc.suggestSac(b.description_of_service),
    quantity,
    invoice_amount,
    with_gst,
    project_id: project ? project._id : null,
    bank_id: b.bank_id && mongoose.Types.ObjectId.isValid(String(b.bank_id)) ? b.bank_id : null,
  };
  const calc = invoiceCalc.calcInvoice(data);
  data.gst_amount = calc.gstAmount;
  data.total_amount = calc.total;
  return data;
};
