// Turns an incoming record (admin form or routine API) into the fields we store.
// Only fields that are present in the input are returned, so a partial update
// from the routine (e.g. just status + nextFollowUp) does not wipe other fields.
const coldEmailModel = require('../models/coldEmailModel');

const STATUS_ALIASES = {
    'draft': 'Draft',
    'sent': 'Sent',
    'follow-up 1': 'Follow-up 1', 'followup 1': 'Follow-up 1', 'follow up 1': 'Follow-up 1', 'f1': 'Follow-up 1',
    'follow-up 2': 'Follow-up 2', 'followup 2': 'Follow-up 2', 'follow up 2': 'Follow-up 2', 'f2': 'Follow-up 2',
    'follow-up 3': 'Follow-up 3', 'followup 3': 'Follow-up 3', 'follow up 3': 'Follow-up 3', 'f3': 'Follow-up 3',
    'replied': 'Replied',
    'meeting booked': 'Meeting Booked', 'call booked': 'Meeting Booked', 'meeting': 'Meeting Booked',
    'not interested': 'Not Interested',
    'bounced': 'Bounced',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeStatus(value) {
    if (value === undefined || value === null || value === '') return undefined;
    return STATUS_ALIASES[String(value).trim().toLowerCase()] || null;
}

function toDate(value) {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    const date = new Date(value);
    return isNaN(date.getTime()) ? undefined : date;
}

function text(value, max) {
    if (value === undefined || value === null) return undefined;
    return String(value).trim().slice(0, max);
}

// Accepts both the admin form names and the dashboard/routine names
// (contact, sent_on, last_touch, next_action, next_date, last_reply).
function pickColdEmailFields(input) {
    const src = input || {};
    const first = (...keys) => {
        for (const key of keys) {
            if (src[key] !== undefined) return src[key];
        }
        return undefined;
    };
    const fields = {
        company: text(first('company'), 200),
        contactName: text(first('contactName', 'contact'), 200),
        role: text(first('role'), 200),
        email: text(first('email'), 254),
        segment: text(first('segment'), 50),
        batch: text(first('batch'), 50),
        step: text(first('step'), 20),
        sentOn: toDate(first('sentOn', 'sent_on')),
        lastTouch: toDate(first('lastTouch', 'last_touch')),
        nextAction: text(first('nextAction', 'next_action'), 300),
        nextFollowUp: toDate(first('nextFollowUp', 'next_date', 'nextFollowUpDate')),
        subject: text(first('subject'), 300),
        emailBody: text(first('emailBody', 'email_body', 'body'), 20000),
        gmailLink: text(first('gmailLink', 'gmail_link'), 1000),
        lastReply: text(first('lastReply', 'last_reply'), 5000),
        notes: text(first('notes'), 5000),
    };
    const status = normalizeStatus(first('status'));
    const errors = [];
    if (status === null) {
        errors.push(`status must be one of: ${coldEmailModel.STATUSES.join(', ')}`);
    } else if (status) {
        fields.status = status;
    }
    // Only http(s) links, so the link can be shown as a button safely
    if (fields.gmailLink && !/^https?:\/\//i.test(fields.gmailLink)) {
        errors.push('gmailLink must start with https://');
    }
    if (fields.email !== undefined) {
        fields.email = fields.email.toLowerCase();
        if (!EMAIL_RE.test(fields.email)) errors.push('email is not valid');
    }
    Object.keys(fields).forEach((key) => fields[key] === undefined && delete fields[key]);
    return { fields, errors };
}

module.exports = { pickColdEmailFields, normalizeStatus };
