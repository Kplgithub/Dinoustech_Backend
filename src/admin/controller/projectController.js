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

const ledger = require("../services/ledgerService");
const geo = require("../../utils/geo");
const pdfFallback = require("../../utils/invoicePdfFallback");

// Bank shown on an invoice: the one picked on the invoice, else the first active account, else the default
async function invoiceBank(invoice) {
    let bank = null;
    if (invoice.bank_id) bank = await bankDetailsModel.findById(invoice.bank_id).lean().catch(() => null);
    if (!bank) bank = await bankDetailsModel.findOne({ status: { $ne: "inactive" } }).sort({ created_at: 1 }).lean().catch(() => null);
    if (!bank) return invoiceCalc.SELLER.bank;
    return {
        accountName: bank.account_holder_name,
        accountNo: bank.account_number,
        ifsc: bank.ifsc_code,
        bankName: bank.bank_name + (bank.branch_name ? `, ${bank.branch_name}` : ""),
    };
}

// Everything the invoice template needs (same for preview and PDF)
async function invoiceViewData(invoice, showActions) {
    const calc = invoiceCalc.calcInvoice(invoice);
    const cur = invoiceCalc.CURRENCIES[calc.currency];
    const bank = await invoiceBank(invoice);
    return {
        invoice,
        calc,
        seller: { ...invoiceCalc.SELLER, bank },
        defaultSac: invoiceCalc.DEFAULT_SAC,
        words: invoiceCalc.amountInWords(calc.total, calc.currency),
        fmt: invoiceCalc.formatINR,
        sym: cur.symbol,
        isExport: !geo.isIndia(invoice.country),
        payment: ledger.invoiceTotals(invoice),
        logoFull: brandAssets.logoFull,
        logoSquare: brandAssets.logoSquare,
        showActions,
    };
}

// Data for the add / edit project form
async function projectFormData(req, project) {
    const banks = await bankDetailsModel.find({ status: { $ne: "inactive" } }).lean();
    return {
        sessiondata: req.session.data,
        ...flashVars(req),
        project,
        totals: project ? invoiceCalc.projectTotals(project) : null,
        states: geo.INDIA_STATES,
        countries: geo.COUNTRIES,
        currencies: Object.keys(invoiceCalc.CURRENCIES),
        banks,
        gstRate: invoiceCalc.GST_RATE,
        sellerStateCode: invoiceCalc.SELLER.stateCode,
    };
}
// Flash messages for the toast partial (alertMsg uses `message`, older pages use `msg`)
function flashVars(req) {
    const message = req.flash();
    return { message, msg: message };
}

// ------------------PROJECT CONTROLLER---------------

