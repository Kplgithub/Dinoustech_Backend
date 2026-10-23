
const leaveService = require('../services/leaveService');

exports.applyLeave = async (req, res) => {
    try {
        const data = await leaveService.applyLeave(req, res);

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

exports.editLeave = async (req, res) => {
    try {
        const data = await leaveService.editLeave(req, res);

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

exports.getMyLeaves = async (req, res) => {
    try {
        const data = await leaveService.getMyLeaves(req, res);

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

exports.myOwnSalaryLedger = async (req, res) => {
    try {
        // An employee can only see their own salary
        if (String(req.params.employeeId) !== String(req.user?.id)) {
            return res.status(403).json({
                success: false,
                message: "You can only view your own salary",
                data: []
            });
        }

        const data = await leaveService.myOwnSalaryLedger(req, res);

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