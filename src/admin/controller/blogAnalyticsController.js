const mongoose = require('mongoose');
const blogModel = require('../../models/blogModel');
const blogReadModel = require('../../models/blogReadModel');

// Blog Analytics: how many people read each blog and for how long.
// Data comes from the website's read beacon (collection "blogreads").
//
// Definitions shown on the page:
//   View        = a blog page was opened (bots and ?notrack=1 browsers skipped)
//   Reader      = a distinct browser (random id kept in localStorage)
//   Read        = a view with at least READ_SECONDS of active reading
//   Read time   = seconds the tab was visible with activity in the last minute
//   Completed   = scrolled to at least 90% of the article

const READ_SECONDS = 30;
const TZ = 'Asia/Kolkata';

function rangeStart(days) {
  if (!days) return null;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function blogSlug(blog) {
  return String(blog.slug || blog.pageTitle || '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/^blog\//i, '')
    .replace(/\.html$/i, '');
}

const summaryGroup = {
  views: { $sum: 1 },
  readers: { $addToSet: '$visitorId' },
  reads: { $sum: { $cond: [{ $gte: ['$activeSeconds', READ_SECONDS] }, 1, 0] } },
  totalSeconds: { $sum: '$activeSeconds' },
  avgScroll: { $avg: '$maxScroll' },
  completed: { $sum: { $cond: [{ $gte: ['$maxScroll', 90] }, 1, 0] } },
  newVisitors: { $sum: { $cond: ['$newVisitor', 1, 0] } },
  lastViewedAt: { $max: '$startedAt' },
};

function shapeSummary(row) {
  if (!row) {
    return { views: 0, readers: 0, reads: 0, totalSeconds: 0, avgReadSeconds: 0, avgScroll: 0, completed: 0, newVisitors: 0, lastViewedAt: null };
  }
  return {
    views: row.views,
    readers: row.readers.length,
    reads: row.reads,
    totalSeconds: row.totalSeconds,
    avgReadSeconds: row.views ? Math.round(row.totalSeconds / row.views) : 0,
    avgScroll: Math.round(row.avgScroll || 0),
    completed: row.completed,
    newVisitors: row.newVisitors,
    lastViewedAt: row.lastViewedAt || null,
  };
}

function topList(field) {
  return [
    { $group: { _id: { $ifNull: [field, 'Unknown'] }, views: { $sum: 1 }, readers: { $addToSet: '$visitorId' }, totalSeconds: { $sum: '$activeSeconds' } } },
    { $project: { _id: 0, name: '$_id', views: 1, readers: { $size: '$readers' }, avgReadSeconds: { $round: [{ $divide: ['$totalSeconds', '$views'] }, 0] } } },
    { $sort: { views: -1 } },
    { $limit: 12 },
  ];
}

class blogAnalyticsController {
  constructor() {
    return {
      analytics_page: this.analytics_page.bind(this),
      analytics_data: this.analytics_data.bind(this),
    };
  }

  async analytics_page(req, res) {
    try {
      res.render('blogs/blogAnalytics', {
        sessiondata: req.session.data,
        readSeconds: READ_SECONDS,
        blogId: mongoose.Types.ObjectId.isValid(req.query.blog) ? String(req.query.blog) : '',
      });
    } catch (error) {
      req.flash('error', 'Something went wrong please try again');
      res.redirect('/showdashboard');
    }
  }

  async analytics_data(req, res) {
    try {
      const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 0;
      const since = rangeStart(days);
      const blogId = mongoose.Types.ObjectId.isValid(req.query.blog) ? new mongoose.Types.ObjectId(String(req.query.blog)) : null;

      const match = {};
      if (since) match.startedAt = { $gte: since };
      if (blogId) match.blogId = blogId;

      // Daily trend: last `days` days (or 30 for "all time"), in IST.
      const trendDays = days && days > 1 ? days : 30;
      const trendSince = days === 1 ? rangeStart(1) : rangeStart(trendDays);
      const trendMatch = Object.assign({}, match, { startedAt: { $gte: trendSince } });

      const [facets] = await blogReadModel.aggregate([
        { $match: match },
        {
          $facet: {
            totals: [{ $group: Object.assign({ _id: null }, summaryGroup) }],
            perBlog: [{ $group: Object.assign({ _id: '$blogId' }, summaryGroup) }],
            sources: topList('$source'),
            referrers: [{ $match: { sourceDetail: { $nin: [null, ''] } } }].concat(topList('$sourceDetail')),
            countries: topList('$country'),
            devices: topList('$device'),
            scroll: [{
              $group: {
                _id: null,
                s25: { $sum: { $cond: [{ $gte: ['$maxScroll', 25] }, 1, 0] } },
                s50: { $sum: { $cond: [{ $gte: ['$maxScroll', 50] }, 1, 0] } },
                s75: { $sum: { $cond: [{ $gte: ['$maxScroll', 75] }, 1, 0] } },
                s90: { $sum: { $cond: [{ $gte: ['$maxScroll', 90] }, 1, 0] } },
              },
            }],
            readTime: [{
              $bucket: {
                groupBy: '$activeSeconds',
                boundaries: [0, 10, 30, 60, 180, 300, 1e9],
                default: 'other',
                output: { views: { $sum: 1 } },
              },
            }],
            recent: blogId ? [
              { $sort: { startedAt: -1 } },
              { $limit: 50 },
              { $project: { _id: 0, startedAt: 1, activeSeconds: 1, maxScroll: 1, source: 1, sourceDetail: 1, country: 1, device: 1, newVisitor: 1 } },
            ] : [{ $match: { viewId: '__none__' } }],
          },
        },
      ]);

      const trend = await blogReadModel.aggregate([
        { $match: trendMatch },
        {
          $group: {
            _id: days === 1
              ? { $dateToString: { format: '%Y-%m-%d %H:00', date: '$startedAt', timezone: TZ } }
              : { $dateToString: { format: '%Y-%m-%d', date: '$startedAt', timezone: TZ } },
            views: { $sum: 1 },
            readers: { $addToSet: '$visitorId' },
            totalSeconds: { $sum: '$activeSeconds' },
          },
        },
        { $project: { _id: 0, date: '$_id', views: 1, readers: { $size: '$readers' }, avgReadSeconds: { $round: [{ $divide: ['$totalSeconds', '$views'] }, 0] } } },
        { $sort: { date: 1 } },
      ]);

      // Every blog appears in the table, even with 0 views.
      const blogFilter = blogId ? { _id: blogId } : {};
      const blogs = await blogModel.find(blogFilter).select('title pageTitle slug status date createdAt').sort({ createdAt: -1 }).lean();
      const statsById = new Map((facets.perBlog || []).map((row) => [String(row._id), shapeSummary(row)]));
      const perBlog = blogs.map((b) => Object.assign({
        blogId: String(b._id),
        title: b.title || b.pageTitle || '(untitled)',
        slug: blogSlug(b),
        live: b.status === 'checked',
        date: b.date || '',
      }, statsById.get(String(b._id)) || shapeSummary(null)));

      const bucketNames = { 0: 'Under 10s', 10: '10-30s', 30: '30s-1 min', 60: '1-3 min', 180: '3-5 min', 300: '5 min+' };
      const readTime = Object.keys(bucketNames).map((k) => {
        const hit = (facets.readTime || []).find((r) => String(r._id) === k);
        return { name: bucketNames[k], views: hit ? hit.views : 0 };
      });

      const totals = shapeSummary((facets.totals || [])[0]);
      const scroll = (facets.scroll || [])[0] || { s25: 0, s50: 0, s75: 0, s90: 0 };
      delete scroll._id;

      res.json({
        status: true,
        days,
        readSeconds: READ_SECONDS,
        totals,
        perBlog,
        trend,
        trendGranularity: days === 1 ? 'hour' : 'day',
        sources: facets.sources || [],
        referrers: facets.referrers || [],
        countries: facets.countries || [],
        devices: facets.devices || [],
        scroll,
        readTime,
        recent: facets.recent || [],
      });
    } catch (error) {
      console.error('[blog-analytics] failed:', error);
      res.status(500).json({ status: false, message: 'Could not load blog analytics' });
    }
  }
}

module.exports = new blogAnalyticsController();