exports.addprojectPage = async (req, res) => {
    try {
        res.render("project/addProject", await projectFormData(req, null));
    } catch (error) {
        console.log(error);
        req.flash("error", "Could not open the Add Project page");
        res.redirect("/viewProjectPage");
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
        const all = await projectModel.find({}).lean();
        const tt = all.map((p) => invoiceCalc.projectTotals(p));
        const sumOf = (f) => invoiceCalc.formatSums(invoiceCalc.sumByCurrency(tt.map((t) => ({ currency: t.currency, value: f === 'remaining' ? Math.max(0, t[f]) : t[f] }))));
        const summary = { count: all.length, total: sumOf('total'), received: sumOf('received'), remaining: sumOf('remaining') };

        // Pass filter values to template
        res.render("project/viewProject", {
            sessiondata: req.session.data,
            msg: res.locals.message,
            summary,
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
                const sortable = { date: 'date', createdAt_formatted: 'createdAt', company_name: 'company_name', owner_name: 'owner_name', state: 'state', project_amount: 'project_amount', total_amount: 'project_amount', deposited_amount: 'deposited_amount', remaining_amount: 'remaining_amount' };
                orderColumn = sortable[columns[colIndex].data] || 'createdAt';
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
        const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '-';
        const data = projects.map((project, index) => {
            const t = invoiceCalc.projectTotals(project);
            const m = (v) => invoiceCalc.money(v, t.currency);
            return {
                _id: project._id,
                count: Number(start) + index + 1,
                date: fmtDate(project.date),
                createdAt_formatted: fmtDate(project.createdAt),
                company_name: project.company_name || '-',
                owner_name: project.owner_name || '-',
                mobile_number: project.mobile_number || '-',
                company_email: project.company_email || '-',
                owner_email: project.owner_email || '-',
                gst_number: project.gst_number || '-',
                state: [project.state, project.country && project.country !== 'India' ? project.country : ''].filter(Boolean).join(', ') || '-',
                project_amount: m(t.base),
                gst_amount: t.withGst ? m(t.gst) : '-',
                total_amount: m(t.total),
                deposited_amount: m(t.received),
                remaining_amount: m(Math.max(0, t.remaining)),
                pay_status: t.status,
                with_gst: t.withGst ? 'With GST' : 'Without GST',
                createdAt: project.createdAt,
                updatedAt: project.updatedAt
            };
        });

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
        req.flash(data.success ? "success" : "error", data.message);
        return res.redirect(data.success ? '/viewProjectPage' : '/addprojectPage');
    } catch (error) {
        console.log("Add Project Error:", error);
        req.flash("error", "Something went wrong");
        return res.redirect('/addprojectPage');
    }
}

exports.updateProjectDetailsPage = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new Error("bad id");
        const project = await projectModel.findById(req.params.id).lean();
        if (!project) {
            req.flash("error", "Project not found");
            return res.redirect("/viewProjectPage");
        }
        res.render("project/updateProject", await projectFormData(req, project));
    } catch (error) {
        console.log(error);
        req.flash("error", "Project not found");
        return res.redirect("/viewProjectPage");
    }
}

