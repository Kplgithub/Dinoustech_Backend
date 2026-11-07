// Reads kapil@dinoustech.com's Gmail (read-only) and keeps the coldemails
// collection up to date: every thread we sent becomes a record, and a reply
// from the other side marks it Replied (or Bounced / Meeting Booked / Not
// Interested). Runs on a timer in api.js and from the "Sync now" button.
//
// Needs GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET (Google Cloud OAuth client,
// Web application) in .env. The refresh token is saved in the gmailsync
// collection when the super admin clicks "Connect Gmail" in the admin panel.
const axios = require('axios');
const coldEmailModel = require('../models/coldEmailModel');
const gmailSyncModel = require('../models/gmailSyncModel');

const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const ADMIN_URL = (process.env.ADMIN_URL || 'https://dinoustechadmin.dinoustech.com').replace(/\/+$/, '');
const REDIRECT_URI = `${ADMIN_URL}/gmail-oauth-callback`;
const MAILBOX = (process.env.GMAIL_SYNC_USER || 'kapil@dinoustech.com').toLowerCase();
const START = process.env.GMAIL_SYNC_START || '2026/10/18';
const SKIP_DOMAINS = (process.env.GMAIL_SYNC_SKIP_DOMAINS || 'dinoustech.com,mycareersolution.com')
    .split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
