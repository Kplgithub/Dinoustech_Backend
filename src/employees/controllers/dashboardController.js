const dashboardService = require('../services/dashboardService');

exports.getDashboardData = async (req, res) => {
    try {
        const data = await dashboardService.getDashboardData(req, res);
        if (data.success == true) {
            return res.json({
                success: data.success,
                message: data.message,         
                data: data.data
            });
        }
        return res.json({
            success: data.success,
            message: data.message
        });
    }
    catch (error) {
        console.error(error);
        return res.json({
            success: false,
            message: "Something went wrong"
        });
    }   
};
