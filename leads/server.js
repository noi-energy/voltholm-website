// Voltholm contact form endpoint (Cloud Run, project joinnoi).
// Receives the website form as JSON and emails a lead alert through Gmail.
// Gmail access: the service account signs a JWT with the IAM Credentials API
// (no key file) and uses Workspace domain-wide delegation, scope gmail.send only,
// to send as SENDER. No secrets are stored in this code or in the repo.
'use strict';
const http = require('http');

const PORT = Number(process.env.PORT || 8080);
const SA_EMAIL = process.env.SA_EMAIL || '';
// SENDER must be a real Workspace user (an alias cannot be impersonated).
const SENDER = process.env.SENDER || '';
const RECIPIENTS = (process.env.RECIPIENTS || 'hello@voltholm.com').split(',').map(s => s.trim()).filter(Boolean);
const ORIGINS = new Set((process.env.ALLOWED_ORIGINS || 'https://voltholm.com,https://www.voltholm.com').split(',').map(s => s.trim()));
const DRY_RUN = process.env.DRY_RUN === '1';
const MODE = process.env.MODE === 'send' ? 'send' : 'insert';

const FIELDS = { name: 120, email: 200, company: 200, role: 120, address: 240, interest: 120, message: 5000, page: 1000 };
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

// Simple per-instance rate limit: 5 submissions per IP per 10 minutes.
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter(t => now - t < win);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
}

function clean(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
function oneLine(v) { return v.replace(/[\r\n]+/g, ' '); }

async function getJson(url, opts) {
  const res = await fetch(url, opts);
  const text = await res.text();
  if (!res.ok) throw new Error(`${url.split('?')[0]} ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

let cached = { token: '', exp: 0 };
async function gmailToken() {
  if (cached.token && Date.now() < cached.exp - 60000) return cached.token;
  const meta = await getJson('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', { headers: { 'Metadata-Flavor': 'Google' } });
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: SA_EMAIL, sub: SENDER, scope: `https://www.googleapis.com/auth/gmail.${MODE}`, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 };
  const signed = await getJson(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(SA_EMAIL)}:signJwt`, {
    method: 'POST', headers: { Authorization: `Bearer ${meta.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ payload: JSON.stringify(claims) })
  });
  const tok = await getJson('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signed.signedJwt })
  });
  cached = { token: tok.access_token, exp: Date.now() + (tok.expires_in || 3600) * 1000 };
  return cached.token;
}

function mime(lead) {
  const subject = `New Voltholm lead: ${oneLine(lead.company)}`;
  const enc = s => `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
  const lines = [
    'A lead came through the contact form on voltholm.com.', '',
    `Name: ${lead.name}`, `Company: ${lead.company}`, `Role: ${lead.role || '-'}`, `Email: ${lead.email}`,
    `Property address: ${lead.address || '-'}`, `What it is for: ${lead.interest || '-'}`, `Sent from: ${lead.page || '-'}`, '',
    'Message:', lead.message || '-', '',
    'Reply to this email to answer the lead directly.'
  ];
  const msg = [
    `From: Voltholm website <${SENDER}>`,
    `To: ${RECIPIENTS.join(', ')}`,
    `Reply-To: ${oneLine(lead.email)}`,
    `Subject: ${enc(subject)}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64', '',
    Buffer.from(lines.join('\r\n'), 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n')
  ].join('\r\n');
  return Buffer.from(msg, 'utf8').toString('base64url');
}

async function send(lead) {
  if (DRY_RUN) return 'dry-run';
  const token = await gmailToken();
  // insert: place the note straight into SENDER's inbox as unread. Used when the
  // recipient is an alias of SENDER, where a sent copy only lands in Sent.
  const url = MODE === 'insert'
    ? 'https://gmail.googleapis.com/gmail/v1/users/me/messages?internalDateSource=dateHeader'
    : 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
  const body = MODE === 'insert' ? { raw: mime(lead), labelIds: ['INBOX', 'UNREAD'] } : { raw: mime(lead) };
  const out = await getJson(url, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return out.id;
}

function reply(res, status, body, origin) {
  const h = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin && ORIGINS.has(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '3600';
  }
  res.writeHead(status, h);
  res.end(body ? JSON.stringify(body) : '');
}

http.createServer((req, res) => {
  const origin = req.headers.origin || '';
  if (req.method === 'OPTIONS') return reply(res, ORIGINS.has(origin) ? 204 : 403, null, origin);
  if (req.method === 'GET' && req.url === '/health') return reply(res, 200, { ok: true }, origin);
  if (req.method !== 'POST' || !(req.url === '/' || req.url === '/lead')) return reply(res, 404, { error: 'not found' }, origin);
  if (origin && !ORIGINS.has(origin)) return reply(res, 403, { error: 'origin' }, origin);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
  if (limited(ip)) return reply(res, 429, { error: 'too many requests' }, origin);
  let size = 0; const chunks = [];
  req.on('data', c => { size += c.length; if (size > 20000) { req.destroy(); } else chunks.push(c); });
  req.on('end', async () => {
    let raw;
    try { raw = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { return reply(res, 400, { error: 'bad json' }, origin); }
    if (raw && raw.website) return reply(res, 200, { ok: true }, origin); // honeypot
    const lead = {};
    for (const [k, max] of Object.entries(FIELDS)) lead[k] = clean(raw && raw[k], max);
    if (!lead.name || !lead.company || !EMAIL_RE.test(lead.email)) return reply(res, 400, { error: 'name, email and company are required' }, origin);
    try {
      const id = await send(lead);
      console.log(JSON.stringify({ severity: 'INFO', msg: 'lead sent', gmailId: id }));
      reply(res, 200, { ok: true }, origin);
    } catch (e) {
      console.error(JSON.stringify({ severity: 'ERROR', msg: 'lead send failed', error: String(e.message || e) }));
      reply(res, 502, { error: 'send failed' }, origin);
    }
  });
}).listen(PORT, () => console.log(`voltholm-leads listening on ${PORT}`));
