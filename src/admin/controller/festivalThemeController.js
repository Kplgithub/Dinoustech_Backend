const festivalThemeModel = require('../../models/festivalThemeModel');

// Website that shows the themes; the preview button opens it with
// ?festival-preview=<key> so the look can be checked before going live.
const WEBSITE_URL = (process.env.WEBSITE_URL || 'https://www.dinoustech.com').replace(/\/+$/, '');

// Festivals the website has a look for. Added to the database (switched off)
// the first time the Festival Themes page opens; edits made in the admin are kept.
const FESTIVALS = [
  { key: 'diwali', name: 'Diwali', accentColor: '#f59e0b', greeting: 'Happy Diwali from Team Dinoustech! May your business shine brighter this festive season.' },
  { key: 'holi', name: 'Holi', accentColor: '#ec4899', greeting: 'Happy Holi from Team Dinoustech! Wishing you a colourful year of growth.' },
  { key: 'navratri', name: 'Navratri & Dussehra', accentColor: '#dc2626', greeting: 'Happy Navratri & Dussehra from Team Dinoustech!' },
  { key: 'ganesh-chaturthi', name: 'Ganesh Chaturthi', accentColor: '#f97316', greeting: 'Ganpati Bappa Morya! Happy Ganesh Chaturthi from Team Dinoustech.' },
  { key: 'independence-day', name: 'Independence Day', accentColor: '#ff9933', greeting: 'Happy Independence Day from Team Dinoustech!' },
  { key: 'republic-day', name: 'Republic Day', accentColor: '#ff9933', greeting: 'Happy Republic Day from Team Dinoustech!' },
  { key: 'eid', name: 'Eid', accentColor: '#059669', greeting: 'Eid Mubarak from Team Dinoustech!' },
  { key: 'christmas', name: 'Christmas', accentColor: '#dc2626', greeting: 'Merry Christmas from Team Dinoustech!' },
  { key: 'new-year', name: 'New Year', accentColor: '#8b5cf6', greeting: 'Happy New Year from Team Dinoustech! Here is to building great things together.' },
];

const INTENSITIES = ['low', 'medium', 'high'];

function toBool(value) {
  return value === true || value === 'true' || value === 'on';
}

class festivalThemeController {
  constructor() {
    return {
      viewFestivalThemes_page: this.viewFestivalThemes_page.bind(this),
      edit_festival_theme: this.edit_festival_theme.bind(this),
      edit_festival_theme_data: this.edit_festival_theme_data.bind(this),
      festival_theme_live_change: this.festival_theme_live_change.bind(this),
    };
  }

  async seedFestivals() {
    await festivalThemeModel.bulkWrite(
      FESTIVALS.map((festival) => ({
        updateOne: {
          filter: { key: festival.key },
          update: { $setOnInsert: festival },
          upsert: true,
        },
      }))
    );
  }

  async viewFestivalThemes_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      await this.seedFestivals();
      const order = FESTIVALS.map((festival) => festival.key);
      const themes = (await festivalThemeModel.find({}).lean())
        .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
      res.render("festivalThemes/viewFestivalThemes", {
        sessiondata: req.session.data,
        themes,
        websiteUrl: WEBSITE_URL,
      });
    } catch (error) {
      console.log(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/showdashboard");
    }
  }

  async edit_festival_theme(req, res, next) {
    try {
      res.locals.message = req.flash();
      const data = await festivalThemeModel.findById(req.query.Id).lean();
      if (!data) {
        req.flash("error", "Festival not found");
        return res.redirect("/festival-themes");
      }
      res.render("festivalThemes/editFestivalTheme", {
        sessiondata: req.session.data,
        data,
        websiteUrl: WEBSITE_URL,
      });
    } catch (error) {
      console.log(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/festival-themes");
    }
  }

  async edit_festival_theme_data(req, res, next) {
    try {
      const body = req.body;
      const accentColor = /^#[0-9a-fA-F]{6}$/.test(body.accentColor || '') ? body.accentColor : undefined;
      const update = {
        greeting: String(body.greeting || '').trim().slice(0, 200),
        showGreeting: toBool(body.showGreeting),
        logoEffect: toBool(body.logoEffect),
        lights: toBool(body.lights),
        particles: toBool(body.particles),
        fireworks: toBool(body.fireworks),
        intensity: INTENSITIES.includes(body.intensity) ? body.intensity : 'medium',
        ...(accentColor ? { accentColor } : {}),
      };
      const data = await festivalThemeModel.findByIdAndUpdate(req.query.Id, { $set: update }, { new: true });
      if (!data) {
        req.flash("error", "Festival not found");
        return res.redirect("/festival-themes");
      }
      req.flash("success", `${data.name} settings saved`);
      res.redirect(`/edit-festival-theme?Id=${data._id}`);
    } catch (error) {
      console.log(error);
      req.flash("error", "Something went wrong please try again");
      res.redirect("/festival-themes");
    }
  }

  // Only one festival can be live: switching one on switches the rest off.
  async festival_theme_live_change(req, res, next) {
    try {
      const { id } = req.body;
      const isLive = toBool(req.body.isLive);
      const data = await festivalThemeModel.findById(id);
      if (!data) {
        return res.status(404).json({ status: false, message: "Festival not found" });
      }
      if (isLive) {
        await festivalThemeModel.updateMany({ _id: { $ne: data._id } }, { $set: { isLive: false } });
      }
      data.isLive = isLive;
      await data.save();
      res.json({ status: true, message: isLive ? `${data.name} is now live on the website` : `${data.name} switched off` });
    } catch (error) {
      console.log(error);
      res.status(500).json({ status: false, message: "Something went wrong please try again" });
    }
  }
}
module.exports = new festivalThemeController();
