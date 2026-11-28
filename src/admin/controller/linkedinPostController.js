const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const linkedinPostModel = require('../../models/linkedinPostModel');
const linkedin = require('../../utils/linkedin');

// Approve-then-post: Save keeps the post as a Draft and opens its preview.
// It goes to LinkedIn only when the super admin presses "Approve and post"
// on the preview page. Nothing posts on save or on a timer.
const PUBLIC_DIR = path.join(__dirname, '../../../public');
const EDITABLE = ['Draft', 'Failed'];
const MAX_IMAGES = 9;

function validId(id) {
  return mongoose.isValidObjectId(id) ? id : null;
}

function removeFiles(media) {
  (media || []).forEach((m) => {
    const full = path.resolve(PUBLIC_DIR, m.path);
    if (full.startsWith(PUBLIC_DIR + path.sep)) fs.unlink(full, () => {});
  });
}

class linkedinPostController {
  constructor() {
    return {
      viewLinkedinPosts_page: this.viewLinkedinPosts_page.bind(this),
      add_linkedin_post: this.add_linkedin_post.bind(this),
      edit_linkedin_post: this.edit_linkedin_post.bind(this),
      save_linkedin_post_data: this.save_linkedin_post_data.bind(this),
      preview_linkedin_post: this.preview_linkedin_post.bind(this),
      approve_linkedin_post: this.approve_linkedin_post.bind(this),
      delete_linkedin_post: this.delete_linkedin_post.bind(this),
      linkedin_connect: this.linkedin_connect.bind(this),
      linkedin_oauth_callback: this.linkedin_oauth_callback.bind(this),
    };
  }

