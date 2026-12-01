// Pages that exist in the website code (dinoustech_website src/data/hirePages.js).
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

const SITE_PAGES = HIRE.map(([slug, title], i) => ({
    slug,
    title,
    type: 'hire',
    status: 'draft',
    headerCategory: 'Hire Developers',
    footerColumn: 'Hire Developers',
    order: (i + 1) * 10,
}));

const DEFAULT_MENUS = [
    { kind: 'header', name: 'Hire Developers', order: 10 },
    { kind: 'footer', name: 'Hire Developers', order: 10 },
];

module.exports = { SITE_PAGES, DEFAULT_MENUS };
