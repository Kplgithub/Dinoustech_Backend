const projectServices = require("../services/projectServices");
const projectModel = require("../../models/projectModel");
const invoiceModel = require('../../models/invoiceModel');
const { generateInvoicePDF } = require('../controller/pdfGenerator');
const { default: mongoose } = require("mongoose");
const fs = require("fs");
const path = require("path");
const ejs = require("ejs");
const puppeteer = require("puppeteer");
const amountReceivedModel = require('../../models/amountReceivedModel');
const Counter = require("../../models/counterModel");
const bankDetailsModel = require("../../models/BankDetails");
const invoiceCalc = require("../../utils/invoiceCalc");
const brandAssets = require("../../utils/brandAssets");

// Everything the invoice template needs (same for preview and PDF)
function invoiceViewData(invoice, showActions) {
    const calc = invoiceCalc.calcInvoice(invoice);
    return {
        invoice,
        calc,
        seller: invoiceCalc.SELLER,
        defaultSac: invoiceCalc.DEFAULT_SAC,
        words: invoiceCalc.amountInWords(calc.total),
        fmt: invoiceCalc.formatINR,
        logoFull: brandAssets.logoFull,
        logoSquare: brandAssets.logoSquare,
        showActions,
    };
}



// ------------------PROJECT CONTROLLER---------------

exports.addprojectPage = async (req, res) => {
    try {

        res.locals.message = req.flash();
        res.render("project/addProject", {
            sessiondata: req.session.data,
            msg: res.locals.message
        });

    } catch (error) {
        console.log(error);
    }
};

exports.viewProjectPage = async (req, res) => {
    try {
        const { 
            company, 
            owner, 
            mobile,
            gst_number,
            productOrService, 
            gst_type,
            start_date,
            end_date,
            state
        } = req.query;
        
        res.locals.message = req.flash();
        
        // Pass filter values to template
        res.render("project/viewProject", {
            sessiondata: req.session.data,
            msg: res.locals.message,
            company: company || '',
            owner: owner || '',
            mobile: mobile || '',
            gst_number: gst_number || '',
            productOrService: productOrService || '',
            gst_type: gst_type || '',
            start_date: start_date || '',
            end_date: end_date || '',
            state: state || ''
        });
    } catch (error) {
        console.error('Error in viewProjectPage:', error);
        res.status(500).render('error', { error: 'Server Error' });
    }
};

// DataTable endpoint
exports.viewProjectsDataTable = async (req, res) => {
    try {
        const {
            draw,
            start,
            length,
            order,
            columns,
            search = {},
            company = '',
            owner = '',
            mobile = '',
            gst_number = '',
            productOrService = '',
            gst_type = '',
            start_date = '',
            end_date = '',
            state = ''
        } = req.body;

        const searchValue = search.value || '';
        const pageSize = parseInt(length);
        let orderColumn = 'createdAt';
        let orderDirection = 'desc';

        if (order && order.length && columns && columns.length) {
            const colIndex = order[0].column;
            if (columns[colIndex] && columns[colIndex].data) {
                orderColumn = columns[colIndex].data === 'count' ? 'createdAt' : columns[colIndex].data;
                orderDirection = order[0].dir === 'asc' ? 'asc' : 'desc';
            }
        }

        // Build filter query
        let filterQuery = {};

        // Text search across multiple fields
        if (searchValue) {
            filterQuery.$or = [
                { company_name: { $regex: searchValue, $options: 'i' } },
                { owner_name: { $regex: searchValue, $options: 'i' } },
                { mobile_number: { $regex: searchValue, $options: 'i' } },
                { gst_number: { $regex: searchValue, $options: 'i' } },
                { productname: { $regex: searchValue, $options: 'i' } }
            ];
        }

        // Apply filters from form
        if (company) {
            filterQuery.company_name = { $regex: company, $options: 'i' };
        }

        if (owner) {
            filterQuery.owner_name = { $regex: owner, $options: 'i' };
        }

        if (mobile) {
            filterQuery.mobile_number = { $regex: mobile, $options: 'i' };
        }

        if (gst_number) {
            filterQuery.gst_number = { $regex: gst_number, $options: 'i' };
        }

        if (productOrService) {
            filterQuery.productOrService = productOrService;
        }

        if (gst_type === 'with') {
            filterQuery.with_gst = true;
        } else if (gst_type === 'without') {
            filterQuery.with_gst = false;
        }

        if (state) {
            filterQuery.state = { $regex: state, $options: 'i' };
        }

        // Date range filter
        if (start_date || end_date) {
            filterQuery.date = {};
            
            if (start_date) {
                const start = new Date(start_date);
                start.setHours(0, 0, 0, 0);
                filterQuery.date.$gte = start;
            }
            
            if (end_date) {
                const end = new Date(end_date);
                end.setHours(23, 59, 59, 999);
                filterQuery.date.$lte = end;
            }
        }

        // Get total count
        const totalRecords = await projectModel.countDocuments();

        // Get filtered count
        const filteredRecords = await projectModel.countDocuments(filterQuery);

        // Get paginated data
        const projects = await projectModel.find(filterQuery)
            .sort({ [orderColumn]: orderDirection })
            .skip(parseInt(start))
            .limit(pageSize)
            .lean();

        // Format data for DataTable
        const data = projects.map((project, index) => ({
            _id: project._id,
            count: Number(start) + index + 1,
            date: project.date
                ? new Date(project.date).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                })
                : '-',
            createdAt_formatted: project.createdAt
                ? new Date(project.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                })
                : '-',
            company_name: project.company_name || '-',
            owner_name: project.owner_name || '-',
            mobile_number: project.mobile_number || '-',
            company_email: project.company_email || '-',
            owner_email: project.owner_email || '-',
            gst_number: project.gst_number || '-',
            state: project.state || '-',
            project_amount: project.project_amount || 0,
            deposited_amount: project.deposited_amount || 0,
            remaining_amount: project.remaining_amount || 0,
            with_gst: project.with_gst ? 'With GST' : 'Without GST',
            createdAt: project.createdAt,
            updatedAt: project.updatedAt
        }));

        res.json({
            draw: parseInt(draw),
            recordsTotal: totalRecords,
            recordsFiltered: filteredRecords,
            data: data
        });

    } catch (error) {
        console.error('Error in viewProjectsDataTable:', error);
        res.status(500).json({
            draw: req.body.draw || 0,
            recordsTotal: 0,
            recordsFiltered: 0,
            data: [],
            error: 'Server Error'
        });
    }
};

