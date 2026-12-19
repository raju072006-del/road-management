// ═══════════════════════════════════════════════════════════════
//  /api/db — Netlify Function
//  Browser-app और Supabase के बीच सुरक्षित पुल:
//   • login/session — passwords Netlify env में रहते हैं, code में नहीं
//   • data ops     — Supabase service_role key सिर्फ़ यहीं (server पर) रहती है
//
//  Netlify → Site configuration → Environment variables में सेट करें:
//   SUPABASE_URL          = https://xxxx.supabase.co
//   SUPABASE_SERVICE_KEY  = (service_role secret key)
//   APP_SECRET            = कोई भी लम्बा random वाक्य (token-signing के लिए)
//   APP_USERS             = admin:MeraNayaPass@123:admin:Administrator;dataentry:DataPass@123:user:Data Entry
//                           (रूप: user:password:role:नाम — users ';' से अलग करें)
//                           role=admin → सब कुछ (Analysis 'Check' भी); role=user → Data भर सकता है पर Check नहीं
// ═══════════════════════════════════════════════════════════════
import crypto from 'node:crypto';

export const config = { path: '/api/db' };

const BUCKET = 'rms-files';
const SUPER_ADMIN = 'Admin';   // डिफ़ॉल्ट id 'Admin' / password 'Admin@123' — हटाया/निष्क्रिय नहीं हो सकता (case-sensitive)
const env = (k) => process.env[k] || '';

// SUPABASE_URL चाहे कैसे भी paste हुआ हो (/rest/v1 आदि सहित) — सिर्फ़ origin लें
const baseUrl = () => {
  const raw = env('SUPABASE_URL').trim();
  try { return new URL(raw).origin; }
  catch (e) { return raw.replace(/\/+$/, ''); }
};
// CORS — Android ऐप (https://localhost origin) से भी call हो सके।
// login token body में जाता है (cookie नहीं), इसलिए '*' सुरक्षित है।
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400'
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });

const envReady = () => !!(env('SUPABASE_URL') && env('SUPABASE_SERVICE_KEY') && env('APP_SECRET') && env('APP_USERS'));

// ── users (APP_USERS env से) ──
function users() {
  const map = {};
  env('APP_USERS').split(';').map(s => s.trim()).filter(Boolean).forEach(row => {
    const parts = row.split(':');
    const [u, p, role, name] = parts;
    if (u && p) map[u.trim()] = { p, role: role || 'user', name: name || u };   // case-sensitive username
  });
  return map;
}

// ── stateless HMAC tokens ──
const sign = (data) => crypto.createHmac('sha256', env('APP_SECRET')).update(data).digest('base64url');
// वेबसाइट: 8 घंटे; मोबाइल ऐप: 30 दिन (field में कई दिन offline रहने पर भी sync के लिए दोबारा login न करना पड़े)
function makeToken(user, role, name, long) {
  const life = long ? 30 * 24 * 3600 * 1000 : 8 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ u: user, r: role, n: name, e: Date.now() + life })).toString('base64url');
  return payload + '.' + sign(payload);
}
function checkToken(t) {
  t = String(t || '');
  const i = t.lastIndexOf('.');
  if (i < 1) return null;
  const payload = t.slice(0, i), sig = t.slice(i + 1);
  if (sig !== sign(payload)) return null;
  try {
    const o = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return Date.now() > o.e ? null : o;
  } catch (e) { return null; }
}
// ── पासवर्ड-रीसेट टोकन (30 मिनट, stateless HMAC) ──
function makeResetToken(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, p: 'reset', e: Date.now() + 30 * 60 * 1000 })).toString('base64url');
  return payload + '.' + sign(payload);
}
function checkResetToken(t) {
  t = String(t || '');
  const i = t.lastIndexOf('.');
  if (i < 1) return null;
  const payload = t.slice(0, i), sig = t.slice(i + 1);
  if (sig !== sign(payload)) return null;
  try {
    const o = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (o.p !== 'reset') return null;
    return Date.now() > o.e ? null : o;
  } catch (e) { return null; }
}

