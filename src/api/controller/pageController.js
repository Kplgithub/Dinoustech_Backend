const servicesDetailsController = require("../../admin/controller/servicesDetailsController");
const portfolioServices = require("../services/portfolioServices");
const industriesController = require("../controller/industriesController");
const testimonialsController = require("../controller/testimonialsController");
const Redis = require("../../utils/redis");
const blogs = require("../../models/blogModel");
const portfolioCategoryModel = require("../../models/portfolioCategoryModel");
const portfolioModel = require("../../models/portfolioModel.js");
const blogModel = require("../../models/blogModel");

class pageController {
  constructor() {
    return {
      renderWithHeader: this.renderWithHeader.bind(this),
      index: this.index.bind(this),
      androidAppDevelopment: this.androidAppDevelopment.bind(this),
      angularJsDevelopmentServices:
        this.angularJsDevelopmentServices.bind(this),
      astrologyAppDevelopment: this.astrologyAppDevelopment.bind(this),
      banking: this.banking.bind(this),
      blog: this.blog.bind(this),
      cakephpDevelopmentServices: this.cakephpDevelopmentServices.bind(this),
      carRentalAppDevelopment: this.carRentalAppDevelopment.bind(this),
      career: this.career.bind(this),
      codeignietorDevelopmentServices:
        this.codeignietorDevelopmentServices.bind(this),
      company: this.company.bind(this),
      contactCreator: this.contactCreator.bind(this),
      contactUs: this.contactUs.bind(this),
      contentMarketingServices: this.contentMarketingServices.bind(this),
      cryptocurrencyAppDevelopment:
        this.cryptocurrencyAppDevelopment.bind(this),
      datingAppDevelopment: this.datingAppDevelopment.bind(this),
      digitalMarketingServices: this.digitalMarketingServices.bind(this),
      ecommerceWebAppDevelopment: this.ecommerceWebAppDevelopment.bind(this),
      educationAppDevelopment: this.educationAppDevelopment.bind(this),
      fantasyAppDevelopmentCompany:
        this.fantasyAppDevelopmentCompany.bind(this),
      fantasyCricketAppDevelopmentCompany:
        this.fantasyCricketAppDevelopmentCompany.bind(this),
      fantasyGameDevelopmentServices:
        this.fantasyGameDevelopmentServices.bind(this),
      fantasyMobileAppDevelopmentCompanyInIndia:
        this.fantasyMobileAppDevelopmentCompanyInIndia.bind(this),
      fantasySportsAppDevelopmentCompany:
        this.fantasySportsAppDevelopmentCompany.bind(this),
      fintechAppDevelopment: this.fintechAppDevelopment.bind(this),
      fitnessAppDevelopment: this.fitnessAppDevelopment.bind(this),
      flutterAppDevelopment: this.flutterAppDevelopment.bind(this),
      foodDeliveryAppDevelopment: this.foodDeliveryAppDevelopment.bind(this),
      fullStackDevelopment: this.fullStackDevelopment.bind(this),
      garbage: this.garbage.bind(this),
      gpsTracking: this.gpsTracking.bind(this),
      groceryAppDevelopment: this.groceryAppDevelopment.bind(this),
      healthcareAppDevelopment: this.healthcareAppDevelopment.bind(this),
      html5DevelopmentServices: this.html5DevelopmentServices.bind(this),
      iosAppDevelopment: this.iosAppDevelopment.bind(this),
      itConsultingServices: this.itConsultingServices.bind(this),
      javaDevelopmentServices: this.javaDevelopmentServices.bind(this),
      laravelDevelopmentServices: this.laravelDevelopmentServices.bind(this),
      logisticTransportation: this.logisticTransportation.bind(this),
      logisticsSoftwareDevelopmentCompany:
        this.logisticsSoftwareDevelopmentCompany.bind(this),
      mlmSoftwareDevelopment: this.mlmSoftwareDevelopment.bind(this),
      mobileAppDevelopment: this.mobileAppDevelopment.bind(this),
      nodeJsDevelopmentServices: this.nodeJsDevelopmentServices.bind(this),
      phpDevelopmentServices: this.phpDevelopmentServices.bind(this),
      portfolio: this.portfolio.bind(this),
      privacyPolicy: this.privacyPolicy.bind(this),
      reactJsDevelopmentServices: this.reactJsDevelopmentServices.bind(this),
      reactNativeAppDevelopment: this.reactNativeAppDevelopment.bind(this),
      realEstateAppDevelopmentServices:
        this.realEstateAppDevelopmentServices.bind(this),
      saasDevelopmentServices: this.saasDevelopmentServices.bind(this),
      seoServices: this.seoServices.bind(this),
      serverManagement: this.serverManagement.bind(this),
      server: this.server.bind(this),
      sitemap: this.sitemap.bind(this),
      smmServices: this.smmServices.bind(this),
      smoServices: this.smoServices.bind(this),
      softwareDevelopmentServices: this.softwareDevelopmentServices.bind(this),
      softwareMaintenanceServices: this.softwareMaintenanceServices.bind(this),
      startups: this.startups.bind(this),
      taxiBookingAppDevelopment: this.taxiBookingAppDevelopment.bind(this),
      termsConditions: this.termsConditions.bind(this),
      thanks: this.thanks.bind(this),
      tourAndTravel: this.tourAndTravel.bind(this),
      travelHospitality: this.travelHospitality.bind(this),
      videoStreaming: this.videoStreaming.bind(this),
      webDesigner: this.webDesigner.bind(this),
      websiteDevelopment: this.websiteDevelopment.bind(this),
      notFound: this.notFound.bind(this),
      headerContent: this.headerContent.bind(this),
    };
  }