exports.addprojectData = async (req, res) => {
    try {
        const data = await projectServices.addProjectData(req, res);
        if (data.success === true) {
            return res.redirect('/viewProjectPage')
        }

        // if success is false
        return res.redirect('/viewProjectPage')

    } catch (error) {
        console.log("Add Project Error:", error);
        return res.redirect('/showdashboard')

    }
}

exports.updateProjectDetailsPage = async (req, res) => {
    try {

        res.locals.message = req.flash();

        const id = req.params.id;
        const project = await projectModel.findById({ _id: new mongoose.Types.ObjectId(id) });

        if (!project) {
            return res.status(404).send("Project not found");
        }
        res.render("project/updateProject", {
            sessiondata: req.session.data,
            msg: res.locals.message,
            project
        });


    } catch (error) {
        console.log(error)
    }
}

exports.updateProjectDetails = async (req, res) => {
    try {

        const data = await projectServices.updateProjectDetails(req, res);
        if (data.success == true) {
            return res.redirect('/viewProjectPage')
        }
        return res.redirect('/showdashboard')


    } catch (error) {
        console.log(error)
        return res.redirect('/showdashboard')
    }
}

exports.deleteProject = async (req, res) => {
    try {
        const id = req.params.id;

        const result = await projectServices.deleteProjectService(id);

        return res.json(result);

    } catch (error) {
        console.log(error);
        return res.json({ success: false, message: "Something went wrong" });
    }
};

// ---------------INVOICE CONTROLLER------------------

exports.createInvoicePage = async (req, res) => {
    try {
        res.locals.message = req.flash();

        const clients = await projectModel.find({});
        // Next number like DT/26-27/86 (financial year from today; works with zero invoices)
        const { invoiceNo: invoice_no } = await invoiceCalc.nextInvoiceNumber(invoiceModel);

        let invoice = null;

        // Check if there is an invoice ID in query (for editing)
        if (req.params.id) {
            invoice = await invoiceModel.findById(req.params.id);
            if (!invoice) {
                req.flash("error", "Invoice not found");
                return res.redirect("/viewAllCreatedInvoices");
            }
        }

        res.render("project/createInvoice", {
            sessiondata: req.session.data,
            msg: res.locals.message,
            clients: clients,
            invoice: invoice,
            invoice_no: invoice_no
        });

    } catch (error) {
        console.log(error);
        req.flash("error", "Something went wrong");
        res.redirect("/showdashboard");
    }
};

exports.editInvoicePage = async (req, res) => {
    try {
        res.locals.message = req.flash();

        const invoiceId = req.params.id;
        const invoice = await invoiceModel.findById(invoiceId);
        const clients = await projectModel.find({});

        if (!invoice) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }

        res.render("project/createInvoice", {
            sessiondata: req.session.data,
            msg: res.locals.message,
            clients: clients,
            invoice: invoice,
            invoice_no: invoice.invoice_no
        });

    } catch (error) {
        console.log(error);
        req.flash("error", "Something went wrong");
        res.redirect("/viewAllCreatedInvoices");
    }
};