// ── Supabase helpers ──
async function sb(pathname, opts = {}) {
  const res = await fetch(baseUrl() + pathname, {
    ...opts,
    headers: {
      'apikey': env('SUPABASE_SERVICE_KEY'),
      'Authorization': 'Bearer ' + env('SUPABASE_SERVICE_KEY'),
      ...(opts.headers || {})
    }
  });
  const text = await res.text();
  if (!res.ok) throw new Error('Supabase ' + res.status + ': ' + text.slice(0, 300));
  if (!text) return null;
  try { return JSON.parse(text); } catch (e) { return text; }
}
const rpc = (fn, params) => sb('/rest/v1/rpc/' + fn, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(params || {})
});
const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');
// Storage की key में सिर्फ़ अंग्रेज़ी अक्षर/अंक चलते हैं — हिन्दी नाम पर Storage 400 (InvalidKey) देता है।
// असली नाम (हिन्दी सहित) files-टेबल और शीट के File_Name में जस का तस रहता है।
// फोटो की झलक उसी फ़ोल्डर में _t.jpg; फोटो हटे तो झलक भी हटे
const thumbKey = (p) => p.replace(/[^/]*$/, '_t.jpg');
const dropObject = (p) => Promise.all((/\.(jpe?g|png|webp)$/i.test(p) ? [p, thumbKey(p)] : [p])
  .map(x => sb('/storage/v1/object/' + BUCKET + '/' + encPath(x), { method: 'DELETE' }).catch(() => {})));
const safeKey = (name) => {
  const m = /^(.*?)(\.[A-Za-z0-9]{1,8})?$/s.exec(String(name || ''));
  const base = (m[1] || '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_{2,}/g, '_').replace(/^[._-]+|[._-]+$/g, '').slice(0, 80);
  return (base || 'file') + (m[2] || '').toLowerCase();
};

// ── app_users (Admin-managed) — scrypt password hashing ──
const makeSalt = () => crypto.randomBytes(16).toString('hex');
const hashPw = (pw, salt) => crypto.scryptSync(String(pw || ''), salt, 32).toString('hex');
function verifyPw(pw, salt, hash) {
  try {
    const a = Buffer.from(hashPw(pw, salt), 'hex');
    const b = Buffer.from(String(hash || ''), 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch (e) { return false; }
}
async function dbUser(uname) {
  const rows = await sb('/rest/v1/app_users?username=eq.' + encodeURIComponent(uname) + '&select=*');
  return (rows && rows[0]) ? rows[0] : null;
}
async function userByEmail(email) {
  email = String(email || '').trim();
  if (!email) return null;
  const rows = await sb('/rest/v1/app_users?email=eq.' + encodeURIComponent(email) + '&select=*');
  return (rows && rows[0]) ? rows[0] : null;
}
// Resend के ज़रिए पासवर्ड-रीसेट ईमेल भेजो (RESEND_API_KEY + RESET_FROM env)
async function sendResetEmail(toEmail, toName, link) {
  const key = env('RESEND_API_KEY');
  if (!key) throw new Error('email-service सेट नहीं है (Netlify env में RESEND_API_KEY जोड़ें)');
  const from = env('RESET_FROM') || 'Road Management <onboarding@resend.dev>';
  const html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222;line-height:1.6">'
    + 'नमस्ते ' + (toName || '') + ',<br><br>'
    + 'आपने अपने Road Management खाते के पासवर्ड-रीसेट का अनुरोध किया है। नया पासवर्ड सेट करने के लिए नीचे क्लिक करें '
    + '(यह लिंक 30 मिनट में समाप्त हो जाएगा):<br><br>'
    + '<a href="' + link + '" style="background:#1e3a5f;color:#fff;padding:11px 20px;border-radius:6px;text-decoration:none;display:inline-block">🔑 पासवर्ड रीसेट करें</a><br><br>'
    + 'या यह लिंक ब्राउज़र में खोलें:<br><span style="word-break:break-all;color:#1e3a5f">' + link + '</span><br><br>'
    + 'अगर आपने यह अनुरोध नहीं किया, तो इस मेल को अनदेखा करें — आपका पासवर्ड नहीं बदलेगा।</div>';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ from: from, to: [toEmail], subject: 'पासवर्ड रीसेट — Road Management', html: html })
  });
  if (!res.ok) { const t = await res.text(); throw new Error('email भेजने में त्रुटि: ' + t.slice(0, 200)); }
}
async function tableHasUsers() {
  const r = await sb('/rest/v1/app_users?select=username&limit=1');
  return !!(r && r.length);
}
async function activeAdmins() {
  return (await sb('/rest/v1/app_users?role=eq.admin&active=eq.true&select=username')) || [];
}
// डिफ़ॉल्ट Super Admin सुनिश्चित करो — 'Admin' / 'Admin@123' (यदि टेबल में न हो)।
// मौजूद हो तो छेड़ता नहीं (admin ने password बदला हो तो वही रहेगा)।
async function ensureSuperAdmin() {
  if (await dbUser(SUPER_ADMIN)) return;
  const salt = makeSalt();
  await sb('/rest/v1/app_users', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{ username: SUPER_ADMIN, pass_hash: hashPw('Admin@123', salt), pass_salt: salt, role: 'admin', name: 'Administrator', active: true }])
  });
}
// env APP_USERS को app_users टेबल में एक बार भर दो — फिर वे भी edit/delete हो सकें
async function seedEnvUsers() {
  const map = users();
  const rows = Object.keys(map).map(k => {
    const salt = makeSalt();
    return { username: k, pass_hash: hashPw(map[k].p, salt), pass_salt: salt, role: map[k].role, name: map[k].name, active: true };
  });
  if (rows.length) await sb('/rest/v1/app_users', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows)
  });
}
function requireAdmin(auth) {
  if (!auth || auth.r !== 'admin') { const e = new Error('सिर्फ़ Admin — अनुमति नहीं'); e._code = 403; throw e; }
}
const cleanUname = (s) => String(s || '').trim();   // case-sensitive (सिर्फ़ trim)

