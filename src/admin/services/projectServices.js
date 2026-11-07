const { default: mongoose } = require('mongoose');
const projectModel = require('../../models/projectModel');
const invoiceModel = require('../../models/invoiceModel');
const amountReceivedModel = require('../../models/amountReceivedModel')

// -----------------PROJECT SERVICES----------------

exports.getAllProjectsService = async (query = {}) => {
  return await projectModel.find(query).sort({ createdAt: -1 });
};

exports.addProjectData = async (req, res) => {
  try {
    // Remaining is always project amount minus deposit (not trusted from the form)
    const projectAmount = Math.max(0, Number(req.body.project_amount) || 0);
    const deposited = Math.min(projectAmount, Math.max(0, Number(req.body.deposited_amount) || 0));
    req.body.project_amount = projectAmount;
    req.body.deposited_amount = deposited;
    req.body.remaining_amount = projectAmount - deposited;

    const project = await projectModel.create({
      date: req.body.date,
      company_name: req.body.company_name,
      owner_name: req.body.owner_name,
      mobile_number: req.body.mobile_number,
      company_email: req.body.company_email,
      owner_email: req.body.owner_email,
      company_address: req.body.company_address,
      gst_number: req.body.gst_number,
      state: req.body.state,
      state_code: req.body.state_code,
      country: req.body.country,
      project_amount: req.body.project_amount,
      with_gst: req.body.with_gst,
      deposited_amount: req.body.deposited_amount,
      remaining_amount: req.body.remaining_amount,
      productOrService: req.body.productOrService,
      productname: req.body.productname

    });

    if (Number(req.body.deposited_amount) > 0) {

      const updateReceiveAmount = await amountReceivedModel.create({
        date: req.body.date,
        company_name: project._id,
        client_name: req.body.owner_name,
        amount: req.body.deposited_amount,
        product: req.body.productOrService,
        total: req.body.deposited_amount,

      })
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
    // Deposited amount only changes through payments (Amount Management), so it is not
    // taken from the form; remaining is recalculated from the project amount.
    const allowed = ['date', 'company_name', 'owner_name', 'mobile_number', 'company_email', 'owner_email',
      'company_address', 'gst_number', 'state', 'state_code', 'country', 'productOrService', 'productname', 'with_gst'];
    const set = {};
    allowed.forEach((k) => { if (req.body[k] !== undefined) set[k] = req.body[k]; });
    if (req.body.project_amount !== undefined && req.body.project_amount !== '') {
      set.project_amount = Math.max(0, Number(req.body.project_amount) || 0);
    }
    const projectAmount = set.project_amount !== undefined ? set.project_amount : (Number(existing.project_amount) || 0);
    set.remaining_amount = projectAmount - (Number(existing.deposited_amount) || 0);
    const updateData = await projectModel.findByIdAndUpdate(
      { _id: req.params.id },
      { $set: set },
      { new: true }
    );

    if (!updateData) {

      return {
        success: false,
        message: "Project not found"
      }
    }
    return {
      success: true,
      message: "Updated Successfully",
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
    const invoiceCalc = require('../../utils/invoiceCalc');
    const serial_no = Number(String(req.body.invoice_no || '').split("/").pop()) || null;
    const with_gst = String(req.body.with_gst).toLowerCase() !== 'false';
    // Empty SAC -> standard SAC for software / IT development services
    const hsn_sac = (req.body.hsn_sac || '').trim() || invoiceCalc.DEFAULT_SAC;
    const quantity = Math.max(1, Number(req.body.quantity) || 1);
    const calc = invoiceCalc.calcInvoice({ ...req.body, quantity, with_gst });

    const createInvoice = await invoiceModel.create({
      invoice_no: req.body.invoice_no,
      type: req.body.type,
      billing_name: req.body.billing_name,
      invoice_type: req.body.invoice_type,
      invoice_amount: req.body.invoice_amount,
      description_of_service: req.body.description_of_service,
      quantity,
      hsn_sac,
      company_address: req.body.company_address,
      state: req.body.state,
      state_code: req.body.state_code,
      gst_number: req.body.gst_number,
      country: req.body.country,
      serial_no,
      with_gst,
      gst_amount: calc.gstAmount,
      total_amount: calc.total
    });

    return {
      success: true,
      message: "Invoice created successfully",
      data: createInvoice
    };

  } catch (error) {
    console.log(error);
    return { success: false, message: "Server error" };
  }
};