  async headerContent(page) {
    try {
      function getPageData(page, services, industry, solution) {
        let pageData = null;
        if (page) {
          let found = services.data.find((service) =>
            service.path.includes(page),
          );
          if (found) {
            return { pageData: found, check: true };
          }
          for (let service of services.data) {
            let subFound = service.subService.find((sub) =>
              sub.path.includes(page),
            );
            if (subFound) {
              return { pageData: subFound, check: true };
            }
          }
          pageData = solution.data.find((sol) => sol.link.includes(page));
          if (pageData) {
            return { pageData, check: true };
          }
          pageData = industry.data.find((ind) => ind.link.includes(page));
          if (pageData) {
            return { pageData, check: true };
          }
        }
        return { pageData: null, check: false };
      }
      let pageData = null;
      const cacheKey = "headerContentData";
      const cachedData = await Redis.getkeydata(cacheKey);
      if (cachedData) {
        let { services, portfolio, industry, testimonials, solution, blogs } =
          cachedData;
        const result = getPageData(page, services, industry, solution);
        pageData = result.pageData;
        return {
          services,
          portfolio,
          industry,
          testimonials,
          solution,
          blogs,
          pageData,
        };
      }
      const services = await servicesDetailsController.services();
      const portfolio = await portfolioServices.portfolio();
      const industry = await industriesController.industry();
      const testimonials = await testimonialsController.testimonials();
      const solution = await industriesController.solution();
      const blogs = await industriesController.blogs();
      const data = {
        services,
        portfolio,
        industry,
        testimonials,
        solution,
        blogs,
      };

      const result = getPageData(page, services, industry, solution);
      pageData = result.pageData;
      await Redis.setkeydata(cacheKey, data, 60 * 60 * 4);

      return {
        services,
        portfolio,
        industry,
        testimonials,
        solution,
        blogs,
        pageData,
      };
    } catch (error) {
      console.log("error in headerContent", error);
      return {
        services: [],
        portfolio: [],
        industry: [],
        testimonials: [],
        solution: [],
        blogs: [],
      };
    }
  }

  async renderWithHeader(req, res, viewName) {
    try {
      let page = req.path.split("/")[1];
      const {
        services,
        portfolio,
        industry,
        testimonials,
        solution,
        blogs,
        pageData,
      } = await this.headerContent(page);

      if (pageData && blogs?.data.length > 0) {
        pageData.blogs = blogs.data;
      }

      res.render(viewName, {
        services,
        portfolio,
        industry,
        testimonials,
        solution,
        blogs,
        pageData,
      });
    } catch (error) {
      console.log(`Error in ${viewName}`, error);
      res.status(500).send("Internal Server Error");
    }
  }