const FREE_MAIL = new Set(['gmail.com', 'googlemail.com', 'hotmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'live.com', 'icloud.com', 'rediffmail.com']);
const AUTO_SENDER = /no-?reply|limechat|notifications?@|donotreply|auto-?confirm/i;
const BOUNCE_SENDER = /mailer-daemon|postmaster/i;
// Statuses a person (or an earlier reply) set: never pushed back to Sent/Follow-up
const FINAL = ['Replied', 'Meeting Booked', 'Not Interested', 'Bounced'];

function isConfigured() {
    return Boolean(process.env.GMAIL_CLIENT_ID && process.env.GMAIL_CLIENT_SECRET);
}

function authUrl(state) {
    const q = new URLSearchParams({
        client_id: process.env.GMAIL_CLIENT_ID || '',
        redirect_uri: REDIRECT_URI,
        response_type: 'code',
        scope: SCOPE,
        access_type: 'offline',
        prompt: 'consent',
        login_hint: MAILBOX,
        state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function tokenRequest(params) {
    const body = new URLSearchParams({
        client_id: process.env.GMAIL_CLIENT_ID,
        client_secret: process.env.GMAIL_CLIENT_SECRET,
        ...params,
    });
    const { data } = await axios.post('https://oauth2.googleapis.com/token', body.toString(), {
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        timeout: 20000,
    });
    return data;
}

// OAuth callback: swap the code for tokens and remember the refresh token.
async function connect(code) {
    const data = await tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: REDIRECT_URI });
    if (!data.refresh_token) throw new Error('Google did not return a refresh token, please try Connect Gmail again');
    const profile = await axios.get(`${API}/profile`, {
        headers: { authorization: `Bearer ${data.access_token}` }, timeout: 20000,
    });
    const email = String(profile.data.emailAddress || '').toLowerCase();
    if (email !== MAILBOX) throw new Error(`Please sign in as ${MAILBOX} (you signed in as ${email})`);
    await gmailSyncModel.updateOne(
        { key: 'gmail' },
        { $set: { email, refreshToken: data.refresh_token, connectedAt: new Date(), lastError: '' } },
        { upsert: true }
    );
    return email;
}

async function accessToken(state) {
    const data = await tokenRequest({ refresh_token: state.refreshToken, grant_type: 'refresh_token' });
    return data.access_token;
}

function gmail(token) {
    const get = async (path, params) => {
        for (let attempt = 0; ; attempt++) {
            try {
                const { data } = await axios.get(`${API}${path}`, {
                    headers: { authorization: `Bearer ${token}` }, params, timeout: 30000,
                    paramsSerializer: (p) => {
                        const q = new URLSearchParams();
                        Object.entries(p || {}).forEach(([k, v]) => {
                            // Skip empty params (e.g. no pageToken on the first page)
                            if (v === undefined || v === null || v === '') return;
                            [].concat(v).forEach((x) => q.append(k, x));
                        });
                        return q.toString();
                    },
                });
                return data;
            } catch (err) {
                const code = err.response && err.response.status;
                // Gmail allows ~250 quota units per user per second (threads.get = 10);
                // on 429 / rateLimitExceeded wait and retry with backoff (2s .. 64s)
                const rateLimited = code === 429 || (code === 403 && /rate ?limit/i.test(JSON.stringify((err.response && err.response.data) || '')));
                if ((rateLimited || code >= 500) && attempt < 6) {
                    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
                    continue;
                }
                throw err;
            }
        }
    };
    return {
        async threadIds(q) {
            const ids = [];
            let pageToken;
            do {
                const data = await get('/threads', { q, maxResults: 100, pageToken });
                (data.threads || []).forEach((t) => ids.push(t.id));
                pageToken = data.nextPageToken;
            } while (pageToken);
            return ids;
        },
        thread(id) {
            return get(`/threads/${id}`, { format: 'metadata', metadataHeaders: ['From', 'To', 'Subject', 'Date'] });
        },
    };
}

function header(msg, name) {
    const h = ((msg.payload && msg.payload.headers) || []).find((x) => x.name.toLowerCase() === name.toLowerCase());
    return h ? h.value : '';
}

// "Name <a@b.com>, c@d.com" -> [{ name, email }]
function addresses(value) {
    return String(value || '').split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((part) => {
        const m = part.match(/<([^>]+)>/);
        const email = (m ? m[1] : part).trim().replace(/^"|"$/g, '').toLowerCase();
        const name = m ? part.slice(0, part.indexOf('<')).trim().replace(/^"|"$/g, '') : '';
        return { name, email };
    }).filter((a) => a.email.includes('@'));
}

function companyFromEmail(email) {
    const [local, domain] = email.split('@');
    if (FREE_MAIL.has(domain)) return local;
    const parts = domain.split('.');
    // brand.co.in -> brand, brand.com -> brand
    const name = parts.length > 2 && parts[parts.length - 1].length === 2 ? parts[parts.length - 3] : parts[parts.length - 2];
    return (name || domain).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function decode(text) {
    return String(text || '')
        .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
        .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function shortDate(d) {
    return d.toISOString().slice(0, 10);
}

// Turns one Gmail thread into the fields for its coldemails record (or null).
function recordFromThread(thread) {
    const msgs = (thread.messages || []).slice().sort((a, b) => Number(a.internalDate) - Number(b.internalDate));
    const fromMe = (m) => (addresses(header(m, 'From'))[0] || {}).email === MAILBOX;
    const firstMine = msgs.findIndex(fromMe);
    // Threads the other side started are their emails, not our outreach
    if (firstMine !== 0) return null;
    const lead = addresses(header(msgs[0], 'To')).find((a) => {
        const domain = a.email.split('@')[1];
        return a.email !== MAILBOX && !SKIP_DOMAINS.includes(domain);
    });
    if (!lead) return null;

    const mine = msgs.filter(fromMe);
    const theirs = msgs.slice(1).filter((m) => !fromMe(m));
    const reply = theirs.find((m) => !AUTO_SENDER.test(header(m, 'From')) && !BOUNCE_SENDER.test(header(m, 'From')));
    const bounce = theirs.find((m) => BOUNCE_SENDER.test(header(m, 'From')));
    const auto = theirs.find((m) => AUTO_SENDER.test(header(m, 'From')));
    const when = (m) => new Date(Number(m.internalDate));

    const fields = {
        email: lead.email,
        contactName: lead.name,
        subject: decode(header(msgs[0], 'Subject')),
        sentOn: when(msgs[0]),
        lastTouch: when(msgs[msgs.length - 1]),
        step: mine.length > 1 ? `F${Math.min(mine.length - 1, 3)}` : 'E1',
        gmailLink: `https://mail.google.com/mail/u/0/#all/${thread.id}`,
        status: mine.length > 1 ? `Follow-up ${Math.min(mine.length - 1, 3)}` : 'Sent',
        lastReply: '',
    };
    if (reply) {
        const who = addresses(header(reply, 'From'))[0] || {};
        fields.status = 'Replied';
        fields.lastReply = `${who.name || who.email} on ${shortDate(when(reply))}: ${decode(reply.snippet)}`.trim();
    } else if (bounce) {
        fields.status = 'Bounced';
        fields.lastReply = `Bounced on ${shortDate(when(bounce))}: ${decode(bounce.snippet)}`.trim();
    } else if (auto) {
        fields.lastReply = `Auto-reply on ${shortDate(when(auto))}: ${decode(auto.snippet)}`.trim();
    }
    return fields;
}

async function saveRecord(fields) {
    const existing = await coldEmailModel.findOne({ email: fields.email });
    if (!existing) {
        const doc = {
            ...fields,
            company: companyFromEmail(fields.email),
            segment: 'Gmail',
            batch: `Gmail ${shortDate(fields.sentOn).slice(0, 7)}`,
            nextAction: fields.status === 'Sent' ? 'Follow-up 1 (if no reply)' : '',
            source: 'api',
        };
        doc.company = doc.company || fields.email.split('@')[1] || fields.email;
        try {
            await coldEmailModel.create(doc);
        } catch (err) {
            // Another sync (admin "Sync now" and the hourly job run in different processes) saved it first
            if (err && err.code === 11000) return 'unchanged';
            throw err;
        }
        return 'created';
    }
    const set = { lastTouch: fields.lastTouch, source: 'api' };
    if (!existing.gmailLink) set.gmailLink = fields.gmailLink;
    if (!existing.sentOn) set.sentOn = fields.sentOn;
    if (!existing.subject) set.subject = fields.subject;
    if (!existing.contactName && fields.contactName) set.contactName = fields.contactName;
    if (existing.lastTouch && existing.lastTouch > fields.lastTouch) delete set.lastTouch;
    // Keep a reply text someone already wrote; only fill it in, or replace an auto-reply note
    if (fields.lastReply && (!existing.lastReply || (/^Auto-reply/.test(existing.lastReply) && FINAL.includes(fields.status)))) {
        set.lastReply = fields.lastReply;
    }
    if (FINAL.includes(fields.status)) {
        // A reply only moves a record forward; keep Meeting Booked / Not Interested set by a person
        if (!FINAL.includes(existing.status)) {
            set.status = fields.status;
            set.nextAction = fields.status === 'Replied' ? 'Answer the reply' : '';
            set.nextFollowUp = null;
        }
    } else if (!FINAL.includes(existing.status) && existing.status !== 'Draft') {
        set.status = fields.status;
        set.step = fields.step;
    }
    const changed = Object.keys(set).some((k) => k !== 'source' && String(existing[k]) !== String(set[k]));
    if (!changed) return 'unchanged';
    await coldEmailModel.updateOne({ _id: existing._id }, { $set: set });
    return 'updated';
}

let running = null;

// full = every thread sent since GMAIL_SYNC_START; otherwise the last 2 days
// of sends and replies.
async function sync({ full } = {}) {
    if (running) return running;
    running = (async () => {
        const state = await gmailSyncModel.findOne({ key: 'gmail' });
        if (!isConfigured() || !state || !state.refreshToken) return { skipped: 'Gmail not connected' };
        const doFull = full || !state.backfillDone;
        try {
            const api = gmail(await accessToken(state));
            const queries = doFull
                ? [`in:sent after:${START}`]
                : ['in:sent newer_than:2d', '-in:sent newer_than:2d'];
            const ids = new Set();
            for (const q of queries) (await api.threadIds(q)).forEach((id) => ids.add(id));
            const counts = { threads: ids.size, created: 0, updated: 0, unchanged: 0, skipped: 0 };
            const list = [...ids];
            counts.failed = 0;
            const failures = [];
            const fail = (id, err) => {
                counts.failed++;
                const detail = err && err.response && err.response.data ? JSON.stringify(err.response.data) : (err && err.message) || String(err);
                if (failures.length < 3) failures.push(`${id}: ${detail.slice(0, 150)}`);
            };
            for (let i = 0; i < list.length; i += 3) {
                // One bad thread (deleted, odd address, duplicate) must not stop the whole import
                const batch = list.slice(i, i + 3);
                // Stay well under Gmail's per-user rate limit (about 3 thread reads per 300 ms)
                if (i) await new Promise((r) => setTimeout(r, 300));
                const threads = await Promise.all(batch.map((id) => api.thread(id).catch((err) => { fail(id, err); return null; })));
                for (const t of threads) {
                    if (!t) continue;
                    try {
                        const fields = recordFromThread(t);
                        if (!fields) { counts.skipped++; continue; }
                        counts[await saveRecord(fields)]++;
                    } catch (err) {
                        fail(t.id, err);
                    }
                }
            }
            const result = `${doFull ? 'Full' : 'Recent'} sync: ${counts.threads} threads, ${counts.created} new, ${counts.updated} updated, ${counts.skipped} skipped (started by them or internal)${counts.failed ? `, ${counts.failed} failed` : ''}`;
            await gmailSyncModel.updateOne({ key: 'gmail' }, {
                $set: {
                    lastSyncAt: new Date(),
                    lastResult: result,
                    lastError: failures.join(' | '),
                    ...(doFull ? { backfillDone: true } : {}),
                },
            });
            return counts;
        } catch (err) {
            const detail = err.response && err.response.data ? JSON.stringify(err.response.data).slice(0, 300) : err.message;
            console.log('Gmail cold email sync failed:', detail);
            await gmailSyncModel.updateOne({ key: 'gmail' }, { $set: { lastSyncAt: new Date(), lastError: detail } });
            return { error: detail };
        }
    })();
    try {
        return await running;
    } finally {
        running = null;
    }
}

module.exports = { isConfigured, authUrl, connect, sync, recordFromThread, MAILBOX, REDIRECT_URI };
