//Required Packages
const express = require("express");
const router = express.Router();
const multer = require("multer");
const fs = require("fs");
const auth = require("../../../middlewares/adminauth");
const superAdminAuth = require("../../../middlewares/superadminauth");
const getUrl = require("../../../middlewares/geturl");
const pageController = require("../../controller/pageController");
const employeeupload = require("../../../middlewares/employeeUpload");
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    console.log(req.body);
    const uploadPath = `public/${req.body.typename}`;
    // Ensure directory exists
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    console.log(req.file);
    let exe = file.originalname.split(".").pop();
    let filename = `${Date.now()}.${exe}`;
    cb(null, filename);
  },
});

// const upload = multer({
//   storage: storage,
//   fileFilter: (req, file, cb) => {
//     if (
//       file.mimetype == "image/png" ||
//       file.mimetype == "image/jpg" ||
//       file.mimetype == "image/jpeg"||
//       file.mimetype == "image/svg+xml" ||
//       file.mimetype == "image/webp" ||
//       file.mimetype == "image/gif" ||
//       file.mimetype == "image/jfif"
//     ) {
//       cb(null, true);
//     } else {
//       req.fileValidationError = "Only .png, .jpg .svg .webp .jfif and .jpeg .gif format allowed!";
//       return cb(null, false, req.fileValidationError);
//       // cb(null,false);
//       // return cb(new Error("Only .png, .jpg and .jpeg format allowed!"));
//     }
//   },
// });
const fileFilter = function (req, file, cb) {
  // Define allowed MIME types for images
  const allowedMimeTypes = [
    "image/png",
    "image/jpg",
    "image/jpeg",
    "image/svg+xml",
    "image/webp",
    "image/jfif",
    "image/gif",
    "image/bmp",
    "image/tiff",
  ];

  // Check if the file's MIME type is in the allowed list
  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true); // Accept the file
  } else {
    req.fileValidationError =
      "Only .png, .jpg, .jpeg, .svg, .webp, .jfif, .gif, .bmp, and .tiff formats are allowed!";
    return cb(null, false, req.fileValidationError); // Reject the file
  }
};

// Configure Multer with storage and file filter
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 1024 * 1024 * 10, // Limit file size to 10MB (adjustable)
  },
});

router.use((req, res, next) => {
  console.log(`Route Hit: ${req.method} ${req.originalUrl}`);
  next();
});

const TechnologyController = require("../../controller/TechnologyController");
const categoryController = require("../../controller/categoryController");
const servicesController = require("../../controller/servicesController");
const adminPanelController = require("../../controller/adminController");
const dashboardController = require("../../controller/dashbordController");
const portfolioController = require("../../controller/offerController");
const portfolioCategoryController = require("../../controller/portfolioCategoryController");
const solutionController = require("../../controller/solutionController");
const industriesController = require("../../controller/industriesController");
const blogController = require("../../controller/blogController");
const blogAnalyticsController = require("../../controller/blogAnalyticsController");
const careerController = require("../../controller/careerController");
const adminController = require("../../controller/adminController");
const formController = require("../../controller/formController");
const testimonialsController = require("../../controller/testimonialsController");
const festivalThemeController = require("../../controller/festivalThemeController");
const sitePagesController = require("../../controller/sitePagesController");
const coldEmailController = require("../../controller/coldEmailController");
const linkedinPostController = require("../../controller/linkedinPostController");
const subAdminController = require("../../controller/subAdminController");
const adminAllowanceController = require("../../controller/allowanceController");
const projectController = require("../../controller/projectController");
const departmentController = require("../../controller/department-controller");
const bankdetailsController = require("../../controller/bankDetailsController");
const employeeController = require("../../controller/employee-controller");
const attendanceController = require("../../controller/attendenceController");
const salaryLedgerController = require("../../controller/salaryLedgerControllers");
const officeCalendarController = require("../../controller/officeCalendarController");
const employeeLetterController = require("../../controller/employeeLetterController");
const workLogController = require("../../controller/workLogController");
const notificationAdminController = require("../../controller/notification-admin-controller");

router.get("/showdashboard", auth, getUrl, dashboardController.showdashboard);

// --------------admin ----------------

router.get(
  "/dinoustech-dk-register-admin",
  superAdminAuth,
  adminPanelController.registerAdminPage,
);
router.post("/register-admin-data", superAdminAuth, adminPanelController.registerAdminData);

