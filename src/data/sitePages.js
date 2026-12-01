// Pages that exist in the website code (dinoustech_website src/data/hirePages.js
// and src/data/landingPages.js).
// The Site Pages admin adds them here as Drafts the first time it opens; after
// that, status and menu placement are edited in the admin and kept.
// Keep this list in step with the website when new code-built pages are added.
const HIRE = [
    ['hire-dedicated-developers', 'Hire Dedicated Developers'],
    ['hire-mobile-app-developers', 'Hire Mobile App Developers'],
    ['hire-react-native-developers', 'Hire React Native Developers'],
    ['hire-flutter-developers', 'Hire Flutter Developers'],
    ['hire-android-developers', 'Hire Android Developers'],
    ['hire-full-stack-developers', 'Hire Full-stack Developers'],
    ['hire-backend-developers', 'Hire Backend Developers'],
    ['hire-nodejs-developers', 'Hire Node.js Developers'],
    ['hire-python-developers', 'Hire Python Developers'],
    ['hire-laravel-developers', 'Hire Laravel Developers'],
    ['hire-php-developers', 'Hire PHP Developers'],
    ['hire-java-developers', 'Hire Java Developers'],
    ['hire-dotnet-developers', 'Hire .NET Developers'],
    ['hire-golang-developers', 'Hire Golang Developers'],
    ['hire-api-developers', 'Hire API Developers'],
    ['hire-database-developers', 'Hire Database Developers'],
    ['hire-devops-engineers', 'Hire DevOps Engineers'],
    ['hire-aws-developers', 'Hire AWS Developers'],
    ['hire-azure-developers', 'Hire Azure Developers'],
    ['hire-server-administrators', 'Hire Server Administrators'],
];

// Other code-built pages: [slug, title, type, header category, footer column].
const LANDING = [
    ['offshore-software-development', 'Offshore Software Development', 'service', '', 'Services'],
    ['mvp-development-company', 'MVP Development', 'service', '', 'Services'],
    ['white-label-app-development', 'White-Label App Development', 'service', '', 'Services'],
    ['app-development-company-canada', 'App Development for Canada', 'service', '', ''],
    ['app-development-company-saudi-arabia', 'App Development for Saudi Arabia', 'service', '', ''],
    ['crm-development-company', 'CRM Development', 'service', '', 'Solutions'],
    ['erp-development-company', 'ERP Development', 'service', '', 'Solutions'],
    ['ui-ux-design-services', 'UI/UX Design', 'service', '', 'Services'],
    ['app-development-company-jaipur', 'App Development in Jaipur', 'service', '', ''],
    ['app-development-company-new-york', 'App Development for New York', 'service', '', ''],
    ['app-development-company-california', 'App Development for California', 'service', '', ''],
    ['app-development-company-texas', 'App Development for Texas', 'service', '', ''],
    ['app-development-company-florida', 'App Development for Florida', 'service', '', ''],
    ['app-development-company-qatar', 'App Development for Qatar', 'service', '', ''],
    ['app-development-company-oman', 'App Development for Oman', 'service', '', ''],
    ['ai-sales-agent-development', 'AI Sales Agent Development', 'service', '', ''],
    ['ai-customer-support-agent-development', 'AI Customer Support Agent', 'service', '', ''],
    ['ai-voice-agent-development', 'AI Voice Agent Development', 'service', '', ''],
    ['whatsapp-ai-agent-development', 'WhatsApp AI Agent Development', 'service', '', ''],
    ['ai-hr-recruitment-agent-development', 'AI HR & Recruitment Agent', 'service', '', ''],
    ['ai-finance-accounts-agent-development', 'AI Finance & Accounts Agent', 'service', '', ''],
    ['ai-document-processing-agent-development', 'AI Document Processing Agent', 'service', '', ''],
    ['ai-marketing-agent-development', 'AI Marketing Agent Development', 'service', '', ''],
    ['ai-agents-for-healthcare', 'AI Agents for Healthcare', 'service', '', ''],
    ['ai-agents-for-real-estate', 'AI Agents for Real Estate', 'service', '', ''],
    ['ai-agents-for-ecommerce', 'AI Agents for eCommerce', 'service', '', ''],
    ['ai-agents-for-education', 'AI Agents for Education', 'service', '', ''],
    ['ai-agents-for-logistics', 'AI Agents for Logistics', 'service', '', ''],
    ['ai-agents-for-salons-and-spas', 'AI Agents for Salons and Spas', 'service', '', ''],
    ['ai-agents-for-fintech', 'AI Agents for Fintech', 'service', '', ''],
];

const SITE_PAGES = [
    ...HIRE.map(([slug, title], i) => ({
        slug,
        title,
        type: 'hire',
        status: 'draft',
        headerCategory: 'Hire Developers',
        footerColumn: 'Hire Developers',
        order: (i + 1) * 10,
    })),
    ...LANDING.map(([slug, title, type, headerCategory, footerColumn], i) => ({
        slug,
        title,
        type,
        status: 'draft',
        headerCategory,
        footerColumn,
        order: 500 + (i + 1) * 10,
    })),
];

const DEFAULT_MENUS = [
    { kind: 'header', name: 'Hire Developers', order: 10 },
    // The website footer has fixed columns Company, Services, Solutions,
    // Technologies, Industries and Resources; a page placed in one of these
    // names is added to that column. Any other name becomes a new column.
    { kind: 'footer', name: 'Hire Developers', order: 10 },
    { kind: 'footer', name: 'Services', order: 20 },
    { kind: 'footer', name: 'Solutions', order: 30 },
    { kind: 'footer', name: 'Technologies', order: 40 },
    { kind: 'footer', name: 'Industries', order: 50 },
];

module.exports = { SITE_PAGES, DEFAULT_MENUS };
