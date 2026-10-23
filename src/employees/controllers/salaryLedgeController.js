const salaryModel = require('../../models/salaryLedgerModel')


exports.getOwnSalaryLedger = async (req, res) => {
    try {
        const employeeId = req.employee._id; 
        const { month, year } = req.query;

        const filter = { employeeId };
        if (month) filter.month = String(month).padStart(2, "0");
        if (year) filter.year = String(year);

        const salaryRecords = await salaryModel
            .find(filter)
            .sort({ year: -1, month: -1 });

        return {
            success: true,
            message: "Salary ledger fetched successfully",
            data: salaryRecords
        };

    } catch (error) {
        console.error(error);
        return {
            success: false,
            message: "Something went wrong"
        };
    }
};