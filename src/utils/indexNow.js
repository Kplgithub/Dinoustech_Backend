const axios = require('axios');

// IndexNow tells Bing (which also feeds ChatGPT search and Copilot), Yandex,
// Seznam and Naver that a URL is new or changed, so it gets recrawled in
// minutes instead of weeks. The key is public by design: the website serves
// it at https://www.dinoustech.com/<key>.txt.
const SITE_URL = (process.env.SITE_URL || 'https://www.dinoustech.com').replace(/\/+$/, '');
const KEY = process.env.INDEXNOW_KEY || 'c8f11625dcaefeee92f533ef5874d1b1';

// Same slug rule as the website's getBlogSlug (src/lib/assetUrl.js).
function blogUrl(blog) {
    const raw = String(blog?.slug || blog?.pageTitle || '')
        .trim()
        .replace(/^\/+/, '')
        .replace(/^blog\//i, '')
        .replace(/\.html$/i, '');
    return raw ? `${SITE_URL}/blog/${encodeURIComponent(raw)}` : null;
}

// Fire-and-forget: a failed ping must never break a blog save.
function submitUrls(urls) {
    const urlList = (urls || []).filter(Boolean);
    if (!urlList.length || process.env.INDEXNOW_DISABLED === '1') return;
    axios.post('https://api.indexnow.org/indexnow', {
        host: new URL(SITE_URL).host,
        key: KEY,
        keyLocation: `${SITE_URL}/${KEY}.txt`,
        urlList,
    }, { timeout: 10000, headers: { 'Content-Type': 'application/json; charset=utf-8' } })
        .then((res) => console.log(`IndexNow: sent ${urlList.length} URL(s), HTTP ${res.status}`))
        .catch((err) => console.log('IndexNow ping failed:', err?.response?.status || err.message));
}

// Ping only for live (published) blogs, plus the blog index page.
function submitBlog(blog) {
    if (!blog || blog.status !== 'checked') return;
    submitUrls([blogUrl(blog), `${SITE_URL}/blog`]);
}

module.exports = { submitUrls, submitBlog, blogUrl };