  async viewLinkedinPosts_page(req, res, next) {
    try {
      res.locals.message = req.flash();
      const status = linkedinPostModel.STATUSES.includes(req.query.status) ? req.query.status : '';
      const posts = await linkedinPostModel.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(300).lean();
      const counts = {};
      (await linkedinPostModel.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]))
        .forEach((row) => { counts[row._id] = row.n; });
      res.render('linkedinPosts/viewLinkedinPosts', {
        sessiondata: req.session.data,
        posts,
        counts,
        status,
        statuses: linkedinPostModel.STATUSES,
        linkedin: await linkedin.status(),
        postUrl: linkedin.postUrl,
      });
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/showdashboard');
    }
  }

  async add_linkedin_post(req, res, next) {
    res.locals.message = req.flash();
    res.render('linkedinPosts/editLinkedinPost', {
      sessiondata: req.session.data,
      data: { status: 'Draft', media: [] },
      maxText: linkedin.MAX_TEXT,
      maxImages: MAX_IMAGES,
    });
  }

  async edit_linkedin_post(req, res, next) {
    try {
      res.locals.message = req.flash();
      const data = validId(req.query.Id) ? await linkedinPostModel.findById(req.query.Id).lean() : null;
      if (!data) {
        req.flash('error', 'Post not found');
        return res.redirect('/linkedin-posts');
      }
      if (!EDITABLE.includes(data.status)) {
        req.flash('error', `This post is ${data.status} and can no longer be edited`);
        return res.redirect(`/preview-linkedin-post?Id=${data._id}`);
      }
      res.render('linkedinPosts/editLinkedinPost', {
        sessiondata: req.session.data,
        data,
        maxText: linkedin.MAX_TEXT,
        maxImages: MAX_IMAGES,
      });
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/linkedin-posts');
    }
  }

  // Saves a Draft only. Never posts.
  async save_linkedin_post_data(req, res, next) {
    const uploaded = (req.files || []).map((file) => ({
      path: `linkedin-posts/${file.filename}`,
      type: file.mimetype === 'application/pdf' ? 'document' : 'image',
      originalName: String(file.originalname || '').slice(0, 200),
    }));
    try {
      const body = req.body;
      const back = body.id ? `/edit-linkedin-post?Id=${body.id}` : '/add-linkedin-post';
      if (req.fileValidationError) {
        removeFiles(uploaded);
        req.flash('error', req.fileValidationError);
        return res.redirect(back);
      }
      const text = String(body.text || '').replace(/\r\n/g, '\n').trim();
      if (!text) {
        removeFiles(uploaded);
        req.flash('error', 'Post text is required');
        return res.redirect(back);
      }
      if (text.length > linkedin.MAX_TEXT) {
        removeFiles(uploaded);
        req.flash('error', `Post text is ${text.length} characters, LinkedIn allows ${linkedin.MAX_TEXT}`);
        return res.redirect(back);
      }

      let post = null;
      if (body.id) {
        post = validId(body.id) ? await linkedinPostModel.findById(body.id) : null;
        if (!post) {
          removeFiles(uploaded);
          req.flash('error', 'Post not found');
          return res.redirect('/linkedin-posts');
        }
        if (!EDITABLE.includes(post.status)) {
          removeFiles(uploaded);
          req.flash('error', `This post is ${post.status} and can no longer be edited`);
          return res.redirect(`/preview-linkedin-post?Id=${post._id}`);
        }
      } else {
        post = new linkedinPostModel();
      }

      // Media: keep the old files unless new ones are uploaded or "remove" is ticked
      let media = post.media ? post.media.map((m) => m.toObject ? m.toObject() : m) : [];
      if (uploaded.length || body.removeMedia === 'on') {
        removeFiles(media);
        media = uploaded;
      }
      const docs = media.filter((m) => m.type === 'document');
      if (docs.length > 1 || (docs.length && media.length > 1)) {
        removeFiles(uploaded);
        req.flash('error', 'Use either images (up to 9) or one PDF carousel, not both');
        return res.redirect(back);
      }
      if (media.length > MAX_IMAGES) {
        removeFiles(uploaded);
        req.flash('error', `LinkedIn allows up to ${MAX_IMAGES} images in one post here`);
        return res.redirect(back);
      }

      post.title = String(body.title || '').trim().slice(0, 200);
      post.text = text;
      post.altText = String(body.altText || '').trim().slice(0, 1000);
      // The form's date/time box is in IST
      const planned = String(body.plannedFor || '').trim();
      post.plannedFor = planned ? new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(planned) ? `${planned}:00+05:30` : planned) : null;
      if (post.plannedFor && Number.isNaN(post.plannedFor.getTime())) post.plannedFor = null;
      post.media = media;
      post.status = 'Draft';
      post.approvedBy = '';
      post.approvedAt = null;
      await post.save();

      req.flash('success', 'Saved as draft. Check the preview, then press "Approve and post" when it is ready.');
      res.redirect(`/preview-linkedin-post?Id=${post._id}`);
    } catch (error) {
      console.log(error);
      removeFiles(uploaded);
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/linkedin-posts');
    }
  }

  async preview_linkedin_post(req, res, next) {
    try {
      res.locals.message = req.flash();
      const data = validId(req.query.Id) ? await linkedinPostModel.findById(req.query.Id).lean() : null;
      if (!data) {
        req.flash('error', 'Post not found');
        return res.redirect('/linkedin-posts');
      }
      res.render('linkedinPosts/previewLinkedinPost', {
        sessiondata: req.session.data,
        data,
        linkedin: await linkedin.status(),
        postUrl: linkedin.postUrl,
        editable: EDITABLE.includes(data.status),
      });
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/linkedin-posts');
    }
  }

  // The only place a post goes to LinkedIn. The status is flipped to Posting
  // in one step, so a double click cannot post twice.
  async approve_linkedin_post(req, res, next) {
    const id = validId(req.body.id);
    if (!id || req.body.confirm !== 'yes') {
      req.flash('error', 'Please tick the confirm box before posting');
      return res.redirect(id ? `/preview-linkedin-post?Id=${id}` : '/linkedin-posts');
    }
    let status;
    try {
      status = await linkedin.status();
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
      return res.redirect(`/preview-linkedin-post?Id=${id}`);
    }
    if (!status.ready) {
      req.flash('error', status.configured
        ? 'LinkedIn is not connected yet. Click "Connect LinkedIn" first. The post stays a draft.'
        : `LinkedIn posting is not set up on the server yet (missing ${status.missing.join(', ')}). The post stays a draft.`);
      return res.redirect(`/preview-linkedin-post?Id=${id}`);
    }
    const who = (req.session.data && (req.session.data.email || req.session.data.name)) || 'super admin';
    const post = await linkedinPostModel.findOneAndUpdate(
      { _id: id, status: { $in: EDITABLE } },
      { $set: { status: 'Posting', approvedBy: String(who), approvedAt: new Date(), lastError: '' } },
      { new: true }
    );
    if (!post) {
      req.flash('error', 'This post is already posted or being posted');
      return res.redirect(`/preview-linkedin-post?Id=${id}`);
    }
    try {
      const result = await linkedin.publish(post);
      post.status = 'Posted';
      post.postedAt = new Date();
      post.postedAs = result.author;
      post.linkedinPostUrn = result.urn;
      await post.save();
      req.flash('success', 'Posted on LinkedIn');
    } catch (error) {
      console.log('LinkedIn post failed:', linkedin.errorText(error));
      post.status = 'Failed';
      post.lastError = linkedin.errorText(error);
      await post.save();
      req.flash('error', `LinkedIn post failed: ${post.lastError}`);
    }
    res.redirect(`/preview-linkedin-post?Id=${id}`);
  }

  async delete_linkedin_post(req, res, next) {
    try {
      const post = validId(req.body.id) ? await linkedinPostModel.findById(req.body.id) : null;
      if (!post) {
        req.flash('error', 'Post not found');
      } else if (post.status === 'Posting' && Date.now() - new Date(post.updatedAt).getTime() < 10 * 60 * 1000) {
        req.flash('error', 'This post is being posted right now, try again in a minute');
      } else {
        removeFiles(post.media);
        await post.deleteOne();
        req.flash('success', post.status === 'Posted'
          ? 'Removed from the admin list (it stays on LinkedIn; delete it there if needed)'
          : 'Draft deleted');
      }
    } catch (error) {
      console.log(error);
      req.flash('error', 'Something went wrong please try again');
    }
    res.redirect('/linkedin-posts');
  }

  async linkedin_connect(req, res, next) {
    if (!linkedin.isConfigured()) {
      req.flash('error', 'Add LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET to the server first');
      return res.redirect('/linkedin-posts');
    }
    req.session.linkedinState = crypto.randomBytes(16).toString('hex');
    res.redirect(linkedin.authUrl(req.session.linkedinState));
  }

  async linkedin_oauth_callback(req, res, next) {
    try {
      const expected = req.session.linkedinState;
      delete req.session.linkedinState;
      if (req.query.error) throw new Error(`LinkedIn said: ${req.query.error_description || req.query.error}`);
      if (!expected || req.query.state !== expected || !req.query.code) throw new Error('Login expired, please click Connect LinkedIn again');
      const name = await linkedin.connect(String(req.query.code));
      req.flash('success', `LinkedIn connected${name ? ` (${name})` : ''}. Approved posts can now go out.`);
    } catch (error) {
      req.flash('error', `LinkedIn connect failed: ${linkedin.errorText(error)}`);
    }
    res.redirect('/linkedin-posts');
  }
}
module.exports = new linkedinPostController();