  async index(req, res) {
    await this.renderWithHeader(req, res, "index");
  }

  async androidAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "android-app-development");
  }

  async angularJsDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "angular-js-development-services");
  }

  async astrologyAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "astrology-app-development");
  }

  async banking(req, res) {
    await this.renderWithHeader(req, res, "banking");
  }

  async blog(req, res) {
    const { services, portfolio, industry, testimonials, solution } =
      await this.headerContent();
    try {
      const page = parseInt(req?.query.page) || 1;
      const limit = parseInt(req?.query.limit) || 20;
      const skip = (page - 1) * limit;

      const keyname = `blogs_page_${page}_limit_${limit}`;
      let data = await Redis.getkeydata(keyname);

      if (!data) {
        // Get total count separately to calculate pages (only published)
        const totalCount = await blogs.countDocuments({ status: "checked" });
        let systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        let todayLocal = new Date().toLocaleString("en-GB", {
          timeZone: systemTimeZone,
        });
        let [day, month, year] = todayLocal.split(",")[0].split("/");
        let todayStr = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
        // Fetch paginated blogs (only published)
        const blogData = await blogs
          .find(
            {
              status: "checked",
              date: { $lte: todayStr },
            },
            {
              additionalData: 0,
              meta: 0,
            },
          )
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit);

        data = {
          blogs: blogData,
          total: totalCount,
          currentPage: page,
          totalPages: Math.ceil(totalCount / limit),
        };

        if (blogData.length > 0) {
          await Redis.setkeydata(keyname, data, 60 * 60 * 4); // cache for 4 hours
        }
      }
      res.render("blog", {
        data,
        services,
        portfolio,
        industry,
        testimonials,
        solution,
      });
    } catch (error) {
      res.redirect("/");
    }
  }

  async cakephpDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "cakephp-development-services");
  }

  async carRentalAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "car-rental-app-development");
  }

  async career(req, res) {
    await this.renderWithHeader(req, res, "career");
  }

  async codeignietorDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "codeignietor-development-services");
  }

  async company(req, res) {
    await this.renderWithHeader(req, res, "company");
  }

  async contactCreator(req, res) {
    await this.renderWithHeader(req, res, "contact-creator");
  }

  async contactUs(req, res) {
    await this.renderWithHeader(req, res, "contact-us");
  }

  async contentMarketingServices(req, res) {
    await this.renderWithHeader(req, res, "content-marketing-services");
  }

  async cryptocurrencyAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "cryptocurrency-app-development");
  }

  async datingAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "dating-app-development");
  }

  async digitalMarketingServices(req, res) {
    await this.renderWithHeader(req, res, "digital-marketing-services");
  }

  async ecommerceWebAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "ecommerce-web-app-development");
  }

  async educationAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "education-app-development");
  }

  async fantasyAppDevelopmentCompany(req, res) {
    await this.renderWithHeader(req, res, "fantasy-app-development-company");
  }

  async fantasyCricketAppDevelopmentCompany(req, res) {
    await this.renderWithHeader(
      req,
      res,
      "fantasy-cricket-app-development-company",
    );
  }

  async fantasyGameDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "fantasy-game-development-services");
  }

  async fantasyMobileAppDevelopmentCompanyInIndia(req, res) {
    await this.renderWithHeader(
      req,
      res,
      "fantasy-mobile-app-development-company-in-india",
    );
  }

  async fantasySportsAppDevelopmentCompany(req, res) {
    await this.renderWithHeader(
      req,
      res,
      "fantasy-sports-app-development-company",
    );
  }

  async fintechAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "fintech-app-development");
  }

  async fitnessAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "fitness-app-development");
  }

  async flutterAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "flutter-app-development");
  }

  async foodDeliveryAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "food-delivery-app-development");
  }

  async fullStackDevelopment(req, res) {
    await this.renderWithHeader(req, res, "full-stack-development");
  }

  async garbage(req, res) {
    await this.renderWithHeader(req, res, "garbage");
  }

  async gpsTracking(req, res) {
    await this.renderWithHeader(req, res, "gps-tracking");
  }

  async groceryAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "grocery-app-development");
  }

  async healthcareAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "healthcare-app-development");
  }

  async html5DevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "html5-development-services");
  }

  async iosAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "ios-app-development");
  }

  async itConsultingServices(req, res) {
    await this.renderWithHeader(req, res, "it-consulting-services");
  }

  async javaDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "java-development-services");
  }

  async laravelDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "laravel-development-services");
  }

  async logisticTransportation(req, res) {
    await this.renderWithHeader(req, res, "logistic-transportation");
  }

  async logisticsSoftwareDevelopmentCompany(req, res) {
    await this.renderWithHeader(
      req,
      res,
      "logistics-software-development-company",
    );
  }

  async mobileAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "mobile-app-development");
  }

  async mlmSoftwareDevelopment(req, res) {
    await this.renderWithHeader(req, res, "mlm-software-development");
  }

  async nodeJsDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "node-js-development-services");
  }

  async phpDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "php-development-services");
  }

  // async portfolio(req, res) {
  // const categoryData = await portfolio.find().sort({ createdAt: -1 });
  // const pageData = { category: categoryData };
  // console.log("pageData", pageData);
  //     await this.renderWithHeader(req, res, 'portfolio');
  // }

  async portfolio(req, res) {
    const { services, portfolio, industry, testimonials, solution } =
      await this.headerContent();
    try {
      const categoryData = await portfolioCategoryModel
        .find()
        .sort({ createdAt: -1 });
      const portfolioData = await portfolioModel.find().sort({ createdAt: -1 });
      const blogData = await blogModel.find().sort({ createdAt: -1 }).limit(3);
      let data = {
        category: categoryData,
        portfolio: portfolioData,
        blogData: blogData,
      };
      res.render("portfolio", {
        data,
        services,
        portfolio,
        industry,
        testimonials,
        solution,
      });
    } catch (error) {
      console.log("error in portfolio", error);
      res.redirect("/");
    }
  }

  async privacyPolicy(req, res) {
    await this.renderWithHeader(req, res, "privacy-policy");
  }

  async reactJsDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "react-js-development-services");
  }

  async reactNativeAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "react-native-app-development");
  }

  async realEstateAppDevelopmentServices(req, res) {
    await this.renderWithHeader(
      req,
      res,
      "real-estate-app-development-services",
    );
  }

  async saasDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "saas-development-services");
  }

  async seoServices(req, res) {
    await this.renderWithHeader(req, res, "seo-services");
  }

  async serverManagement(req, res) {
    await this.renderWithHeader(req, res, "server-management");
  }

  async server(req, res) {
    await this.renderWithHeader(req, res, "server");
  }

  async sitemap(req, res) {
    await this.renderWithHeader(req, res, "sitemap");
  }

  async smmServices(req, res) {
    await this.renderWithHeader(req, res, "smm-services");
  }

  async smoServices(req, res) {
    await this.renderWithHeader(req, res, "smo-services");
  }

  async softwareDevelopmentServices(req, res) {
    await this.renderWithHeader(req, res, "software-development-services");
  }

  async softwareMaintenanceServices(req, res) {
    await this.renderWithHeader(req, res, "software-maintenance-services");
  }

  async startups(req, res) {
    await this.renderWithHeader(req, res, "startups");
  }

  async taxiBookingAppDevelopment(req, res) {
    await this.renderWithHeader(req, res, "taxi-booking-app-development");
  }

  async termsConditions(req, res) {
    await this.renderWithHeader(req, res, "terms-conditions");
  }

  async thanks(req, res) {
    await this.renderWithHeader(req, res, "thanks");
  }

  async tourAndTravel(req, res) {
    await this.renderWithHeader(req, res, "tour-and-travel-app-development");
  }

  async travelHospitality(req, res) {
    await this.renderWithHeader(req, res, "travel-hospitality-app-development");
  }

  async videoStreaming(req, res) {
    await this.renderWithHeader(
      req,
      res,
      "video-streaming-app-development-company",
    );
  }

  async webDesigner(req, res) {
    await this.renderWithHeader(req, res, "web-designer-services");
  }

  async websiteDevelopment(req, res) {
    await this.renderWithHeader(req, res, "website-development");
  }

  async notFound(req, res) {
    await this.renderWithHeader(req, res, "notFound");
  }
}

module.exports = new pageController();
