const allowanceModel = require("../../models/allowanceModel");

exports.addAllowance = async (req, res) => {
    try {
        const employeeId = req.user.id;
        const { amount, description, date } = req.body;

        if (!amount || !description || !date) {
            return {
                success: false,
                message: "amount, description and date are required"
            };
        }

        const allowance = await allowanceModel.create({
            employeeId,
            amount,
            description,
            date,
            status: "pending"
        });

        return {
            success: true,
            message: "Allowance added successfully",
            data: allowance
        };

    } catch (error) {
        console.error("Error adding allowance:", error);
        return {
            success: false,
            message: "Something went wrong"
        };
    }
};

exports.getAllowances = async (req, res) => {
    try {
        const employeeId = req.user.id;
        const { status } = req.query;

        const filter = { employeeId };
        if (status) filter.status = status;

        const allowances = await allowanceModel.find(filter).sort({ date: -1 });

        return {
            success: true,
            message: "Allowances fetched successfully",
            data: allowances
        };

    } catch (error) {
        console.error("Error fetching allowances:", error);
        return {
            success: false,
            message: "Something went wrong"
        };
    }
};