// Road Estimator के stores — whitelist
const EST_STORES = new Set(['sheets', 'estimates', 'master']);
function estStore(s) {
  s = String(s || '');
  if (!EST_STORES.has(s)) throw new Error('अमान्य estimator store: ' + s);
  return s;
}
const publicUrl = (p) => baseUrl() + '/storage/v1/object/public/' + BUCKET + '/' + encPath(p);
const fileOut = (r) => r ? ({ id: r.id, name: r.name, mime: r.mime, folder: r.folder, created: r.created_at, url: publicUrl(r.path) }) : null;

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  // GET = health/mode probe (app इससे local↔cloud mode तय करता है)
  if (req.method === 'GET') {
    return envReady() ? json({ ok: true, cloud: true })
                      : json({ ok: false, cloud: false, error: 'environment variables सेट नहीं हैं' }, 503);
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  if (!envReady()) return json({ ok: false, error: 'server configured नहीं है' }, 503);

  let body;
  try { body = await req.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const op = String(body.op || '');
  const a = body.args || {};

  try {
    // ── बिना token वाले ops ──
    if (op === 'login') {
      try { await ensureSuperAdmin(); } catch (e) { /* default super admin सुनिश्चित */ }
      const key = cleanUname(a.user);
      const pass = String(a.pass || '');
      // 1) app_users टेबल (Admin द्वारा बनाए users) — प्राथमिकता
      const row = await dbUser(key);
      if (row) {
        if (row.active === false) return json({ ok: true, result: { success: false, message: 'यह खाता निष्क्रिय है — Admin से संपर्क करें।' } });
        if (!verifyPw(pass, row.pass_salt, row.pass_hash)) return json({ ok: true, result: { success: false, message: 'गलत यूजर ID या पासवर्ड।' } });
        return json({ ok: true, result: { success: true, token: makeToken(row.username, row.role, row.name, a.device === 'mobile'), role: row.role, name: row.name } });
      }
      // टेबल भर चुका है → वही एकमात्र सत्य; env fallback बंद (हटाए users वापस न आएँ)
      if (await tableHasUsers()) {
        return json({ ok: true, result: { success: false, message: 'गलत यूजर ID या पासवर्ड।' } });
      }
      // 2) bootstrap — टेबल खाली है: env APP_USERS से पहला admin login, फिर env users को टेबल में seed
      const u = users()[key];
      if (!u || u.p !== pass) {
        return json({ ok: true, result: { success: false, message: 'गलत यूजर ID या पासवर्ड।' } });
      }
      try { await seedEnvUsers(); } catch (e) { /* seed विफल हो तो भी login चले */ }
      return json({ ok: true, result: { success: true, token: makeToken(key, u.role, u.name, a.device === 'mobile'), role: u.role, name: u.name } });
    }
    if (op === 'session') {
      const o = checkToken(a.token);
      return json({ ok: true, result: o ? { valid: true, role: o.r, name: o.n, u: o.u } : { valid: false } });
    }
    // ── पासवर्ड रीसेट (public — बिना login) ──
    if (op === 'requestReset') {
      try { await ensureSuperAdmin(); } catch (e) {}
      const idf = String(a.idf || '').trim();
      // ईमेल या username — दोनों से खोजो
      let row = idf.indexOf('@') >= 0 ? await userByEmail(idf) : await dbUser(cleanUname(idf));
      if (!row) row = idf.indexOf('@') >= 0 ? await dbUser(cleanUname(idf)) : await userByEmail(idf);
      // खाता नहीं मिला
      if (!row) {
        return json({ ok: true, result: { success: false, message: 'इस ईमेल/ID से कोई खाता नहीं मिला। कृपया सही ईमेल या यूज़र ID दर्ज करें।' } });
      }
      // खाता है, पर ईमेल दर्ज नहीं
      if (!row.email) {
        return json({ ok: true, result: { success: false, message: 'इस खाते में कोई ईमेल दर्ज नहीं है — Admin से संपर्क कर ईमेल जुड़वाएँ या पासवर्ड रीसेट कराएँ।' } });
      }
      // खाता है और ईमेल भी — लिंक भेजो
      try {
        const base = String(a.origin || '').replace(/\/+$/, '');
        const link = base + '/?reset=' + encodeURIComponent(makeResetToken(row.username));
        await sendResetEmail(row.email, row.name, link);
      } catch (e) {
        return json({ ok: true, result: { success: false, message: 'ईमेल भेजने में समस्या: ' + String(e.message || e) } });
      }
      const masked = row.email.replace(/^(.).*(@.*)$/, (m, a2, b) => a2 + '****' + b);
      return json({ ok: true, result: { success: true, message: 'रीसेट-लिंक ' + masked + ' पर भेज दिया गया है। इनबॉक्स/स्पैम देखें (लिंक 30 मिनट तक वैध)।' } });
    }
    if (op === 'resetPassword') {
      const o = checkResetToken(a.token);
      if (!o) return json({ ok: true, result: { success: false, message: 'रीसेट-लिंक अमान्य या समय-समाप्त — दोबारा अनुरोध करें।' } });
      if (String(a.pass || '').length < 4) return json({ ok: true, result: { success: false, message: 'password कम-से-कम 4 अक्षर का हो' } });
      const salt = makeSalt();
      await sb('/rest/v1/app_users?username=eq.' + encodeURIComponent(o.u), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ pass_hash: hashPw(a.pass, salt), pass_salt: salt })
      });
      return json({ ok: true, result: { success: true, user: o.u } });
    }

    // ── बाक़ी सबके लिए token अनिवार्य ──
    const auth = checkToken(body.token);
    if (!auth) return json({ ok: false, error: 'unauthorized — दोबारा login करें' }, 401);

    // share picker के लिए — कोई भी logged-in user सक्रिय users की सूची (username+name) ले सकता है
    if (op === 'userTargets') {
      const rows = await sb('/rest/v1/app_users?active=eq.true&select=username,name&order=name') || [];
      return json({ ok: true, result: rows.filter(u => cleanUname(u.username) !== cleanUname(auth.u)) });
    }

    // ── Admin: user-प्रबंधन ops (role=admin अनिवार्य) ──
    if (op === 'userList') {
      requireAdmin(auth);
      const rows = await sb('/rest/v1/app_users?select=username,role,name,email,active,created_at&order=created_at') || [];
      return json({ ok: true, result: rows });
    }
    if (op === 'userCreate') {
      requireAdmin(auth);
      const uname = cleanUname(a.user);
      if (!/^[A-Za-z0-9._-]{2,40}$/.test(uname)) throw new Error('username में केवल A-Z a-z 0-9 . _ - चलेंगे (2–40 अक्षर)');
      if (String(a.pass || '').length < 4) throw new Error('password कम-से-कम 4 अक्षर का हो');
      if (await dbUser(uname)) throw new Error('यह username पहले से मौजूद है');
      const role = (a.role === 'admin') ? 'admin' : 'user';
      const salt = makeSalt();
      await sb('/rest/v1/app_users', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify([{ username: uname, pass_hash: hashPw(a.pass, salt), pass_salt: salt, role, name: String(a.name || uname), email: String(a.email || '').trim(), active: true }])
      });
      return json({ ok: true, result: true });
    }
    if (op === 'userSetPassword') {
      requireAdmin(auth);
      const uname = cleanUname(a.user);
      if (String(a.pass || '').length < 4) throw new Error('password कम-से-कम 4 अक्षर का हो');
      const salt = makeSalt();
      await sb('/rest/v1/app_users?username=eq.' + encodeURIComponent(uname), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ pass_hash: hashPw(a.pass, salt), pass_salt: salt })
      });
      return json({ ok: true, result: true });
    }
    if (op === 'userUpdate') {
      requireAdmin(auth);
      const uname = cleanUname(a.user);
      const target = await dbUser(uname);
      if (!target) throw new Error('user नहीं मिला');
      let role = (a.role === 'admin') ? 'admin' : 'user';
      if (uname === SUPER_ADMIN) role = 'admin';   // Super Admin हमेशा Admin रहेगा
      if (target.role === 'admin' && role !== 'admin') {
        const admins = await activeAdmins();
        if (admins.length <= 1) throw new Error('कम-से-कम एक सक्रिय Admin ज़रूरी है');
      }
      const patch = { role };
      if (a.name !== undefined) patch.name = String(a.name || uname);
      if (a.email !== undefined) patch.email = String(a.email || '').trim();
      await sb('/rest/v1/app_users?username=eq.' + encodeURIComponent(uname), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify(patch)
      });
      return json({ ok: true, result: true });
    }
    if (op === 'userSetActive') {
      requireAdmin(auth);
      const uname = cleanUname(a.user);
      if (!a.active && uname === SUPER_ADMIN) throw new Error('Super Admin को निष्क्रिय नहीं किया जा सकता');
      if (uname === cleanUname(auth.u)) throw new Error('आप स्वयं को निष्क्रिय नहीं कर सकते');
      if (!a.active) {
        const target = await dbUser(uname);
        if (target && target.role === 'admin') {
          const admins = await activeAdmins();
          if (admins.length <= 1) throw new Error('कम-से-कम एक सक्रिय Admin ज़रूरी है');
        }
      }
      await sb('/rest/v1/app_users?username=eq.' + encodeURIComponent(uname), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({ active: !!a.active })
      });
      return json({ ok: true, result: true });
    }
    if (op === 'userDelete') {
      requireAdmin(auth);
      const uname = cleanUname(a.user);
      if (uname === SUPER_ADMIN) throw new Error('Super Admin को हटाया नहीं जा सकता');
      if (uname === cleanUname(auth.u)) throw new Error('आप स्वयं को नहीं हटा सकते');
      const target = await dbUser(uname);
      if (target && target.role === 'admin') {
        const admins = await activeAdmins();
        if (admins.length <= 1) throw new Error('कम-से-कम एक सक्रिय Admin ज़रूरी है — पहले दूसरा Admin बनाएँ');
      }
      await sb('/rest/v1/app_users?username=eq.' + encodeURIComponent(uname), { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
      return json({ ok: true, result: true });
    }

    // ── मोबाइल ऐप: एक request में कई sheet-ops (क्रम से; पहली त्रुटि पर रुकता है) ──
    // soft=true वाली call की त्रुटि नज़रअंदाज़ (जैसे पहले ही हटाई जा चुकी फ़ाइल)
    if (op === 'batch') {
      const SHEET_OPS = {
        ensureSheet: (x) => rpc('ss_ensure_sheet', { p_ss: String(x.ss), p_sheet: String(x.sheet) }),
        deleteSheet: (x) => rpc('ss_delete_sheet', { p_ss: String(x.ss), p_sheet: String(x.sheet) }),
        appendRow:   (x) => rpc('ss_append_row', { p_ss: String(x.ss), p_sheet: String(x.sheet), p_cells: x.cells || [] }),
        setCells:    (x) => rpc('ss_set_cells', { p_ss: String(x.ss), p_sheet: String(x.sheet), p_row: x.row | 0, p_col: x.col | 0, p_values: x.values || [] }),
        deleteRow:   (x) => rpc('ss_delete_row', { p_ss: String(x.ss), p_sheet: String(x.sheet), p_row: x.row | 0 }),
        deleteRowsWhere: (x) => rpc('ss_delete_rows_where', { p_ss: String(x.ss), p_sheet: String(x.sheet), p_col: x.col | 0, p_value: String(x.value == null ? '' : x.value) }),
        deleteFile: async (x) => {
          const p = await rpc('ss_delete_file', { p_id: String(x.id) });
          if (p) await dropObject(p);
        }
      };
      const calls = Array.isArray(a.calls) ? a.calls.slice(0, 60) : [];
      let done = 0;
      for (const c of calls) {
        const fn = SHEET_OPS[c && c.op];
        if (!fn) throw new Error('batch में अमान्य op: ' + (c && c.op));
        try { await fn(c.args || {}); }
        catch (e) { if (!c.soft) { e.message = 'batch #' + (done + 1) + ': ' + e.message; throw e; } }
        done++;
      }
      return json({ ok: true, result: { done } });
    }

    switch (op) {
      // workbook/sheet ops → schema के ss_* RPC functions
      case 'loadAll':     return json({ ok: true, result: (await rpc('ss_get_all', { p_ss: String(a.ss) })) || {} });
      // मोबाइल ऐप: 'main' आख़िरी बार कब बदली (पूरा data दोबारा लाना है या नहीं)
      case 'mainStamp': {
        const r = await sb('/rest/v1/spreadsheets?id=eq.main&select=updated_at');
        return json({ ok: true, result: (r && r[0] && r[0].updated_at) || '' });
      }
      // सभी payment-स्प्रेडशीट (main छोड़कर) का "Payments" शीट कुल — एक ही server-side गणना
      // (पहले हर परियोजना को अलग loadAll करना पड़ता था → परियोजनाएँ पेज धीमा/Wait)
      case 'payTotals': {
        const sprs = await sb('/rest/v1/spreadsheets?select=id,name&id=neq.main') || [];
        const totals = {};
        sprs.forEach(s => { totals[s.name] = 0; });
        if (!sprs.length) return json({ ok: true, result: totals });
        const nameById = {}; sprs.forEach(s => { nameById[s.id] = s.name; });
        const ssIds = sprs.map(s => encodeURIComponent(s.id)).join(',');
        const shts = await sb('/rest/v1/sheets?select=id,spreadsheet_id&name=eq.Payments&spreadsheet_id=in.(' + ssIds + ')') || [];
        if (!shts.length) return json({ ok: true, result: totals });
        const ssBySheet = {}; shts.forEach(sh => { ssBySheet[sh.id] = sh.spreadsheet_id; });
        const shIds = shts.map(sh => encodeURIComponent(sh.id)).join(',');
        const rows = await sb('/rest/v1/sheet_rows?select=sheet_id,row_index,cells&sheet_id=in.(' + shIds + ')&order=row_index') || [];
        const hdr = {};  // sheet_id → {total, amtf}
        rows.forEach(r => { if (r.row_index === 1) { const c = r.cells || []; hdr[r.sheet_id] = { total: c.indexOf('TotalAmount'), amtf: c.indexOf('AmtF') }; } });
        rows.forEach(r => {
          if (r.row_index <= 1) return;
          const h = hdr[r.sheet_id]; if (!h) return;
          const c = r.cells || [];
          let v = 0;
          if (h.total >= 0 && c[h.total] !== '' && c[h.total] != null) v = Number(c[h.total]) || 0;
          else if (h.amtf >= 0) v = Number(c[h.amtf]) || 0;
          const nm = nameById[ssBySheet[r.sheet_id]];
          if (nm != null) totals[nm] = (totals[nm] || 0) + v;
        });
        return json({ ok: true, result: totals });
      }
      case 'listSS':      return json({ ok: true, result: (await rpc('ss_list_spreadsheets', {})) || [] });
      case 'createSS':    await rpc('ss_create_spreadsheet', { p_id: String(a.id), p_name: String(a.name) }); return json({ ok: true, result: a.id });
      case 'renameSS':    await rpc('ss_rename_spreadsheet', { p_id: String(a.id), p_name: String(a.name) }); return json({ ok: true, result: true });
      case 'deleteSS':    await rpc('ss_delete_spreadsheet', { p_id: String(a.id) }); return json({ ok: true, result: true });
      case 'ensureSheet': await rpc('ss_ensure_sheet', { p_ss: String(a.ss), p_sheet: String(a.sheet) }); return json({ ok: true, result: true });
      case 'deleteSheet': await rpc('ss_delete_sheet', { p_ss: String(a.ss), p_sheet: String(a.sheet) }); return json({ ok: true, result: true });
      case 'renameSheet': await rpc('ss_rename_sheet', { p_ss: String(a.ss), p_old: String(a.old), p_new: String(a.neu) }); return json({ ok: true, result: true });
      case 'appendRow':   return json({ ok: true, result: await rpc('ss_append_row', { p_ss: String(a.ss), p_sheet: String(a.sheet), p_cells: a.cells || [] }) });
      case 'setCells':    await rpc('ss_set_cells', { p_ss: String(a.ss), p_sheet: String(a.sheet), p_row: a.row | 0, p_col: a.col | 0, p_values: a.values || [] }); return json({ ok: true, result: true });
      case 'deleteRow':   await rpc('ss_delete_row', { p_ss: String(a.ss), p_sheet: String(a.sheet), p_row: a.row | 0 }); return json({ ok: true, result: true });
      case 'deleteRowsWhere': return json({ ok: true, result: await rpc('ss_delete_rows_where', { p_ss: String(a.ss), p_sheet: String(a.sheet), p_col: a.col | 0, p_value: String(a.value == null ? '' : a.value) }) });
      case 'clearRange':  await rpc('ss_clear_range', { p_ss: String(a.ss), p_sheet: String(a.sheet), p_row: a.row | 0, p_col: a.col | 0, p_nrows: a.nrows | 0, p_ncols: a.ncols | 0 }); return json({ ok: true, result: true });

      // file ops → Supabase Storage + files table
      case 'upload': {
        const id = crypto.randomUUID();
        const name = String(a.name || 'file');
        const mime = String(a.mime || 'application/octet-stream');
        const safe = safeKey(name);
        const p = 'f/' + id + '/' + safe;
        const bytes = Buffer.from(String(a.base64 || ''), 'base64');
        await sb('/storage/v1/object/' + BUCKET + '/' + encPath(p), {
          method: 'POST',
          headers: { 'content-type': mime, 'x-upsert': 'true' },
          body: bytes
        });
        await rpc('ss_register_file', { p_id: id, p_path: p, p_name: name, p_folder: String(a.folder || ''), p_mime: mime, p_size: bytes.length });
        return json({ ok: true, result: { id, name, mime, folder: String(a.folder || ''), created: new Date().toISOString(), url: publicUrl(p) } });
      }
      // बड़ी फ़ाइलें (function की ~6MB body-limit से बचने हेतु) — signed URL देकर ब्राउज़र सीधे Storage पर PUT करे
      case 'signUpload': {
        const id = crypto.randomUUID();
        const name = String(a.name || 'file');
        const safe = safeKey(name);
        const p = 'f/' + id + '/' + safe;
        const sign = async (key) => {
          const r = await sb('/storage/v1/object/upload/sign/' + BUCKET + '/' + encPath(key), { method: 'POST' });
          const tk = String((r && r.url) || '').match(/token=([^&]+)/);
          const token = tk ? decodeURIComponent(tk[1]) : ((r && r.token) || '');
          return baseUrl() + '/storage/v1/object/upload/sign/' + BUCKET + '/' + encPath(key) + '?token=' + encodeURIComponent(token);
        };
        const uploadUrl = await sign(p);
        const thumbUrl = a.thumb ? await sign(thumbKey(p)).catch(() => '') : '';   // सूची के लिए छोटी झलक
        return json({ ok: true, result: { id, path: p, name, uploadUrl, thumbUrl } });
      }
      // signed-URL अपलोड के बाद files-टेबल में पंजीकरण
      case 'registerFile': {
        await rpc('ss_register_file', { p_id: String(a.id), p_path: String(a.path), p_name: String(a.name || 'file'), p_folder: String(a.folder || ''), p_mime: String(a.mime || 'application/octet-stream'), p_size: a.size | 0 });
        return json({ ok: true, result: { id: String(a.id), name: String(a.name || ''), mime: String(a.mime || ''), folder: String(a.folder || ''), created: new Date().toISOString(), url: publicUrl(String(a.path)) } });
      }
      case 'fileSizes': {
        // { id: bytes } — सफ़ाई पेज पर "कितनी जगह बचेगी" दिखाने के लिए
        const ids = (Array.isArray(a.ids) ? a.ids : []).map(String).filter(x => /^[0-9a-fA-F-]{36}$/.test(x)).slice(0, 5000);
        const out = {};
        for (let i = 0; i < ids.length; i += 150) {
          const part = ids.slice(i, i + 150);
          const rows = await sb('/rest/v1/files?select=id,size&id=in.(' + part.join(',') + ')') || [];
          rows.forEach(r => { out[r.id] = Number(r.size) || 0; });
        }
        return json({ ok: true, result: out });
      }
      case 'fileRecord': {
        const r = await rpc('ss_file_by_id', { p_id: String(a.id) });
        return json({ ok: true, result: fileOut(r && r.id ? r : null) });
      }
      case 'listFolder': {
        const rows = await sb('/rest/v1/files?folder=eq.' + encodeURIComponent(String(a.folder || '')) + '&order=created_at.desc') || [];
        return json({ ok: true, result: rows.map(fileOut) });
      }
      case 'renameFile':  await rpc('ss_rename_file', { p_id: String(a.id), p_name: String(a.name) }); return json({ ok: true, result: true });
      case 'deleteFile': {
        const p = await rpc('ss_delete_file', { p_id: String(a.id) });
        if (p) await dropObject(p);
        return json({ ok: true, result: true });
      }
      case 'copyFile': {
        const src = await rpc('ss_file_by_id', { p_id: String(a.id) });
        if (!src || !src.id) return json({ ok: false, error: 'file नहीं मिली' }, 404);
        const nid = crypto.randomUUID();
        const name = String(a.name || src.name);
        const safe = safeKey(name);
        const dst = 'f/' + nid + '/' + safe;
        await sb('/storage/v1/object/copy', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ bucketId: BUCKET, sourceKey: src.path, destinationKey: dst })
        });
        await rpc('ss_register_file', { p_id: nid, p_path: dst, p_name: name, p_folder: String(a.folder !== undefined ? a.folder : src.folder), p_mime: src.mime || '', p_size: src.size || 0 });
        return json({ ok: true, result: { id: nid, name, mime: src.mime, folder: String(a.folder !== undefined ? a.folder : src.folder), created: new Date().toISOString(), url: publicUrl(dst) } });
      }

      // ── Road Estimator data (est_kv: store/id/data) ──────────
      // NOTE: Estimator per-user isolation फ़िलहाल टाला गया (estimator rebuild तक) — सभी users को सारा
      // estimator डेटा (MoRTH/MoRD master analysis सहित) दिखता है। सिर्फ़ 'master' store की EDIT admin-only है।
      case 'estAll': {
        const store = estStore(a.store);
        const rows = await sb('/rest/v1/est_kv?store=eq.' + encodeURIComponent(store) + '&select=id,data&order=id') || [];
        return json({ ok: true, result: rows });
      }
      case 'estPut': {
        const store = estStore(a.store);
        if (store === 'master') requireAdmin(auth);   // साझा Master Data सिर्फ़ Admin बदल सकता है
        await sb('/rest/v1/est_kv', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'Prefer': 'resolution=merge-duplicates' },
          body: JSON.stringify([{ store, id: String(a.id), data: a.data, updated_at: new Date().toISOString() }])
        });
        return json({ ok: true, result: true });
      }
      case 'estBulkPut': {
        const store = estStore(a.store);
        if (store === 'master') requireAdmin(auth);   // साझा Master Data सिर्फ़ Admin बदल सकता है
        const now = new Date().toISOString();
        const rows = (a.rows || []).map(r => ({ store, id: String(r.id), data: r.data, updated_at: now }));
        if (rows.length) await sb('/rest/v1/est_kv', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'Prefer': 'resolution=merge-duplicates' },
          body: JSON.stringify(rows)
        });
        return json({ ok: true, result: rows.length });
      }
      case 'estStamp':    return json({ ok: true, result: (await rpc('est_stamp', {})) || {} });
      case 'estFetchAll': return json({ ok: true, result: (await rpc('est_all', {})) || {} });
      case 'estDel': {
        const store = estStore(a.store);
        if (store === 'master') requireAdmin(auth);   // साझा Master Data सिर्फ़ Admin बदल सकता है
        await sb('/rest/v1/est_kv?store=eq.' + encodeURIComponent(store) + '&id=eq.' + encodeURIComponent(String(a.id)), { method: 'DELETE' });
        return json({ ok: true, result: true });
      }
      case 'estClear': {
        const store = estStore(a.store);
        if (store === 'master') requireAdmin(auth);   // साझा Master Data सिर्फ़ Admin बदल सकता है
        await sb('/rest/v1/est_kv?store=eq.' + encodeURIComponent(store), { method: 'DELETE' });
        return json({ ok: true, result: true });
      }

      default: return json({ ok: false, error: 'अज्ञात op: ' + op }, 400);
    }
  } catch (e) {
    return json({ ok: false, error: String(e.message || e) }, e && e._code ? e._code : 500);
  }
};
