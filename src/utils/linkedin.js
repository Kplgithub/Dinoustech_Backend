// Posts an approved admin LinkedIn post to LinkedIn. Nothing here runs on a
// timer or on save: the only caller is "Approve and post" in the admin panel.
//
// Needs a LinkedIn developer app (https://www.linkedin.com/developers/apps):
//   LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET   the app's Auth keys
//   LINKEDIN_ORG_ID      company page id (the number in urn:li:organization:<id>).
//                        When set, posts go to the company page; this needs the
//                        app's "Community Management API" product (scope
//                        w_organization_social) and the person who connects must
//                        be a page admin. When empty, posts go to the personal
//                        profile of whoever connected ("Share on LinkedIn" product).
//   LINKEDIN_API_VERSION optional, LinkedIn-Version header (YYYYMM), default below
// The app's redirect URL must be <ADMIN_URL>/linkedin-oauth-callback.
// Until the keys are set, the admin page shows what is missing and the
// Approve button refuses to post.
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const linkedinConnectionModel = require('../models/linkedinConnectionModel');

const ADMIN_URL = (process.env.ADMIN_URL || 'https://dinoustechadmin.dinoustech.com').replace(/\/+$/, '');
const REDIRECT_URI = `${ADMIN_URL}/linkedin-oauth-callback`;
const API = 'https://api.linkedin.com/rest';
const PUBLIC_DIR = path.join(__dirname, '../../public');
const MAX_TEXT = 3000;

function orgId() {
    return String(process.env.LINKEDIN_ORG_ID || '').replace(/^urn:li:organization:/, '').trim();
}

function apiVersion() {
    const v = String(process.env.LINKEDIN_API_VERSION || '').trim();
    return /^\d{6}$/.test(v) ? v : '202510';
}

function scopes() {
    return orgId() ? 'openid profile w_organization_social' : 'openid profile w_member_social';
}

function isConfigured() {
    return Boolean(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET);
}

// What the admin page shows about the setup, without any secret values.
async function status() {
    const conn = await linkedinConnectionModel.findOne({ key: 'linkedin' }).lean();
    const now = Date.now();
    const tokenOk = Boolean(conn && conn.accessToken && (!conn.accessTokenExpiresAt || new Date(conn.accessTokenExpiresAt).getTime() > now));
    const canRefresh = Boolean(conn && conn.refreshToken && (!conn.refreshTokenExpiresAt || new Date(conn.refreshTokenExpiresAt).getTime() > now));
    const missing = [];
    if (!process.env.LINKEDIN_CLIENT_ID) missing.push('LINKEDIN_CLIENT_ID');
    if (!process.env.LINKEDIN_CLIENT_SECRET) missing.push('LINKEDIN_CLIENT_SECRET');
    return {
        configured: isConfigured(),
        missing,
        postAs: orgId() ? `Company page (urn:li:organization:${orgId()})` : 'Personal profile of the connected person',
        redirectUri: REDIRECT_URI,
        connected: tokenOk || canRefresh,
        memberName: conn ? conn.memberName : '',
        connectedAt: conn ? conn.connectedAt : null,
        expiresAt: conn ? conn.accessTokenExpiresAt : null,
        ready: isConfigured() && (tokenOk || canRefresh),
    };
}

function authUrl(state) {
    const q = new URLSearchParams({
        response_type: 'code',
        client_id: process.env.LINKEDIN_CLIENT_ID || '',
        redirect_uri: REDIRECT_URI,
        state,
        scope: scopes(),
    });
    return `https://www.linkedin.com/oauth/v2/authorization?${q}`;
}

async function tokenRequest(params) {
    const body = new URLSearchParams({
        client_id: process.env.LINKEDIN_CLIENT_ID,
        client_secret: process.env.LINKEDIN_CLIENT_SECRET,
        ...params,
    });
    const { data } = await axios.post('https://www.linkedin.com/oauth/v2/accessToken', body.toString(), {
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        timeout: 20000,
    });
    return data;
}

function tokenFields(data) {
    const now = Date.now();
    const fields = {
        accessToken: data.access_token,
        accessTokenExpiresAt: data.expires_in ? new Date(now + data.expires_in * 1000) : null,
    };
    if (data.refresh_token) {
        fields.refreshToken = data.refresh_token;
        fields.refreshTokenExpiresAt = data.refresh_token_expires_in ? new Date(now + data.refresh_token_expires_in * 1000) : null;
    }
    if (data.scope) fields.scope = data.scope;
    return fields;
}

// OAuth callback: swap the code for a token and remember who connected.
async function connect(code) {
    const data = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI });
    const me = await axios.get('https://api.linkedin.com/v2/userinfo', {
        headers: { authorization: `Bearer ${data.access_token}` }, timeout: 20000,
    });
    const memberName = me.data.name || [me.data.given_name, me.data.family_name].filter(Boolean).join(' ');
    await linkedinConnectionModel.updateOne(
        { key: 'linkedin' },
        { $set: { ...tokenFields(data), memberName, memberUrn: `urn:li:person:${me.data.sub}`, connectedAt: new Date() } },
        { upsert: true }
    );
    return memberName;
}