exports.creatInvoiceData = async (req, res) => {
    try {

        const data = await projectServices.creatInvoiceData(req, res);
        if (data.success === true) {
            req.flash("success", data.message);
            return res.redirect('/viewAllCreatedInvoices')
        }

        // if success is false
        req.flash("error", data.message);
        return res.redirect('/viewAllCreatedInvoices')

    } catch (error) {
        console.log(error)
    }
}

exports.updateInvoice = async (req, res) => {
    try {
        const invoiceId = req.params.id;
        const b = req.body;
        const updateData = {
            type: b.type,
            billing_name: b.billing_name,
            company_address: b.company_address,
            gst_number: b.gst_number,
            state: b.state,
            state_code: b.state_code,
            country: b.country,
            description_of_service: b.description_of_service,
            hsn_sac: (b.hsn_sac || '').trim() || invoiceCalc.DEFAULT_SAC,
            quantity: Math.max(1, Number(b.quantity) || 1),
            invoice_amount: Number(b.invoice_amount) || 0,
            with_gst: String(b.with_gst).toLowerCase() !== 'false',
        };
        const calc = invoiceCalc.calcInvoice(updateData);
        updateData.gst_amount = calc.gstAmount;
        updateData.total_amount = calc.total;

        await invoiceModel.findByIdAndUpdate(invoiceId, updateData, { runValidators: true });

        req.flash("success", "Invoice updated successfully");
        res.redirect("/viewAllCreatedInvoices"); // redirect to invoice list

    } catch (error) {
        console.log(error);
        req.flash("error", "Failed to update invoice");
        res.redirect(`/editInvoice/${req.params.id}`);
    }
};

exports.viewAllCreatedInvoices = async (req, res) => {
    try {
        console.log(req.query,"fffffffffffffffff")
        res.locals.message = req.flash();
        const projectdata = await projectModel.find({})

            // Pass the current filter values to the view
        const filterValues = {
            billing_name: req.query.billing_name || '',
            status: req.query.status || '',
            gst_number: req.query.gst_number || '',
            amount: req.query.amount || '',
            gst_status: req.query.gst_status || '',
            start_date: req.query.start_date || '',
            end_date: req.query.end_date || ''
        };

        res.render("project/viewAllCreatedInvoices", {
            sessiondata: req.session.data,
            msg: res.locals.message,
            clients: projectdata,
              filters: filterValues 
        });

    } catch (error) {
        console.log(error)
    }
}

exports.viewAllInvoicesDT = async (req, res) => {
    try {
        console.log(req.query, "DataTables filter parameters");
        
        // Get filter parameters from query (since it's GET request)
        const { 
            billing_name, 
            status, 
            gst_number, 
            amount,
            gst_status,
            start_date,
            end_date
        } = req.query;

        // Build filter object
        let filter = {};

        if (billing_name && billing_name.trim() !== '') {
            filter.billing_name = { $regex: billing_name.trim(), $options: "i" };
        }

        if (status && status.trim() !== '') {
            filter.status = status.trim(); // "PENDING" or "SUCCESS"
        }

        if (gst_number && gst_number.trim() !== '') {
            filter.gst_number = { $regex: gst_number.trim(), $options: "i" };
        }

        if (amount && amount.trim() !== '') {
            filter.invoice_amount = parseFloat(amount);
        }

        if (gst_status && gst_status.trim() !== '') {
            // Map form values to database values
            if (gst_status === 'WITH_GST') {
                filter.with_gst = true;
            } else if (gst_status === 'WITHOUT_GST') {
                filter.with_gst = false;
            }
        }

        // Date range filter
        if (start_date && end_date) {
            const startDate = new Date(start_date);
            const endDate = new Date(end_date);
            endDate.setHours(23, 59, 59, 999); // End of the day
            
            filter.createdAt = {
                $gte: startDate,
                $lte: endDate
            };
        } else if (start_date) {
            const startDate = new Date(start_date);
            filter.createdAt = { $gte: startDate };
        } else if (end_date) {
            const endDate = new Date(end_date);
            endDate.setHours(23, 59, 59, 999);
            filter.createdAt = { $lte: endDate };
        }

        console.log("Filter object:", filter);

        // Fetch invoices with filter and sorting
        const invoices = await invoiceModel.find(filter)
            .sort({ createdAt: -1 })
            .lean(); // Use lean() for better performance

        // Prepare data for DataTables
        let count = 1;
        const data = invoices.map(inv => ({
            count: count++,
            invoice_no: inv.invoice_no,
            type: inv.type,
            billing_name: inv.billing_name,
            company_address: inv.company_address,
            gst_number: inv.gst_number,
            state: inv.state,
            state_code: inv.state_code,
            country: inv.country,
            description_of_service: inv.description_of_service,
            hsn_sac: inv.hsn_sac,
            quantity: inv.quantity,
            invoice_amount: inv.invoice_amount,
            status: inv.status,
            with_gst:inv.with_gst ? "With Gst" : "Without Gst",
            createdAt: inv.createdAt ? inv.createdAt.toLocaleDateString("en-IN") : '',
            updatedAt:inv.updatedAt ? inv.createdAt.toLocaleDateString("en-IN") : '',
          action: `
    <div class="dropdown">
        <button class="btn btn-sm btn-primary dropdown-toggle" type="button" data-toggle="dropdown">
            Actions
        </button>
        <div class="dropdown-menu">
            <a class="dropdown-item" href="/invoice-preview/${inv._id}">
                <i class="fa fa-eye"></i> View
            </a>
            <a class="dropdown-item" href="/editInvoice/${inv._id}">
                <i class="fa fa-edit"></i> Edit
            </a>
            <a class="dropdown-item" href="/download-invoice-pdf/${inv._id}">
                <i class="fa fa-file-pdf"></i> Download PDF
            </a>
            <a class="dropdown-item" href="/changeStatusOfInvoice/${inv._id}">
                <i class="fa fa-sync-alt"></i> Invoice ${inv.status === 'SUCCESS' ? 'Approved' : 'Approve'} (${inv.status})
            </a>
            <a class="dropdown-item text-danger" href="javascript:void(0)" 
               onclick="delete_sweet_alert('/deleteInvoice/${inv._id}', 'Delete this invoice?')">
                <i class="fa fa-trash"></i> Delete
            </a>
        </div>
    </div>`
        }));

        // <a class="dropdown-item" href="javascript:void(0)" 
        //                onclick="changeStatus_sweet_alert('/changeStatusOfInvoice/${inv._id}', 'Update invoice status?')">
        //                 <i class="fa fa-sync-alt"></i> Invoice Status (${inv.status})
        //             </a>
        res.json({
            success: true,
            data,
            recordsTotal: invoices.length,
            recordsFiltered: invoices.length
        });

    } catch (err) {
        console.error('Error in viewAllInvoicesDT:', err);
        res.status(500).json({
            success: false,
            error: 'Server error occurred',
            data: []
        });
    }
};