router.get("/login-admin", adminPanelController.loginAdminPage);
router.post("/login-admin-data", adminPanelController.loginAdminData);

router.get(
  "/admin_profile_page",
  auth,
  getUrl,
  adminPanelController.adminProfilePage,
);
router.post(
  "/admin_profile_data/:id",
  auth,
  getUrl,
  upload.single("image"),
  adminPanelController.updateProfileData,
);

//-----------SideBanner----------------//

router.get("/add-Category", auth, getUrl, categoryController.addCategory);
router.post(
  "/add-Category-Data",
  auth,
  upload.single("image"),
  categoryController.addCategoryData,
);
router.get(
  "/view-all-category",
  auth,
  getUrl,
  categoryController.viewAllCategory,
);
router.post(
  "/view-all-category-data",
  auth,
  categoryController.viewAllCategoryData,
);
router.get("/edit-category", auth, getUrl, categoryController.editCategory);
router.post(
  "/edit-category-Data",
  auth,
  upload.single("image"),
  categoryController.editCategoryData,
);
router.get("/delete-category", auth, getUrl, categoryController.deleteCategory);

// -----------------------Portfolio----------------------------

router.get("/add-portfolio", auth, getUrl, portfolioController.addportfolio);
router.post(
  "/add-portfolio-data",
  auth,
  upload.single("image"),
  portfolioController.addportfolioData,
);
router.get(
  "/view-all-portfolio",
  auth,
  getUrl,
  portfolioController.viewAllportfolio,
);
router.post(
  "/viewAllportfolio-data-table",
  auth,
  portfolioController.viewAllportfolioDataTable,
);
router.get(
  "/editportfolio",
  auth,
  getUrl,
  portfolioController.editportfolio_page,
);
router.post(
  "/edit-portfolio-data",
  auth,
  upload.single("image"),
  portfolioController.editOfferData,
);
router.get("/deleteportfolio", auth, portfolioController.deleteportfolio);

// -----------------------Portfolio Categories----------------------------

router.get(
  "/add-portfolio-category",
  auth,
  getUrl,
  portfolioCategoryController.addCategoryPage,
);
router.post(
  "/add-portfolio-category",
  auth,
  portfolioCategoryController.addCategory,
);
router.get(
  "/view-all-portfolio-categories",
  auth,
  getUrl,
  portfolioCategoryController.viewAllCategories,
);
router.post(
  "/view-all-portfolio-categories-data-table",
  auth,
  portfolioCategoryController.viewAllCategoriesDataTable,
);
router.get(
  "/edit-portfolio-category",
  auth,
  getUrl,
  portfolioCategoryController.editCategoryPage,
);
router.post(
  "/edit-portfolio-category",
  auth,
  portfolioCategoryController.editCategory,
);
router.get(
  "/delete-portfolio-category",
  auth,
  portfolioCategoryController.deleteCategory,
);
router.get(
  "/get-active-portfolio-categories",
  auth,
  portfolioCategoryController.getActiveCategories,
);

//-------------------Blogs------------------

router.get("/blog", auth, getUrl, blogController.blog_page);
router.post(
  "/add-blog-data",
  auth,
  upload.single("image"),
  blogController.addBlogData,
);
router.get("/view-blog-page", auth, blogController.viewBlog_page);
router.post("/view-blog-page-data", auth, blogController.viewBlog_page_data);
router.get("/editBlog", auth, blogController.edit_blog);
router.post(
  "/editBlog-data",
  auth,
  upload.single("image"),
  blogController.edit_blog_data,
);
router.get("/deleteBlog", auth, blogController.delete_blog_data);
router.post("/blog-status-change", auth, blogController.blog_Status_Change);
// Blog Analytics: views, readers and read time per blog (website beacon data)
router.get("/blog-analytics", auth, blogAnalyticsController.analytics_page);
router.get("/blog-analytics-data", auth, blogAnalyticsController.analytics_data);

//-------------------solutions------------------

router.get("/solution", auth, getUrl, solutionController.solution_page);
router.post(
  "/add-solution-data",
  auth,
  upload.single("image"),
  solutionController.addSolutionData,
);
router.get("/view-solution-page", auth, solutionController.viewSolution_page);
router.post(
  "/view-solution-page-data",
  auth,
  solutionController.viewSolution_page_data,
);
router.get("/editSolution", auth, solutionController.edit_solution);
router.post(
  "/editSolution-data",
  auth,
  upload.single("image"),
  solutionController.edit_solution_data,
);
router.get("/deleteSolution", auth, solutionController.delete_solution_data);

