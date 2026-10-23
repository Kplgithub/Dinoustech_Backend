const allowanceModel = require("../../models/allowanceModel");
const employeeModel = require("../../models/employee-model");

exports.viewAllowancePage = async (req, res) => {
    try {
        res.locals.message = req.flash();
        const { status, search } = req.query;

        const filter = {};
        if (status) filter.status = status;

        if (search) {
            const matchingEmployees = await employeeModel.find({
                name: { $regex: search, $options: "i" }
            }).select("_id");
            filter.employeeId = { $in: matchingEmployees.map(e => e._id) };
        }

        const allowances = await allowanceModel.find(filter)
            .populate("employeeId", "name employeeId designation")
            .sort({ createdAt: -1 });

        const summary = {
            total: await allowanceModel.countDocuments(),
            pending: await allowanceModel.countDocuments({ status: "pending" }),
            approved: await allowanceModel.countDocuments({ status: "approved" }),
            rejected: await allowanceModel.countDocuments({ status: "rejected" })
        };

        res.render("employee/view-allowance", {
            sessiondata: req.session.data,
            allowances,
            summary,
            filters: {
                status: status || "",
                search: search || ""
            }
        });

    } catch (error) {
        console.error("Error rendering allowance page:", error);
        res.status(500).send("Something went wrong");
    }
};

exports.reviewAllowance = async (req, res) => {
    try {
        const { allowanceId } = req.params;
        const { status } = req.body;

        if (!["approved", "rejected"].includes(status)) {
            req.flash("error", "Invalid status");
            return res.redirect("/view-allowance-page");
        }

        const allowance = await allowanceModel.findById(allowanceId);
        if (!allowance) {
            req.flash("error", "Allowance request not found");
            return res.redirect("/view-allowance-page");
        }

        allowance.status = status;
        await allowance.save();

        req.flash("success", `Allowance request ${status} successfully`);
        res.redirect("/view-allowance-page");

    } catch (error) {
        console.error("Error reviewing allowance:", error);
        req.flash("error", "Something went wrong");
        res.redirect("/view-allowance-page");
    }
};

exports.editAllowancePage = async (req, res) => {
    try {
        res.locals.message = req.flash();
        const { allowanceId } = req.params;

        const allowance = await allowanceModel.findById(allowanceId)
            .populate("employeeId", "name employeeId designation image");

        if (!allowance) {
            req.flash("error", "Allowance request not found");
            return res.redirect("/view-allowance-page");
        }

        if (allowance.status !== "pending") {
            req.flash("error", "Only pending allowances can be edited");
            return res.redirect("/view-allowance-page");
        }

        res.render("employee/edit-allowance", {
            sessiondata: req.session.data,
            allowance,
            imageURL: process.env.BASE_URL
        });

    } catch (error) {
        console.error("Error rendering edit allowance page:", error);
        req.flash("error", "Something went wrong");
        res.redirect("/view-allowance-page");
    }
};

exports.updateAllowanceData = async (req, res) => {
    try {
        const { allowanceId } = req.params;
        const { amount } = req.body;

        if (!amount || isNaN(amount) || amount <= 0) {
            req.flash("error", "Please enter a valid amount");
            return res.redirect(`/edit-allowance/${allowanceId}`);
        }

        const allowance = await allowanceModel.findById(allowanceId);
        if (!allowance) {
            req.flash("error", "Allowance request not found");
            return res.redirect("/view-allowance-page");
        }

        if (allowance.status !== "pending") {
            req.flash("error", "Only pending allowances can be edited");
            return res.redirect("/view-allowance-page");
        }

        // According to requirement, only amount can be edited
        allowance.amount = amount;
        await allowance.save();

        req.flash("success", "Allowance amount updated successfully");
        res.redirect("/view-allowance-page");

    } catch (error) {
        console.error("Error updating allowance data:", error);
        req.flash("error", "Something went wrong");
        res.redirect("/view-allowance-page");
    }
};