exports.updateProjectDetails = async (req, res) => {
    try {
        const data = await projectServices.updateProjectDetails(req, res);
        req.flash(data.success ? "success" : "error", data.message);
        return res.redirect(data.success ? '/viewProjectPage' : `/updateProjectDetails/${req.params.id}`);
    } catch (error) {
        console.log(error)
        req.flash("error", "Something went wrong");
        return res.redirect('/viewProjectPage')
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

// Data for the create / edit invoice form
async function invoiceFormData(req, invoice, invoice_no) {
    const projects = await projectModel.find({}).sort({ createdAt: -1 }).lean();
    const clients = projects.map((p) => ({
        _id: String(p._id),
        company_name: p.company_name,
        productname: p.productname || p.productOrService || "",
        company_address: p.company_address || "",
        gst_number: p.gst_number || "",
        state: p.state || "",
        state_code: p.state_code || "",
        country: p.country || "India",
        currency: invoiceCalc.currencyOf(p.currency),
        with_gst: invoiceCalc.isTrue(p.with_gst),
        totals: invoiceCalc.projectTotals(p),
    }));
    const banks = await bankDetailsModel.find({ status: { $ne: "inactive" } }).lean();
    return {
        sessiondata: req.session.data,
        ...flashVars(req),
        clients,
        invoice,
        invoice_no,
        banks,
        preselect: req.query.project || "",
        states: geo.INDIA_STATES,
        countries: geo.COUNTRIES,
        currencies: Object.keys(invoiceCalc.CURRENCIES),
        sacCodes: invoiceCalc.SAC_CODES,
        defaultSac: invoiceCalc.DEFAULT_SAC,
        gstRate: invoiceCalc.GST_RATE,
        sellerStateCode: invoiceCalc.SELLER.stateCode,
        defaultBank: invoiceCalc.SELLER.bank,
    };
}

exports.createInvoicePage = async (req, res) => {
    try {
        // Next number like DT/26-27/86 (financial year from today; works with zero invoices)
        const { invoiceNo: invoice_no } = await invoiceCalc.nextInvoiceNumber(invoiceModel);
        res.render("project/createInvoice", await invoiceFormData(req, null, invoice_no));
    } catch (error) {
        console.log(error);
        req.flash("error", "Something went wrong");
        res.redirect("/viewAllCreatedInvoices");
    }
};

exports.editInvoicePage = async (req, res) => {
    try {
        const invoice = mongoose.Types.ObjectId.isValid(req.params.id) ? await invoiceModel.findById(req.params.id).lean() : null;
        if (!invoice) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }
        res.render("project/createInvoice", await invoiceFormData(req, invoice, invoice.invoice_no));
    } catch (error) {
        console.log(error);
        req.flash("error", "Something went wrong");
        res.redirect("/viewAllCreatedInvoices");
    }
};

exports.creatInvoiceData = async (req, res) => {
    try {
        const data = await projectServices.creatInvoiceData(req, res);
        req.flash(data.success ? "success" : "error", data.message);
        if (data.success) return res.redirect(`/invoice-preview/${data.data._id}`);
        return res.redirect('/createInvoicePage');
    } catch (error) {
        console.log(error);
        req.flash("error", "Could not save the invoice");
        return res.redirect('/createInvoicePage');
    }
}

exports.updateInvoice = async (req, res) => {
    try {
        const invoiceId = req.params.id;
        const old = await invoiceModel.findById(invoiceId).lean();
        if (!old) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }
        const updateData = await projectServices.invoiceFieldsFromForm(req.body);
        // Invoice number stays as issued
        delete updateData.invoice_no;
        if (updateData.total_amount + 0.01 < (Number(old.received_amount) || 0)) {
            req.flash("error", `Invoice total cannot be less than the payment already received on it (${invoiceCalc.money(old.received_amount, old.currency)})`);
            return res.redirect(`/editInvoice/${invoiceId}`);
        }
        await invoiceModel.findByIdAndUpdate(invoiceId, updateData, { runValidators: true });
        // Payments already recorded on this invoice move with it if the project link changed
        if (updateData.project_id && String(updateData.project_id) !== String(old.project_id || "")) {
            const moved = await amountReceivedModel.find({ invoice_id: old._id }).lean();
            for (const pay of moved) {
                if (String(pay.company_name) === String(updateData.project_id)) continue;
                await ledger.reversePayment(pay);
                await amountReceivedModel.updateOne({ _id: pay._id }, { $set: { company_name: updateData.project_id } });
                await projectModel.updateOne({ _id: updateData.project_id }, { $inc: { deposited_amount: Number(pay.amount) || 0 } });
            }
            await ledger.syncProject(updateData.project_id);
        }
        await ledger.syncInvoice(invoiceId);

        req.flash("success", "Invoice updated");
        res.redirect(`/invoice-preview/${invoiceId}`);
    } catch (error) {
        console.log(error);
        req.flash("error", "Failed to update invoice");
        res.redirect(`/editInvoice/${req.params.id}`);
    }
};