//-------------------Industries------------------

router.get("/industries", auth, getUrl, industriesController.industries_page);
router.post(
  "/add-industries-data",
  auth,
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "coverImage", maxCount: 1 },
  ]),
  industriesController.addIndustriesData,
);
router.get(
  "/view-industries-page",
  auth,
  industriesController.viewIndustries_page,
);
router.post(
  "/view-industries-page-data",
  auth,
  industriesController.viewIndustries_page_data,
);
router.get("/editIndustries", auth, industriesController.edit_industries);
router.post(
  "/editIndustries-data",
  auth,
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "coverImage", maxCount: 1 },
  ]),
  industriesController.edit_industries_data,
);
router.get(
  "/deleteIndustries",
  auth,
  industriesController.delete_industries_data,
);

//-------------------Testimonials------------------

router.get(
  "/testimonials",
  auth,
  getUrl,
  testimonialsController.testimonials_page,
);
router.post(
  "/add-testimonials-data",
  auth,
  getUrl,
  upload.single("image"),
  testimonialsController.addTestimonialsData,
);
router.get(
  "/view-testimonials-page",
  auth,
  testimonialsController.viewTestimonials_page,
);
router.post(
  "/view-testimonials-page-data",
  auth,
  testimonialsController.viewTestimonials_page_data,
);
router.get("/editTestimonials", auth, testimonialsController.edit_testimonials);
router.post(
  "/editTestimonials-data",
  auth,
  upload.single("image"),
  testimonialsController.edit_testimonials_data,
);
router.get(
  "/deleteTestimonials",
  auth,
  testimonialsController.delete_testimonials_data,
);
router.post(
  "/testimonial-popup-change",
  auth,
  testimonialsController.testimonial_popup_change,
);

//-------------------Festival Themes------------------

router.get(
  "/festival-themes",
  superAdminAuth,
  festivalThemeController.viewFestivalThemes_page,
);
router.get(
  "/edit-festival-theme",
  superAdminAuth,
  festivalThemeController.edit_festival_theme,
);
router.post(
  "/edit-festival-theme-data",
  superAdminAuth,
  festivalThemeController.edit_festival_theme_data,
);
router.post(
  "/festival-theme-live-change",
  superAdminAuth,
  festivalThemeController.festival_theme_live_change,
);

//-------------------Site Pages (Draft / Publish)------------------
// Code-built website pages (hire pages): publish, unpublish and place them in
// header categories and footer columns. Super admin only.
router.get("/site-pages", superAdminAuth, sitePagesController.site_pages_page);
router.post("/site-page-update", superAdminAuth, sitePagesController.site_page_update);
router.post("/site-page-status", superAdminAuth, sitePagesController.site_page_status);
router.post("/site-menu-add", superAdminAuth, sitePagesController.site_menu_add);
router.post("/site-menu-delete", superAdminAuth, sitePagesController.site_menu_delete);

//-------------------Cold Email Manager------------------
// Super admin only. The daily routine writes through the API server instead
// (/cold-email, API key) — see src/api/routes/coldEmailRoute.js.
router.get("/cold-email-manager", superAdminAuth, coldEmailController.viewColdEmails_page);
router.get("/add-cold-email", superAdminAuth, coldEmailController.add_cold_email);
router.get("/edit-cold-email", superAdminAuth, coldEmailController.edit_cold_email);
router.post("/save-cold-email-data", superAdminAuth, coldEmailController.save_cold_email_data);
router.post("/delete-cold-email", superAdminAuth, coldEmailController.delete_cold_email);
// Gmail sync (read-only): connect once, then api.js syncs every hour
router.get("/gmail-connect", superAdminAuth, coldEmailController.gmail_connect);
router.get("/gmail-oauth-callback", superAdminAuth, coldEmailController.gmail_oauth_callback);
router.post("/gmail-sync-now", superAdminAuth, coldEmailController.gmail_sync_now);