async function accessToken() {
    const conn = await linkedinConnectionModel.findOne({ key: 'linkedin' });
    if (!conn || !conn.accessToken) throw new Error('LinkedIn is not connected. Click "Connect LinkedIn" first.');
    const valid = !conn.accessTokenExpiresAt || new Date(conn.accessTokenExpiresAt).getTime() > Date.now() + 60 * 1000;
    if (valid) return { token: conn.accessToken, conn };
    if (!conn.refreshToken) throw new Error('LinkedIn login has expired (LinkedIn logins last 60 days). Click "Connect LinkedIn" again.');
    const data = await tokenRequest({ grant_type: 'refresh_token', refresh_token: conn.refreshToken });
    Object.assign(conn, tokenFields(data));
    await conn.save();
    return { token: conn.accessToken, conn };
}

function headers(token, extra) {
    return {
        authorization: `Bearer ${token}`,
        'LinkedIn-Version': apiVersion(),
        'X-Restli-Protocol-Version': '2.0.0',
        ...extra,
    };
}

// LinkedIn post text is "little text": these characters must be escaped or
// LinkedIn cuts the post off. #words become real hashtags.
function toLittleText(text) {
    return String(text || '').replace(/#([\p{L}\p{N}]+)|[\\|{}@[\]()<>*_~#]/gu, (match, tag, offset, all) => {
        if (!tag) return `\\${match}`;
        // "C#" or "abc#tag" is not a hashtag: keep it as plain text
        if (offset > 0 && /[\p{L}\p{N}]/u.test(all[offset - 1])) return `\\#${tag}`;
        return `{hashtag|\\#|${tag}}`;
    });
}

function filePath(relPath) {
    const full = path.resolve(PUBLIC_DIR, relPath);
    if (!full.startsWith(PUBLIC_DIR + path.sep)) throw new Error('Bad file path');
    if (!fs.existsSync(full)) throw new Error(`File not found on server: ${relPath}`);
    return full;
}

// kind: "images" or "documents". Returns the LinkedIn asset urn.
async function upload(kind, relPath, owner, token) {
    const init = await axios.post(`${API}/${kind}?action=initializeUpload`,
        { initializeUploadRequest: { owner } },
        { headers: headers(token, { 'content-type': 'application/json' }), timeout: 20000 });
    const { uploadUrl } = init.data.value;
    const urn = init.data.value.image || init.data.value.document;
    const body = fs.readFileSync(filePath(relPath));
    await axios.put(uploadUrl, body, {
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/octet-stream' },
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: 120000,
    });
    return urn;
}

// post: a linkedinposts document. Returns { urn, author }.
async function publish(post) {
    if (!isConfigured()) throw new Error('LinkedIn app keys are not set on the server (LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET).');
    const text = String(post.text || '').trim();
    if (!text) throw new Error('Post text is empty');
    if (text.length > MAX_TEXT) throw new Error(`Post text is ${text.length} characters, LinkedIn allows ${MAX_TEXT}`);

    const { token, conn } = await accessToken();
    const author = orgId() ? `urn:li:organization:${orgId()}` : conn.memberUrn;
    if (!author) throw new Error('Could not tell who to post as. Click "Connect LinkedIn" again.');

    const body = {
        author,
        commentary: toLittleText(text),
        visibility: 'PUBLIC',
        distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
    };

    const media = post.media || [];
    const doc = media.find((m) => m.type === 'document');
    const images = media.filter((m) => m.type === 'image');
    const altText = String(post.altText || '').slice(0, 4086);
    if (doc) {
        const id = await upload('documents', doc.path, author, token);
        body.content = { media: { id, title: String(post.title || doc.originalName || 'Dinoustech').slice(0, 400) } };
    } else if (images.length === 1) {
        const id = await upload('images', images[0].path, author, token);
        body.content = { media: { id, ...(altText ? { altText } : {}) } };
    } else if (images.length > 1) {
        const ids = [];
        for (const img of images) ids.push(await upload('images', img.path, author, token));
        body.content = { multiImage: { images: ids.map((id) => ({ id, ...(altText ? { altText } : {}) })) } };
    }

    const res = await axios.post(`${API}/posts`, body, {
        headers: headers(token, { 'content-type': 'application/json' }), timeout: 30000,
    });
    const urn = res.headers['x-restli-id'] || res.headers['x-linkedin-id'] || '';
    return { urn, author };
}

function postUrl(urn) {
    return urn ? `https://www.linkedin.com/feed/update/${urn}/` : '';
}

// A readable error for the admin page, without tokens.
function errorText(error) {
    const data = error && error.response && error.response.data;
    if (data) {
        const msg = data.message || data.error_description || data.error || JSON.stringify(data);
        return `LinkedIn said (${error.response.status}): ${String(msg).slice(0, 300)}`;
    }
    return String((error && error.message) || error).slice(0, 300);
}

module.exports = { isConfigured, status, authUrl, connect, publish, postUrl, errorText, toLittleText, MAX_TEXT };
