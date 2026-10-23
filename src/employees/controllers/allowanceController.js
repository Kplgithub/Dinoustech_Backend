const allowanceService = require('../services/allowanceService');

exports.addAllowance = async (req, res) => {
    try {
        const data = await allowanceService.addAllowance(req, res);

        if (!data.success) {
            return res.status(400).json({
                success: false,
                message: data.message,
                data: []
            });
        }

        return res.status(200).json({
            success: true,
            message: data.message,
            data: data.data
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Something went wrong",
            data: []
        });
    }
};

exports.getAllowances = async (req, res) => {
    try {
        const data = await allowanceService.getAllowances(req, res);

        if (!data.success) {
            return res.status(400).json({
                success: false,
                message: data.message,
                data: []
            });
        }

        return res.status(200).json({
            success: true,
            message: data.message,
            data: data.data
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Something went wrong",
            data: []
        });
    }
};
