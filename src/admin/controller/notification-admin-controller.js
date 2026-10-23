// src/admin/controller/notification-admin-controller.js
const notificationService = require("../../employees/services/notificationService");
const Notification = require("../../models/notificationModel");
const departmentModel = require("../../models/department-model");
const employeeModel = require("../../models/employee-model");

function escapeHtml(text) {
  if (!text) return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Render the Announcements Compose page.
 */
exports.announcementsPage = async (req, res) => {
  try {
    res.locals.message = req.flash();

    const [departments, employees] = await Promise.all([
      departmentModel
        .find({ isDeleted: false, status: "active" }, { _id: 1, name: 1 })
        .sort({ name: 1 })
        .lean(),
      employeeModel
        .find(
          { isDeleted: false, status: "active" },
          { _id: 1, name: 1, employeeId: 1, designation: 1 }
        )
        .sort({ name: 1 })
        .lean(),
    ]);

    return res.render("employee/announcements", {
      departments,
      employees,
      sessiondata: req.session?.data || req.session,
      userdata: req.session?.data?.permissions,
    });
  } catch (error) {
    console.error("Error in announcementsPage:", error);
    req.flash("danger", "Failed to load announcements page: " + error.message);
    return res.redirect("/showdashboard");
  }
};

/**
 * Render the Announcements DataTable List page.
 */
exports.viewAnnouncementsPage = async (req, res) => {
  try {
    res.locals.message = req.flash();

    return res.render("employee/view-announcements", {
      sessiondata: req.session?.data || req.session,
      userdata: req.session?.data?.permissions,
    });
  } catch (error) {
    console.error("Error in viewAnnouncementsPage:", error);
    req.flash("danger", "Failed to load announcements list: " + error.message);
    return res.redirect("/showdashboard");
  }
};

/**
 * Server-side DataTables endpoint for Sent Announcements History.
 */
exports.announcementsDataTable = async (req, res) => {
  try {
    const draw = parseInt(req.body.draw) || 1;
    const start = parseInt(req.body.start) || 0;
    const length = parseInt(req.body.length) || 10;

    const { searchTitle, type, target, fromDate, toDate } = req.body;

    let query = { isDeleted: false };

    // Search query on title or message
    if (searchTitle && searchTitle.trim()) {
      const regex = { $regex: searchTitle.trim(), $options: "i" };
      query.$or = [{ title: regex }, { message: regex }];
    }

    // Category filter
    if (type && type !== "all") {
      query.type = type;
    }

    // Target audience filter
    if (target && target !== "all") {
      query.target = target;
    }

    // Date range filter
    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate) {
        query.createdAt.$gte = new Date(fromDate);
      }
      if (toDate) {
        const endDate = new Date(toDate);
        endDate.setHours(23, 59, 59, 999);
        query.createdAt.$lte = endDate;
      }
    }

    const totalRecords = await Notification.countDocuments({ isDeleted: false });
    const filteredRecords = await Notification.countDocuments(query);

    const notifications = await Notification.find(query)
      .populate("targetIds", "name employeeId email designation")
      .populate("departmentIds", "name")
      .sort({ createdAt: -1 })
      .skip(start)
      .limit(length)
      .lean();

    let count = start + 1;

    const data = notifications.map((item) => {
      // Format category badge
      let badgeHtml = '<span class="badge badge-primary px-2 py-1"><i class="fas fa-bullhorn mr-1"></i> Announcement</span>';
      if (item.type === "holiday") {
        badgeHtml = '<span class="badge badge-success px-2 py-1"><i class="fas fa-umbrella-beach mr-1"></i> Holiday Notice</span>';
      } else if (item.type === "urgent") {
        badgeHtml = '<span class="badge badge-danger px-2 py-1"><i class="fas fa-exclamation-triangle mr-1"></i> Urgent Alert</span>';
      } else if (item.type === "general") {
        badgeHtml = '<span class="badge badge-secondary px-2 py-1"><i class="fas fa-info-circle mr-1"></i> General Info</span>';
      }

      // Format target audience text
      let targetText = '<span class="text-success small font-weight-semibold"><i class="fas fa-users mr-1"></i> All Employees</span>';
      if (item.target === "department") {
        const depts = (item.departmentIds || []).map((d) => d.name).join(", ");
        targetText = `<span class="text-primary small font-weight-semibold"><i class="fas fa-building mr-1"></i> ${escapeHtml(depts || "Specific Department")}</span>`;
      } else if (item.target === "employee") {
        const emps = (item.targetIds || [])
          .map((e) => `${e.name} (${e.employeeId || ""})`)
          .join(", ");
        targetText = `<span class="text-purple small font-weight-semibold"><i class="fas fa-user mr-1"></i> ${escapeHtml(emps || "Specific Employee")}</span>`;
      }

      // Format date & time
      const dateObj = new Date(item.createdAt);
      const formattedDate = dateObj.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const formattedTime = dateObj.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      return {
        count: count++,
        titleAndContent: `
          <div class="font-weight-bold text-dark mb-1">${escapeHtml(item.title)}</div>
          <div class="text-muted small" style="white-space: normal; line-height: 1.4; max-width: 460px;">${escapeHtml(item.message)}</div>
        `,
        type: badgeHtml,
        target: targetText,
        createdAt: `
          <div class="small font-weight-bold text-dark">${formattedDate}</div>
          <div class="small text-muted">${formattedTime}</div>
        `,
        sender: `<span class="small text-muted font-weight-bold">${escapeHtml(item.senderName || "Management")}</span>`,
      };
    });

    return res.json({
      draw,
      recordsTotal: totalRecords,
      recordsFiltered: filteredRecords,
      data,
    });
  } catch (error) {
    console.error("Error in announcementsDataTable:", error);
    return res.status(500).json({
      draw: req.body?.draw || 1,
      recordsTotal: 0,
      recordsFiltered: 0,
      data: [],
      error: error.message,
    });
  }
};

/**
 * Handle submission of a new announcement / push broadcast from the Admin portal.
 */
exports.sendAnnouncementAction = async (req, res) => {
  try {
    const { title, message, type, target, departmentId, employeeId } = req.body;

    if (!title || !title.trim()) {
      req.flash("danger", "Notification title is required.");
      return res.redirect("/employee-announcements");
    }

    if (!message || !message.trim()) {
      req.flash("danger", "Notification message is required.");
      return res.redirect("/employee-announcements");
    }

    const senderName =
      req.session?.data?.name || req.session?.admin?.name || req.session?.user?.name || "Admin Management";

    const payload = {
      title: title.trim(),
      message: message.trim(),
      type: type || "announcement",
      target: target || "all",
      departmentIds: target === "department" && departmentId ? [departmentId] : [],
      targetIds: target === "employee" && employeeId ? [employeeId] : [],
      senderName,
    };

    const result = await notificationService.sendNotification(payload);

    if (result.success) {
      const pushSuccess = result.data?.pushStats?.successCount ?? 0;
      req.flash(
        "success",
        `Announcement published successfully! Push delivered to ${pushSuccess} active mobile device(s).`
      );
    } else {
      req.flash("danger", result.message || "Failed to broadcast announcement.");
    }

    return res.redirect("/employee-view-announcements");
  } catch (error) {
    console.error("Error in sendAnnouncementAction:", error);
    req.flash("danger", "Error sending announcement: " + error.message);
    return res.redirect("/employee-announcements");
  }
};