//-------------------LinkedIn Posts (approve then post)------------------
// Admins and sub admins can save, edit, preview and delete drafts.
// Only a super admin can approve-and-post or connect LinkedIn. Save keeps a Draft; a post goes to LinkedIn only from
// "Approve and post" on its preview page.
const linkedinUpload = multer({
  storage: multer.diskStorage({
    destination: function (req, file, cb) {
      const uploadPath = require("path").join(__dirname, "../../../../public/linkedin-posts");
      if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath, { recursive: true });
      cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
      const ext = file.mimetype === "application/pdf" ? "pdf" : (file.originalname.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}.${ext}`);
    },
  }),
  fileFilter: function (req, file, cb) {
    if (["image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp", "application/pdf"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      req.fileValidationError = "Only .png, .jpg, .gif, .webp images or one .pdf carousel are allowed";
      cb(null, false);
    }
  },
  limits: { fileSize: 1024 * 1024 * 50, files: 9 },
});
function linkedinFiles(req, res, next) {
  linkedinUpload.array("media", 9)(req, res, (err) => {
    if (err) {
      req.flash("error", err.code === "LIMIT_FILE_SIZE" ? "A file is too big (50 MB max)" : `Upload failed: ${err.message}`);
      return res.redirect(req.body && req.body.id ? `/edit-linkedin-post?Id=${req.body.id}` : "/add-linkedin-post");
    }
    next();
  });
}
router.get("/linkedin-posts", auth, linkedinPostController.viewLinkedinPosts_page);
router.get("/add-linkedin-post", auth, linkedinPostController.add_linkedin_post);
router.get("/edit-linkedin-post", auth, linkedinPostController.edit_linkedin_post);
router.post("/save-linkedin-post-data", auth, linkedinFiles, linkedinPostController.save_linkedin_post_data);
router.get("/preview-linkedin-post", auth, linkedinPostController.preview_linkedin_post);
router.post("/approve-linkedin-post", superAdminAuth, linkedinPostController.approve_linkedin_post);
router.post("/delete-linkedin-post", auth, linkedinPostController.delete_linkedin_post);
router.get("/linkedin-connect", superAdminAuth, linkedinPostController.linkedin_connect);
router.get("/linkedin-oauth-callback", superAdminAuth, linkedinPostController.linkedin_oauth_callback);

//---------------------------- --Career manager------------------------

router.get("/view-all-career", auth, getUrl, careerController.viewAllCareer);
router.post(
  "/view_career_datatable",
  auth,
  careerController.view_career_dataTable,
);
router.get(
  "/edit_career/:playerId",
  auth,
  getUrl,
  careerController.edit_career,
);
router.get(
  "/delete_career/:careerId",
  auth,
  getUrl,
  careerController.delete_career,
);
router.post(
  "/edit_career_data/:playerId",
  auth,
  upload.single("image"),
  careerController.edit_career_data,
);

//--------------------------------SubServices-----------------------
router.get(
  "/add_sub_service/:serviceId",
  auth,
  getUrl,
  servicesController.add_sub_service,
);
router.post(
  "/add_sub_service_data/:serviceId",
  auth,
  upload.single("image"),
  servicesController.add_sub_service_data,
);
router.post(
  "/view_subservices_dataTable/:serviceId",
  auth,
  servicesController.view_subservices_dataTable,
);
router.get(
  "/view_sub_service/:serviceId",
  auth,
  getUrl,
  servicesController.view_sub_service,
);
router.get(
  "/edit_sub_service/:youtuberId",
  auth,
  getUrl,
  servicesController.edit_youtuber,
);
router.post(
  "/edit_sub_service/:youtuberId",
  auth,
  servicesController.edit_youtuber_data,
);

//--------------------------------Category-----------------------
router.get("/add_category", auth, getUrl, servicesController.add_sub_service);
router.post(
  "/add_sub_service_data",
  auth,
  servicesController.add_sub_service_data,
);
router.post(
  "/view_subservices_dataTable/:serviceId",
  auth,
  servicesController.view_subservices_dataTable,
);
router.get(
  "/view_sub_service",
  auth,
  getUrl,
  servicesController.view_sub_service,
);
router.get(
  "/edit_sub_service/:youtuberId",
  auth,
  getUrl,
  servicesController.edit_youtuber,
);
router.post(
  "/edit_sub_service/:youtuberId",
  auth,
  servicesController.edit_youtuber_data,
);

//--------------------------------Youtuber-----------------------
router.get("/add_youtuber", auth, getUrl, servicesController.add_youtuber);
router.post(
  "/add_youtuber_data",
  auth,
  upload.single("image"),
  servicesController.add_youtuber_data,
);
router.post(
  "/view_youtuber_dataTable",
  auth,
  servicesController.view_youtuber_dataTable,
);
router.get("/view_youtuber", auth, getUrl, servicesController.view_youtuber);
router.get(
  "/edit_youtuber/:youtuberId",
  auth,
  getUrl,
  servicesController.edit_youtuber,
);
router.post(
  "/edit_youtuber/:youtuberId",
  auth,
  upload.single("image"),
  servicesController.edit_youtuber_data,
);
router.get(
  "/delete_youtuber/:youtuberId",
  auth,
  getUrl,
  servicesController.delete_youtuber,
);

// -------------------------form Data------------------------

router.get("/view_all_form_request", auth, formController.viewallFormRequest);

// One-time: move old career applications out of form requests
const moveCareerFormsController = require("../../controller/moveCareerFormsController");
router.get("/move-career-forms", auth, moveCareerFormsController.moveCareerFormsPage);
router.post("/move-career-forms", auth, moveCareerFormsController.moveCareerForms);
router.post("/view_formData", auth, formController.viewAllformDataDatatable);
// New routes for lead assignment
router.post("/assign-lead", formController.assignLeadToAdmin);
router.get("/get-admins", formController.getAdminsList);
router.get("/assignLeadPage", auth, formController.assignLeadPage);
router.post("/assignLeadDatatable", auth, formController.assignLeadDatatable);

// ----------------------------- logout -------------------------

router.post("/logout", auth, adminController.logout);

// ------------------------- change password ------------------------

router.get(
  "/change-password",
  auth,
  getUrl,
  adminController.changePasswordPage,
);
router.post("/change-password-data", auth, adminController.changePassword);

router.get("/viewLevel", auth, getUrl, adminPanelController.viewLevel);
router.post("/levelData/:id", auth, adminPanelController.levelData);
router.post("/levelDatatable", auth, adminPanelController.levelDatatable);
router.get("/levelDelete", auth, getUrl, adminPanelController.levelDelete);

// ---TEAM MODULE----//

router.get(
  "/view-Technology",
  auth,
  getUrl,
  TechnologyController.viewTechnology,
);
router.post(
  "/Technology-data-table",
  auth,
  TechnologyController.TechnologyDataTable,
);
router.get(
  "/edit-Technology-name/:id",
  auth,
  getUrl,
  TechnologyController.editTechnology,
);
router.post(
  "/edit-Technology-data/:id",
  auth,
  upload.single("logo"),
  TechnologyController.edit_Technology_Data,
);
router.get(
  "/add_Technology_page",
  auth,
  TechnologyController.addTechnologyPage,
);
router.post(
  "/add_Technology_data",
  auth,
  upload.single("logo"),
  TechnologyController.addTechnologyData,
);
router.get(
  "/deleteTechnology",
  auth,
  getUrl,
  TechnologyController.deleteTechnology,
);

router.get("/blog-manager", auth, pageController.blog_page);
router.post("/blog-data-table", pageController.blogDataTable);
router.post("/testimonial-data-table", pageController.testimonialData_table);
router.post("/update-blogs", auth, pageController.updateBlogs);
router.post("/update-testimonial", auth, pageController.updateTestimonials);

// -----------sub admin management ----------------

router.get(
  "/view-sub-admin",
  auth,
  getUrl,
  subAdminController.viewSubAdminPage,
);
router.post("/view-sub-admin-table", auth, subAdminController.viewSubAdminData);
router.get("/add-sub-admin-page", auth, subAdminController.addSubAdminPage);
router.post("/add-sub-admin-data", auth, subAdminController.addSubAdminData);
router.get(
  "/update-sub-admin/:id",
  auth,
  getUrl,
  subAdminController.updateSubAdminPage,
);
router.post(
  "/update-sub-admin-data/:id",
  auth,
  subAdminController.updateSubAdmin,
);
router.get("/view-permissions/:id", auth, subAdminController.viewPermisionPage);
router.get(
  "/delete-sub-admin/:id",
  auth,
  getUrl,
  subAdminController.deleteSubAdmin,
);

// --------------project Manager-----------------------

router.get("/addprojectPage", auth, projectController.addprojectPage);
router.get("/viewProjectPage", auth, projectController.viewProjectPage);
router.post("/addprojectData", auth, projectController.addprojectData);
router.post(
  "/view_projects_datatable",
  auth,
  projectController.viewProjectsDataTable,
);
router.get(
  "/updateProjectDetails/:id",
  auth,
  projectController.updateProjectDetailsPage,
);
router.post(
  "/updateProjectDetails/:id",
  auth,
  projectController.updateProjectDetails,
);
router.get("/delete-project/:id", auth, projectController.deleteProject);

// -------------INVOICE ROUTES--------------------

router.get("/createInvoicePage", auth, projectController.createInvoicePage);
router.post("/creatInvoiceData", auth, projectController.creatInvoiceData);
router.get("/viewAllCreatedInvoices",auth,projectController.viewAllCreatedInvoices);
router.post("/invoice-receive-payment/:id", auth, projectController.receiveInvoicePayment);
router.get("/client-payments", auth, projectController.clientLedgerPage);
router.get("/client-payments/view", auth, projectController.clientLedgerDetail);
router.get("/invoice-preview/:id", auth, projectController.invoicePreview);
router.get("/download-invoice-pdf/:id",auth,projectController.downloadInvoicePdf);
router.get("/editInvoice/:id", auth, projectController.editInvoicePage);
router.post("/updateInvoice/:id", auth, projectController.updateInvoice);
router.get("/deleteInvoice/:id", auth, projectController.deleteInvoice);
router.get("/changeStatusOfInvoice/:id",auth,projectController.changeStatusOfInvoice);

router.get("/manageReceivedAmountPage",auth,projectController.manageReceivedAmountPage);
router.post("/received_amount_datatable",auth,projectController.receivedAmountDataTable);

router.get("/addReceivedAmountPage",auth,projectController.addReceivedAmountPage);
router.post("/addPaymentData", auth, projectController.addPaymentData);
router.get("/view-payments/:id", auth, projectController.getPaymentDetails);
router.delete("/delete-payments/:id", auth, projectController.deletePayment);

router.get("/createBankDetailsPage",auth,bankdetailsController.createBankDetailsPage);
router.post("/add_bank_details", auth, bankdetailsController.addBankDetails);
router.get("/viewBankDetailsPage",auth,bankdetailsController.viewBankDetailsPage);
router.post("/viewAllBankDetailsDT",auth,bankdetailsController.viewAllBankDetailsDT);
router.get("/edit_bank_details/:id",auth,bankdetailsController.editBankDetailsPage);
router.post("/update_bank_details/:id",auth,bankdetailsController.updateBankDetails);
router.get("/delete_bank_details/:id",auth,bankdetailsController.deleteBankDetails);
router.get("/toggle_bank_status/:id",auth,bankdetailsController.toggleBankStatus);

// ----------------EMPLOYEE MANAGER---------------------------

router.get("/deparment-create", auth, departmentController.deparmentcreate);
router.post("/deparment-insert-data",auth,departmentController.deparmentInsertData);
router.get("/department-view", auth, departmentController.departmentView);
router.post("/department-data-table",auth,departmentController.departmentDataTable);
router.get("/department-edit/:id",auth,departmentController.departmentEditPage);
router.post("/department-update/:id",auth,departmentController.departmentUpdate);
router.post("/delete-department/:id",auth,departmentController.departmentDelete);
router.get("/employee-add", auth, employeeController.employeeAddPage);
router.post("/employee-insert", auth, employeeController.employeeInsertData);
router.get("/employee-edit/:id", auth, employeeController.employeeEditPage);
router.post("/employee-update/:id", auth, employeeController.employeeUpdate);
router.get("/employee-view", auth, employeeController.employeeViewPage);
router.post("/employee-data-table", auth, employeeController.employeeDataTable);
router.post("/asset-create-assign",auth,employeeController.createAndAssignAsset);
router.post("/employee-unassign-system/:employeeId",auth,employeeController.unassignSystem,);
router.get("/employee-assets/:employeeId",auth,employeeController.employeeAssetPage);

router.get("/employee-upload/:id", auth, employeeController.employeeUploadPage);
router.post("/employee-upload/:id",auth,employeeupload.single("document"),employeeController.uploadEmployeeDocument);
router.get("/getTodayAttendancePage",auth,attendanceController.getTodayAttendancePage);
router.get("/getTodayAttendance",auth,attendanceController.getTodayAttendance);
router.get("/get-all-attendance",auth,attendanceController.getAllAttendancePage);
router.get("/getAllAttendanceData",auth,attendanceController.getAllAttendanceData);
router.put("/updateAttendance/:id",auth,attendanceController.updateAttendance);  
router.post("/createAttendance",auth, attendanceController.createAttendance);

router.get("/generate-salary-ledger",auth,salaryLedgerController.generateSalaryLedgerPage);
router.post("/generate-Salary-Ledger",auth,salaryLedgerController.generateSalaryLedgerdata);
router.get("/salary-ledger-list",auth,salaryLedgerController.salaryLedgerListPage);
router.get("/getSalaryLedgerList",auth,salaryLedgerController.getSalaryLedgerList);
router.get("/view-salary/:id", auth, salaryLedgerController.viewSalaryLedger);
router.get("/salary-slip/:id", auth, salaryLedgerController.salarySlip);
router.get("/edit-salary-ledger/:id",auth,salaryLedgerController.editSalaryLedgerPage);
router.post("/edit-salary-ledger/:id",auth,salaryLedgerController.updateSalaryLedger);
router.get("/employee-leave-list",auth,salaryLedgerController.employeeLeaveListPage);
router.post("/leave/:leaveId/review", auth, salaryLedgerController.reviewLeave);
router.get("/salary/calculate", auth, salaryLedgerController.getSalaryPreview);
// Office Calendar: holidays + weekly offs (paid off-days used by salary)
router.get("/office-calendar", auth, officeCalendarController.page);
router.get("/office-calendar-data", auth, officeCalendarController.data);
router.post("/office-calendar/holiday", auth, officeCalendarController.saveHoliday);
router.post("/office-calendar/holiday/delete", auth, officeCalendarController.deleteHoliday);
router.post("/office-calendar/settings", auth, officeCalendarController.saveSettings);
// Employee letters: Offer / Relieving / Experience (auto-fill, sign + stamp, PDF, email)
router.get("/employee-letters", auth, employeeLetterController.listPage);
router.get("/employee-letter/new", auth, employeeLetterController.newPage);
router.post("/employee-letter/save", auth, employeeLetterController.save);
router.get("/employee-letter/:id", auth, employeeLetterController.previewPage);
router.get("/employee-letter/:id/edit", auth, employeeLetterController.editPage);
router.get("/employee-letter/:id/pdf", auth, employeeLetterController.pdf);
router.post("/employee-letter/:id/send", auth, employeeLetterController.send);
router.post("/employee-letter/:id/delete", auth, employeeLetterController.remove);

router.get("/add-task", auth, workLogController.getTaskForm);
router.get("/view-all-tasks", auth, workLogController.getAllTaskPage);
router.post("/save-task", auth, workLogController.saveTask);
router.get("/edit-task/:id", auth, workLogController.getTaskForm);
router.get("/employee-work-status",auth,employeeController.employeeWorkStatusPage);
router.get("/employee-work-status-data",auth,employeeController.getEmployeeWorkStatusTable);
router.get("/view-team-lead", auth, employeeController.viewTeamLeadPage);
router.post("/view-team-lead-data-table",auth,employeeController.viewTeamLeadDataTable);

router.get("/employee-work-status/:id",auth,employeeController.employeeWorkDetailPage);
router.get("/employee-work-status-detail-data/:id",auth,employeeController.getEmployeeWorkDetailTable);
router.get("/attendance-summary",auth,attendanceController.getAttendanceSummaryPage);
router.get("/attendance-summary-data",auth,attendanceController.getAttendanceSummaryData);
router.get("/view-allowance-page",auth,adminAllowanceController.viewAllowancePage);
router.post("/allowance/:allowanceId/review",auth,adminAllowanceController.reviewAllowance);
router.get("/edit-allowance/:allowanceId",auth,adminAllowanceController.editAllowancePage);

router.post( "/update-allowance-data/:allowanceId",auth,adminAllowanceController.updateAllowanceData);

// Employee Announcements & Push Notifications
router.get("/employee-announcements", auth, notificationAdminController.announcementsPage);
router.get("/employee-view-announcements", auth, notificationAdminController.viewAnnouncementsPage);
router.post("/employee-announcements-data-table", auth, notificationAdminController.announcementsDataTable);
router.post("/employee-send-announcement", auth, notificationAdminController.sendAnnouncementAction);

// router.post('/employee-work-log', auth, workLogController.submitWorkLog);
// router.put('/employee-work-log', auth, workLogController.updateWorkLog);

// router.get(
//   "/download-invoice-pdf/:id",
//   projectController.downloadPdf
// );

module.exports = router;
