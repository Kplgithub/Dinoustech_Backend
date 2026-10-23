//Required Packages
const express = require("express");
const router = express.Router();
const multer = require("multer");
const formController = require("../../admin/controller/formController");
const servicesDetailsController = require("../../admin/controller/servicesDetailsController");
const portfolioServices = require("../services/portfolioServices");
const portfolioCategoryServices = require("../services/portfolioCategoryServices");
const industriesController = require("../controller/industriesController");
const testimonialsController = require("../controller/testimonialsController");
const CareerController = require("../controller/CareerController");
const pageController = require("../controller/pageController");
const fs = require("fs");
const path = require("path");

// const storage = multer.diskStorage({
//   destination: function (req, file, cb) {
//     if (req.body.typename != undefined) {
//       if (!fs.existsSync(`public/${req.body.typename}`)) {
//         fs.mkdirSync(`public/${req.body.typename}`, { recursive: true });
//       }
//     }
//     console.log('multer-----------------', req.body.typename);
//     console.log('multer-----------------', req.body);
//     cb(null, `public/${req.body.typename}`);
//   },
//   filename: function (req, file, cb) {
//     let exe = file.originalname.split(".").pop();
//     let filename = `${Date.now()}.${exe}`;
//     cb(null, filename);
//   },
// });

// const upload = multer({
//   storage: storage,
//   // fileFilter: (req, file, cb) => {
//   // if (file.mimetype == "image/png") {
//   //   cb(null, true);
//   // } else {
//   //   cb(null, false);
//   //   return cb(new Error('Only .png format allowed!'));
//   // }
//   //   }
// });

// Configure multer storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = `uploads/career/`;

    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }

    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname),
    );
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function (req, file, cb) {
    const allowedTypes = /pdf|doc|docx/;
    const extname = allowedTypes.test(
      path.extname(file.originalname).toLowerCase(),
    );
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error("Only PDF, DOC, and DOCX files are allowed"));
    }
  },
});

let aadharupload = upload.fields([
  { name: "front", maxCount: 1 },
  { name: "back", maxCount: 1 },
]);
let idProofupload = upload.fields([
  { name: "front", maxCount: 1 },
  { name: "back", maxCount: 1 },
]);

/**
 *  @author
 *  @description user controller route
 */

// router.get("/", (req, res) => {
//   res.send("working");
// });

// *****************New Routes ********************
router.post("/add_form_data", formController.addformData);

router.post("/get_form_data", formController.getformData);

router.get("/services", servicesDetailsController.services);

router.get("/portfolio", portfolioServices.portfolio);

router.get(
  "/portfolio-categories",
  portfolioCategoryServices.getPortfolioCategories,
);

router.get("/industries", industriesController.industry);

router.get("/blogs", industriesController.blogs);

router.get("/blog/:name", industriesController.user_blogs);

router.get("/solution", industriesController.solution);

router.get("/testimonials", testimonialsController.testimonials);

router.post(
  "/add_career_data",
  upload.single("file"),
  CareerController.addCareerData,
);

