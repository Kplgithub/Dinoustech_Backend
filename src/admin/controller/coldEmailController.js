const mongoose = require('mongoose');
const coldEmailModel = require('../../models/coldEmailModel');
const crypto = require('crypto');
const { pickColdEmailFields } = require('../../utils/coldEmailFields');
const gmailSync = require('../../utils/gmailColdSync');
const gmailSyncModel = require('../../models/gmailSyncModel');

// Emails already sent on 2026-11-02 (before this page existed). Added only
// when the collection is empty, so deleting a row later does not bring it back.
const FIRST_BATCH = require('./coldEmailFirstBatch');
const FIRST_RECORDS = FIRST_BATCH.map((row) => ({
  ...row,
  batch: '1',
  status: 'Sent',
  step: 'E1',
  sentOn: new Date('2026-11-02'),
  lastTouch: new Date('2026-11-02'),
  nextAction: 'Follow-up 1 (if no reply)',
  nextFollowUp: new Date('2026-11-05'),
  source: 'seed',
}));

// Statuses where we are still waiting on the lead, so a follow-up date matters
const OPEN_STATUSES = ['Sent', 'Follow-up 1', 'Follow-up 2', 'Follow-up 3'];

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

class coldEmailController {
  constructor() {
    return {
      viewColdEmails_page: this.viewColdEmails_page.bind(this),
      add_cold_email: this.add_cold_email.bind(this),
      edit_cold_email: this.edit_cold_email.bind(this),
      save_cold_email_data: this.save_cold_email_data.bind(this),
      delete_cold_email: this.delete_cold_email.bind(this),
      gmail_connect: this.gmail_connect.bind(this),
      gmail_oauth_callback: this.gmail_oauth_callback.bind(this),
      gmail_sync_now: this.gmail_sync_now.bind(this),
    };
  }

  async seedFirstRecords() {
    if (await coldEmailModel.estimatedDocumentCount() === 0) {
      await coldEmailModel.bulkWrite(
        FIRST_RECORDS.map((row) => ({
          updateOne: { filter: { email: row.email }, update: { $setOnInsert: row }, upsert: true },
        }))
      );
      return;
    }
    // Rows added before the email text was stored: fill subject/text/link once
    // (only where the text is still empty, so admin edits are kept).
    await coldEmailModel.bulkWrite(
      FIRST_BATCH.map((row) => ({
        updateOne: {
          filter: { email: row.email, $or: [{ emailBody: '' }, { emailBody: { $exists: false } }] },
          update: { $set: { subject: row.subject, emailBody: row.emailBody, gmailLink: row.gmailLink } },
        },
      }))
    );
  }

  async viewColdEmails_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      await this.seedFirstRecords();

      const status = coldEmailModel.STATUSES.includes(req.query.status) ? req.query.status : '';
      const due = req.query.due === '1';
      const search = String(req.query.search || '').trim().slice(0, 100);

      const today = startOfToday();
      const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

      const filter = {};
      if (status) filter.status = status;
      if (due) {
        filter.status = status && OPEN_STATUSES.includes(status) ? status : { $in: OPEN_STATUSES };
        filter.nextFollowUp = { $ne: null, $lt: tomorrow };
      }
      if (search) {
        const re = new RegExp(escapeRegex(search), 'i');
        filter.$or = [{ company: re }, { contactName: re }, { email: re }, { subject: re }, { notes: re }];
      }

      const [records, counts, dueCount] = await Promise.all([
        coldEmailModel.find(filter).sort({ sentOn: -1, createdAt: -1 }).lean(),
        coldEmailModel.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        coldEmailModel.countDocuments({ status: { $in: OPEN_STATUSES }, nextFollowUp: { $ne: null, $lt: tomorrow } }),
      ]);

      const byStatus = {};
      counts.forEach((row) => { byStatus[row._id] = row.count; });
      const total = counts.reduce((sum, row) => sum + row.count, 0);
      const stats = {
        total,
        waiting: OPEN_STATUSES.reduce((sum, s) => sum + (byStatus[s] || 0), 0),
        replied: byStatus['Replied'] || 0,
        meetings: byStatus['Meeting Booked'] || 0,
        due: dueCount,
      };

