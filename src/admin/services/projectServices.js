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

    const updateData = await projectModel.findByIdAndUpdate(
      { _id: req.params.id },
      { $set: req.body },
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
    const accountName = "Dinoustech Private Limited";  // fixed OR dynamic
    // Generate prefix from company name (DPL)
    function generateCompanyPrefix(name) {
      return name
        .split(" ")
        .map(w => w[0].toUpperCase())
        .join("");
    }

    async function getNextSerial() {
      const lastInvoice = await invoiceModel.findOne().sort({ createdAt: -1 });

      if (!lastInvoice || !lastInvoice.hsn_sac) {
        return 1001; // start
      }

      const lastCode = parseInt(lastInvoice.hsn_sac.split("-").pop());
      return lastCode + 1;
    }

    async function generateCombinedCode(accountName) {
      const prefix = generateCompanyPrefix(accountName);
      const serial = await getNextSerial();
      return `${prefix}-HSN-${serial}`;
    }

    const serial_no = Number(req.body.invoice_no.split("/").pop());
    const with_gst = String(req.body.with_gst).toLowerCase() === 'true';

    let hsn_sac;
    if (!req.body.hsn_sac || req.body.hsn_sac.trim() === '') {
      hsn_sac = await generateCombinedCode(accountName);
    } else {
      hsn_sac = req.body.hsn_sac;
    }

    // let gst_amount ;
    // if(req.body.with_gst == "true"){
    //   gst_amount = .18 * Number(req.body.invoice_amount)
    // } else {
    //   gst_amount = 0
    // }

    // let total_amount ;
    // if(req.body.with_gst == "true"){
    //   total_amount = Number(gst_amount) + Number(req.body.invoice_amount)
    // } else {
    //   total_amount = Number(req.body.invoice_amount)
    // }


    const createInvoice = await invoiceModel.create({
      invoice_no: req.body.invoice_no,
      type: req.body.type,
      billing_name: req.body.billing_name,
      invoice_type: req.body.invoice_type,
      invoice_amount: req.body.invoice_amount,
      description_of_service: req.body.description_of_service,
      quantity: Number(req.body.quantity),
      hsn_sac,
      company_address: req.body.company_address,
      state: req.body.state,
      state_code: req.body.state_code,
      gst_number: req.body.gst_number,
      country: req.body.country,
      serial_no,
      with_gst
      // gst_amount,
      // total_amount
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