// page routes
router.get("/", pageController.index);
router.get(
  "/android-app-development.html",
  pageController.androidAppDevelopment,
);
router.get(
  "/angular-js-development-services.html",
  pageController.angularJsDevelopmentServices,
);
router.get(
  "/astrology-app-development.html",
  pageController.astrologyAppDevelopment,
);
router.get("/banking.html", pageController.banking);
router.get("/blog.html", pageController.blog);
router.get(
  "/cakephp-development-services.html",
  pageController.cakephpDevelopmentServices,
);
router.get(
  "/car-rental-app-development.html",
  pageController.carRentalAppDevelopment,
);
router.get("/career.html", pageController.career);
router.get(
  "/codeignietor-development-services.html",
  pageController.codeignietorDevelopmentServices,
);
router.get("/company.html", pageController.company);
router.get("/contact-creator.html", pageController.contactCreator);
router.get("/contact-us.html", pageController.contactUs);
router.get(
  "/content-marketing-services.html",
  pageController.contentMarketingServices,
);
router.get(
  "/cryptocurrency-app-development.html",
  pageController.cryptocurrencyAppDevelopment,
);
router.get("/dating-app-development.html", pageController.datingAppDevelopment);
router.get(
  "/digital-marketing-services.html",
  pageController.digitalMarketingServices,
);
router.get(
  "/ecommerce-web-app-development.html",
  pageController.ecommerceWebAppDevelopment,
);
router.get(
  "/education-app-development.html",
  pageController.educationAppDevelopment,
);
router.get(
  "/fantasy-app-development-company.html",
  pageController.fantasyAppDevelopmentCompany,
);
router.get(
  "/fantasy-cricket-app-development-company.html",
  pageController.fantasyCricketAppDevelopmentCompany,
);
router.get(
  "/fantasy-game-development-services.html",
  pageController.fantasyGameDevelopmentServices,
);
router.get(
  "/fantasy-mobile-app-development-company-in-india.html",
  pageController.fantasyMobileAppDevelopmentCompanyInIndia,
);
router.get(
  "/fantasy-sports-app-development-company.html",
  pageController.fantasySportsAppDevelopmentCompany,
);
router.get(
  "/fintech-app-development.html",
  pageController.fintechAppDevelopment,
);
router.get(
  "/fitness-app-development.html",
  pageController.fitnessAppDevelopment,
);
router.get(
  "/flutter-app-development.html",
  pageController.flutterAppDevelopment,
);
router.get(
  "/food-delivery-app-development.html",
  pageController.foodDeliveryAppDevelopment,
);
router.get("/full-stack-development.html", pageController.fullStackDevelopment);
router.get("/garbage.html", pageController.garbage);
router.get("/gps-tracking.html", pageController.gpsTracking);
router.get(
  "/grocery-app-development.html",
  pageController.groceryAppDevelopment,
);
router.get(
  "/healthcare-app-development.html",
  pageController.healthcareAppDevelopment,
);
router.get(
  "/html5-development-services.html",
  pageController.html5DevelopmentServices,
);
router.get("/ios-app-development.html", pageController.iosAppDevelopment);
router.get("/it-consulting-services.html", pageController.itConsultingServices);
router.get(
  "/java-development-services.html",
  pageController.javaDevelopmentServices,
);
router.get(
  "/laravel-development-services.html",
  pageController.laravelDevelopmentServices,
);
router.get(
  "/logistic-transportation.html",
  pageController.logisticTransportation,
);
router.get(
  "/logistics-software-development-company.html",
  pageController.logisticsSoftwareDevelopmentCompany,
);
router.get(
  "/mlm-software-development.html",
  pageController.mlmSoftwareDevelopment,
);
router.get("/mobile-app-development.html", pageController.mobileAppDevelopment);
router.get(
  "/node-js-development-services.html",
  pageController.nodeJsDevelopmentServices,
);
router.get(
  "/php-development-services.html",
  pageController.phpDevelopmentServices,
);
router.get("/portfolio.html", pageController.portfolio);
router.get("/privacy-policy.html", pageController.privacyPolicy);
router.get(
  "/react-js-development-services.html",
  pageController.reactJsDevelopmentServices,
);
router.get(
  "/react-native-app-development.html",
  pageController.reactNativeAppDevelopment,
);
router.get(
  "/real-estate-app-development-services.html",
  pageController.realEstateAppDevelopmentServices,
);
router.get(
  "/saas-development-services.html",
  pageController.saasDevelopmentServices,
);
router.get("/seo-services.html", pageController.seoServices);
router.get("/server-management.html", pageController.serverManagement);
router.get("/server.html", pageController.server);
router.get("/sitemap.html", pageController.sitemap);
router.get("/smm-services.html", pageController.smmServices);
router.get("/smo-services.html", pageController.smoServices);
router.get(
  "/software-development-services.html",
  pageController.softwareDevelopmentServices,
);
router.get(
  "/software-maintenance-services.html",
  pageController.softwareMaintenanceServices,
);
router.get("/startups.html", pageController.startups);
router.get(
  "/taxi-booking-app-development.html",
  pageController.taxiBookingAppDevelopment,
);
router.get("/terms-conditions.html", pageController.termsConditions);
router.get("/thanks.html", pageController.thanks);
router.get(
  "/tour-and-travel-app-development.html",
  pageController.tourAndTravel,
);
router.get(
  "/travel-hospitality-app-development.html",
  pageController.travelHospitality,
);
router.get(
  "/video-streaming-app-development-company.html",
  pageController.videoStreaming,
);
router.get("/web-designer-services.html", pageController.webDesigner);
router.get("/website-development.html", pageController.websiteDevelopment);
router.get("/page-not-found", pageController.notFound);
router.get("*", pageController.notFound);

module.exports = router;