      res.render('coldEmail/viewColdEmails', {
        sessiondata: req.session.data,
        records,
        stats,
        byStatus,
        statuses: coldEmailModel.STATUSES,
        openStatuses: OPEN_STATUSES,
        gmail: {
          configured: gmailSync.isConfigured(),
          mailbox: gmailSync.MAILBOX,
          state: await gmailSyncModel.findOne({ key: 'gmail' }).select('-refreshToken').lean(),
        },
        filters: { status, due, search },
        today,
        tomorrow,
      });
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/showdashboard');
    }
  }

  // Gmail sync: the super admin signs in with Google once (read-only access);
  // after that api.js syncs sent emails and replies every hour.
  async gmail_connect(req, res, next) {
    if (!gmailSync.isConfigured()) {
      req.flash('error', 'Add GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET to the server first');
      return res.redirect('/cold-email-manager');
    }
    req.session.gmailState = crypto.randomBytes(16).toString('hex');
    res.redirect(gmailSync.authUrl(req.session.gmailState));
  }

  async gmail_oauth_callback(req, res, next) {
    try {
      const expected = req.session.gmailState;
      delete req.session.gmailState;
      if (req.query.error) throw new Error(`Google said: ${req.query.error}`);
      if (!expected || req.query.state !== expected || !req.query.code) throw new Error('Login expired, please click Connect Gmail again');
      const email = await gmailSync.connect(String(req.query.code));
      // First (full) sync runs in the background; the page shows its result
      gmailSync.sync({ full: true }).catch((err) => console.log(err));
      req.flash('success', `Gmail connected (${email}). Importing all sent emails, refresh in a few minutes.`);
    } catch (error) {
      const detail = error.response && error.response.data ? JSON.stringify(error.response.data).slice(0, 200) : error.message;
      req.flash('error', `Gmail connect failed: ${detail}`);
    }
    res.redirect('/cold-email-manager');
  }

  async gmail_sync_now(req, res, next) {
    // The first import reads hundreds of threads, so run it in the background
    // and let the page show the result (last sync / last error) on refresh.
    gmailSync.sync({ full: req.body && req.body.full === '1' }).catch((err) => console.log(err));
    req.flash('success', 'Gmail sync started. Refresh this page in a minute or two to see the result.');
    res.redirect('/cold-email-manager');
  }

  async add_cold_email(req, res, next) {
    res.locals.message = req.flash();
    res.render('coldEmail/editColdEmail', {
      sessiondata: req.session.data,
      data: { status: 'Sent', sentOn: new Date(), lastTouch: new Date() },
      statuses: coldEmailModel.STATUSES,
    });
  }

  async edit_cold_email(req, res, next) {
    try {
      res.locals.message = req.flash();
      const data = mongoose.isValidObjectId(req.query.Id)
        ? await coldEmailModel.findById(req.query.Id).lean()
        : null;
      if (!data) {
        req.flash('error', 'Record not found');
        return res.redirect('/cold-email-manager');
      }
      res.render('coldEmail/editColdEmail', {
        sessiondata: req.session.data,
        data,
        statuses: coldEmailModel.STATUSES,
      });
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/cold-email-manager');
    }
  }

  // Create (no Id) or update (Id in query) from the admin form
  async save_cold_email_data(req, res, next) {
    const id = req.query.Id;
    const back = id ? `/edit-cold-email?Id=${encodeURIComponent(id)}` : '/add-cold-email';
    try {
      const { fields, errors } = pickColdEmailFields(req.body);
      if (!fields.company) errors.push('Company is required');
      if (!fields.email) errors.push('Email is required');
      if (errors.length) {
        req.flash('error', errors.join(', '));
        return res.redirect(back);
      }
      fields.source = 'admin';

      let data;
      if (id) {
        if (!mongoose.isValidObjectId(id)) {
          req.flash('error', 'Record not found');
          return res.redirect('/cold-email-manager');
        }
        data = await coldEmailModel.findByIdAndUpdate(id, { $set: fields }, { new: true, runValidators: true });
        if (!data) {
          req.flash('error', 'Record not found');
          return res.redirect('/cold-email-manager');
        }
      } else {
        data = await coldEmailModel.create(fields);
      }
      req.flash('success', `${data.company} saved`);
      res.redirect('/cold-email-manager');
    } catch (error) {
      console.log(error);
      req.flash('error', error && error.code === 11000
        ? 'This email is already in the list'
        : 'Something went wrong please try again');
      res.redirect(back);
    }
  }

  async delete_cold_email(req, res, next) {
    try {
      const id = req.body.id;
      const data = mongoose.isValidObjectId(id) ? await coldEmailModel.findByIdAndDelete(id) : null;
      if (!data) {
        return res.status(404).json({ status: false, message: 'Record not found' });
      }
      res.json({ status: true, message: `${data.company} deleted` });
    } catch (error) {
      console.log(error);
      res.status(500).json({ status: false, message: 'Something went wrong please try again' });
    }
  }
}
module.exports = new coldEmailController();