// All invoices with totals, received, pending and a "Receive payment" action
exports.viewAllCreatedInvoices = async (req, res) => {
    try {
        const f = {
            client: String(req.query.client || req.query.billing_name || '').trim(),
            type: req.query.type || '',
            pay: req.query.pay || '',
            start_date: req.query.start_date || '',
            end_date: req.query.end_date || '',
        };
        const q = {};
        if (f.client) q.billing_name = { $regex: f.client.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
        if (f.type === 'TAX' || f.type === 'PERFORMA') q.type = f.type;
        if (f.start_date || f.end_date) {
            q.createdAt = {};
            if (f.start_date) q.createdAt.$gte = new Date(`${f.start_date}T00:00:00+05:30`);
            if (f.end_date) q.createdAt.$lte = new Date(`${f.end_date}T23:59:59.999+05:30`);
        }
        let rows = (await invoiceModel.find(q).sort({ createdAt: -1 }).lean()).map((inv) => ({ inv, t: ledger.invoiceTotals(inv) }));
        if (f.pay) rows = rows.filter((r) => r.t.payStatus === f.pay);

        const sums = (field) => invoiceCalc.formatSums(invoiceCalc.sumByCurrency(rows.map((r) => ({ currency: r.t.currency, value: r.t[field] }))));
        const summary = {
            count: rows.length,
            total: sums("total"),
            received: sums("received"),
            pending: invoiceCalc.formatSums(invoiceCalc.sumByCurrency(rows.map((r) => ({ currency: r.t.currency, value: Math.max(0, r.t.pending) })))),
            unpaid: rows.filter((r) => r.t.payStatus !== "Paid").length,
        };
        const banks = await bankDetailsModel.find({ status: { $ne: "inactive" } }).lean();

        res.render("project/viewAllCreatedInvoices", {
            sessiondata: req.session.data,
            ...flashVars(req),
            rows,
            summary,
            filters: f,
            banks,
            money: invoiceCalc.money,
            today: new Date().toISOString().slice(0, 10),
        });
    } catch (error) {
        console.log(error);
        req.flash("error", "Could not load invoices");
        res.redirect("/showdashboard");
    }
}

// "Received" on an invoice: records the payment, adds it to the project and the client's record
exports.receiveInvoicePayment = async (req, res) => {
    const back = req.body.back && String(req.body.back).startsWith("/") && !String(req.body.back).startsWith("//") ? req.body.back : "/viewAllCreatedInvoices";
    try {
        const b = req.body;
        const r = await ledger.recordPayment({
            invoiceId: req.params.id,
            amount: b.amount,
            date: b.date,
            paymentMode: b.payment_mode,
            bankId: b.bank_id,
            transactionId: b.transaction_id,
            notes: b.notes,
        });
        if (r.success) {
            const inv = await invoiceModel.findById(req.params.id).lean();
            req.flash("success", `Payment of ${invoiceCalc.money(r.payment.amount, inv && inv.currency)} recorded for ${inv ? inv.invoice_no : "invoice"}. Project and client balance updated.`);
        } else {
            req.flash("error", r.message);
        }
        return res.redirect(back);
    } catch (error) {
        console.log(error);
        req.flash("error", "Could not record the payment");
        return res.redirect(back);
    }
};

// Old invoice already paid (money recorded before invoices tracked payments): mark it paid
// without adding money to the project again. Clicking again undoes it.
exports.toggleInvoicePaid = async (req, res) => {
    try {
        const inv = await invoiceModel.findById(req.params.id).lean();
        if (!inv) {
            req.flash("error", "Invoice not found");
        } else {
            await invoiceModel.updateOne({ _id: inv._id }, { $set: { marked_paid: !inv.marked_paid } });
            req.flash("success", inv.marked_paid ? `${inv.invoice_no} is back to its real payment status` : `${inv.invoice_no} marked as paid (no new payment added)`);
        }
    } catch (e) {
        console.log(e);
        req.flash("error", "Could not update the invoice");
    }
    res.redirect("/viewAllCreatedInvoices");
};

exports.invoicePreview = async (req, res) => {
    try {
        const invoice = mongoose.Types.ObjectId.isValid(req.params.id) ? await invoiceModel.findById(req.params.id).lean() : null;
        if (!invoice) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }
        res.render("project/invoiceDocument", { ...(await invoiceViewData(invoice, true)), ...flashVars(req) });
    } catch (error) {
        console.log("Invoice Preview Error:", error);
        req.flash("error", "Error loading invoice preview");
        return res.redirect("/viewAllCreatedInvoices");
    }
};

// Chrome for the PDF: puppeteer's own download, else a Chrome/Chromium installed on the server
function chromeCandidates() {
    const list = [process.env.PUPPETEER_EXECUTABLE_PATH, process.env.CHROME_PATH,
        "/usr/bin/chromium-browser", "/usr/bin/chromium", "/usr/bin/google-chrome-stable", "/usr/bin/google-chrome", "/snap/bin/chromium"];
    const seen = new Set();
    return list.filter((p) => {
        if (!p || !fs.existsSync(p)) return false;
        let real = p;
        try { real = fs.realpathSync(p); } catch (e) { /* keep p */ }
        if (seen.has(real)) return false;
        seen.add(real);
        return true;
    });
}

