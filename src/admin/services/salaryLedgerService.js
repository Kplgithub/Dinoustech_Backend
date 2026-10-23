

exports.getSalaryPreview = async (req, res) => {
    try {
        const { employeeId, month, year } = req.query;

        if (!employeeId || !month || !year) {
            return res.status(400).json({ error: "Missing params" });
        }

        const employee = await employeeModel
            .findById(employeeId)
            .select("salaryDetails name");

        if (!employee) {
            return res.status(404).json({ error: "Employee not found" });
        }

        const from = new Date(`${year}-${String(month).padStart(2, '0')}-01`);
        const to = new Date(from);
        to.setMonth(to.getMonth() + 1);

        //  consistent working days
        const totalWorkingDays = workingDaysInMonth(
            parseInt(year),
            parseInt(month) - 1
        );

        const attendance = await attendanceModel.find({
            employeeId,
            date: {
                $gte: from.toISOString().slice(0, 10),
                $lt: to.toISOString().slice(0, 10)
            }
        });

        const presentDays = attendance.filter(a => a.status === "present").length;
        const halfDays = attendance.filter(a => a.status === "half-day").length;

        const leaves = await leaveModel.find({
            employeeId,
            status: "approved",
            fromDate: { $gte: from },
            toDate: { $lt: to }
        });

        const leaveDays = leaves.reduce((sum, l) => sum + l.totalDays, 0);

        const result = this.calculateSalary({
            basicSalary: employee.salaryDetails?.basicSalary || 0,
            allowances: employee.salaryDetails?.allowances || {},
            bonus: employee.salaryDetails?.bonus || 0,
            attendance: {
                presentDays,
                halfDays,
                leaveDays
            },
            totalWorkingDays
        });


    } catch (error) {
        console.log(error);
    }
}