exports.invoicePreview = async (req, res) => {
    try {
        const invoice = await invoiceModel.findById(req.params.id).lean();
        if (!invoice) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }
        res.render("project/invoiceDocument", invoiceViewData(invoice, true));
    } catch (error) {
        console.log("Invoice Preview Error:", error);
        req.flash("error", "Error loading invoice preview");
        return res.redirect("/viewAllCreatedInvoices");
    }
};

exports.downloadInvoicePdf = async (req, res) => {
    let browser;
    try {
        const invoice = await invoiceModel.findById(req.params.id).lean();
        if (!invoice) {
            return res.status(404).send("Invoice not found");
        }
        const templatePath = path.join(__dirname, "../views/project/invoiceDocument.ejs");
        const html = await ejs.renderFile(templatePath, invoiceViewData(invoice, false));

        const isProd = process.env.NODE_ENV === "prod";
        browser = await puppeteer.launch({
            headless: isProd ? "new" : true,
            args: isProd
                ? ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"]
                : []
        });
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0", timeout: 60000 });
        const pdfBuffer = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });

        const safeName = String(invoice.invoice_no || "invoice").replace(/[^A-Za-z0-9-]+/g, "-");
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=invoice_${safeName}.pdf`);
        res.setHeader("Content-Length", pdfBuffer.length);
        return res.end(pdfBuffer);
    } catch (error) {
        console.error("PDF Generation Error:", error);
        return res.status(500).send("Failed to generate PDF");
    } finally {
        if (browser) await browser.close().catch(() => {});
    }
};

exports.deleteInvoice = async (req, res) => {
    try {
        const invoiceId = req.params.id;

        // Find and delete the invoice
        const deleted = await invoiceModel.findByIdAndDelete(invoiceId);

        if (!deleted) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }

        req.flash("success", "Invoice deleted successfully");
        res.redirect("/viewAllCreatedInvoices");

    } catch (error) {
        console.log(error);
        req.flash("error", "Failed to delete invoice");
        res.redirect("/viewAllCreatedInvoices");
    }
};

exports.changeStatusOfInvoice = async (req, res) => {
    try {
        const invoiceId = req.params.id;

        const invoice = await invoiceModel.findById(invoiceId);

        if (!invoice) {
            req.flash("error", "Invoice not found for status update");
            return res.redirect("/viewAllCreatedInvoices");

        }

        // Toggle logic
        const newStatus = invoice.status === "PENDING" ? "SUCCESS" : "PENDING";

        // Update invoice
        const updateData = await invoiceModel.findByIdAndUpdate(
            invoiceId,
            { status: newStatus },
            { new: true }
        );

        req.flash("success", "Status updated successfully");
        res.redirect("/viewAllCreatedInvoices");

    } catch (error) {
        console.log(error);
        req.flash("error", "Failed to update invoice Status");
        res.redirect("/viewAllCreatedInvoices");
    }
};


// -------------------Amount Manager--------------------

// exports.manageReceivedAmountPage = async (req, res) => {
//     try {
//         res.locals.message = req.flash();

//         const search = req.query.search || "";

//         // ---- BUILD MATCH CONDITIONS ----
//         let matchConditions = {};

//         if (search) {
//             const regex = new RegExp(search, "i");
//             matchConditions.$or = [
//                 { "result.company_name": regex },
//                 { client_name: regex },
//                 { product: regex },
//                 { project_name: regex }
//             ];
//         }

//         // ---- AGGREGATION PIPELINE ----
//         const payments = await amountReceivedModel.aggregate([
//             {
//                 // JOIN payment.company_name (ObjectId) -> Project._id
//                 $lookup: {
//                     from: "projects",
//                     localField: "company_name",
//                     foreignField: "_id",
//                     as: "result"
//                 }
//             },
//             { $unwind: "$result" },

//             // Apply search if exists
//             ...(search ? [{ $match: matchConditions }] : []),

//             // Replace company_name with actual text
//             {
//                 $addFields: {
//                     company_name: "$result.company_name"
//                 }
//             },

//             // Optional: Sort by latest payment first
//             { $sort: { date: -1, created_at: -1 } }
//         ]);

//         // ---- TOTAL CALCULATIONS ----
//         let totalAmount = 0;
//         let totalReceived = 0;
//         let monthlyTotal = 0;

//         const currentMonth = new Date().getMonth();
//         const currentYear = new Date().getFullYear();

//         payments.forEach(payment => {
//             totalAmount += payment.amount;
//             totalReceived += payment.total;

//             const d = new Date(payment.date);
//             if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
//                 monthlyTotal += payment.total;
//             }
//         });


//         // ---- RENDER PAGE ----
//         res.render("project/manageReceivedAmountPage", {
//             sessiondata: req.session.data,
//             msg: res.locals.message,
//             payments: payments,
//             totalAmount,
//             totalReceived,
//             totalRecords: payments.length,
//             avgPayment: payments.length ? totalReceived / payments.length : 0,
//             monthlyTotal,
//             search,
//             totalPages: 0,
//             currentPage: 1
//         });

//     } catch (error) {
//         console.log(error);
//         req.flash("error", "Something went wrong");
//         return res.redirect('/showdashboard');
//     }
// };

// controllers/receivedAmount.controller.js

exports.manageReceivedAmountPage = async (req, res) => {
  try {
    // console.log(req.query, "Received Amount Page Query Params");
    res.locals.message = req.flash();

    // ---- READ FILTERS SAFELY ----
    const {
      company = '',
      client = '',
      product = '',
      account_type = '',
      start_date = '',
      end_date = ''
    } = req.query;

    // ---- YOUR EXISTING AGGREGATION ----
    const payments = await amountReceivedModel.aggregate([
      {
        $lookup: {
          from: "projects",
          localField: "company_name",
          foreignField: "_id",
          as: "result"
        }
      },
      { $unwind: "$result" },
      {
        $addFields: {
          company_name: "$result.company_name"
        }
      },
      { $sort: { date: -1 } }
    ]);

    res.render("project/manageReceivedAmountPage", {
      sessiondata: req.session.data,
      msg: res.locals.message,

      // ✅ PASS FILTER VALUES
      company,
      client,
      product,
      account_type,
      start_date,
      end_date,

      payments
    });

  } catch (error) {
    console.log(error);
    req.flash("error", "Something went wrong");
    res.redirect("/showdashboard");
  }
};

exports.receivedAmountDataTable = async (req, res) => {
  try {
    // console.log(req.body, "Received Amount DataTable Request Body");
    const draw = parseInt(req.body.draw);
    const start = parseInt(req.body.start);
    const length = parseInt(req.body.length);

    // filters
    const {
      company,
      client,
      product,
      account_type,
      start_date,
      end_date
    } = req.body;

    let match = {};

    if (company) match.company_name = { $regex: company, $options: 'i' };
    if (client) match.client_name = { $regex: client, $options: 'i' };
    if (product) match.product = { $regex: product, $options: 'i' };
    if (account_type) match.account_type = account_type;

    if (start_date || end_date) {
      match.date = {};
      if (start_date) match.date.$gte = new Date(start_date);
      if (end_date) {
        const end = new Date(end_date);
        end.setHours(23, 59, 59, 999);
        match.date.$lte = end;
      }
    }
    const basePipeline = [
      {
        $lookup: {
          from: "projects",
          localField: "company_name",
          foreignField: "_id",
          as: "project"
        }
      },
      { $unwind: "$project" },
      {
        $addFields: {
          company_name: "$project.company_name"
        }
      },
      { $match: match }
    ];

    const totalRecords = await amountReceivedModel.countDocuments();

    const filteredRecords = await amountReceivedModel.aggregate([
      ...basePipeline,
      { $count: "count" }
    ]);

    const data = await amountReceivedModel.aggregate([
      ...basePipeline,
      { $sort: { date: -1 } },
      { $skip: start },
      { $limit: length }
    ]);

    res.json({
      draw,
      recordsTotal: totalRecords,
      recordsFiltered: filteredRecords[0]?.count || 0,
      data: data.map((row, i) => ({
        count: start + i + 1,
        date: new Date(row.date).toLocaleDateString('en-IN'),
        company_name: row.company_name,
        client_name: row.client_name,
        product: row.product,
        account_type: row.account_type,
        amount: row.amount,
        gst_percentage: row.gst_percentage,
        total: row.total,
        _id: row._id
      }))
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      draw: req.body.draw,
      recordsTotal: 0,
      recordsFiltered: 0,
      data: []
    });
  }
};



// Render Add / Edit Payment Page
// exports.addReceivedAmountPage = async (req, res) => {
//     try {
//         res.locals.message = req.flash();

//         const companyData = await projectModel.find({});
//         let payment = null;
//         let isEdit = false;

//         // If id exists → Edit mode
//         if (req.query.id) {
//             const paymentArray = await amountReceivedModel.aggregate([
//                 {
//                     $match: {
//                         _id: new mongoose.Types.ObjectId(req.query.id)
//                     }
//                 },
//                 {
//                     $lookup: {
//                         from: "projects",
//                         localField: "company_name",
//                         foreignField: "_id",
//                         as: "result"
//                     }
//                 },
//                 {
//                     $unwind: {
//                         path: "$result"
//                     }
//                 },
//                 {
//                     $addFields: {
//                         // Store both the ObjectId and company name
//                         company_id: "$company_name", // Keep the ObjectId
//                         company_name: "$result.company_name", // Use company name for display
//                         mobile_number: "$result.mobile_number",
//                         company_email: "$result.company_email",
//                         company_address: "$result.company_address",
//                         gst_number: "$result.gst_number",
//                         project_amount: "$result.project_amount",
//                         remaining_amount: "$result.remaining_amount"
//                     }
//                 }
//             ]);

//             if (paymentArray.length > 0) {
//                 payment = paymentArray[0]; // Get the first (and only) element
//                 isEdit = true;
//             }
//         }
//         const findBankDetais = await bankDetailsModel.find({});


//         res.render("project/addReceivedAmountPage", {
//             sessiondata: req.session.data,
//             msg: res.locals.message,
//             companyData,
//             payment,      
//             isEdit,
//             bankDetails: findBankDetais
//         });

//     } catch (error) {
//         console.log(error);
//         req.flash("error", "Something went wrong");
//         res.redirect('/manageReceivedAmountPage');
//     }
// };

exports.addReceivedAmountPage = async (req, res) => {
  try {
    res.locals.message = req.flash();

    // Fetch all projects (used as company source)
    const companyData = await projectModel.find({}).lean();

    let payment = null;
    let isEdit = false;

    // EDIT MODE
    if (req.query.id) {
      const paymentArray = await amountReceivedModel.aggregate([
        {
          $match: {
            _id: new mongoose.Types.ObjectId(req.query.id)
          }
        },
        {
          $lookup: {
            from: "projects",
            localField: "company_name",
            foreignField: "_id",
            as: "project"
          }
        },
        { $unwind: "$project" },
        {
          $addFields: {
            company_id: "$company_name",
            company_name: "$project.company_name",
            mobile_number: "$project.mobile_number",
            company_email: "$project.company_email",
            company_address: "$project.company_address",
            gst_number: "$project.gst_number",
            project_amount: "$project.project_amount",
            remaining_amount: "$project.remaining_amount"
          }
        }
      ]);

      if (paymentArray.length) {
        payment = paymentArray[0];
        isEdit = true;
      }
    }
    
    const bankDetails = await bankDetailsModel.find({}).lean();
    
   
    res.render("project/addReceivedAmountPage", {
      sessiondata: req.session.data,
      msg: res.locals.message,
      companyData,
      payment,
      isEdit,
      bankDetails
    });

  } catch (err) {
    console.error(err);
    req.flash("error", "Something went wrong");
    res.redirect("/manageReceivedAmountPage");
  }
};



// Handle Adding & Editing Payment
exports.addPaymentData = async (req, res) => {
    try {
        console.log(req.body, "llllllllllllllllll")
        const {
            date,
            company_name,
            client_name,
            amount,
            account_type,
            gst_percentage,
            product,
            payment_mode,
            transaction_id,
            notes,
            total,
            remaining_amount
        } = req.body;

        const id = req.query.id;


        // Validate required fields
        if (!date || !company_name || !client_name || !amount || !account_type || !product) {
            req.flash("error", "Please fill all required fields");
            return res.redirect(id ? `/addReceivedAmountPage?id=${id}` : `/addReceivedAmountPage`);
        }

        // ❗ Correct validation
        if (!(Number(amount) > 0)) {
            req.flash("error", "Amount must be more than 0");
            return res.redirect(id ? `/addReceivedAmountPage?id=${id}` : `/addReceivedAmountPage`);
        }

        // Check against the project's real remaining amount (not the value sent by the form)
        const project = await projectModel.findById(company_name).lean();
        if (!project) {
            req.flash("error", "Project not found");
            return res.redirect(id ? `/addReceivedAmountPage?id=${id}` : `/addReceivedAmountPage`);
        }
        let allowed = Number(project.remaining_amount) || 0;
        if (id) {
            const old = await amountReceivedModel.findById(id).lean();
            if (old && String(old.company_name) === String(company_name)) allowed += Number(old.amount) || 0;
        }
        if (Number(amount) > allowed + 0.001) {
            req.flash("error", `Amount cannot be more than the remaining amount (₹${allowed.toLocaleString("en-IN")})`);
            return res.redirect(id ? `/addReceivedAmountPage?id=${id}` : `/addReceivedAmountPage`);
        }


        if (id) {
            const oldPayment = await amountReceivedModel.findById(id);

            if (!oldPayment) {
                req.flash("error", "Invalid payment record");
                return res.redirect("/manageReceivedAmountPage");
            }

            const amountDiff = Number(amount) - Number(oldPayment.amount);

            // Update payment entry
            await amountReceivedModel.findByIdAndUpdate(id, {
                date,
                company_name,
                client_name,
                amount: Number(amount),
                account_type,
                gst_percentage: Number(gst_percentage),
                product,
                payment_mode,
                transaction_id,
                notes,
                total: Number(total) || Number(amount) + (Number(amount) * (Number(gst_percentage) || 0)) / 100,
                bank_id: req.body.bank_id || null
            });

            // Update project amounts (reverse old + apply new)
            await projectModel.findByIdAndUpdate(
                oldPayment.company_name,
                {
                    $inc: {
                        deposited_amount: -Number(oldPayment.amount),
                        remaining_amount: Number(oldPayment.amount)
                    }
                }
            );

            await projectModel.findByIdAndUpdate(
                company_name,
                {
                    $inc: {
                        deposited_amount: Number(amount),
                        remaining_amount: -Number(amount)
                    }
                }
            );

            req.flash("success", "Payment updated successfully!");
            return res.redirect("/manageReceivedAmountPage");
        }

        const newPayment = new amountReceivedModel({
            date,
            company_name,
            client_name,
            amount: Number(amount),
            account_type,
            gst_percentage: Number(gst_percentage),
            product,
            payment_mode: payment_mode || 'Bank Transfer',
            transaction_id,
            notes,
            total: Number(total) || Number(amount) + (Number(amount) * (Number(gst_percentage) || 0)) / 100,
            bank_id: req.body.bank_id || null
        });

        await newPayment.save();

        // Update project ledger
        await projectModel.findByIdAndUpdate(
            company_name,
            {
                $inc: {
                    deposited_amount: Number(amount),
                    remaining_amount: -Number(amount)
                }
            }
        );

        req.flash("success", "Payment recorded successfully!");
        return res.redirect('/manageReceivedAmountPage');

    } catch (error) {
        console.log(error);
        req.flash("error", "Error processing payment. Please try again.");
        return res.redirect('/addReceivedAmountPage');
    }
};

// Add this function to your controller
exports.getPaymentDetails = async (req, res) => {
    try {
        const paymentId = req.params.id;

        const payment = await amountReceivedModel.findById(paymentId)
            .populate('company_name', 'company_name')
            .lean();

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        // If company_name is populated, use the company name
        if (payment.company_name && payment.company_name.company_name) {
            payment.company_name = payment.company_name.company_name;
        }

        res.json(payment);
    } catch (error) {
        console.error('Error fetching payment details:', error);
        res.status(500).json({ error: 'Server error' });
    }
};

// Add this delete function to your controller
exports.deletePayment = async (req, res) => {
    try {
        const paymentId = req.params.id;

        const payment = await amountReceivedModel.findByIdAndDelete(paymentId);

        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        // Put the amount back on the project so deposited / remaining stay correct
        if (payment.company_name) {
            await projectModel.findByIdAndUpdate(payment.company_name, {
                $inc: {
                    deposited_amount: -(Number(payment.amount) || 0),
                    remaining_amount: Number(payment.amount) || 0
                }
            });
        }

        res.json({
            success: true,
            message: 'Payment deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting payment:', error);
        res.status(500).json({ error: 'Server error' });
    }
};


const { PDFDocument, rgb } = require("pdf-lib");


exports.downloadPdf = async (req, res) => {
  try {
    console.log(req.params.id, "PDF Download Request for Invoice ID");

    // 1. Fetch invoice
    const invoice = await invoiceModel.findById(req.params.id);
    console.log(invoice, "Fetched Invoice Data");
    if (!invoice) {
      return res.status(404).send("Invoice not found");
    }

    // 2. Load existing PDF (Google Docs exported)
    const templatePath = path.join(
      __dirname,
      "../../../public/Invoice.pdf"
    );
    const existingPdfBytes = fs.readFileSync(templatePath);

    const pdfDoc = await PDFDocument.load(existingPdfBytes);
    const page = pdfDoc.getPages()[0];

    // -----------------------------
    // HELPERS
    // -----------------------------

    const formatAmount = (amount) => `${amount}`;

    const wrapText = (text, maxWidth, fontSize) => {
      if (!text) return [];
      const words = text.split(" ");
      const lines = [];
      let currentLine = "";

      words.forEach((word) => {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const testWidth = testLine.length * (fontSize * 0.5);

        if (testWidth > maxWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      });

      if (currentLine) lines.push(currentLine);
      return lines;
    };

    // -----------------------------
    // HEADER (TOP RIGHT)
    // -----------------------------

    page.drawText(String(invoice.invoice_no || ""), {
      x: 520,
      y: 615,
      size: 11.5,
      color: rgb(0, 0, 0),
    });

    page.drawText(String(invoice.invoice_date || ""), {
      x: 445,
      y: 715,
      size: 10,
      color: rgb(0, 0, 0),
    });

    // -----------------------------
    // BILLED TO (LEFT BLOCK)
    // -----------------------------

    page.drawText(String(invoice.billing_name || ""), {
      x: 105,
      y: 615,
      size: 11.5,
    });

    const addressLines = wrapText(invoice.company_address, 180, 9);
    addressLines.forEach((line, i) => {
      page.drawText(line, {
        x: 105,
        y: 590 - i * 12,
        size: 11.5,
      });
    });

    page.drawText(String(invoice.gst_number || ""), {
      x: 105,
      y: 560,
      size: 11.5,
    });

    // -----------------------------
    // PLACE OF SERVICE (MIDDLE)
    // -----------------------------

    page.drawText(String(invoice.country || ""), {
      x: 320,
      y: 590,
      size: 11.5,
    });

    page.drawText(String(invoice.state || ""), {
      x: 320,
      y: 560,
      size: 11.5,
    });

    page.drawText(String(invoice.state_code || ""), {
      x: 340,
      y: 595,
      size: 10,
    });

    // -----------------------------
    // TABLE (SINGLE ROW)

    // Description
    const descLines = wrapText(invoice.description_of_service, 130, 9);
    descLines.forEach((line, i) => {
      page.drawText(line, {
        x: 115,
        y: 495 - i * 11,
        size: 9,
      });
    });

    // HSN / SAC
    page.drawText(String(invoice.hsn_sac || ""), {
      x: 270,
      y: 495,
      size: 9,
    });

    // Quantity
    page.drawText(String(invoice.quantity || ""), {
      x: 340,
      y: 495,
      size: 9,
    });

    // Rate
    page.drawText(String(invoice.rate || ""), {
      x: 400,
      y: 495,
      size: 9,
    });

    // Amount
    page.drawText(String(invoice.invoice_amount || ""), {
      x: 470,
      y: 495,
      size: 9,
    });

    // -----------------------------
    // TOTALS (RIGHT SIDE)
    // -----------------------------

    const totalAmount = parseFloat(invoice.invoice_amount || 0);
    const igstAmount = (totalAmount * 0.18).toFixed(2);
    const grandTotal = (totalAmount * 1.18).toFixed(2);

    page.drawText(formatAmount(totalAmount), {
      x: 430,
      y: 290,
      size: 10,
    });

    page.drawText(formatAmount(igstAmount), {
      x: 430,
      y: 270,
      size: 10,
    });

    page.drawText(formatAmount(grandTotal), {
      x: 430,
      y: 250,
      size: 10,
    });

    // -----------------------------
    // SAVE & SEND
    // -----------------------------

    const pdfBytes = await pdfDoc.save();

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=invoice_${invoice.invoice_no || "invoice"}.pdf`
    );

    res.end(Buffer.from(pdfBytes));
  } catch (error) {
    console.error("PDF Generation Error:", error);
    res.status(500).send("Failed to generate PDF");
  }
};