async function htmlToPdf(html) {
    const args = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--no-zygote"];
    const tries = [undefined, ...chromeCandidates()];
    let lastError;
    for (const executablePath of tries) {
        let browser;
        try {
            browser = await puppeteer.launch({ headless: true, args, executablePath, timeout: 30000 });
            const page = await browser.newPage();
            await page.setContent(html, { waitUntil: "load", timeout: 30000 });
            return Buffer.from(await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true }));
        } catch (e) {
            lastError = e;
            console.error("PDF via Chrome failed" + (executablePath ? ` (${executablePath})` : "") + ":", e.message);
        } finally {
            if (browser) await browser.close().catch(() => {});
        }
    }
    throw lastError || new Error("No Chrome available");
}

exports.downloadInvoicePdf = async (req, res) => {
    try {
        const invoice = mongoose.Types.ObjectId.isValid(req.params.id) ? await invoiceModel.findById(req.params.id).lean() : null;
        if (!invoice) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }
        const data = await invoiceViewData(invoice, false);
        let pdfBuffer;
        try {
            const templatePath = path.join(__dirname, "../views/project/invoiceDocument.ejs");
            const html = await ejs.renderFile(templatePath, data);
            pdfBuffer = await htmlToPdf(html);
        } catch (chromeError) {
            // Server without a working Chrome: build the same invoice with the built-in PDF writer
            console.error("PDF: using built-in generator:", chromeError.message);
            pdfBuffer = await pdfFallback.buildInvoicePdf(data);
        }

        const safeName = String(invoice.invoice_no || "invoice").replace(/[^A-Za-z0-9-]+/g, "-");
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename=invoice_${safeName}.pdf`);
        res.setHeader("Content-Length", pdfBuffer.length);
        return res.end(pdfBuffer);
    } catch (error) {
        console.error("PDF Generation Error:", error);
        req.flash("error", "Failed to generate PDF: " + (error.message || "unknown error"));
        return res.redirect(`/invoice-preview/${req.params.id}`);
    }
};

exports.deleteInvoice = async (req, res) => {
    try {
        const deleted = await invoiceModel.findByIdAndDelete(req.params.id);
        if (!deleted) {
            req.flash("error", "Invoice not found");
            return res.redirect("/viewAllCreatedInvoices");
        }
        // Money already received stays on the project; it is just no longer tied to this invoice
        await amountReceivedModel.updateMany({ invoice_id: deleted._id }, { $set: { invoice_id: null } });
        req.flash("success", "Invoice deleted. Payments recorded on it stay on the project.");
        res.redirect("/viewAllCreatedInvoices");
    } catch (error) {
        console.log(error);
        req.flash("error", "Failed to delete invoice");
        res.redirect("/viewAllCreatedInvoices");
    }
};

// ---------------CLIENT PAYMENTS (ledger)------------------

exports.clientLedgerPage = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim().toLowerCase();
        let clients = await ledger.clientSummaries();
        if (search) clients = clients.filter((c) => [c.name, c.owner, c.mobile].some((v) => String(v || "").toLowerCase().includes(search)));
        if (req.query.pending === "1") clients = clients.filter((c) => c.hasPending);
        const all = await ledger.clientSummaries();
        const sum = (f) => {
            const by = {};
            all.forEach((c) => Object.entries(c[f]).forEach(([k, v]) => { by[k] = invoiceCalc.round2((by[k] || 0) + v); }));
            return invoiceCalc.formatSums(by);
        };
        res.render("project/clientLedger", {
            sessiondata: req.session.data,
            ...flashVars(req),
            clients,
            totals: { clients: all.length, pendingClients: all.filter((c) => c.hasPending).length, total: sum("total"), received: sum("received"), remaining: sum("remaining") },
            search: req.query.search || "",
            pendingOnly: req.query.pending === "1",
            formatSums: invoiceCalc.formatSums,
        });
    } catch (error) {
        console.log(error);
        req.flash("error", "Could not load client payments");
        res.redirect("/showdashboard");
    }
};

exports.clientLedgerDetail = async (req, res) => {
    try {
        const name = String(req.query.client || "").trim();
        if (!name) return res.redirect("/client-payments");
        const data = await ledger.clientLedger(name);
        if (!data.projects.length) {
            req.flash("error", "No project found for this client");
            return res.redirect("/client-payments");
        }
        const banks = await bankDetailsModel.find({ status: { $ne: "inactive" } }).lean();
        res.render("project/clientLedgerDetail", {
            sessiondata: req.session.data,
            ...flashVars(req),
            data,
            banks,
            money: invoiceCalc.money,
            today: new Date().toISOString().slice(0, 10),
        });
    } catch (error) {
        console.log(error);
        req.flash("error", "Could not load client record");
        res.redirect("/client-payments");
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



// Handle Adding & Editing Payment (Amount Management page)
exports.addPaymentData = async (req, res) => {
    const id = req.query.id;
    const backUrl = id ? `/addReceivedAmountPage?id=${encodeURIComponent(id)}` : `/addReceivedAmountPage`;
    try {
        const { date, company_name, client_name, amount, account_type, product, payment_mode, transaction_id, notes } = req.body;

        if (!date || !company_name || !(Number(amount) > 0)) {
            req.flash("error", "Please fill date, project and an amount more than 0");
            return res.redirect(backUrl);
        }
        const project = mongoose.Types.ObjectId.isValid(company_name) ? await projectModel.findById(company_name).lean() : null;
        if (!project) {
            req.flash("error", "Project not found");
            return res.redirect(backUrl);
        }

        if (!id) {
            const r = await ledger.recordPayment({
                projectId: project._id, amount, date, paymentMode: payment_mode, bankId: req.body.bank_id,
                transactionId: transaction_id, notes, clientName: client_name, product, accountType: account_type,
            });
            req.flash(r.success ? "success" : "error", r.success ? "Payment recorded successfully!" : r.message);
            return res.redirect(r.success ? "/manageReceivedAmountPage" : backUrl);
        }

        // Edit: allowed = what is pending now + this payment's old amount (same project)
        const old = mongoose.Types.ObjectId.isValid(id) ? await amountReceivedModel.findById(id).lean() : null;
        if (!old) {
            req.flash("error", "Invalid payment record");
            return res.redirect("/manageReceivedAmountPage");
        }
        const pt = invoiceCalc.projectTotals(project);
        const allowed = pt.remaining + (String(old.company_name) === String(project._id) ? Number(old.amount) || 0 : 0);
        if (Number(amount) > allowed + 0.01) {
            req.flash("error", `Amount cannot be more than the remaining amount (${invoiceCalc.money(allowed, pt.currency)})`);
            return res.redirect(backUrl);
        }
        const amt = invoiceCalc.round2(Number(amount));
        await amountReceivedModel.updateOne({ _id: id }, {
            $set: {
                date, company_name: project._id, client_name: client_name || old.client_name, amount: amt, total: amt,
                account_type: account_type || "", product: product || "", payment_mode: payment_mode || old.payment_mode,
                transaction_id: transaction_id || "", notes: notes || "",
                bank_id: mongoose.Types.ObjectId.isValid(req.body.bank_id || "") ? req.body.bank_id : null,
                // moving the payment to another project unlinks it from the old invoice
                invoice_id: String(old.company_name) === String(project._id) ? old.invoice_id : null,
            },
        });
        await projectModel.updateOne({ _id: old.company_name }, { $inc: { deposited_amount: -(Number(old.amount) || 0) } });
        await projectModel.updateOne({ _id: project._id }, { $inc: { deposited_amount: amt } });
        await ledger.syncProject(old.company_name);
        await ledger.syncProject(project._id);
        if (old.invoice_id) await ledger.syncInvoice(old.invoice_id);

        req.flash("success", "Payment updated successfully!");
        return res.redirect("/manageReceivedAmountPage");
    } catch (error) {
        console.log(error);
        req.flash("error", "Error processing payment. Please try again.");
        return res.redirect(backUrl);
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

exports.deletePayment = async (req, res) => {
    try {
        const payment = await amountReceivedModel.findByIdAndDelete(req.params.id).lean();
        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }
        // Take the amount off the project (and the invoice it was recorded on)
        await ledger.reversePayment(payment);
        res.json({ success: true, message: 'Payment deleted successfully' });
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