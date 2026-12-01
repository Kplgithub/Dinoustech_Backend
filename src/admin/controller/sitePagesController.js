const axios = require('axios');
const sitePageModel = require('../../models/sitePageModel');
const siteMenuModel = require('../../models/siteMenuModel');
const { SITE_PAGES, DEFAULT_MENUS } = require('../../data/sitePages');
const { submitUrls } = require('../../utils/indexNow');

const WEBSITE_URL = (process.env.WEBSITE_URL || 'https://www.dinoustech.com').replace(/\/+$/, '');

const clean = (v, max = 80) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

// Ask the website to refresh this page, the menus, sitemap and llms.txt now
// (otherwise it updates by itself within 5 minutes). Needs PAGE_REVALIDATE_KEY
// set to the same value on the backend and the website.
function refreshWebsite(slug) {
    const key = process.env.PAGE_REVALIDATE_KEY;
    if (!key) return;
    axios.post(`${WEBSITE_URL}/api/site-pages/revalidate`, { slug }, {
        timeout: 10000,
        headers: { 'x-revalidate-key': key },
    }).catch((err) => console.log('Website refresh failed:', err?.response?.status || err.message));
}

class sitePagesController {
    constructor() {
        return {
            site_pages_page: this.site_pages_page.bind(this),
            site_page_update: this.site_page_update.bind(this),
            site_page_status: this.site_page_status.bind(this),
            site_menu_add: this.site_menu_add.bind(this),
            site_menu_delete: this.site_menu_delete.bind(this),
        };
    }

    async seed() {
        await sitePageModel.bulkWrite(SITE_PAGES.map((p) => ({
            updateOne: { filter: { slug: p.slug }, update: { $setOnInsert: p }, upsert: true },
        })));
        // Default menus are added once; menus removed later in the admin stay removed.
        if (!(await siteMenuModel.estimatedDocumentCount())) {
            await siteMenuModel.insertMany(DEFAULT_MENUS);
        }
    }

    async site_pages_page(req, res) {
        try {
            res.locals.message = req.flash();
            await this.seed();
            const [pages, menus] = await Promise.all([
                sitePageModel.find({}).sort({ type: 1, order: 1, title: 1 }).lean(),
                siteMenuModel.find({}).sort({ order: 1, name: 1 }).lean(),
            ]);
            res.render('sitePages/viewSitePages', {
                sessiondata: req.session.data,
                pages,
                headerMenus: menus.filter((m) => m.kind === 'header'),
                footerMenus: menus.filter((m) => m.kind === 'footer'),
                websiteUrl: WEBSITE_URL,
                counts: {
                    total: pages.length,
                    published: pages.filter((p) => p.status === 'published').length,
                },
            });
        } catch (error) {
            console.log(error);
            req.flash('error', 'Something went wrong please try again');
            res.redirect('/showdashboard');
        }
    }

    // Menu placement and label for one page.
    async site_page_update(req, res) {
        try {
            const { id } = req.body;
            const order = Number.parseInt(req.body.order, 10);
            const page = await sitePageModel.findByIdAndUpdate(id, {
                $set: {
                    headerCategory: clean(req.body.headerCategory, 40),
                    footerColumn: clean(req.body.footerColumn, 40),
                    menuLabel: clean(req.body.menuLabel, 60),
                    ...(Number.isFinite(order) ? { order } : {}),
                },
            }, { new: true });
            if (!page) return res.status(404).json({ status: false, message: 'Page not found' });
            if (page.status === 'published') refreshWebsite(page.slug);
            res.json({ status: true, message: `${page.title} saved` });
        } catch (error) {
            console.log(error);
            res.status(500).json({ status: false, message: 'Something went wrong please try again' });
        }
    }

    // Publish or move back to Draft.
    async site_page_status(req, res) {
        try {
            const { id } = req.body;
            const publish = req.body.status === 'published';
            const page = await sitePageModel.findById(id);
            if (!page) return res.status(404).json({ status: false, message: 'Page not found' });
            page.status = publish ? 'published' : 'draft';
            if (publish && !page.publishedAt) page.publishedAt = new Date();
            await page.save();
            refreshWebsite(page.slug);
            if (publish) submitUrls([`${WEBSITE_URL}/${page.slug}`]);
            res.json({
                status: true,
                message: publish
                    ? `${page.title} is now live at ${WEBSITE_URL}/${page.slug}`
                    : `${page.title} is back to Draft and hidden from the website`,
            });
        } catch (error) {
            console.log(error);
            res.status(500).json({ status: false, message: 'Something went wrong please try again' });
        }
    }

    async site_menu_add(req, res) {
        try {
            const kind = req.body.kind === 'footer' ? 'footer' : 'header';
            const name = clean(req.body.name, 40);
            if (!name) {
                req.flash('error', 'Please enter a name');
                return res.redirect('/site-pages');
            }
            const order = Number.parseInt(req.body.order, 10);
            await siteMenuModel.updateOne(
                { kind, name },
                { $set: { kind, name, ...(Number.isFinite(order) ? { order } : {}) } },
                { upsert: true },
            );
            req.flash('success', `${kind === 'header' ? 'Header category' : 'Footer column'} "${name}" saved`);
            res.redirect('/site-pages');
        } catch (error) {
            console.log(error);
            req.flash('error', 'Something went wrong please try again');
            res.redirect('/site-pages');
        }
    }

    // Removing a category also takes its pages out of that menu (they stay published).
    async site_menu_delete(req, res) {
        try {
            const menu = await siteMenuModel.findByIdAndDelete(req.body.id);
            if (menu) {
                const field = menu.kind === 'header' ? 'headerCategory' : 'footerColumn';
                await sitePageModel.updateMany({ [field]: menu.name }, { $set: { [field]: '' } });
                refreshWebsite();
            }
            req.flash('success', menu ? `"${menu.name}" removed` : 'Already removed');
            res.redirect('/site-pages');
        } catch (error) {
            console.log(error);
            req.flash('error', 'Something went wrong please try again');
            res.redirect('/site-pages');
        }
    }
}

module.exports = new sitePagesController();
