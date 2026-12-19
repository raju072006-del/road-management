/* ═══════════════════════════════════════════════════════════════
   सड़क प्रबंधन — Mobile App (UI thread)
   सारा डेटा-काम engine (Web Worker) में होता है — यहाँ सिर्फ़ दिखाना,
   इसलिए app कभी hang नहीं होता। offline में भी सब काम; sync अपने-आप।
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var CFG = window.RMS_CONFIG || {};
  var VER = CFG.version || 'dev';
  var IS_NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  var DEFAULT_API = (!IS_NATIVE && /^https?:$/.test(location.protocol) && !/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname))
    ? location.origin : (CFG.api || '');

  /* ═══════════ icons (Material, Apache-2.0) ═══════════ */
  var I = {
    home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
    road: 'M2 20 6 4h2L4 20zm18 0L16 4h2l4 16zM11 4h2v3h-2zm0 6.5h2v3h-2zm0 6.5h2v3h-2z',
    proj: 'M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z',
    more: 'M4 8h4V4H4v4zm6 12h4v-4h-4v4zm-6 0h4v-4H4v4zm0-6h4v-4H4v4zm6 0h4v-4h-4v4zm6-10v4h4V4h-4zm-6 4h4V4h-4v4zm6 6h4v-4h-4v4zm0 6h4v-4h-4v4z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    camera: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    gallery: 'M22 16V4c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2zm-11-4 2.03 2.71L16 11l4 5H8l3-4zM2 6v14c0 1.1.9 2 2 2h14v-2H4V6H2z',
    file: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
    upload: 'M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z',
    sync: 'M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46A7.93 7.93 0 0 0 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74A7.93 7.93 0 0 0 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z',
    cloudOff: 'M19.35 10.04A7.49 7.49 0 0 0 12 4c-1.48 0-2.85.43-4.01 1.17l1.46 1.46A5.497 5.497 0 0 1 17.5 11.5v.5H19c1.66 0 3 1.34 3 3 0 1.13-.64 2.11-1.56 2.62l1.45 1.45C23.16 18.16 24 16.68 24 15c0-2.64-2.05-4.78-4.65-4.96zM3 5.27l2.75 2.74C2.56 8.15 0 10.77 0 14c0 3.31 2.69 6 6 6h11.73l2 2L21 20.73 4.27 4 3 5.27zM7.73 10l8 8H6c-2.21 0-4-1.79-4-4s1.79-4 4-4h1.73z',
    ok: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
    info: 'M11 15h2v2h-2zm0-8h2v6h-2zm.99-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z',
    chev: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    expand: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    del: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    open: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
    logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
    person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
    eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
    rupee: 'M13.66 7c-.56-1.18-1.76-2-3.16-2H6V3h12v2h-3.26c.48.58.84 1.26 1.05 2H18v2h-2.02c-.25 2.8-2.61 5-5.48 5h-.73l6.73 7h-2.77L7 14v-2h3.5c1.76 0 3.22-1.3 3.46-3H6V7h7.66z',
    download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
    pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z',
    ruler: 'M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 10H3V8h2v4h2V8h2v4h2V8h2v4h2V8h2v4h2V8h2v8z',
    mail: 'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
    wallet: 'M21 18v1c0 1.1-.9 2-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14c1.1 0 2 .9 2 2v1h-9a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
    folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
    layers: 'M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27-7.38 5.74zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z',
    clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
    archive: 'M20.54 5.23l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.16.55L3.46 5.23C3.17 5.57 3 6.02 3 6.5V19c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6.5c0-.48-.17-.93-.46-1.27zM12 17.5 6.5 12H10v-2h4v2h3.5L12 17.5zM5.12 5l.81-1h12l.94 1H5.12z',
    unarchive: 'M20.55 5.22l-1.39-1.68C18.88 3.21 18.47 3 18 3H6c-.47 0-.88.21-1.15.55L3.46 5.22C3.17 5.57 3 6.01 3 6.5V19a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6.5c0-.49-.17-.93-.45-1.28zM12 9.5l5.5 5.5H14v2h-4v-2H6.5L12 9.5zM5.12 5l.82-1h12l.93 1H5.12z',
    phone: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
    link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
    checklist: 'M22 7h-9v2h9V7zm0 8h-9v2h9v-2zM5.54 11 2 7.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 11zm0 8L2 15.46l1.41-1.41 2.12 2.12 4.24-4.24 1.41 1.41L5.54 19z',
    globe: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.92 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.987 7.987 0 0 1 5.08 16zm2.95-8H5.08a7.987 7.987 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z',
    route: 'M19 15.18V7c0-2.21-1.79-4-4-4s-4 1.79-4 4v10c0 1.1-.9 2-2 2s-2-.9-2-2V8.82C8.16 8.4 9 7.3 9 6c0-1.66-1.34-3-3-3S3 4.34 3 6c0 1.3.84 2.4 2 2.82V17c0 2.21 1.79 4 4 4s4-1.79 4-4V7c0-1.1.9-2 2-2s2 .9 2 2v8.18A2.996 2.996 0 0 0 18 21c1.66 0 3-1.34 3-3 0-1.3-.84-2.4-2-2.82z',
    play: 'M8 5v14l11-7z',
    pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
    stop: 'M6 6h12v12H6z',
    flag: 'M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z',
    gps: 'M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0 0 13 3.06V1h-2v2.06A8.994 8.994 0 0 0 3.06 11H1v2h2.06A8.994 8.994 0 0 0 11 20.94V23h2v-2.06A8.994 8.994 0 0 0 20.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z',
    share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
    work: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z'
  };
  function ic(n, cls) { return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[n] + '"/></svg>'; }

  /* ═══════════ helpers ═══════════ */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function S(v) { return v == null ? '' : String(v).trim(); }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isNaN(n) ? 0 : n; }
  function fmtAmt(v) {
    var n = num(v);
    if (!n) return '—';
    if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
    if (n >= 1e5) return '₹' + (n / 1e5).toFixed(2) + ' L';
    if (n >= 1e3) return '₹' + (n / 1e3).toFixed(1) + ' K';
    return '₹' + n.toLocaleString('en-IN');
  }
  function lakh(v) { var n = num(v); return n ? String(+(n / 1e5).toFixed(5)) : ''; }
  function fromLakh(v) { var n = num(v); return n ? String(Math.round(n * 1e5)) : ''; }
  function km(v) { var n = num(v); return n ? (Math.round(n * 1000) / 1000) + ' km' : '—'; }
  function pad2(n) { return ('0' + n).slice(-2); }
  /* किसी भी रूप की तारीख → yyyy-mm-dd (date input के लिए) */
  function toISO(s) {
    s = S(s);
    if (!s) return '';
    var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s);
    if (m) return m[3] + '-' + pad2(m[2]) + '-' + pad2(m[1]);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    var d = new Date(s);
    return isNaN(d) ? '' : d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function toDMY(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(S(iso)); return m ? m[3] + '/' + m[2] + '/' + m[1] : S(iso); }
  function fmtDate(s) { s = S(s); if (!s) return '—'; var iso = toISO(s); return iso ? toDMY(iso) : s; }
  function ago(t) {
    if (!t) return 'कभी नहीं';
    var d = (Date.now() - t) / 1000;
    if (d < 45) return 'अभी';
    if (d < 3600) return Math.round(d / 60) + ' मिनट पहले';
    if (d < 86400) return Math.round(d / 3600) + ' घंटे पहले';
    return Math.round(d / 86400) + ' दिन पहले';
  }
  function bytes(n) { n = +n || 0; if (n > 1048576) return (n / 1048576).toFixed(1) + ' MB'; if (n > 1024) return Math.round(n / 1024) + ' KB'; return n + ' B'; }
  function ext(name) { var m = /\.([a-z0-9]+)$/i.exec(S(name)); return m ? m[1].toLowerCase() : ''; }
  function isImg(name) { return /^(jpe?g|png|webp|gif|heic|heif|bmp)$/.test(ext(name)); }
  /* फोटो-सेक्शन में दिखने वाली फ़ाइल: चित्र हो और "दस्तावेज़" के रूप में न जोड़ी गई हो */
  /* फोटो वही जो: चित्र हो, "दस्तावेज़" के रूप में न जोड़ी गई हो, और (GPS/समय टैग हो या Site Photographs/सड़क की फोटो हो) —
     बाकी (PDF, स्कैन पत्र, आकलन आदि श्रेणियों के चित्र) दस्तावेज़ — उन पर GPS मुहर/परत नहीं */
  function isPhoto(d) {
    if (!d || !isImg(d.File_Name)) return false;
    var pm = String(d.Photo_Meta || '');
    if (/"doc"\s*:\s*1/.test(pm)) return false;
    var c = S(d.Category_No);          // Site Photographs (7) या सड़क की फोटो; बाकी श्रेणियाँ हमेशा दस्तावेज़
    return !c || c === '7';
  }
  function fileKind(name) {
    var e = ext(name);
    if (e === 'pdf') return ['f-pdf', 'PDF'];
    if (isImg(name)) return ['f-img', 'IMG'];
    if (/^docx?$/.test(e)) return ['f-doc', 'DOC'];
    if (/^(xlsx?|csv)$/.test(e)) return ['f-xls', 'XLS'];
    return ['f-oth', (e || 'FILE').slice(0, 4).toUpperCase()];
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function stamp() { var d = new Date(); return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()); }
  function splitIds(s) { return S(s).split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var STATUS_P = { Running: ['चालू', 'b-info'], Pending: ['लंबित', 'b-warn'], Completed: ['पूर्ण', 'b-ok'], Dumped: ['Dump', 'b-mute'] };
  function pBadge(st) { var x = STATUS_P[S(st)] || [S(st) || '—', 'b-mute']; return '<span class="badge ' + x[1] + '">' + esc(x[0]) + '</span>'; }
  function rBadge(st) { return S(st) === 'Dumped' ? '<span class="badge b-mute">Dump</span>' : ''; }

  /* ═══════════ engine (worker) client ═══════════ */
  var Engine = (function () {
    var w = new Worker('engine/engine.js?v=' + VER);
    var seq = 0, waits = {}, ls = {};
    w.onmessage = function (e) {
      var m = e.data || {};
      if (m.type === 'reply') {
        var p = waits[m.id]; delete waits[m.id];
        if (p) { if (m.error) p.rej(new Error(m.error)); else p.res(m.result); }
        return;
      }
      (ls[m.type] || []).forEach(function (f) { try { f(m); } catch (er) { console.error(er); } });
    };
    w.onerror = function (e) { console.error('engine', e); toast('इंजन त्रुटि: ' + (e.message || 'अज्ञात'), 'err'); };
    return {
      call: function (cmd, args) {
        return new Promise(function (res, rej) { var id = ++seq; waits[id] = { res: res, rej: rej }; w.postMessage({ id: id, cmd: cmd, args: args || {} }); });
      },
      on: function (t, f) { (ls[t] = ls[t] || []).push(f); }
    };
  })();
  /* Code.gs function बुलाओ — result.success=false पर error */
  function code(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return Engine.call('call', { fn: fn, args: args }).then(function (r) {
      if (r && r.success === false) throw new Error(r.msg || r.message || 'सहेजा नहीं जा सका');
      return r;
    });
  }

  /* ═══════════ state ═══════════ */
  var App = {
    D: null, X: null, ST: {},
    ui: { roads: { q: '', f: 'all' }, projects: { q: '', f: 'all' }, tabs: {} },
    prefs: lsGet('rms_prefs', { geo: true, quality: 'normal' }),
    scroll: {},
    cur: null
  };
  function savePrefs() { lsSet('rms_prefs', App.prefs); }
  if (!App.prefs.qv) { App.prefs.quality = 'orig'; App.prefs.qv = 2; savePrefs(); }

  function indexData() {
    var D = App.D, X = { road: {}, proj: {}, prByProj: {}, prByRoad: {}, docsByProj: {}, docsByRoad: {}, secByRoad: {}, letByProj: {}, finByProj: {}, billByProj: {},
      work: {}, sv: {}, svByRoad: {}, svByProj: {}, ptsBySv: {}, docsBySv: {} };
    (D.roads || []).forEach(function (r) { X.road[S(r.Road_ID)] = r; });
    (D.projects || []).forEach(function (p) { X.proj[S(p.Project_ID)] = p; });
    function push(map, k, v) { if (!k) return; (map[k] = map[k] || []).push(v); }
    (D.projRoads || []).forEach(function (x) { push(X.prByProj, S(x.Project_ID), x); push(X.prByRoad, S(x.Road_ID), x); });
    (D.docs || []).forEach(function (d) {
      if (S(d.Project_ID)) push(X.docsByProj, S(d.Project_ID), d);
      else splitIds(d.Road_IDs).forEach(function (rid) { push(X.docsByRoad, rid, d); });
    });
    (D.sections || []).forEach(function (s) { push(X.secByRoad, S(s.Road_ID), s); });
    (D.letters || []).forEach(function (l) { push(X.letByProj, S(l.Project_ID), l); });
    (D.finance || []).forEach(function (f) { push(X.finByProj, S(f.Project_ID), f); });
    (D.bills || []).forEach(function (b) { push(X.billByProj, S(b.Project_ID), b); });
    // सड़क पर काम: चालू परियोजना (सड़क पूर्ण नहीं) → 'run' ; लंबित परियोजना → 'pend'
    (D.projRoads || []).forEach(function (pr) {
      var p = X.proj[S(pr.Project_ID)], rid = S(pr.Road_ID); if (!p || !rid) return;
      var ps = S(p.Status), rs = S(pr.Road_Status);
      if (rs === 'Completed') return;            // इस सड़क का काम पूरा — परियोजना चलती रहे तब भी
      var w = X.work[rid] || (X.work[rid] = { run: [], pend: [] });
      if (ps === 'Running') w.run.push(p);
      else if (ps === 'Pending' || (rs === 'Pending' && ps !== 'Completed' && ps !== 'Dumped')) w.pend.push(p);
    });
    (D.surveys || []).forEach(function (s) {
      var id = S(s.Survey_ID); X.sv[id] = s;
      if (S(s.Road_ID)) push(X.svByRoad, S(s.Road_ID), s);
      if (S(s.Project_ID)) push(X.svByProj, S(s.Project_ID), s);
    });
    (D.surveyPts || []).forEach(function (p) { push(X.ptsBySv, S(p.Survey_ID), p); });
    (D.docs || []).forEach(function (d) { var t = parseTag(d); if (t && t.sv) push(X.docsBySv, String(t.sv), d); });
    App.X = X;
  }
  function loadData() {
    return Engine.call('snapshot').then(function (d) { App.D = d; indexData(); return d; });
  }
  function pname(p) { return S(p && (p.Project_Name || p.Project_ID)); }
  function pendingLink(l) { return /^pending:\/\//.test(S(l)); }

  /* ═══════════ हिन्दी टाइपिंग (अंग्रेज़ी अक्षरों से) ═══════════
     किसी भी लिखने वाले खाने में "sadak" लिखें → ऊपर पट्टी में सड़क / सडक … ; space दबाते ही पहला शब्द लग जाता है।
     सुझाव Google Input Tools से (internet हो तो); न हो तो ऐप का अपना बदलाव-नियम। बड़े अक्षरों वाले शब्द (BC, PWD) अंग्रेज़ी ही रहते हैं। */
  var HI = { on: lsGet('rms_hi', false), el: null, bar: null, cache: {}, word: '', ws: 0, busy: false, t: null, seq: 0 };
  function hiEligible(el) {
    if (!el || el.readOnly || el.disabled || el.dataset.nohi != null) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName !== 'INPUT') return false;
    var ty = (el.getAttribute('type') || 'text').toLowerCase(), im = (el.getAttribute('inputmode') || '').toLowerCase();
    if (ty !== 'text' && ty !== 'search') return false;
    if (/numeric|decimal|url|email|tel/.test(im)) return false;
    if (/username|password|email|url/.test(el.getAttribute('autocomplete') || '') || el.id === 'lu' || el.id === 'la') return false;
    return true;
  }
  /* बिना internet: सरल नियम (ITRANS जैसा) */
  var HI_V = [['aa', 'आ', 'ा'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'], ['ri', 'ऋ', 'ृ'],
    ['a', 'अ', ''], ['A', 'आ', 'ा'], ['i', 'इ', 'ि'], ['I', 'ई', 'ी'], ['u', 'उ', 'ु'], ['U', 'ऊ', 'ू'], ['e', 'ए', 'े'], ['E', 'ऐ', 'ै'], ['o', 'ओ', 'ो'], ['O', 'औ', 'ौ']];
  var HI_C = [['ksh', 'क्ष'], ['chh', 'छ'], ['gya', 'ज्ञ'], ['shr', 'श्र'], ['tr', 'त्र'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['Th', 'ठ'], ['Dh', 'ढ'], ['th', 'थ'], ['dh', 'ध'],
    ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'], ['Sh', 'ष'], ['ng', 'ङ'], ['ny', 'ञ'], ['k', 'क'], ['g', 'ग'], ['c', 'क'], ['j', 'ज'], ['T', 'ट'], ['D', 'ड'], ['R', 'ड़'], ['N', 'ण'], ['t', 'त'], ['d', 'द'],
    ['n', 'न'], ['p', 'प'], ['f', 'फ़'], ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['h', 'ह'], ['z', 'ज़'], ['q', 'क़'], ['x', 'क्स']];
  function hiMatch(list, w, i) { for (var k = 0; k < list.length; k++) if (w.substr(i, list[k][0].length) === list[k][0]) return list[k]; return null; }
  function hiRule(w) {
    var out = '', i = 0, prevC = false;
    while (i < w.length) {
      var c = hiMatch(HI_C, w, i);
      if (c) {
        // n/m + व्यंजन → अनुस्वार (संबंध, पंप)
        if ((c[0] === 'n' || c[0] === 'm') && i > 0 && !prevC && hiMatch(HI_C, w, i + 1) && !hiMatch(HI_V, w, i + 1)) { out += 'ं'; i++; prevC = false; continue; }
        if (prevC) out += '्';
        out += c[1]; i += c[0].length; prevC = true; continue;
      }
      var v = hiMatch(HI_V, w, i);
      if (v) { out += prevC ? v[2] : v[1]; i += v[0].length; prevC = false; continue; }
      out += w[i]; i++; prevC = false;
    }
    return out;
  }
  function hiFetch(w) {
    if (HI.cache[w]) return Promise.resolve(HI.cache[w]);
    if (navigator.onLine === false) return Promise.resolve(null);
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 1800);
    return fetch('https://inputtools.google.com/request?text=' + encodeURIComponent(w) + '&itc=hi-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(to);
        var c = j && j[0] === 'SUCCESS' && j[1] && j[1][0] && j[1][0][1];
        if (c && c.length) { HI.cache[w] = c; return c; }
        return null;
      }).catch(function () { clearTimeout(to); return null; });
  }
  function hiCands(w) { return (HI.cache[w] || [hiRule(w)]); }
  function hiKeepEnglish(w) { return w.length > 1 && w === w.toUpperCase(); }   // BC, PWD, MDR
  /* caret से ठीक पहले का अंग्रेज़ी शब्द */
  function hiWordAt(el) {
    var p = el.selectionStart; if (p == null) return null;
    var m = /[A-Za-z]+$/.exec(el.value.slice(0, p));
    return m ? { w: m[0], s: p - m[0].length, e: p } : null;
  }
  function hiReplace(el, s, e, txt) {
    el.setRangeText(txt, s, e, 'end');
    HI.busy = true; el.dispatchEvent(new Event('input', { bubbles: true })); HI.busy = false;
  }
  function hiBar() {
    if (HI.bar) return HI.bar;
    var b = document.createElement('div'); b.className = 'hibar'; b.hidden = true;
    document.body.appendChild(b);
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); });   // खाने से focus न हटे
    b.addEventListener('click', function (e) {
      var t = e.target.closest('[data-hi]'); if (!t || !HI.el) return;
      var k = t.dataset.hi;
      if (k === 'tg') { hiSet(!HI.on); return; }
      var cur = hiWordAt(HI.el); if (!cur) return;
      hiReplace(HI.el, cur.s, cur.e, k === 'en' ? cur.w + ' ' : t.textContent + ' ');
      hiPaint();
    });
    HI.bar = b; return b;
  }
  function hiPos() {
    var b = HI.bar; if (!b || b.hidden) return;
    var vv = window.visualViewport, bottom = 0;
    if (vv) bottom = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
    b.style.bottom = bottom + 'px';
  }
  function hiPaint() {
    var b = hiBar(), el = HI.el;
    if (!HI.on || !el || document.activeElement !== el || !hiEligible(el)) { b.hidden = true; return; }
    var cur = hiWordAt(el), h = '<button type="button" class="tg on" data-hi="tg" title="English पर जाएँ">हि</button>';
    if (!cur) h += '<span class="hint">अंग्रेज़ी अक्षरों में लिखें → हिन्दी (जैसे sadak → सड़क), space से लगेगा</span>';
    else if (hiKeepEnglish(cur.w)) h += '<span class="hint">बड़े अक्षर — अंग्रेज़ी ही रहेगा</span><button type="button" data-hi="en" class="c">' + esc(cur.w) + '</button>';
    else h += hiCands(cur.w).slice(0, 5).map(function (c, i) { return '<button type="button" data-hi="c" class="c' + (i ? '' : ' first') + '">' + esc(c) + '</button>'; }).join('') + '<button type="button" data-hi="en" class="c en">' + esc(cur.w) + '</button>';
    b.innerHTML = h; b.hidden = false; hiPos();
  }
  /* ऊपर की पट्टी का EN | हि बटन */
  function hiSet(on) {
    HI.on = !!on; lsSet('rms_hi', HI.on);
    toast(HI.on ? 'हिन्दी टाइपिंग चालू — अंग्रेज़ी अक्षरों में लिखें, space से हिन्दी शब्द लगेगा' : 'English टाइपिंग', 'ok');
    paintLang(); hiPaint();
    if (HI.on && HI.el && document.body.contains(HI.el)) { try { HI.el.focus(); } catch (e) {} }
  }
  function paintLang() {
    var b = $('#langpill'); if (!b) return;
    b.innerHTML = '<span class="' + (HI.on ? '' : 'on') + '">EN</span><span class="' + (HI.on ? 'on' : '') + '">हि</span>';
    b.setAttribute('aria-label', HI.on ? 'हिन्दी टाइपिंग चालू' : 'English टाइपिंग');
  }
  function hiOnInput(e) {
    if (HI.busy) return;
    var el = e.target; if (!hiEligible(el)) return;
    HI.el = el;
    if (!HI.on) { if (HI.bar) HI.bar.hidden = true; return; }
    var p = el.selectionStart, before = el.value.slice(0, p);
    // शब्द के बाद space / विराम लगा → पहला सुझाव लगा दो
    var m = /([A-Za-z]+)([ \n.,?!।;:)\-])$/.exec(before);
    if (m && !hiKeepEnglish(m[1]) && (e.inputType || '').indexOf('delete') !== 0) {
      var w = m[1], s = p - m[0].length, eW = s + w.length;
      var put = function (c) {
        if (el.value.slice(s, eW) !== w) return;   // इस बीच बदल गया
        var keep = el.selectionStart - eW;
        el.setRangeText(c, s, eW, 'preserve');
        var np = s + c.length + Math.max(1, keep); el.setSelectionRange(np, np);
        HI.busy = true; el.dispatchEvent(new Event('input', { bubbles: true })); HI.busy = false;
        hiPaint();
      };
      if (HI.cache[w]) put(HI.cache[w][0]);
      else hiFetch(w).then(function (c) { put(c ? c[0] : hiRule(w)); });
      return;
    }
    hiPaint();
    var cur = hiWordAt(el);
    if (cur && !HI.cache[cur.w] && !hiKeepEnglish(cur.w)) {
      clearTimeout(HI.t); var seq = ++HI.seq;
      HI.t = setTimeout(function () { hiFetch(cur.w).then(function () { if (seq === HI.seq) hiPaint(); }); }, 110);
    }
  }
  document.addEventListener('input', hiOnInput, true);
  document.addEventListener('focusin', function (e) { if (hiEligible(e.target)) { HI.el = e.target; hiPaint(); } });
  document.addEventListener('focusout', function () { setTimeout(function () { if (!hiEligible(document.activeElement) && HI.bar) HI.bar.hidden = true; }, 60); });
  document.addEventListener('selectionchange', function () { if (HI.el && document.activeElement === HI.el && HI.bar && !HI.bar.hidden) hiPaint(); });
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', hiPos); window.visualViewport.addEventListener('scroll', hiPos); }

  /* ═══════════ toasts ═══════════ */
  function toast(msg, kind, ms) {
    var box = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = (kind === 'err' ? ic('info', 's') : kind === 'ok' ? ic('ok', 's') : '') + '<span>' + esc(msg) + '</span>';
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 260); }, ms || (kind === 'err' ? 4200 : 2600));
  }

  /* ═══════════ overlays (sheet/dialog/viewer) — Android back से बंद ═══════════ */
  var OV = [], ignorePop = 0, popWaiters = [];
  function pushOverlay(o) { OV.push(o); history.pushState({ ov: OV.length }, ''); }
  function closeTop(viaPop) {
    var o = OV.pop();
    if (!o) return Promise.resolve();
    o.close();
    if (viaPop) return Promise.resolve();
    return new Promise(function (res) { ignorePop++; popWaiters.push(res); history.back(); });
  }
  window.addEventListener('popstate', function () {
    if (ignorePop) { ignorePop--; var w = popWaiters.shift(); if (w) setTimeout(w, 0); return; }
    if (OV.length) closeTop(true);
  });

  function sheet(opts) {
    var layer = $('#layer');
    var scrim = document.createElement('div'); scrim.className = 'scrim';
    var el = document.createElement('div'); el.className = 'sheet'; el.setAttribute('role', 'dialog');
    el.innerHTML = '<div class="grab"></div>' +
      (opts.title ? '<div class="sh-h"><h2>' + esc(opts.title) + '</h2>' + (opts.sub ? '<p>' + esc(opts.sub) + '</p>' : '') + '</div>' : '') +
      '<div class="sh-b"></div>';
    var body = $('.sh-b', el);
    if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
    layer.appendChild(scrim); layer.appendChild(el);
    var h = {
      el: el, body: body,
      close: function () {
        el.classList.add('closing'); scrim.classList.add('closing');
        setTimeout(function () { el.remove(); scrim.remove(); }, 210);
        if (opts.onClose) opts.onClose();
      },
      dismiss: function () { return closeTop(false); }
    };
    scrim.addEventListener('click', function () { if (!opts.sticky) h.dismiss(); });
    pushOverlay(h);
    if (opts.mount) opts.mount(h);
    return h;
  }
  function confirmDlg(title, msg, okText, danger) {
    return new Promise(function (res) {
      var done = false;
      var h = sheet({
        title: title, sub: msg,
        body: '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द करें</button><button class="btn ' + (danger ? 'danger' : '') + '" data-x="yes">' + esc(okText || 'ठीक है') + '</button></div>',
        onClose: function () { if (!done) { done = true; res(false); } },
        mount: function (hh) {
          $('[data-x=no]', hh.el).onclick = function () { hh.dismiss(); };
          $('[data-x=yes]', hh.el).onclick = function () { done = true; hh.dismiss().then(function () { res(true); }); };
        }
      });
    });
  }
  function actionSheet(title, items) {
    return new Promise(function (res) {
      var chosen = null;
      sheet({
        title: title,
        body: items.map(function (it, i) {
          return '<button class="opt" data-i="' + i + '"><span class="o-ic ' + (it.tone || '') + '">' + ic(it.icon) + '</span><span>' + esc(it.label) + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</span></button>';
        }).join(''),
        onClose: function () { if (chosen === null) res(null); },
        mount: function (h) {
          $$('.opt', h.el).forEach(function (b) {
            b.onclick = function () { chosen = items[+b.dataset.i]; h.dismiss().then(function () { res(chosen); }); };
          });
        }
      });
    });
  }

  /* ═══════════ router ═══════════ */
  var ROUTES = [];
  function route(re, fn, opt) { ROUTES.push({ re: re, fn: fn, opt: opt || {} }); }
  function go(path, replace) {
    if (replace) location.replace('#' + path); else location.hash = '#' + path;
  }
  function back(fallback) {
    if (history.length > 1 && App.cur && App.cur.depth > 0) history.back();
    else go(fallback || '/home', true);
  }
  function curPath() { return (location.hash || '#/home').slice(1) || '/home'; }

  function render() {
    // खुले overlays बंद (route बदला)
    while (OV.length) { var o = OV.pop(); o.close(); }
    var path = curPath();
    if (App.cur) App.scroll[App.cur.path] = $('#view').scrollTop;
    if (!App.ST.loggedIn) { renderLogin(); return; }
    for (var i = 0; i < ROUTES.length; i++) {
      var m = ROUTES[i].re.exec(path);
      if (!m) continue;
      var params = m.slice(1).map(function (x) { return x == null ? x : decodeURIComponent(x); });
      App.cur = { path: path, fn: ROUTES[i].fn, params: params, opt: ROUTES[i].opt, depth: ROUTES[i].opt.tab ? 0 : 1 };
      $('#bottomnav').classList.toggle('hide', !ROUTES[i].opt.tab);
      paintNav(ROUTES[i].opt.tab);
      var view = $('#view');
      if (SVMAP && !(SVMAP.el && SVMAP.el.closest && SVMAP.el.closest('#layer'))) { try { SVMAP.destroy(); } catch (e) {} SVMAP = null; }
      view.innerHTML = '';
      $('#topbar').classList.remove('raised');
      try { ROUTES[i].fn.apply(null, [view].concat(params)); }
      catch (e) { console.error(e); view.innerHTML = emptyHtml('info', 'कुछ गड़बड़ हुई', e.message); }
      paintSvBar();
      var y = App.scroll[path];
      view.scrollTop = (y && ROUTES[i].opt.keepScroll) ? y : 0;
      return;
    }
    go('/home', true);
  }
  /* data बदला (pull/sync) → मौजूदा screen दोबारा (forms नहीं) */
  function rerender() {
    if (!App.cur || App.cur.opt.form || OV.length) return;
    var view = $('#view'), y = view.scrollTop;
    view.innerHTML = '';
    try { App.cur.fn.apply(null, [view].concat(App.cur.params)); } catch (e) { console.error(e); }
    view.scrollTop = y;
  }

  /* ═══════════ chrome: topbar / nav / sync pill ═══════════ */
  function topbar(o) {
    var h = '<div class="tb-row ' + (o.back ? 'back' : '') + '">';
    if (o.back) h += '<button class="icon-btn" data-back aria-label="पीछे">' + ic('back') + '</button>';
    h += '<div class="grow"><div class="tb-title ' + (o.back ? 'sm' : '') + '">' + esc(o.title) + '</div>' + (o.sub ? '<div class="tb-sub">' + esc(o.sub) + '</div>' : '') + '</div>';
    (o.actions || []).forEach(function (a, i) { h += '<button class="icon-btn" data-tba="' + i + '" aria-label="' + esc(a.label || '') + '">' + ic(a.icon) + '</button>'; });
    h += '<button class="lang-pill" id="langpill" title="हिन्दी / English टाइपिंग"></button>';
    if (o.sync !== false) h += '<button class="sync-pill" id="syncpill"></button>';
    h += '</div>';
    var tb = $('#topbar');
    tb.innerHTML = h;
    $$('[data-tba]', tb).forEach(function (b) { b.onclick = o.actions[+b.dataset.tba].onClick; });
    var bk = $('[data-back]', tb);
    if (bk) bk.onclick = function () { back(o.backTo); };
    var sp = $('#syncpill');
    if (sp) sp.onclick = function () { go('/sync'); };
    var lp = $('#langpill');
    if (lp) { lp.addEventListener('pointerdown', function (e) { e.preventDefault(); }); lp.onclick = function () { hiSet(!HI.on); }; }
    paintSync(); paintLang();
  }
  function paintSync() {
    var sp = $('#syncpill'); if (!sp) return;
    var st = App.ST, n = (st.pending || 0) + (st.pendingFiles || 0);
    var cls = 'ok', txt = 'सिंक';
    if (st.needLogin) { cls = 'err'; txt = 'लॉगिन'; }
    else if (st.syncing) { cls = 'busy pending'; txt = n ? n + ' भेज रहे' : 'सिंक…'; }
    else if (!st.online) { cls = 'off'; txt = n ? 'ऑफ़लाइन · ' + n : 'ऑफ़लाइन'; }
    else if (n) { cls = 'pending'; txt = n + ' बाकी'; }
    else if (st.error) { cls = 'err'; txt = 'त्रुटि'; }
    sp.className = 'sync-pill ' + cls;
    sp.innerHTML = (st.syncing ? '<span class="spin"></span>' : (!st.online && !st.needLogin ? ic('cloudOff', 'xs') : '<span class="dot"></span>')) + esc(txt);
  }
  var NAV = [['home', '/home', 'होम', 'home'], ['roads', '/roads', 'सड़कें', 'road'], ['projects', '/projects', 'परियोजनाएँ', 'proj'], ['survey', '/surveys', 'सर्वे', 'route'], ['more', '/more', 'अधिक', 'more']];
  function paintNav(active) {
    var nav = $('#bottomnav');
    if (!nav.dataset.built) {
      nav.innerHTML = NAV.map(function (n) {
        return '<button class="nav-item" data-nav="' + n[0] + '"><span class="pill">' + ic(n[3]) + '</span>' + n[2] + '</button>';
      }).join('');
      $$('.nav-item', nav).forEach(function (b) {
        b.onclick = function () {
          var n = NAV.filter(function (x) { return x[0] === b.dataset.nav; })[0];
          if (curPath() === n[1]) { $('#view').scrollTo({ top: 0, behavior: 'smooth' }); return; }
          go(n[1], true);
        };
      });
      nav.dataset.built = '1';
    }
    $$('.nav-item', nav).forEach(function (b) { b.classList.toggle('on', b.dataset.nav === active); });
    var more = $('[data-nav=more]', nav), n = (App.ST.pending || 0) + (App.ST.pendingFiles || 0);
    var bd = $('.nbadge', more);
    if (App.ST.needLogin) n = '!';
    if (n) { if (!bd) { bd = document.createElement('span'); bd.className = 'nbadge'; more.appendChild(bd); } bd.textContent = n; }
    else if (bd) bd.remove();
  }
  /* scroll पर topbar में परछाईं */
  function bindScrollShadow() {
    var v = $('#view'), tb = $('#topbar');
    v.addEventListener('scroll', function () { tb.classList.toggle('raised', v.scrollTop > 4); }, { passive: true });
  }

  function emptyHtml(icon, title, text, btn) {
    return '<div class="empty"><div class="e-ic">' + ic(icon) + '</div><h3>' + esc(title) + '</h3>' + (text ? '<p>' + esc(text) + '</p>' : '') + (btn || '') + '</div>';
  }
  function noData(view) {
    view.innerHTML = '<div class="page">' + emptyHtml('cloudOff', 'डेटा अभी फ़ोन में नहीं है',
      'पहली बार सारा डेटा लाने के लिए internet चाहिए। उसके बाद ऐप बिना internet भी चलेगा।',
      '<button class="btn" id="nd-sync">' + ic('sync', 's') + ' अभी डेटा लाएँ</button>') + '</div>';
    $('#nd-sync').onclick = function () { doSync(true); };
  }

  /* ═══════════ incremental list (बड़ी सूची भी तुरंत) ═══════════ */
  function lazyList(container, items, rowFn, step) {
    step = step || 40;
    var shown = 0, io = null;
    var sentinel = document.createElement('div'); sentinel.className = 'sentinel';
    function more() {
      var html = '';
      for (var i = shown; i < Math.min(items.length, shown + step); i++) html += rowFn(items[i], i);
      sentinel.insertAdjacentHTML('beforebegin', html);
      shown = Math.min(items.length, shown + step);
      if (shown >= items.length && io) { io.disconnect(); sentinel.remove(); }
    }
    container.appendChild(sentinel);
    more();
    if (shown < items.length && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) more(); }, { root: $('#view'), rootMargin: '600px' });
      io.observe(sentinel);
    } else if (shown < items.length) { while (shown < items.length) more(); }
  }

  /* ═══════════════════════════ LOGIN ═══════════════════════════ */
  function renderLogin(opt) {
    opt = opt || {};
    $('#bottomnav').classList.add('hide');
    $('#topbar').innerHTML = '';
    App.cur = null;
    /* सर्वर का पता तय है (APK में बना हुआ / वेबसाइट का अपना पता) — पूछा नहीं जाता.
       सिर्फ़ local जाँच के लिए: नीचे संस्करण वाली पंक्ति पर 5 बार टैप → पता बदलने का खाना. */
    var api = (opt.relogin && App.ST.api) || DEFAULT_API || App.ST.api || '';
    var view = $('#view');
    view.innerHTML =
      '<div class="login">' +
      '<img class="lg-logo" src="icons/icon-192.png" alt="">' +
      '<h1>सड़क प्रबंधन</h1>' +
      '<p class="lead">' + (opt.relogin ? 'सिंक जारी रखने के लिए दोबारा पासवर्ड डालें। आपका कोई काम नहीं खोएगा।' : 'अपने खाते से लॉगिन करें') + '</p>' +
      '<form class="form" id="lf" autocomplete="on">' +
      '<div class="field"><label for="lu">यूज़र ID</label><input id="lu" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required value="' + esc(App.ST.user || '') + '"' + (opt.relogin ? ' readonly' : '') + '></div>' +
      '<div class="field"><label for="lp">पासवर्ड</label><div class="pw"><input id="lp" name="password" type="password" autocomplete="current-password" required><button type="button" class="icon-btn" id="lpe" aria-label="पासवर्ड दिखाएँ">' + ic('eye', 's') + '</button></div></div>' +
      '<div id="lapi-w" hidden class="field"><label for="la">सर्वर (वेबसाइट) का पता</label><input id="la" type="url" inputmode="url" placeholder="https://आपकी-साइट.netlify.app" value="' + esc(api) + '"><div class="hint">वही पता जिससे आप वेबसाइट खोलते हैं</div></div>' +
      '<div id="lerr"></div>' +
      '<button class="btn block" id="lb" type="submit">लॉगिन करें</button>' +
      (opt.relogin ? '<button type="button" class="btn ghost block" id="lskip">बाद में (ऑफ़लाइन काम जारी रखें)</button>' : '') +
      '</form>' +
      '<div class="foot" id="lver">Road Management System · v' + esc(VER) + '</div>' +
      '</div>';
    $('#lpe').onclick = function () { var p = $('#lp'); p.type = p.type === 'password' ? 'text' : 'password'; };
    var vt = 0; $('#lver').onclick = function () { if (++vt >= 5 && !opt.relogin) { $('#lapi-w').hidden = false; $('#la').focus(); } };
    if ($('#lskip')) $('#lskip').onclick = function () { App.skipRelogin = true; render(); };
    $('#lf').onsubmit = function (e) {
      e.preventDefault();
      doLogin(false);
    };
    function doLogin(discard) {
      var btn = $('#lb'), err = $('#lerr');
      err.innerHTML = '';
      btn.disabled = true; btn.innerHTML = '<span class="spin" style="display:inline-block"></span> जाँच हो रही है…';
      Engine.call('login', { user: $('#lu').value.trim(), pass: $('#lp').value, api: $('#la').value.trim() || api, discard: discard })
        .then(function (r) {
          if (r && r.needDiscard) {
            return confirmDlg('बिना सिंक किए बदलाव', r.message, 'हटाकर आगे बढ़ें', true).then(function (ok) {
              if (ok) doLogin(true); else { btn.disabled = false; btn.textContent = 'लॉगिन करें'; }
            });
          }
          if (!r || !r.success) throw new Error((r && r.message) || 'लॉगिन विफल');
          App.ST = r.status || App.ST;
          App.skipRelogin = false;
          return loadData().then(function () {
            toast('स्वागत है, ' + (App.ST.name || App.ST.user), 'ok');
            if (opt.relogin) render(); else go('/home', true);
            if (curPath() === '/home') render();
          });
        })
        .catch(function (e) {
          err.innerHTML = '<div class="banner err">' + ic('info', 's') + '<div>' + esc(e.message) + '</div></div>';
          btn.disabled = false; btn.textContent = 'लॉगिन करें';
        });
    }
  }

  /* ═══════════════════════════ HOME ═══════════════════════════ */
  route(/^\/home$/, function (view) {
    topbar({ title: 'सड़क प्रबंधन' });
    if (!App.D || !App.ST.hasData) return noData(view);
    var D = App.D, X = App.X, st = App.ST;
    var roads = D.roads || [], projects = D.projects || [];
    var active = roads.filter(function (r) { return S(r.Status) !== 'Dumped'; });
    var totLen = active.reduce(function (a, r) { return a + num(r.Total_Length_KM); }, 0);
    var running = projects.filter(function (p) { return S(p.Status) === 'Running'; });
    var pend = projects.filter(function (p) { return S(p.Status) === 'Pending'; });
    var sanc = projects.filter(function (p) { return S(p.Status) !== 'Dumped'; }).reduce(function (a, p) { return a + num(p.Total_Sanctioned_Amt); }, 0);
    var hr = new Date().getHours();
    var greet = hr < 12 ? 'सुप्रभात' : hr < 17 ? 'नमस्कार' : 'शुभ संध्या';
    var today = new Date().toLocaleDateString('hi-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

    var h = '<div class="page">';
    if (st.needLogin && App.skipRelogin) h += '<div class="banner err mt8">' + ic('info', 's') + '<div><b>सिंक रुका है</b>लॉगिन की अवधि समाप्त — दोबारा लॉगिन करें, आपका काम सुरक्षित है।<br><button class="btn sm danger" id="h-relog">लॉगिन करें</button></div></div>';
    if (App.apk && App.apk.update) h += '<div class="banner info mt8">' + ic('info', 's') + '<div><b>ऐप का नया संस्करण v' + esc(App.apk.info.versionName) + ' उपलब्ध</b>डाउनलोड करके इंस्टॉल करें — आपका डेटा सुरक्षित रहेगा।<br><button class="btn sm mt8" data-apk="1">डाउनलोड करें</button></div></div>';
    h += '<div class="hero"><div class="hi">' + greet + ',</div><div class="nm">' + esc(st.name || st.user) + '</div><div class="dt">' + esc(today) + '</div>' +
      '<div class="sync" id="h-sync"></div></div>';
    h += '<div class="kpis">' +
      kpi('road', '', active.length, 'सक्रिय सड़कें', '/roads') +
      kpi('ruler', 'a', (Math.round(totLen * 10) / 10).toLocaleString('en-IN') + ' km', 'कुल लंबाई', '/roads') +
      kpi('proj', 'g', running.length, 'चालू परियोजनाएँ', '/projects?f=Running') +
      kpi('rupee', 'r', fmtAmt(sanc), 'कुल स्वीकृत राशि', '/projects') +
      '</div>';
    var tkOpenL = (D.tasks || []).filter(tkOpen).sort(tkSortOpen);
    if (tkOpenL.length) h += '<div class="sec-title">खुले कार्य <button class="lnk" data-go="/tasks">सभी ' + tkOpenL.length + '</button></div><div class="list">' + tkOpenL.slice(0, 3).map(tkRow).join('') + '</div>';
    h += '<div class="sec-title">त्वरित काम</div><div class="qa">' +
      '<button data-q="road">' + '<span class="q-ic">' + ic('add') + '</span>नई सड़क</button>' +
      '<button data-q="proj"><span class="q-ic">' + ic('proj') + '</span>नई परियोजना</button>' +
      '<button data-q="photo"><span class="q-ic">' + ic('camera') + '</span>फोटो खींचें</button>' +
      '<button data-q="sync"><span class="q-ic">' + ic('sync') + '</span>सिंक करें</button>' +
      '</div>';
    var recent = lsGet('rms_recent_' + st.user, []).filter(function (r) { return r.t === 'road' ? X.road[r.id] : X.proj[r.id]; }).slice(0, 5);
    if (recent.length) {
      h += '<div class="sec-title">हाल में देखे</div><div class="list">' + recent.map(function (r) {
        return r.t === 'road' ? roadRow(X.road[r.id]) : projRow(X.proj[r.id]);
      }).join('') + '</div>';
    }
    if (running.length || pend.length) {
      h += '<div class="sec-title">चालू परियोजनाएँ<button class="lnk" data-go="/projects">सभी देखें</button></div><div class="list">' +
        running.concat(pend).slice(0, 5).map(projRow).join('') + '</div>';
    }
    h += '</div>';
    view.innerHTML = h;
    paintHomeSync();
    function kpi(icon, tone, v, l, link) {
      return '<button class="kpi" data-go="' + link + '"><div class="k-ic ' + tone + '">' + ic(icon, 's') + '</div><div class="v money">' + esc(v) + '</div><div class="l">' + esc(l) + '</div></button>';
    }
    $$('[data-q]', view).forEach(function (b) {
      b.onclick = function () {
        var q = b.dataset.q;
        if (q === 'road') go('/road/new');
        else if (q === 'proj') go('/project/new');
        else if (q === 'sync') doSync(false);
        else if (q === 'photo') quickPhoto();
      };
    });
    if ($('#h-relog')) $('#h-relog').onclick = function () { App.skipRelogin = false; renderLogin({ relogin: true }); };
  }, { tab: 'home' });

  function paintHomeSync() {
    var box = $('#h-sync'); if (!box) return;
    var st = App.ST, n = (st.pending || 0) + (st.pendingFiles || 0);
    var t;
    if (st.syncing) {
      var p = st.progress;
      t = '<b>सिंक हो रहा है…</b><br>' + (p ? esc(p.label) + (p.total ? ' (' + p.index + '/' + p.total + ')' : '') : 'सर्वर से मिलान') +
        (p && p.frac ? '<div class="prog"><i style="width:' + Math.round(p.frac * 100) + '%"></i></div>' : '');
    } else if (!st.online) t = '<b>ऑफ़लाइन</b><br>' + (n ? n + ' बदलाव फ़ोन में सुरक्षित — internet आते ही अपने-आप जाएँगे' : 'ऐप बिना internet चल रहा है');
    else if (n) t = '<b>' + n + ' बदलाव बाकी</b><br>कुछ ही क्षण में सर्वर पर जाएँगे';
    else if (st.error) t = '<b>सिंक में समस्या</b><br>' + esc(st.error);
    else t = '<b>सब कुछ सिंक है</b><br>आख़िरी सिंक: ' + ago(st.lastSync);
    box.innerHTML = '<div class="st">' + t + '</div>' + (st.syncing ? '' : '<button id="h-syncb">सिंक</button>');
    var b = $('#h-syncb'); if (b) b.onclick = function () { doSync(false); };
  }

  function doSync(force) {
    if (!navigator.onLine) { toast('इंटरनेट नहीं है — मिलते ही अपने-आप सिंक होगा'); }
    return Engine.call('sync', { force: !!force }).then(function (st) {
      App.ST = st || App.ST; paintSync();
      if (st && st.error && !st.syncing) toast(st.error, 'err');
      else if (st && !st.error) toast('सिंक पूरा', 'ok', 1600);
      if (App.ST.needLogin) renderLogin({ relogin: true });
    });
  }

  /* ═══════════════════════════ ROADS ═══════════════════════════ */
  function roadRow(r) {
    if (!r) return '';
    var rid = S(r.Road_ID), dumped = S(r.Status) === 'Dumped';
    var meta = [];
    if (S(r.Road_Type)) meta.push('<span>' + esc(r.Road_Type) + '</span>');
    if (num(r.Total_Length_KM)) meta.push('<span class="meta-dot">' + esc(km(r.Total_Length_KM)) + '</span>');
    if (S(r.Vidhansabha)) meta.push('<span class="meta-dot">' + esc(r.Vidhansabha) + '</span>');
    var ow = App.X && App.X.secByRoad ? roadOwn(rid) : null;
    if (ow && ow.away.length) meta.push('<span class="aw-p">' + esc(ow.away.map(function (a) { return a.to; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ')) + ' के पास: ' + esc(km(ow.total - ow.own)) + '</span>');
    // परियोजना में जुड़ी सड़क: चालू काम → अलग रंग; काम पूर्ण होते ही सामान्य
    var w = !dumped && App.X && App.X.work[rid], run = w && w.run.length, pend = w && !run && w.pend.length;
    if (run) meta.push('<span class="wk-p">' + ic('work', 'xs') + esc(pname(w.run[0])) + (w.run.length > 1 ? ' +' + (w.run.length - 1) : '') + '</span>');
    return '<button class="item' + (run ? ' wk-run' : pend ? ' wk-pend' : '') + '" data-go="/road/' + encodeURIComponent(rid) + '">' +
      '<div class="av rid ' + (dumped ? 'grey' : run ? 'amber' : '') + (rid.length > 6 ? ' long' : '') + '">' + esc(rid) + '</div>' +
      '<div class="bd"><div class="t1">' + esc(r.Road_Name || '(नाम नहीं)') + '</div><div class="t2">' + meta.join('') + '</div></div>' +
      '<div class="tr">' + rBadge(r.Status) + (run ? '<span class="badge b-warn">काम चालू</span>' : pend ? '<span class="badge b-info">प्रस्तावित</span>' : '') + ic('chev', 'chev s') + '</div></button>';
  }

  route(/^\/roads$/, function (view) {
    topbar({ title: 'सड़कें' });
    if (!App.D || !App.ST.hasData) return noData(view);
    var U = App.ui.roads, roads = App.D.roads || [];
    var types = {};
    roads.forEach(function (r) { var t = S(r.Road_Type); if (t) types[t] = (types[t] || 0) + 1; });
    var nAct = roads.filter(function (r) { return S(r.Status) !== 'Dumped'; }).length;
    var isRun = function (r) { var w = S(r.Status) !== 'Dumped' && App.X.work[S(r.Road_ID)]; return !!(w && w.run.length); };
    var nRun = roads.filter(isRun).length;
    var chips = [['all', 'सभी', roads.length], ['active', 'सक्रिय', nAct], ['work', 'काम चालू', nRun], ['dumped', 'Dump', roads.length - nAct]]
      .concat(Object.keys(types).sort().map(function (t) { return ['t:' + t, t, types[t]]; }));
    view.innerHTML = '<div class="page">' +
      '<div class="search"><div class="search-box">' + ic('search', 's') + '<input id="rq" type="search" placeholder="नाम, ID, सृष्टि कोड, विधानसभा…" value="' + esc(U.q) + '" enterkeyhint="search"></div>' +
      '<div class="chips">' + chips.map(function (c) { return '<button class="chip ' + (U.f === c[0] ? 'on' : '') + '" data-f="' + esc(c[0]) + '">' + esc(c[1]) + ' <span class="cnt">' + c[2] + '</span></button>'; }).join('') + '</div></div>' +
      '<div class="list" id="rl"></div></div>' +
      '<button class="fab" id="rfab">' + ic('add') + 'नई सड़क</button>';
    function paint() {
      var q = U.q.toLowerCase(), list = roads.filter(function (r) {
        var st = S(r.Status);
        if (U.f === 'active' && st === 'Dumped') return false;
        if (U.f === 'dumped' && st !== 'Dumped') return false;
        if (U.f === 'work' && !isRun(r)) return false;
        if (U.f.indexOf('t:') === 0 && S(r.Road_Type) !== U.f.slice(2)) return false;
        if (!q) return true;
        return (S(r.Road_Name) + ' ' + S(r.Road_ID) + ' ' + S(r.Srishti_Code) + ' ' + S(r.Vidhansabha) + ' ' + S(r.Road_Type)).toLowerCase().indexOf(q) >= 0;
      });
      list.sort(function (a, b) { return (num(a.Road_ID) - num(b.Road_ID)) || S(a.Road_Name).localeCompare(S(b.Road_Name)); });
      var el = $('#rl'); el.innerHTML = '';
      if (!list.length) { el.innerHTML = emptyHtml('road', q ? 'कोई सड़क नहीं मिली' : 'अभी कोई सड़क नहीं', q ? '"' + U.q + '" से मेल खाती कोई सड़क नहीं।' : 'नीचे "नई सड़क" दबाकर जोड़ें।'); return; }
      lazyList(el, list, roadRow);
    }
    $('#rq').addEventListener('input', debounce(function (e) { U.q = e.target.value.trim(); paint(); }, 160));
    $$('.chip', view).forEach(function (c) {
      c.onclick = function () { U.f = c.dataset.f; $$('.chip', view).forEach(function (x) { x.classList.toggle('on', x === c); }); paint(); };
    });
    $('#rfab').onclick = function () { go('/road/new'); };
    paint();
  }, { tab: 'roads', keepScroll: true });

  function addRecent(t, id) {
    var k = 'rms_recent_' + App.ST.user, a = lsGet(k, []).filter(function (x) { return !(x.t === t && x.id === id); });
    a.unshift({ t: t, id: id }); lsSet(k, a.slice(0, 8));
  }

  route(/^\/road\/new$/, function (view) { roadForm(view, null); }, { form: true });
  route(/^\/road\/([^/]+)\/edit$/, function (view, rid) { roadForm(view, rid); }, { form: true });

  route(/^\/road\/([^/]+)$/, function (view, rid) {
    var r = App.X && App.X.road[rid];
    if (!r) { topbar({ title: 'सड़क', back: true, backTo: '/roads' }); view.innerHTML = '<div class="page">' + emptyHtml('road', 'सड़क नहीं मिली', 'यह सड़क हटाई जा चुकी है या आपको दिखाई नहीं देती।') + '</div>'; return; }
    addRecent('road', rid);
    var X = App.X, dumped = S(r.Status) === 'Dumped';
    var secs = X.secByRoad[rid] || [], prs = X.prByRoad[rid] || [], docs = X.docsByRoad[rid] || [];
    var photos = docs.filter(isPhoto), files = docs.filter(function (d) { return !isPhoto(d); });
    topbar({ title: S(r.Road_Name) || 'सड़क', sub: 'Road ID ' + rid, back: true, backTo: '/roads',
      actions: [{ icon: 'edit', label: 'बदलें', onClick: function () { go('/road/' + encodeURIComponent(rid) + '/edit'); } }] });
    var lastW = S(r.Last_Work_Date) ? fmtDate(r.Last_Work_Date) : (S(r.Last_Work_Year) ? (S(r.Last_Work_Month) ? r.Last_Work_Month + '/' : '') + r.Last_Work_Year : '—');
    var tab = App.ui.tabs['road:' + rid] || 'photos';
    var h = '<div class="page flush nonav">' +
      '<div class="dhead"><div class="id"><span class="badge b-pri">ID ' + esc(rid) + '</span>' + (S(r.Road_Type) ? '<span class="badge b-mute">' + esc(r.Road_Type) + '</span>' : '') + rBadge(r.Status) + shareBadge(r._share) + '</div>' +
      '<h1>' + esc(r.Road_Name || '(नाम नहीं)') + '</h1><div class="sub">' +
      (S(r.Vidhansabha) ? '<span>' + ic('pin', 'xs') + ' ' + esc(r.Vidhansabha) + '</span>' : '') +
      (S(r.Srishti_Code) ? '<span>सृष्टि: ' + esc(r.Srishti_Code) + '</span>' : '') + '</div></div>' +
      '<div class="stats">' + (function () { var o = roadOwn(rid); return o.away.length ? stat(km(o.own), 'अपने पास (कुल ' + km(o.total) + ')') : stat(km(r.Total_Length_KM), 'लंबाई'); })() + stat(num(r.Avg_Width_M) ? r.Avg_Width_M + ' m' : '—', 'औसत चौड़ाई') + stat(lastW, 'अंतिम कार्य') + stat(prs.length, 'परियोजनाएँ') + '</div>' +
      '<div class="actions">' +
      '<button class="btn sm" id="ra-cam">' + ic('camera', 's') + ' फोटो खींचें</button>' +
      '<button class="btn sm tonal" id="ra-up">' + ic('upload', 's') + ' अपलोड</button>' +
      '<button class="btn sm ghost" id="ra-sv">' + ic('route', 's') + ' सर्वे</button>' +
      '<button class="btn sm ghost" id="ra-dump">' + ic(dumped ? 'unarchive' : 'archive', 's') + (dumped ? ' Restore' : ' Dump') + '</button>' +
      '</div>' + roadWorkBanner(rid) + roadAwayBanner(rid) +
      tabsHtml([['photos', 'फोटो', photos.length], ['docs', 'दस्तावेज़', files.length], ['info', 'विवरण'], ['secs', 'टुकड़े', secs.length], ['projs', 'परियोजनाएँ', prs.length], ['ofc', 'अधिकारी', roadOfficers(rid).length], ['survey', 'सर्वे', (X.svByRoad[rid] || []).length]], tab) +
      '<div class="tab-body" id="tb"></div></div>';
    view.innerHTML = h;
    var ctx = { kind: 'road', id: rid, name: S(r.Road_Name), road: r };
    function paintTab(t) {
      App.ui.tabs['road:' + rid] = t;
      var tb = $('#tb');
      if (t === 'photos') galTab(tb, photos, ctx, 'r:' + rid, X.svByRoad[rid] || []);
      else if (t === 'docs') { tb.innerHTML = groupedFilesHtml(files, 'Sub_Type', 'अभी कोई दस्तावेज़ नहीं') + '<button class="btn block tonal mt16" id="adddoc">' + ic('add', 's') + ' दस्तावेज़ जोड़ें</button>' + linkedProjDocs(prs); bindFiles(tb, files, ctx); $('#adddoc').onclick = function () { pickAndUpload(ctx, 'doc'); }; }
      else if (t === 'info') tb.innerHTML = kvHtml([
        ['Road ID', rid], ['प्रकार', r.Road_Type], ['सड़क का नाम', r.Road_Name, 1], ['लंबाई (km)', r.Total_Length_KM], ['औसत चौड़ाई (m)', r.Avg_Width_M],
        ['विधानसभा', r.Vidhansabha], ['सृष्टि कोड', r.Srishti_Code], ['अंतिम कार्य', lastW], ['अनुरक्षण अवधि', S(r.Maintenance_Years) ? r.Maintenance_Years + ' वर्ष' : ''],
        ['स्थिति', S(r.Status) || 'Active'], ['मालिक', r.Owner], ['टिप्पणी', r.Remark, 1]]);
      else if (t === 'secs') tb.innerHTML = secs.length ? (function () {
        var o = roadOwn(rid), srt = secs.slice().sort(function (a, b) { return num(a.Chainage_From) - num(b.Chainage_From); });
        return (o.away.length ? '<div class="stats" style="margin:0 0 12px">' + stat(km(o.own), 'अपने पास') + stat(km(o.total - o.own), 'दूसरे विभाग के पास') + stat(km(o.total), 'कुल') + '</div>' : '') +
          '<div class="list">' + srt.map(secRow).join('') + '</div><div class="muted mt12" style="font-size:12.5px">टुकड़ों का संपादन व किसी भाग को दूसरे विभाग को देना वेबसाइट (Chainage Detail) से करें।</div>';
      })() : emptyHtml('layers', 'कोई टुकड़ा नहीं', 'इस सड़क के chainage-टुकड़े वेबसाइट से जोड़े जा सकते हैं।');
      else if (t === 'projs') tb.innerHTML = prs.length ? '<div class="list">' + prs.map(function (pr) { return projRow(X.proj[S(pr.Project_ID)], pr); }).join('') + '</div>' : emptyHtml('proj', 'किसी परियोजना में नहीं', 'परियोजना खोलकर "सड़क जोड़ें" से इसे शामिल करें।');
      else if (t === 'survey') svTabHtml(tb, X.svByRoad[rid] || [], '/survey/new?road=' + encodeURIComponent(rid));
      else if (t === 'ofc') ofcTab(tb, rid, function () { rerender(); });
    }
    bindTabs(view, paintTab);
    paintTab(tab);
    $('#ra-cam').onclick = function () { pickAndUpload(ctx, 'camera'); };
    $('#ra-sv').onclick = function () { go('/survey/new?road=' + encodeURIComponent(rid)); };
    $('#ra-up').onclick = function () { pickAndUpload(ctx, null); };
    $('#ra-dump').onclick = function () {
      if (dumped) {
        confirmDlg('सड़क Restore करें?', '"' + S(r.Road_Name) + '" फिर से सक्रिय सूची में आ जाएगी।', 'Restore').then(function (ok) {
          if (ok) code('restoreRoad', rid).then(afterSave('सड़क Restore हुई')).catch(errToast);
        });
      } else {
        var body = '<div class="field"><label>कारण (वैकल्पिक)</label><input id="dr" placeholder="जैसे: दूसरे विभाग को हस्तांतरित"></div><div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn danger" data-x="yes">Dump करें</button></div>';
        sheet({ title: 'सड़क Dump करें?', sub: 'सड़क सूची से हटकर "Dump" में चली जाएगी (डेटा सुरक्षित रहेगा)।', body: body, mount: function (hh) {
          $('[data-x=no]', hh.el).onclick = function () { hh.dismiss(); };
          $('[data-x=yes]', hh.el).onclick = function () { var reason = $('#dr', hh.el).value.trim(); hh.dismiss().then(function () { code('dumpRoad', rid, reason).then(afterSave('सड़क Dump हुई')).catch(errToast); }); };
        } });
      }
    };
  });

  function shareBadge(s) {
    s = S(s); if (!s) return '';
    if (s.indexOf('in:') === 0) return '<span class="badge b-info">साझा: ' + esc(s.slice(3)) + '</span>';
    if (s.indexOf('out:') === 0) return '<span class="badge b-ok">साझा किया</span>';
    return '';
  }
  function stat(v, l) { return '<div class="stat"><div class="v money">' + esc(v) + '</div><div class="l">' + esc(l) + '</div></div>'; }
  function tabsHtml(tabs, on) {
    return '<div class="tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="tab ' + (t[0] === on ? 'on' : '') + '" data-tab="' + t[0] + '">' + esc(t[1]) + (t[2] !== undefined ? ' <span class="tc">' + t[2] + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function bindTabs(root, fn) {
    $$('.tab', root).forEach(function (b) {
      b.onclick = function () {
        $$('.tab', root).forEach(function (x) { x.classList.toggle('on', x === b); });
        fn(b.dataset.tab);
        var tabs = $('.tabs', root), v = $('#view');
        if (v.scrollTop > tabs.offsetTop) v.scrollTop = tabs.offsetTop;
        b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      };
    });
  }
  function kvHtml(rows) {
    return '<div class="kv">' + rows.map(function (r) {
      var v = S(r[1]);
      return '<div class="' + (r[2] ? 'full' : '') + '"><div class="k">' + esc(r[0]) + '</div><div class="v ' + (v ? '' : 'muted') + '">' + (v ? esc(v) : '—') + '</div></div>';
    }).join('') + '</div>';
  }
  /* सड़क के टुकड़े: अपने पास / दूसरे विभाग (PMGSY आदि) के पास — Assigned_To वेबसाइट के Chainage Detail से */
  function roadOwn(rid) {
    var secs = (App.X && App.X.secByRoad[rid]) || [], o = { secs: secs, total: 0, own: 0, away: [] };
    secs.forEach(function (s) {
      var l = num(s.Length_KM), to = S(s.Assigned_To);
      o.total += l;
      if (to) o.away.push({ to: to, from: S(s.Chainage_From), till: S(s.Chainage_To), len: l, rm: S(s.Assign_Remark) }); else o.own += l;
    });
    return o;
  }
  function roadAwayBanner(rid) {
    var o = roadOwn(rid); if (!o.away.length) return '';
    var by = {}; o.away.forEach(function (a) { (by[a.to] = by[a.to] || []).push(a); });
    return '<div class="banner away mt12">' + ic('info', 's') + '<div class="grow"><b>इस सड़क का कुछ भाग अपने पास नहीं</b>' +
      Object.keys(by).map(function (k) {
        var l = by[k].reduce(function (a, x) { return a + x.len; }, 0);
        return '<div class="awl"><span class="awt">' + esc(k) + ' के अंतर्गत</span> ' + by[k].map(function (a) { return esc((a.from || '?') + ' → ' + (a.till || '?')); }).join(', ') + (l ? ' <i>(' + esc(km(l)) + ')</i>' : '') + '</div>';
      }).join('') + '<div class="awl own">अपने पास: <b>' + esc(km(o.own)) + '</b> · कुल: ' + esc(km(o.total)) + '</div></div></div>';
  }
  function secRow(s) {
    var wk = S(s.Last_Work_Year) ? (S(s.Last_Work_Month) ? s.Last_Work_Month + '/' : '') + s.Last_Work_Year : '', away = S(s.Assigned_To);
    if (away) return '<div class="item sec-away" style="cursor:default"><div class="av grey">' + ic('info', 's') + '</div><div class="bd"><div class="t1">' + esc(S(s.Chainage_From) || '?') + ' → ' + esc(S(s.Chainage_To) || '?') + '</div>' +
      '<div class="t2">' + (num(s.Length_KM) ? '<span>' + esc(km(s.Length_KM)) + '</span>' : '') + (S(s.Assign_Remark) ? '<span class="meta-dot">' + esc(s.Assign_Remark) + '</span>' : '') + '</div></div>' +
      '<div class="tr"><span class="badge b-away">' + esc(away) + ' के पास</span></div></div>';
    return '<div class="item" style="cursor:default"><div class="av amber">' + ic('layers', 's') + '</div><div class="bd"><div class="t1">' + esc(S(s.Chainage_From) || '?') + ' → ' + esc(S(s.Chainage_To) || '?') + '</div>' +
      '<div class="t2">' + (num(s.Length_KM) ? '<span>' + esc(km(s.Length_KM)) + '</span>' : '') + (S(s.Width_M) ? '<span class="meta-dot">' + esc(s.Width_M) + ' m</span>' : '') +
      (S(s.Top_Surface) ? '<span class="meta-dot">' + esc(s.Top_Surface) + '</span>' : '') + (wk ? '<span class="meta-dot">कार्य ' + esc(wk) + '</span>' : '') + '</div></div>' +
      (S(s.Project_ID) ? '<div class="tr"><span class="badge b-info">' + esc(s.Project_ID) + '</span></div>' : '') + '</div>';
  }
  function linkedProjDocs(prs) {
    if (!prs.length) return '';
    var X = App.X;
    return '<div class="sec-title">परियोजनाओं के दस्तावेज़</div><div class="list">' + prs.map(function (pr) {
      var pid = S(pr.Project_ID), p = X.proj[pid]; if (!p) return '';
      var n = (X.docsByProj[pid] || []).length;
      return '<button class="item" data-go="/project/' + encodeURIComponent(pid) + '?tab=docs"><div class="av">' + ic('folder', 's') + '</div><div class="bd"><div class="t1">' + esc(pname(p)) + '</div><div class="t2"><span>' + esc(pid) + '</span><span class="meta-dot">' + n + ' फ़ाइलें</span></div></div>' + ic('chev', 'chev s') + '</button>';
    }).join('') + '</div>';
  }

  /* ── road form ── */
  function roadForm(view, rid) {
    var r = rid ? App.X && App.X.road[rid] : null;
    if (rid && !r) { back('/roads'); return; }
    topbar({ title: r ? 'सड़क बदलें' : 'नई सड़क', sub: r ? 'Road ID ' + rid : '', back: true, sync: false });
    var types = (App.D.roadTypes || []).slice();
    if (r && S(r.Road_Type) && types.indexOf(S(r.Road_Type)) < 0) types.push(S(r.Road_Type));
    var vs = {}; (App.D.roads || []).forEach(function (x) { if (S(x.Vidhansabha)) vs[S(x.Vidhansabha)] = 1; });
    var g = function (k) { return r ? S(r[k]) : ''; };
    var lw = r ? (S(r.Last_Work_Date) ? toISO(r.Last_Work_Date) : '') : '';
    view.innerHTML = '<form class="page flush nonav" id="f" novalidate><div class="form">' +
      '<div class="fgroup"><h3>मूल जानकारी</h3>' +
      fld('f-name', 'सड़क का नाम', 'text', g('Road_Name'), { req: 1, ph: 'जैसे: ग्राम रामपुर सम्पर्क मार्ग' }) +
      '<div class="row2">' + fld('f-id', 'Road ID', 'text', rid || '', { ph: 'खाली = अपने-आप', mode: 'numeric', ro: !!r, hint: r ? 'ID वेबसाइट से बदलें' : 'केवल अंक' }) +
      '<div class="field"><label for="f-type">प्रकार</label><select id="f-type"><option value="">— चुनें —</option>' + types.map(function (t) { return '<option' + (t === g('Road_Type') ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="row2">' + fld('f-vs', 'विधानसभा', 'text', g('Vidhansabha'), { list: 'vsl' }) + fld('f-code', 'सृष्टि कोड', 'text', g('Srishti_Code')) + '</div>' +
      '<datalist id="vsl">' + Object.keys(vs).sort().map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' +
      '</div>' +
      '<div class="fgroup"><h3>माप एवं कार्य</h3>' +
      '<div class="row2">' + fld('f-len', 'लंबाई', 'number', g('Total_Length_KM'), { suf: 'km', step: 'any', mode: 'decimal' }) + fld('f-wid', 'औसत चौड़ाई', 'number', g('Avg_Width_M'), { suf: 'm', step: 'any', mode: 'decimal' }) + '</div>' +
      '<div class="row2">' + fld('f-lw', 'अंतिम कार्य की तारीख', 'date', lw) +
      '<div class="field"><label for="f-mt">अनुरक्षण अवधि</label><select id="f-mt">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (y) { return '<option value="' + y + '"' + (String(y) === (g('Maintenance_Years') || '2') ? ' selected' : '') + '>' + y + ' वर्ष</option>'; }).join('') + '</select></div></div>' +
      '<div class="field"><label for="f-rem">टिप्पणी</label><textarea id="f-rem" rows="3">' + esc(g('Remark')) + '</textarea></div>' +
      '</div></div>' +
      '<div class="savebar"><button type="button" class="btn ghost" data-back2>रद्द करें</button><button class="btn" id="fsave" type="submit">' + ic('ok', 's') + ' सहेजें</button></div></form>';
    $('[data-back2]', view).onclick = function () { back('/roads'); };
    $('#f').onsubmit = function (e) {
      e.preventDefault();
      var data = {
        roadId: $('#f-id').value.trim(), roadName: $('#f-name').value.trim(), roadType: $('#f-type').value,
        srishtiCode: $('#f-code').value.trim(), vidhansabha: $('#f-vs').value.trim(), lengthKm: $('#f-len').value.trim(),
        avgWidthM: $('#f-wid').value.trim(), lastWorkDate: $('#f-lw').value, maintenanceYears: parseInt($('#f-mt').value, 10) || 2,
        remark: $('#f-rem').value.trim()
      };
      if (!data.roadName) return fieldErr('f-name', 'सड़क का नाम ज़रूरी है');
      if (data.roadId && !/^\d{1,8}$/.test(data.roadId)) return fieldErr('f-id', 'Road ID केवल अंक (अधिकतम 8)');
      busy('#fsave', true);
      code(r ? 'updateRoad' : 'addRoad', data).then(function (res) {
        return loadData().then(function () {
          if (r) { toast('सड़क अपडेट हुई', 'ok'); back(); }
          else { toast('सड़क जोड़ी गई' + (res.autoId ? ' — ID ' + res.roadId : ''), 'ok'); go('/road/' + encodeURIComponent(res.roadId), true); }
        });
      }).catch(function (e) { busy('#fsave', false); errToast(e); });
    };
  }

  function fld(id, label, type, val, o) {
    o = o || {};
    var inp = '<input id="' + id + '" type="' + type + '" value="' + esc(val) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.step ? ' step="' + o.step + '"' : '') +
      (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.ro ? ' readonly' : '') + (o.list ? ' list="' + o.list + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + '>';
    if (o.suf) inp = '<div class="suffix">' + inp + '<span>' + esc(o.suf) + '</span></div>';
    return '<div class="field"><label for="' + id + '">' + esc(label) + (o.req ? ' <span class="req">*</span>' : '') + '</label>' + inp + (o.hint ? '<div class="hint">' + esc(o.hint) + '</div>' : '') + '</div>';
  }
  function fieldErr(id, msg) {
    var el = document.getElementById(id), f = el && el.closest('.field');
    if (f) { f.classList.add('err'); el.focus(); el.addEventListener('input', function () { f.classList.remove('err'); }, { once: true }); }
    toast(msg, 'err');
  }
  function busy(sel, on) {
    var b = typeof sel === 'string' ? $(sel) : sel; if (!b) return;
    if (on) { b.dataset.html = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="spin" style="display:inline-block"></span> सहेजा जा रहा है…'; }
    else { b.disabled = false; if (b.dataset.html) b.innerHTML = b.dataset.html; }
  }
  function errToast(e) { toast((e && e.message) || String(e), 'err'); }
  function afterSave(msg) { return function () { return loadData().then(function () { toast(msg, 'ok'); rerender(); }); }; }

  /* ═══════════════════════════ PROJECTS ═══════════════════════════ */
  function projRow(p, pr) {
    if (!p) return '';
    var pid = S(p.Project_ID), X = App.X;
    var nRoads = (X.prByProj[pid] || []).length;
    var meta = [];
    if (S(p.Work_Type)) meta.push('<span>' + esc(p.Work_Type) + '</span>');
    if (num(p.Total_Sanctioned_Amt)) meta.push('<span class="meta-dot money">' + esc(fmtAmt(p.Total_Sanctioned_Amt)) + '</span>');
    if (pr && S(pr.KM_Numbers_Covered)) meta.push('<span class="meta-dot">' + esc(pr.KM_Numbers_Covered) + '</span>');
    else if (nRoads) meta.push('<span class="meta-dot">' + nRoads + ' सड़क</span>');
    var short = pid.replace(/^PRJ0*/i, '') || pid;
    var tone = { Running: '', Pending: 'amber', Completed: 'green', Dumped: 'grey' }[S(p.Status)] || '';
    return '<button class="item" data-go="/project/' + encodeURIComponent(pid) + '"><div class="av ' + tone + '">P' + esc(short.slice(-4)) + '</div>' +
      '<div class="bd"><div class="t1">' + esc(pname(p)) + '</div><div class="t2">' + meta.join('') + '</div></div>' +
      '<div class="tr">' + pBadge(p.Status) + '</div></button>';
  }

  route(/^\/projects(?:\?f=(\w+))?$/, function (view, f) {
    topbar({ title: 'परियोजनाएँ' });
    if (!App.D || !App.ST.hasData) return noData(view);
    var U = App.ui.projects, list0 = App.D.projects || [];
    if (f) { U.f = f; history.replaceState(null, '', '#/projects'); }
    var cnt = {}; list0.forEach(function (p) { var s = S(p.Status) || '—'; cnt[s] = (cnt[s] || 0) + 1; });
    var chips = [['all', 'सभी', list0.length], ['Running', 'चालू', cnt.Running || 0], ['Pending', 'लंबित', cnt.Pending || 0], ['Completed', 'पूर्ण', cnt.Completed || 0]];
    if (cnt.Dumped) chips.push(['Dumped', 'Dump', cnt.Dumped]);
    view.innerHTML = '<div class="page">' +
      '<div class="search"><div class="search-box">' + ic('search', 's') + '<input id="pq" type="search" placeholder="नाम, ID, ठेकेदार, कार्य-प्रकार…" value="' + esc(U.q) + '" enterkeyhint="search"></div>' +
      '<div class="chips">' + chips.map(function (c) { return '<button class="chip ' + (U.f === c[0] ? 'on' : '') + '" data-f="' + c[0] + '">' + esc(c[1]) + ' <span class="cnt">' + c[2] + '</span></button>'; }).join('') + '</div></div>' +
      '<div class="list" id="pl"></div></div><button class="fab" id="pfab">' + ic('add') + 'नई परियोजना</button>';
    function paint() {
      var q = U.q.toLowerCase(), list = list0.filter(function (p) {
        if (U.f !== 'all' && S(p.Status) !== U.f) return false;
        if (!q) return true;
        return (S(p.Project_Name) + ' ' + S(p.Project_ID) + ' ' + S(p.Contractor_Name) + ' ' + S(p.Work_Type) + ' ' + S(p.Contract_No)).toLowerCase().indexOf(q) >= 0;
      });
      list.sort(function (a, b) { return num(S(b.Project_ID).replace(/\D/g, '')) - num(S(a.Project_ID).replace(/\D/g, '')); });
      var el = $('#pl'); el.innerHTML = '';
      if (!list.length) { el.innerHTML = emptyHtml('proj', q ? 'कोई परियोजना नहीं मिली' : 'अभी कोई परियोजना नहीं', q ? '' : 'नीचे "नई परियोजना" दबाकर बनाएँ।'); return; }
      lazyList(el, list, function (p) { return projRow(p); });
    }
    $('#pq').addEventListener('input', debounce(function (e) { U.q = e.target.value.trim(); paint(); }, 160));
    $$('.chip', view).forEach(function (c) {
      c.onclick = function () { U.f = c.dataset.f; $$('.chip', view).forEach(function (x) { x.classList.toggle('on', x === c); }); paint(); };
    });
    $('#pfab').onclick = function () { go('/project/new'); };
    paint();
  }, { tab: 'projects', keepScroll: true });

  route(/^\/project\/new$/, function (view) { projectForm(view, null); }, { form: true });
  route(/^\/project\/([^/?]+)\/edit$/, function (view, pid) { projectForm(view, pid); }, { form: true });
  route(/^\/project\/([^/?]+)\/road\/new$/, function (view, pid) { projRoadForm(view, pid, null); }, { form: true });
  route(/^\/project\/([^/?]+)\/road\/([^/?]+)$/, function (view, pid, prid) { projRoadForm(view, pid, prid); }, { form: true });

  route(/^\/project\/([^/?]+)(?:\?tab=(\w+))?$/, function (view, pid, qtab) {
    var p = App.X && App.X.proj[pid];
    if (!p) { topbar({ title: 'परियोजना', back: true, backTo: '/projects' }); view.innerHTML = '<div class="page">' + emptyHtml('proj', 'परियोजना नहीं मिली', 'यह हटाई जा चुकी है या आपको दिखाई नहीं देती।') + '</div>'; return; }
    addRecent('project', pid);
    if (qtab) { App.ui.tabs['proj:' + pid] = qtab; history.replaceState(null, '', '#/project/' + encodeURIComponent(pid)); }
    var X = App.X;
    var prs = X.prByProj[pid] || [], docs = X.docsByProj[pid] || [], lets = X.letByProj[pid] || [], fin = X.finByProj[pid] || [], bills = X.billByProj[pid] || [];
    topbar({ title: pname(p), sub: pid, back: true, backTo: '/projects',
      actions: [{ icon: 'edit', label: 'बदलें', onClick: function () { go('/project/' + encodeURIComponent(pid) + '/edit'); } }] });
    var tab = App.ui.tabs['proj:' + pid] || 'info';
    var h = '<div class="page flush nonav"><div class="dhead"><div class="id"><span class="badge b-pri">' + esc(pid) + '</span>' + pBadge(p.Status) +
      (S(p.Work_Type) ? '<span class="badge b-mute">' + esc(p.Work_Type) + '</span>' : '') + shareBadge(p._share) + '</div>' +
      '<h1>' + esc(pname(p)) + '</h1><div class="sub">' + (S(p.Contractor_Name) ? '<span>' + ic('person', 'xs') + ' ' + esc(p.Contractor_Name) + '</span>' : '') +
      (S(p.Overall_End_Date) ? '<span>' + ic('clock', 'xs') + ' समाप्ति ' + esc(fmtDate(p.Overall_End_Date)) + '</span>' : '') + '</div></div>' +
      '<div class="stats">' + stat(fmtAmt(p.Total_Sanctioned_Amt), 'स्वीकृत राशि') + stat(fmtAmt(p.Contract_Cost_GST || p.Contract_Cost), 'अनुबंध (GST सहित)') + stat(prs.length, 'सड़कें') + stat(docs.length, 'दस्तावेज़') + '</div>' +
      '<div class="actions"><button class="btn sm" id="pa-cam">' + ic('camera', 's') + ' फोटो खींचें</button><button class="btn sm tonal" id="pa-up">' + ic('upload', 's') + ' अपलोड</button>' +
      '<button class="btn sm ghost" id="pa-road">' + ic('link', 's') + ' सड़क जोड़ें</button>' +
      (S(p.Contractor_Phone) ? '<a class="btn sm ghost" href="tel:' + esc(S(p.Contractor_Phone).replace(/[^\d+]/g, '')) + '">' + ic('phone', 's') + ' कॉल</a>' : '') + '</div>' +
      tabsHtml([['info', 'विवरण'], ['photos', 'फोटो', docs.filter(isPhoto).length], ['roads', 'सड़कें', prs.length], ['docs', 'दस्तावेज़', docs.length], ['survey', 'सर्वे', (X.svByProj[pid] || []).length], ['letters', 'पत्राचार', lets.length], ['fin', 'वित्त', fin.length + bills.length]], tab) +
      '<div class="tab-body" id="tb"></div></div>';
    view.innerHTML = h;
    var ctx = { kind: 'project', id: pid, name: pname(p), proj: p };
    function paintTab(t) {
      App.ui.tabs['proj:' + pid] = t;
      var tb = $('#tb');
      if (t === 'info') tb.innerHTML = kvHtml([
        ['परियोजना ID', pid], ['स्थिति', (STATUS_P[S(p.Status)] || [p.Status])[0]], ['परियोजना का नाम', pname(p), 1], ['कार्य का प्रकार', p.Work_Type], ['प्रकार', p.Project_Type],
        ['स्वीकृति तिथि', fmtDate(p.Sanction_Date)], ['स्वीकृत राशि', fmtAmt(p.Total_Sanctioned_Amt)], ['स्वीकृत लंबाई', S(p.Sanctioned_Length) ? p.Sanctioned_Length + ' km' : ''],
        ['प्रारंभ तिथि', fmtDate(p.Overall_Start_Date)], ['समाप्ति तिथि', fmtDate(p.Overall_End_Date)], ['वास्तविक समाप्ति', fmtDate(p.Actual_End_Date)], ['अनुरक्षण अवधि', S(p.Maintenance_Years) ? p.Maintenance_Years + ' वर्ष' : ''],
        ['ठेकेदार', p.Contractor_Name], ['ठेकेदार फ़ोन', p.Contractor_Phone], ['अनुबंध संख्या', p.Contract_No], ['अनुबंध राशि', fmtAmt(p.Contract_Cost)],
        ['GST %', p.Contract_GST_Pct], ['अनुबंध (GST सहित)', fmtAmt(p.Contract_Cost_GST)], ['मालिक', p.Owner], ['टिप्पणी', p.Remark, 1]]).replace(/>—<\/div>/g, '>—</div>');
      else if (t === 'roads') {
        var nDone = prs.filter(function (pr) { return S(pr.Road_Status) === 'Completed'; }).length;
        tb.innerHTML = (prs.length ? '<div class="muted" style="font-size:13px;margin:0 2px 10px"><b>' + nDone + '</b> पूर्ण · <b>' + (prs.length - nDone) + '</b> बाकी — सड़क दबाकर "काम पूर्ण" करें</div><div class="list">' + prs.slice().sort(function (a, b) { return (S(a.Road_Status) === 'Completed') - (S(b.Road_Status) === 'Completed'); }).map(function (pr) {
          var r = X.road[S(pr.Road_ID)] || {};
          return '<button class="item' + (S(pr.Road_Status) === 'Completed' ? ' pr-done' : '') + '" data-pr="' + esc(pr.PR_ID) + '"><div class="av rid' + (S(pr.Road_ID).length > 6 ? ' long' : '') + '">' + esc(S(pr.Road_ID)) + '</div><div class="bd"><div class="t1">' + esc(r.Road_Name || pr.Road_ID) + '</div>' +
            '<div class="t2">' + (S(pr.KM_Numbers_Covered) ? '<span>' + esc(pr.KM_Numbers_Covered) + '</span>' : '') + (num(pr.Road_Sanctioned_Amt) ? '<span class="meta-dot money">' + esc(fmtAmt(pr.Road_Sanctioned_Amt)) + '</span>' : '') +
            (S(pr.Work_Description) ? '<span class="meta-dot">' + esc(pr.Work_Description) + '</span>' : '') + '</div></div><div class="tr">' + pBadge(pr.Road_Status) + '</div></button>';
        }).join('') + '</div>' : emptyHtml('road', 'कोई सड़क शामिल नहीं', 'इस परियोजना में सड़कें जोड़ें।')) +
          '<button class="btn block tonal mt16" id="addpr">' + ic('add', 's') + ' सड़क जोड़ें</button>';
        $$('[data-pr]', tb).forEach(function (b) { b.onclick = function () {
          var pr = prs.filter(function (x) { return S(x.PR_ID) === b.dataset.pr; })[0], dn = S(pr.Road_Status) === 'Completed';
          actionSheet(b.querySelector('.t1').textContent, [
          dn ? { icon: 'play', label: 'काम फिर चालू करें', sub: 'सड़क सूची में फिर "काम चालू" दिखेगा', key: 'redo', tone: 'a' } : { icon: 'ok', label: 'इस सड़क का काम पूर्ण', sub: 'परियोजना में दिखेगी, सड़क सूची से "काम चालू" हटेगा', key: 'done', tone: 'g' },
          { icon: 'road', label: 'सड़क खोलें', key: 'open' }, { icon: 'edit', label: 'इस परियोजना में विवरण बदलें', key: 'edit' }]).then(function (c) {
            if (!c) return;
            if (c.key === 'done' || c.key === 'redo') code('setProjRoadStatus', S(pr.PR_ID), c.key === 'done' ? 'Completed' : 'Running').then(afterSave(c.key === 'done' ? 'सड़क का काम पूर्ण दर्ज हुआ' : 'काम फिर चालू')).catch(errToast);
            else if (c.key === 'open') go('/road/' + encodeURIComponent(S(pr.Road_ID)));
            else go('/project/' + encodeURIComponent(pid) + '/road/' + encodeURIComponent(S(pr.PR_ID)));
          }); }; });
        $('#addpr').onclick = function () { go('/project/' + encodeURIComponent(pid) + '/road/new'); };
      }
      else if (t === 'photos') galTab(tb, docs, ctx, 'p:' + pid, X.svByProj[pid] || []);
      else if (t === 'docs') paintProjDocs(tb, p, docs, ctx);
      else if (t === 'survey') svTabHtml(tb, X.svByProj[pid] || [], '/survey/new?proj=' + encodeURIComponent(pid));
      else if (t === 'letters') {
        tb.innerHTML = lets.length ? '<div class="list">' + lets.slice().reverse().map(function (l) {
          var inc = /^in/i.test(S(l.Direction));
          var rep = S(l.Reply_Received), exp = S(l.Reply_Expected);
          return '<button class="item" data-link="' + esc(S(l.Drive_Link)) + '"><div class="av ' + (inc ? 'green' : '') + '">' + ic('mail', 's') + '</div><div class="bd"><div class="t1">' + esc(l.Subject || '(विषय नहीं)') + '</div>' +
            '<div class="t2"><span>' + esc(l.Letter_No || '') + '</span><span class="meta-dot">' + esc(fmtDate(l.Letter_Date)) + '</span></div></div><div class="tr"><span class="badge ' + (inc ? 'b-ok' : 'b-info') + '">' + (inc ? 'आवक' : 'जावक') + '</span>' +
            (/yes/i.test(exp) ? (/yes/i.test(rep) ? '<span class="badge b-ok">उत्तर मिला</span>' : '<span class="badge b-warn">उत्तर बाकी</span>') : '') + '</div></button>';
        }).join('') + '</div><div class="banner info mt12">' + ic('info', 's') + '<div>नया पत्र दर्ज करना फ़िलहाल वेबसाइट से करें।</div></div>' : emptyHtml('mail', 'कोई पत्र नहीं', 'इस परियोजना का पत्राचार वेबसाइट से दर्ज होता है।');
        $$('[data-link]', tb).forEach(function (b) { b.onclick = function () { if (b.dataset.link) openFile(b.dataset.link); else toast('इस पत्र की फ़ाइल नहीं जुड़ी है'); }; });
      }
      else if (t === 'fin') paintFin(tb, p, pid, fin, bills);
      else if (t === '__oldfin') {
        var inn = 0, out = 0;
        fin.forEach(function (f) { if (isIncome(f.Type)) inn += num(f.Amount); else out += num(f.Amount); });
        var hh = '<div class="stats" style="margin:0">' + stat(fmtAmt(inn), 'प्राप्त राशि') + stat(fmtAmt(out), 'व्यय') + stat(fmtAmt(inn - out), 'शेष') + '</div>';
        hh += '<div class="sec-title">लेन-देन</div>' + (fin.length ? '<div class="ledger card">' + fin.map(function (f) {
          var i = isIncome(f.Type);
          return '<div class="lg"><div><div style="font-weight:600">' + esc(f.Type || '') + '</div><div class="muted" style="font-size:12.5px">' + esc(fmtDate(f.Date)) + (S(f.Remark) ? ' · ' + esc(f.Remark) : '') + '</div></div><div class="a ' + (i ? 'in' : 'out') + '">' + (i ? '+' : '−') + esc(fmtAmt(f.Amount)) + '</div></div>';
        }).join('') + '</div>' : '<div class="muted" style="padding:8px 4px">कोई लेन-देन दर्ज नहीं</div>');
        hh += '<div class="sec-title">बिल</div>' + (bills.length ? '<div class="list">' + bills.map(function (b) {
          return '<div class="item" style="cursor:default"><div class="av amber">' + ic('rupee', 's') + '</div><div class="bd"><div class="t1">' + esc(b.Payment_Cat || 'बिल') + ' ' + esc(b.Bill_Number || '') + '</div><div class="t2"><span>' + esc(fmtDate(b.Bill_Date)) + '</span>' + (S(b.MB_Number) ? '<span class="meta-dot">MB ' + esc(b.MB_Number) + '</span>' : '') + '</div></div>' +
            '<div class="tr"><b class="money">' + esc(fmtAmt(b.Total_With_GST || b.Bill_Amount)) + '</b>' + (S(b.Status) ? '<span class="badge b-mute">' + esc(b.Status) + '</span>' : '') + '</div></div>';
        }).join('') + '</div>' : '<div class="muted" style="padding:8px 4px">कोई बिल दर्ज नहीं</div>');
        hh += '<div class="banner info mt16">' + ic('info', 's') + '<div>भुगतान/MB प्रविष्टि फ़िलहाल वेबसाइट के भुगतान-ऐप से करें।</div></div>';
        tb.innerHTML = hh;
      }
    }
    bindTabs(view, paintTab);
    paintTab(tab);
    $('#pa-cam').onclick = function () { pickAndUpload(ctx, 'camera', { catNo: '7' }); };
    $('#pa-up').onclick = function () { pickAndUpload(ctx, null); };
    $('#pa-road').onclick = function () { go('/project/' + encodeURIComponent(pid) + '/road/new'); };
  });

  function isIncome(t) { return /receiv|allot|credit|प्राप्त|आवंटन|fund/i.test(S(t)); }

  function docCats() {
    var c = (App.D.docCats && App.D.docCats.length) ? App.D.docCats : [
      { Cat_No: '1', Cat_Name: 'Estimate' }, { Cat_No: '2', Cat_Name: 'Bond/Extra Item' }, { Cat_No: '3', Cat_Name: 'Utility Payment' }, { Cat_No: '4', Cat_Name: 'Charge Memo' },
      { Cat_No: '5', Cat_Name: 'Drawing/Measurement' }, { Cat_No: '6', Cat_Name: 'Test Report/SLC/TAC' }, { Cat_No: '7', Cat_Name: 'Site Photographs' }, { Cat_No: '8', Cat_Name: 'Bill Copy' }];
    return c.map(function (x) { return { no: S(x.Cat_No), name: S(x.Cat_Name) }; });
  }
  function paintProjDocs(tb, p, docs, ctx) {
    var pid = S(p.Project_ID), req = splitIds(p.Required_Docs);
    var cats = docCats(), byCat = {};
    docs.forEach(function (d) { var k = S(d.Category_No) || '?'; (byCat[k] = byCat[k] || []).push(d); });
    var reqDone = req.filter(function (n) { return (byCat[n] || []).length; }).length;
    var open = App.ui.tabs['projcat:' + pid] || {};
    var h = '';
    if (req.length) h += '<div class="banner ' + (reqDone === req.length ? 'info' : 'warn') + '">' + ic(reqDone === req.length ? 'ok' : 'info', 's') + '<div><b>आवश्यक दस्तावेज़: ' + reqDone + '/' + req.length + ' पूर्ण</b>' + (reqDone < req.length ? 'लाल निशान वाली श्रेणियाँ अभी खाली हैं।' : 'सभी आवश्यक दस्तावेज़ अपलोड हैं।') + '</div></div>';
    h += '<div class="list ' + (req.length ? 'mt12' : '') + '">';
    var extra = Object.keys(byCat).filter(function (k) { return !cats.some(function (c) { return c.no === k; }); });
    cats.concat(extra.map(function (k) { return { no: k, name: (byCat[k][0] && S(byCat[k][0].Category_Name)) || 'अन्य' }; })).forEach(function (c) {
      var list = byCat[c.no] || [], isReq = req.indexOf(c.no) >= 0;
      var cls = list.length ? 'ok' : (isReq ? 'miss' : '');
      var ph = list.filter(isPhoto), fl = list.filter(function (d) { return !isPhoto(d); });
      h += '<div class="cat ' + (open[c.no] ? 'open' : '') + '" data-cat="' + esc(c.no) + '"><button class="cat-h"><span class="cn ' + cls + '">' + esc(c.no) + '</span><span class="ct">' + esc(c.name) +
        '<small>' + (list.length ? list.length + ' फ़ाइल' : 'खाली') + (isReq ? ' · आवश्यक' : '') + '</small></span>' + ic('chev', 'chev s') + '</button><div class="cat-b">' +
        (ph.length ? photoGridHtml(ph, false) : '') + (fl.length ? fl.map(fileRowHtml).join('') : '') +
        '<div class="row mt8"><button class="btn sm tonal grow" data-up="camera">' + ic('camera', 's') + ' फोटो</button><button class="btn sm ghost grow" data-up="doc">' + ic('file', 's') + ' फ़ाइल</button></div></div></div>';
    });
    h += '</div><button class="btn block ghost mt16" id="reqdocs">' + ic('checklist', 's') + ' आवश्यक दस्तावेज़ चुनें</button>';
    tb.innerHTML = h;
    $$('.cat', tb).forEach(function (c) {
      var no = c.dataset.cat;
      $('.cat-h', c).onclick = function () { c.classList.toggle('open'); open[no] = c.classList.contains('open'); App.ui.tabs['projcat:' + pid] = open; };
      $$('[data-up]', c).forEach(function (b) { b.onclick = function () { pickAndUpload(ctx, b.dataset.up === 'camera' ? 'camera' : 'doc', { catNo: no }); }; });
      bindFiles(c, byCat[no] || [], ctx);
    });
    $('#reqdocs').onclick = function () {
      var body = '<div class="pick-list">' + cats.map(function (c) {
        return '<label class="switch ' + (req.indexOf(c.no) >= 0 ? 'on' : '') + '" data-no="' + esc(c.no) + '" style="padding:10px 6px"><span class="grow"><span class="sl">' + esc(c.no + '. ' + c.name) + '</span></span><span class="sw"></span></label>';
      }).join('') + '</div><div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">सहेजें</button></div>';
      sheet({ title: 'आवश्यक दस्तावेज़', sub: 'इस परियोजना के लिए कौन-सी श्रेणियाँ अनिवार्य हैं', body: body, mount: function (h2) {
        $$('.switch', h2.el).forEach(function (s) { s.onclick = function () { s.classList.toggle('on'); }; });
        $('[data-x=no]', h2.el).onclick = function () { h2.dismiss(); };
        $('[data-x=yes]', h2.el).onclick = function () {
          var nos = $$('.switch.on', h2.el).map(function (s) { return s.dataset.no; }).join(',');
          h2.dismiss().then(function () { code('saveProjectDocSettings', pid, nos).then(afterSave('सहेजा गया')).catch(errToast); });
        };
      } });
    };
  }

  /* ── project form ── */
  function projectForm(view, pid) {
    var p = pid ? App.X && App.X.proj[pid] : null;
    if (pid && !p) { back('/projects'); return; }
    topbar({ title: p ? 'परियोजना बदलें' : 'नई परियोजना', sub: p ? pid : '', back: true, sync: false });
    var g = function (k) { return p ? S(p[k]) : ''; };
    var wts = (App.D.workTypes || []).slice(); if (g('Work_Type') && wts.indexOf(g('Work_Type')) < 0) wts.push(g('Work_Type'));
    var st = g('Status') || 'Pending';
    var cc = lakh(g('Contract_Cost')), gst = g('Contract_GST_Pct') || (p ? '' : '18'), ccg = lakh(g('Contract_Cost_GST'));
    view.innerHTML = '<form class="page flush nonav" id="f" novalidate><div class="form">' +
      '<div class="fgroup"><h3>परियोजना</h3>' +
      '<div class="field"><label for="f-name">परियोजना का नाम <span class="req">*</span></label><textarea id="f-name" rows="2" placeholder="परियोजना/कार्य का पूरा नाम">' + esc(g('Project_Name')) + '</textarea></div>' +
      '<div class="field"><label for="f-wt">कार्य का प्रकार</label><select id="f-wt"><option value="">— चुनें —</option>' + wts.map(function (w) { return '<option' + (w === g('Work_Type') ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label>स्थिति</label><div class="chips" id="f-st" style="padding:0">' + [['Pending', 'लंबित'], ['Running', 'चालू'], ['Completed', 'पूर्ण']].concat(st === 'Dumped' ? [['Dumped', 'Dump']] : []).map(function (s) { return '<button type="button" class="chip ' + (s[0] === st ? 'on' : '') + '" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div></div>' +
      '</div>' +
      '<div class="fgroup"><h3>स्वीकृति</h3>' +
      '<div class="row2">' + fld('f-sd', 'स्वीकृति तिथि', 'date', toISO(g('Sanction_Date'))) + fld('f-sa', 'स्वीकृत राशि', 'number', lakh(g('Total_Sanctioned_Amt')), { suf: 'लाख', step: 'any', mode: 'decimal' }) + '</div>' +
      '<div class="row2">' + fld('f-sl', 'स्वीकृत लंबाई', 'number', g('Sanctioned_Length'), { suf: 'km', step: 'any', mode: 'decimal' }) +
      '<div class="field"><label for="f-mt">अनुरक्षण अवधि</label><select id="f-mt">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (y) { return '<option value="' + y + '"' + (String(y) === (g('Maintenance_Years') || '2') ? ' selected' : '') + '>' + y + ' वर्ष</option>'; }).join('') + '</select></div></div>' +
      '<div class="row2">' + fld('f-st1', 'प्रारंभ तिथि', 'date', toISO(g('Overall_Start_Date'))) + fld('f-en', 'समाप्ति तिथि', 'date', toISO(g('Overall_End_Date'))) + '</div>' +
      '</div>' +
      '<div class="fgroup"><h3>ठेकेदार एवं अनुबंध</h3>' +
      fld('f-cn', 'ठेकेदार का नाम', 'text', g('Contractor_Name')) +
      '<div class="row2">' + fld('f-cp', 'फ़ोन', 'tel', g('Contractor_Phone'), { mode: 'tel' }) + fld('f-cno', 'अनुबंध संख्या', 'text', g('Contract_No')) + '</div>' +
      '<div class="row2">' + fld('f-cc', 'अनुबंध राशि', 'number', cc, { suf: 'लाख', step: 'any', mode: 'decimal' }) + fld('f-gst', 'GST', 'number', gst, { suf: '%', step: 'any', mode: 'decimal' }) + '</div>' +
      fld('f-ccg', 'अनुबंध राशि (GST सहित)', 'number', ccg, { suf: 'लाख', step: 'any', mode: 'decimal', hint: 'राशि/GST बदलने पर अपने-आप भरता है' }) +
      '</div>' +
      '<div class="fgroup"><div class="field"><label for="f-rem">टिप्पणी</label><textarea id="f-rem" rows="3">' + esc(g('Remark')) + '</textarea></div></div>' +
      '</div><div class="savebar"><button type="button" class="btn ghost" data-back2>रद्द करें</button><button class="btn" id="fsave" type="submit">' + ic('ok', 's') + ' सहेजें</button></div></form>';
    var status = st;
    $$('#f-st .chip', view).forEach(function (c) { c.onclick = function () { status = c.dataset.v; $$('#f-st .chip', view).forEach(function (x) { x.classList.toggle('on', x === c); }); }; });
    function calcG() { var a = num($('#f-cc').value), g2 = num($('#f-gst').value); if (a) $('#f-ccg').value = +(a * (1 + g2 / 100)).toFixed(5); }
    $('#f-cc').addEventListener('input', calcG); $('#f-gst').addEventListener('input', calcG);
    $('[data-back2]', view).onclick = function () { back('/projects'); };
    $('#f').onsubmit = function (e) {
      e.preventDefault();
      var name = $('#f-name').value.trim();
      if (!name) return fieldErr('f-name', 'परियोजना का नाम ज़रूरी है');
      var nR = p ? (App.X.prByProj[pid] || []).length : 0;
      var data = {
        projectId: pid || '', projectName: name, projectType: nR === 0 ? (p ? S(p.Project_Type) : '') : nR === 1 ? 'Single' : 'Multiple',
        workType: $('#f-wt').value, status: status, sanctionDate: toDMY($('#f-sd').value), sanctionedAmt: fromLakh($('#f-sa').value),
        sanctionedLength: $('#f-sl').value.trim(), contractorName: $('#f-cn').value.trim(), contractorPhone: $('#f-cp').value.trim(),
        contractNo: $('#f-cno').value.trim(), contractCost: fromLakh($('#f-cc').value), contractGstPct: num($('#f-gst').value),
        contractCostGst: fromLakh($('#f-ccg').value), startDate: toDMY($('#f-st1').value), endDate: toDMY($('#f-en').value),
        maintenanceYears: parseInt($('#f-mt').value, 10) || 2, remark: $('#f-rem').value.trim()
      };
      busy('#fsave', true);
      code(p ? 'updateProject' : 'addProject', data).then(function (res) {
        return loadData().then(function () {
          if (p) { toast('परियोजना अपडेट हुई', 'ok'); back(); }
          else { toast('परियोजना बनी — ' + res.projectId, 'ok'); go('/project/' + encodeURIComponent(res.projectId), true); }
        });
      }).catch(function (e) { busy('#fsave', false); errToast(e); });
    };
  }

  /* ── project-road form ── */
  function projRoadForm(view, pid, prid) {
    var p = App.X && App.X.proj[pid];
    if (!p) { back('/projects'); return; }
    var pr = prid ? (App.X.prByProj[pid] || []).filter(function (x) { return S(x.PR_ID) === prid; })[0] : null;
    if (prid && !pr) { back(); return; }
    topbar({ title: pr ? 'सड़क का विवरण' : 'सड़क जोड़ें', sub: pname(p), back: true, sync: false });
    var g = function (k) { return pr ? S(pr[k]) : ''; };
    var roadId = g('Road_ID');
    var st = g('Road_Status') || 'Running';
    view.innerHTML = '<form class="page flush nonav" id="f" novalidate><div class="form"><div class="fgroup">' +
      '<div class="field"><label>सड़क <span class="req">*</span></label><button type="button" class="selfield" id="f-road"' + (pr ? ' disabled' : '') + '></button></div>' +
      fld('f-km', 'कवर किए KM / chainage', 'text', g('KM_Numbers_Covered'), { ph: 'जैसे: KM 0-3' }) +
      '<div class="field"><label for="f-wd">कार्य का विवरण</label><textarea id="f-wd" rows="2">' + esc(g('Work_Description')) + '</textarea></div>' +
      fld('f-amt', 'इस सड़क की स्वीकृत राशि', 'number', lakh(g('Road_Sanctioned_Amt')), { suf: 'लाख', step: 'any', mode: 'decimal' }) +
      '<div class="row2">' + fld('f-sd', 'प्रारंभ तिथि', 'date', toISO(g('Road_Start_Date') || (pr ? '' : p.Overall_Start_Date))) + fld('f-ed', 'समाप्ति तिथि', 'date', toISO(g('Road_End_Date') || (pr ? '' : p.Overall_End_Date))) + '</div>' +
      (pr ? '<div class="field"><label>स्थिति</label><div class="chips" id="f-st" style="padding:0">' + [['Running', 'चालू'], ['Completed', 'पूर्ण'], ['Pending', 'लंबित']].map(function (s) { return '<button type="button" class="chip ' + (s[0] === st ? 'on' : '') + '" data-v="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div></div>' : '') +
      '</div>' + (pr ? '<button type="button" class="btn danger block" id="f-del">' + ic('del', 's') + ' इस परियोजना से हटाएँ</button>' : '<div class="banner info">' + ic('info', 's') + '<div>जोड़ते ही सड़क "चालू" स्थिति में आएगी और वार्षिक योजना की लंबित प्रविष्टियाँ (स्वीकृत को छोड़कर) "Dropped" हो जाएँगी — वेबसाइट जैसा ही।</div></div>') +
      '</div><div class="savebar"><button type="button" class="btn ghost" data-back2>रद्द करें</button><button class="btn" id="fsave" type="submit">' + ic('ok', 's') + ' सहेजें</button></div></form>';
    function paintRoad() {
      var r = App.X.road[roadId];
      $('#f-road').innerHTML = (r ? '<span class="grow">' + esc(r.Road_Name) + '<br><small class="muted">ID ' + esc(roadId) + '</small></span>' : '<span class="grow ph">सड़क चुनें…</span>') + (pr ? '' : ic('chev', 's'));
    }
    paintRoad();
    var status = st;
    $$('#f-st .chip', view).forEach(function (c) { c.onclick = function () { status = c.dataset.v; $$('#f-st .chip', view).forEach(function (x) { x.classList.toggle('on', x === c); }); }; });
    if (!pr) $('#f-road').onclick = function () {
      var taken = {}; (App.X.prByProj[pid] || []).forEach(function (x) { taken[S(x.Road_ID)] = 1; });
      pickRoad({ exclude: taken }).then(function (rid) { if (rid) { roadId = rid; paintRoad(); } });
    };
    $('[data-back2]', view).onclick = function () { back(); };
    if ($('#f-del')) $('#f-del').onclick = function () {
      confirmDlg('सड़क हटाएँ?', 'यह सड़क इस परियोजना से हटेगी (सड़क स्वयं सूची में बनी रहेगी)।', 'हटाएँ', true).then(function (ok) {
        if (ok) code('deleteProjectRoad', prid).then(function () { return loadData(); }).then(function () { toast('हटाया गया', 'ok'); back(); }).catch(errToast);
      });
    };
    $('#f').onsubmit = function (e) {
      e.preventDefault();
      if (!roadId) { toast('सड़क चुनें', 'err'); return; }
      var data = { projectId: pid, roadId: roadId, kmCovered: $('#f-km').value.trim(), workDesc: $('#f-wd').value.trim(),
        sanctionedAmt: fromLakh($('#f-amt').value), startDate: toDMY($('#f-sd').value), endDate: toDMY($('#f-ed').value) };
      busy('#fsave', true);
      var pr2 = pr ? code('updateProjectRoad', Object.assign(data, { prId: prid, status: status })) : code('addRoadToProject', Object.assign(data, { sectionIds: [] }));
      pr2.then(function () { return loadData(); }).then(function () { toast(pr ? 'अपडेट हुआ' : 'सड़क जोड़ी गई', 'ok'); App.ui.tabs['proj:' + pid] = 'roads'; back(); })
        .catch(function (e2) { busy('#fsave', false); errToast(e2); });
    };
  }

  /* सड़क चुनने का searchable sheet */
  function pickRoad(o) {
    o = o || {};
    return new Promise(function (res) {
      var picked = null;
      var roads = (App.D.roads || []).filter(function (r) { return S(r.Status) !== 'Dumped' && !(o.exclude && o.exclude[S(r.Road_ID)]); });
      sheet({
        title: o.title || 'सड़क चुनें',
        body: '<div class="search-box" style="box-shadow:none">' + ic('search', 's') + '<input id="pkq" type="search" placeholder="नाम या ID से खोजें"></div><div class="pick-list" id="pkl"></div>',
        onClose: function () { if (!picked) res(null); },
        mount: function (h) {
          function paint(q) {
            q = (q || '').toLowerCase();
            var list = roads.filter(function (r) { return !q || (S(r.Road_Name) + ' ' + S(r.Road_ID) + ' ' + S(r.Vidhansabha)).toLowerCase().indexOf(q) >= 0; }).slice(0, 80);
            $('#pkl', h.el).innerHTML = list.length ? list.map(function (r) { return '<button data-id="' + esc(r.Road_ID) + '"><span>' + esc(r.Road_Name) + '</span><small>ID ' + esc(r.Road_ID) + (S(r.Vidhansabha) ? ' · ' + esc(r.Vidhansabha) : '') + '</small></button>'; }).join('') : '<div class="muted" style="padding:16px">कोई सड़क नहीं मिली</div>';
            $$('#pkl button', h.el).forEach(function (b) { b.onclick = function () { picked = b.dataset.id; h.dismiss().then(function () { res(picked); }); }; });
          }
          $('#pkq', h.el).addEventListener('input', debounce(function (e) { paint(e.target.value.trim()); }, 120));
          paint('');
        }
      });
    });
  }

  /* ═══════════════════════════ FILES / PHOTOS ═══════════════════════════ */
  var blobUrls = {};
  function srcFor(d) {
    var l = S(d.Drive_Link);
    var m = /^pending:\/\/(.+)$/.exec(l);
    if (!m) return l;
    if (blobUrls[m[1]]) return blobUrls[m[1]];
    return '';
  }
  function hydratePending(root) {
    $$('img[data-pend]', root).forEach(function (img) {
      var id = img.dataset.pend;
      if (blobUrls['t:' + id]) { img.src = blobUrls['t:' + id]; return; }
      Engine.call('pendingBlob', { id: id, thumb: true }).then(function (r) { if (r && r.blob) { blobUrls['t:' + id] = URL.createObjectURL(r.blob); img.src = blobUrls['t:' + id]; } });
    });
  }
  function photoGridHtml(list, withAdd, addLabel) {
    var h = '<div class="pgrid">';
    if (withAdd) h += '<button class="ph add">' + ic('camera') + esc(addLabel || 'जोड़ें') + '</button>';
    list.slice().reverse().forEach(function (d) {
      var l = S(d.Drive_Link), pm = /^pending:\/\/(.+)$/.exec(l);
      h += '<button class="ph" data-doc="' + esc(d.Doc_ID) + '" data-link="' + esc(l) + '">' +
        (pm ? '<img alt="" data-pend="' + esc(pm[1]) + '">' : (l ? thumbImg(d, l) : '')) +
        (pm ? '<span class="pend">' + ic('clock', 'xs') + 'सिंक बाकी</span>' : '') + '</button>';
    });
    h += '</div>';
    if (!list.length && !withAdd) return '';
    if (!list.length) h += '<div class="muted" style="text-align:center;padding:14px;font-size:13.5px">अभी कोई फोटो नहीं — कैमरा से खींचकर जोड़ें</div>';
    return h;
  }
  function fileRowHtml(d) {
    var k = fileKind(d.File_Name), l = S(d.Drive_Link);
    return '<button class="file" data-doc="' + esc(d.Doc_ID) + '" data-link="' + esc(l) + '"><span class="f-ic ' + k[0] + '">' + k[1] + '</span><span class="grow"><div class="fn">' + esc(d.File_Name || 'फ़ाइल') + '</div>' +
      '<div class="fm"><span>' + esc(fmtDate(d.Upload_Date)) + '</span>' + (S(d.Sub_Type) ? '<span class="ftype">' + esc(d.Sub_Type) + '</span>' : '') + (pendingLink(l) ? '<span class="badge b-warn">सिंक बाकी</span>' : '') + '</div>' + (S(d.Doc_Note) ? '<div class="fnote">' + esc(d.Doc_Note) + '</div>' : '') + '</span>' + ic('chev', 'chev s') + '</button>';
  }
  function groupedFilesHtml(list, key, emptyText) {
    if (!list.length) return emptyHtml('folder', emptyText || 'कुछ नहीं', '');
    var g = {};
    list.forEach(function (d) { var k = S(d[key]) || 'अन्य'; (g[k] = g[k] || []).push(d); });
    return Object.keys(g).sort().map(function (k) { return '<div class="sec-title" style="margin-top:6px">' + esc(k) + ' <span class="muted">' + g[k].length + '</span></div><div class="list">' + g[k].map(fileRowHtml).join('') + '</div>'; }).join('');
  }
  function bindFiles(root, docs, ctx) {
    hydratePending(root);
    $$('[data-link]', root).forEach(function (b) {
      if (!b.dataset.doc && b.dataset.doc !== '') return;
      b.onclick = function () {
        var d = docs.filter(function (x) { return S(x.Doc_ID) === b.dataset.doc && S(x.Drive_Link) === b.dataset.link; })[0];
        if (d) openDoc(d, docs, ctx);
      };
    });
  }
  function openLink(url) {
    if (!url) return;
    if (pendingLink(url)) { toast('यह फ़ाइल अभी सिंक नहीं हुई — internet मिलते ही खुल सकेगी'); return; }
    var a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  }

  function openDoc(d, docs, ctx) {
    var link = S(d.Drive_Link);
    if (!isPhoto(d)) {
      actionSheet(S(d.File_Name), [
        { icon: 'open', label: 'खोलें', sub: 'ऐप में ही देखें', key: 'open' },
        { icon: 'download', label: 'डाउनलोड करें', sub: 'फ़ोन में सहेजें', key: 'dl', tone: 'g' },
        { icon: 'del', label: 'हटाएँ', tone: 'r', key: 'del' }
      ]).then(function (c) {
        if (!c) return;
        if (c.key === 'open') openFile(link, d.File_Name);
        else if (c.key === 'dl') downloadFile(link, d.File_Name);
        else deleteDoc(d);
      });
      return;
    }
    // फोटो viewer
    var imgs = docs.filter(isPhoto).slice().reverse();
    var idx = Math.max(0, imgs.indexOf(d));
    var el = document.createElement('div'); el.className = 'viewer';
    el.innerHTML = '<div class="vbar"><button class="icon-btn" data-v="x">' + ic('close') + '</button><div class="vt"></div>' +
      '<button class="icon-btn vgps" data-v="gps" title="GPS टैग दिखाएँ / छिपाएँ">' + ic('gps') + '</button>' +
      '<button class="icon-btn" data-v="stamp" title="मुहर के साथ डाउनलोड">' + ic('download') + '</button><button class="icon-btn" data-v="open">' + ic('open') + '</button><button class="icon-btn" data-v="del">' + ic('del') + '</button></div>' +
      '<div class="vimg"><div class="vwrap"><img alt=""><canvas class="vst"></canvas></div></div><div class="vfoot"></div>';
    document.body.appendChild(el);
    /* दिखाने के लिए GPS-मुहर: फोटो फ़ाइल में कुछ नहीं जुड़ता — फोटो के ठीक ऊपर उसी नाप की पारदर्शी परत,
       जो ज़ूम/घुमाने पर फोटो के साथ ही बड़ी-छोटी होती है (लगता है फोटो में ही छपा है) */
    var vOn = lsGet('rms_vstamp', true), wrap = $('.vwrap', el), vcv = $('.vst', el), vOpts = null;
    function vLayout() {
      var im = $('img', el), nw = im.naturalWidth, nh = im.naturalHeight, bx = $('.vimg', el);
      if (!nw || !nh) { wrap.style.width = wrap.style.height = ''; vcv.hidden = true; return; }
      var bw = bx.clientWidth, bh = bx.clientHeight, sc = bx.classList.contains('zoom') ? 2 * bw / nw : Math.min(bw / nw, bh / nh);
      var w = Math.max(1, Math.round(nw * sc)), hh = Math.max(1, Math.round(nh * sc));
      wrap.style.width = w + 'px'; wrap.style.height = hh + 'px';
      el.classList.toggle('vstamp', !!(vOn && vOpts));
      vcv.hidden = !(vOn && vOpts);
      if (vcv.hidden) return;
      var dpr = Math.min(3, window.devicePixelRatio || 1), cw = w * dpr, ch = hh * dpr, k = Math.min(1, 4096 / Math.max(cw, ch));
      vcv.width = Math.round(cw * k); vcv.height = Math.round(ch * k);
      var g = vcv.getContext('2d'); g.clearRect(0, 0, vcv.width, vcv.height);
      rpmsStamp(g, vcv.width, vcv.height, vOpts);
    }
    function vRelayout() { requestAnimationFrame(vLayout); }
    window.addEventListener('resize', vRelayout);
    var h = { close: function () { window.removeEventListener('resize', vRelayout); el.remove(); } };
    pushOverlay(h);
    var img = $('img', el), box = $('.vimg', el);
    function show() {
      var x = imgs[idx]; if (!x) return;
      var l = S(x.Drive_Link), pm = /^pending:\/\/(.+)$/.exec(l);
      $('.vt', el).textContent = (idx + 1) + ' / ' + imgs.length + '  ·  ' + S(x.File_Name);
      var tg = parseTag(x);
      $('.vfoot', el).innerHTML = esc(S(x.Sub_Type) || S(x.Category_Name)) + ' · ' + esc(fmtDate(x.Upload_Date)) + (pm ? ' · <b>सिंक बाकी</b>' : '') +
        (tg ? '<div class="tgl"><span class="tg">' + ic('clock', 'xs') + esc(tagWhen(tg)) + '</span>' + (tg.lat != null ? '<span class="tg">' + ic('pin', 'xs') + tg.lat.toFixed(5) + ', ' + tg.lng.toFixed(5) + '</span>' : '') + (tg.ch != null ? '<span class="tg">' + ic('route', 'xs') + 'चैनेज ' + esc(fmtCh(tg.ch)) + '</span>' : '') + (tg.addr ? '<span class="tg">' + ic('home', 'xs') + esc(tg.addr) + '</span>' : '') + '</div>' : '');
      box.classList.remove('zoom');
      vOpts = x === imgs[idx] ? viewStampOpts(x, ctx) : null;
      img.onload = vLayout; vcv.hidden = true;
      if (pm) { img.removeAttribute('src'); if (blobUrls[pm[1]]) img.src = blobUrls[pm[1]]; else Engine.call('pendingBlob', { id: pm[1] }).then(function (r) { if (r && r.blob) { blobUrls[pm[1]] = URL.createObjectURL(r.blob); img.src = blobUrls[pm[1]]; } }); }
      else if (hasThumb(x)) {
        img.src = thumbUrl(l);
        var fu = new Image(); fu.onload = fu.onerror = function () { if (imgs[idx] === x && el.isConnected) img.src = l; }; fu.src = l;
      }
      else img.src = l;
    }
    show();
    $('[data-v=x]', el).onclick = function () { closeTop(false); };
    $('[data-v=open]', el).onclick = function () { openLink(S(imgs[idx].Drive_Link)); };
    $('[data-v=stamp]', el).onclick = function () { stampDialog(imgs[idx], ctx); };
    $('[data-v=del]', el).onclick = function () { var x = imgs[idx]; closeTop(false).then(function () { deleteDoc(x); }); };
    $('[data-v=gps]', el).onclick = function () { vOn = !vOn; lsSet('rms_vstamp', vOn); this.classList.toggle('on', vOn); vLayout(); };
    $('[data-v=gps]', el).classList.toggle('on', vOn);
    // swipe से अगली/पिछली
    var sx = null, sy = null;
    box.addEventListener('touchstart', function (e) { if (e.touches.length === 1 && !box.classList.contains('zoom')) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (sx == null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { idx = (idx + (dx < 0 ? 1 : -1) + imgs.length) % imgs.length; show(); }
    });
    // दो बार टैप = ज़ूम;  एक बार टैप = ऊपर-नीचे की पट्टियाँ छिपाएँ/दिखाएँ (दिखाते समय सिर्फ़ फोटो)
    var lastTap = 0, tapT = null;
    box.addEventListener('click', function () {
      var t = Date.now();
      if (t - lastTap < 300) { clearTimeout(tapT); box.classList.toggle('zoom'); vLayout(); lastTap = 0; return; }
      lastTap = t;
      tapT = setTimeout(function () { el.classList.toggle('clean'); }, 310);
    });
  }
  /* viewer की GPS-परत के लिए मुहर: सड़क/मार्ग ID/चैनेज (ऊपर-दाएँ) + पता/GPS/समय (नीचे-बाएँ) — मूल टैग से */
  function viewStampOpts(d, ctx) {
    var tag = parseTag(d);
    if (!tag) return null;
    var def = stampDefaults(d, ctx), pref = lsGet('rms_stamp', { topColor: '#FFC83D', topBg: 'navy' }), t = S(tag.t);
    return { name: def.name, rid: def.rid, chain: def.chain, addr: tag.addr || lsGet('rms_addr_' + (def.rid || d.Project_ID || ''), ''),
      lat: tag.lat != null ? +tag.lat : null, lng: tag.lng != null ? +tag.lng : null,
      when: t ? rpmsWhen(t.slice(0, 10), t.slice(11, 16), tag.tz) : '', topColor: pref.topColor, topBg: pref.topBg };
  }
  function deleteDoc(d) {
    confirmDlg('फ़ाइल हटाएँ?', '"' + S(d.File_Name) + '" स्थायी रूप से हट जाएगी (सिंक होने पर सर्वर से भी)।', 'हटाएँ', true).then(function (ok) {
      if (!ok) return;
      code('mobDeleteDoc', S(d.Doc_ID), S(d.Drive_Link)).then(afterSave('फ़ाइल हटाई गई')).catch(errToast);
    });
  }

  /* ── file picking ── */
  function pickFiles(kind) {
    var inp = $(kind === 'camera' ? '#in-camera' : kind === 'gallery' ? '#in-gallery' : '#in-doc');
    return new Promise(function (res) {
      inp.value = '';
      inp.onchange = function () { var f = Array.prototype.slice.call(inp.files || []); inp.onchange = null; res(f); };
      inp.click();
    });
  }

  /* ═══════════════ फ़ाइल ऐप के अंदर देखना (PDF / चित्र) + डाउनलोड ═══════════════ */
  function linkName(l, name) {
    if (S(name)) return S(name);
    var s = S(l).split('?')[0].split('/').pop() || 'file';
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }
  function fileBlob(link) {
    var pm = /^pending:\/\/(.+)$/.exec(S(link));
    if (pm) return Engine.call('pendingBlob', { id: pm[1] }).then(function (r) { if (!r || !r.blob) throw new Error('फ़ाइल फ़ोन में नहीं मिली'); return r.blob; });
    if (navigator.onLine === false) return Promise.reject(new Error('यह फ़ाइल देखने के लिए internet चाहिए'));
    return fetch(link, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error('फ़ाइल नहीं मिली (' + r.status + ')'); return r.blob(); });
  }
  /* फ़ोन: Documents/RPMS में सहेजो (न हो सके तो share-सूची) · ब्राउज़र: सीधा डाउनलोड */
  function saveToPhone(blob, name) {
    name = S(name).replace(/[\\/:*?"<>|]+/g, '_') || 'file';
    var P = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins;
    if (!P || !P.Filesystem) return saveOrShare(blob, name);
    return blobToBuf(blob).then(function (buf) {
      var b64 = bufToB64(buf);
      function put(n) { return P.Filesystem.writeFile({ path: 'RPMS/' + n, data: b64, directory: 'DOCUMENTS', recursive: true }); }
      return put(name).catch(function () { return put(name.replace(/(\.[^.]*)?$/, function (x) { return '_' + Date.now().toString(36) + x; })); });
    }).then(function () { toast('सहेजी गई — फ़ोन के Documents › RPMS फ़ोल्डर में', 'ok', 3600); }, function () { return saveOrShare(blob, name); });
  }
  function downloadFile(link, name) {
    toast('डाउनलोड हो रही है…');
    return fileBlob(link).then(function (b) { return saveToPhone(b, linkName(link, name)); }).catch(errToast);
  }
  var _pdfjs = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!_pdfjs) _pdfjs = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'vendor/pdfjs/pdf.min.js';
      s.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js'; res(window.pdfjsLib); };
      s.onerror = function () { _pdfjs = null; s.remove(); rej(new Error('PDF दिखाने वाला हिस्सा लोड नहीं हुआ')); };
      document.head.appendChild(s);
    });
    return _pdfjs;
  }
  function openFile(link, name) {
    if (!S(link)) { toast('फ़ाइल नहीं जुड़ी है'); return; }
    var nm = linkName(link, name), isPdf = ext(nm) === 'pdf' || /\.pdf(\?|$)/i.test(S(link));
    if (!isPdf && !isImg(nm)) {          // Word/Excel आदि — फ़ोन के ऐप में
      if (pendingLink(link)) downloadFile(link, nm); else openLink(link);
      return;
    }
    var el = document.createElement('div'); el.className = 'viewer fview';
    el.innerHTML = '<div class="vbar"><button class="icon-btn" data-v="x" aria-label="बंद">' + ic('close') + '</button><div class="vt">' + esc(nm) + '</div>' +
      (isPdf ? '<button class="icon-btn" data-v="out" aria-label="छोटा"><b>−</b></button><button class="icon-btn" data-v="in" aria-label="बड़ा"><b>+</b></button>' : '') +
      '<button class="icon-btn" data-v="dl" aria-label="डाउनलोड">' + ic('download') + '</button></div>' +
      '<div class="' + (isPdf ? 'pdfbox' : 'vimg') + '"><div class="fmsg"><span class="spin"></span> खुल रही है…</div></div>' + (isPdf ? '<div class="pgno" hidden></div>' : '');
    document.body.appendChild(el);
    var box = el.children[1], blob = null, shut = false, cleanup = null;
    pushOverlay({ close: function () { shut = true; if (cleanup) cleanup(); el.remove(); } });
    $('[data-v=x]', el).onclick = function () { closeTop(false); };
    $('[data-v=dl]', el).onclick = function () { if (blob) saveToPhone(blob, nm).catch(errToast); else downloadFile(link, nm); };
    fileBlob(link).then(function (b) {
      if (shut) return;
      blob = b;
      if (isPdf) return showPdf(el, box, b).then(function (c) { if (shut) c(); else cleanup = c; });
      var u = URL.createObjectURL(b); cleanup = function () { URL.revokeObjectURL(u); };
      box.innerHTML = '<img alt="" src="' + u + '">';
      var last = 0; box.onclick = function () { var t = Date.now(); if (t - last < 300) { box.classList.toggle('zoom'); last = 0; } else last = t; };
    }).catch(function (e) {
      if (shut) return;
      console.warn('open file', e);
      var pw = /password/i.test(String(e && e.name));
      box.innerHTML = '<div class="fmsg">' + esc(pw ? 'इस PDF पर पासवर्ड लगा है — यहाँ नहीं खुल सकती' : (e && e.message) || 'फ़ाइल नहीं खुली') + '<br><button class="btn sm mt12">' + ic('download', 's') + ' डाउनलोड करें</button></div>';
      $('button', box).onclick = function () { downloadFile(link, nm); };
    });
  }
  /* PDF: पन्ने ज़रूरत पर बनते हैं (बड़ी PDF में भी फ़ोन न अटके); दो उँगलियों या −/+ से ज़ूम */
  function showPdf(el, box, blob) {
    return Promise.all([loadPdfJs(), blobToBuf(blob)]).then(function (r) {
      return r[0].getDocument({ data: new Uint8Array(r[1]), isEvalSupported: false }).promise;
    }).then(function (pdf) {
      return pdf.getPage(1).then(function (p1) {
        var v1 = p1.getViewport({ scale: 1 }), zoom = 1, pages = [], no = $('.pgno', el);
        box.innerHTML = '<div class="pdfin"></div>';
        var inn = box.firstChild;
        for (var i = 1; i <= pdf.numPages; i++) {
          var d = document.createElement('div'); d.className = 'pdfpg'; d.dataset.n = i; d.style.aspectRatio = v1.width + ' / ' + v1.height;
          inn.appendChild(d); pages.push({ el: d, n: i, w: 0, task: null, on: false });
        }
        function draw(p) {
          var css = p.el.clientWidth; if (!css || p.w === css) return;
          p.w = css;
          pdf.getPage(p.n).then(function (pg) {
            if (!p.on || p.w !== css) return;
            var v = pg.getViewport({ scale: 1 });
            p.el.style.aspectRatio = v.width + ' / ' + v.height;
            var k = css * Math.min(3, window.devicePixelRatio || 1) / v.width;
            k = Math.min(k, Math.sqrt(12e6 / (v.width * v.height)));
            var vp = pg.getViewport({ scale: k }), cv = document.createElement('canvas');
            cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
            if (p.task) p.task.cancel();
            var task = p.task = pg.render({ canvasContext: cv.getContext('2d'), viewport: vp });
            return task.promise.then(function () { if (p.task === task) p.task = null; if (p.on) { p.el.innerHTML = ''; p.el.appendChild(cv); } });
          }).catch(function (e) { if (!e || e.name !== 'RenderingCancelledException') { p.w = 0; console.warn('pdf page', p.n, e); } });
        }
        var io = new IntersectionObserver(function (en) {
          en.forEach(function (x) {
            var p = pages[+x.target.dataset.n - 1];
            p.on = x.isIntersecting;
            if (p.on) draw(p); else { if (p.task) { p.task.cancel(); p.task = null; } p.w = 0; p.el.innerHTML = ''; }
          });
        }, { root: box, rootMargin: '900px 400px' });
        pages.forEach(function (p) { io.observe(p.el); });
        function redraw() { pages.forEach(function (p) { if (p.on) draw(p); }); }
        function setZoom(z, cx, cy, quick) {
          z = Math.max(1, Math.min(5, z)); if (z === zoom) return;
          var k = z / zoom, sx = box.scrollLeft + cx, sy = box.scrollTop + cy;
          zoom = z; inn.style.width = (z * 100) + '%';
          box.scrollLeft = sx * k - cx; box.scrollTop = sy * k - cy;
          if (!quick) redraw();
        }
        $('[data-v=in]', el).onclick = function () { setZoom(zoom * 1.4, box.clientWidth / 2, box.clientHeight / 2); };
        $('[data-v=out]', el).onclick = function () { setZoom(zoom / 1.4, box.clientWidth / 2, box.clientHeight / 2); };
        var pin = null;
        function mid(t) {
          var b = box.getBoundingClientRect();
          return { d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2 - b.left, y: (t[0].clientY + t[1].clientY) / 2 - b.top };
        }
        box.addEventListener('touchstart', function (e) { if (e.touches.length === 2) pin = { m: mid(e.touches), z: zoom }; }, { passive: true });
        box.addEventListener('touchmove', function (e) { if (!pin || e.touches.length !== 2) return; e.preventDefault(); var m = mid(e.touches); setZoom(pin.z * m.d / pin.m.d, m.x, m.y, true); }, { passive: false });
        box.addEventListener('touchend', function () { if (pin) { pin = null; redraw(); } });
        function count() { var y = box.scrollTop + box.clientHeight / 2, n = 1; pages.forEach(function (p) { if (p.el.offsetTop <= y) n = p.n; }); no.textContent = n + ' / ' + pdf.numPages; }
        no.hidden = false; count();
        box.addEventListener('scroll', count, { passive: true });
        window.addEventListener('resize', redraw);
        return function () { io.disconnect(); window.removeEventListener('resize', redraw); pdf.destroy(); };
      });
    });
  }

  /* ═══════════════ लगातार कैमरा: एक बार "सहेजें", फिर खींचते जाएँ — हर फोटो पीछे से सहेजती/अपलोड होती रहती है ═══════════════ */
  function camShoot(ctx, preset) {
    var isRoad = ctx.kind === 'road', C = { stream: null, geo: null, waits: [], q: Promise.resolve(), left: 0, saved: 0, bad: 0, seq: 0, set: null, first: null, shut: false, starting: false };
    var opts = isRoad ? ['Site Photographs', 'Inspection', 'Before Work', 'During Work', 'After Work'] : ['Before Work', 'During Work', 'After Work', 'Inspection'];
    var pre = isRoad ? (preset.folder || opts[0]) : (preset.sub || '');
    if (pre && opts.indexOf(pre) < 0) opts.unshift(pre);
    var el = document.createElement('div'); el.className = 'cam';
    el.innerHTML = '<video playsinline muted autoplay></video><div class="cam-tap"></div><div class="cam-fl"></div>' +
      '<div class="cam-top"><button class="icon-btn" data-c="x" aria-label="बंद">' + ic('close') + '</button><div class="grow"><div class="cam-t">' + esc(ctx.name) + '</div><div class="cam-s"></div></div><button class="cam-fb" data-c="torch" aria-label="फ़्लैश" hidden>⚡</button></div><div class="cam-ring" hidden></div><div class="cam-zm" hidden></div>' +
      '<div class="cam-bot"><div class="cam-th"><i></i><b hidden>0</b></div><button class="cam-sh" data-c="shot" aria-label="फोटो खींचें" disabled></button><button class="btn sm" data-c="done">पूरा हुआ</button></div>' +
      '<div class="cam-sv" hidden><img alt=""><div class="cam-p"><div class="cam-h">' + (isRoad ? 'किस फ़ोल्डर में?' : 'उप-प्रकार / विवरण') + '</div><div class="chips" style="padding:0;flex-wrap:wrap">' +
      opts.map(function (o) { return '<button type="button" class="chip' + (o === pre ? ' on' : '') + '" data-v="' + esc(o) + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      '<div class="field mt8"><input value="' + esc(pre) + '" placeholder="' + (isRoad ? 'या अपना फ़ोल्डर नाम लिखें' : 'जैसे: GSB कार्य (वैकल्पिक)') + '"></div><div class="dlg-btns"><button class="btn ghost" data-c="re">दोबारा खींचें</button><button class="btn" data-c="save">' + ic('ok', 's') + ' सहेजें</button></div></div></div>';
    document.body.appendChild(el);
    var vid = $('video', el), sh = $('[data-c=shot]', el), pan = $('.cam-sv', el), sub = $('.cam-s', el), th = $('.cam-th', el), inp = $('input', pan), tor = $('[data-c=torch]', el), torch = false;
    function chNow() { return preset.live && SVL && SVL.id === preset.svTag.sv ? Math.round(svCh()) : preset.svTag.ch; }
    function info() {
      if (C.shut) return;
      sub.textContent = (C.set !== null ? (C.set || 'Site Photographs') + ' · ' : '') + (preset.svTag ? 'चैनेज ' + fmtCh(chNow()) + ' · ' : '') + (C.geo ? 'GPS ±' + Math.round(C.geo.acc) + ' m' : 'GPS लिया जा रहा है…');
      var b = $('b', th); b.hidden = !(C.saved + C.left); b.textContent = C.saved + C.left;
      th.classList.toggle('busy', C.left > 0);
    }
    var tick = setInterval(info, 1000);
    var gw = navigator.geolocation ? navigator.geolocation.watchPosition(function (p) {
      C.geo = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, at: Date.now() };
      C.waits.splice(0).forEach(function (f) { f(C.geo); }); info();
    }, function () { C.waits.splice(0).forEach(function (f) { f(null); }); }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 20000 }) : null;
    function geoNow() {
      if (C.geo && Date.now() - C.geo.at < 45000) return Promise.resolve(C.geo);
      return new Promise(function (r) { C.waits.push(r); setTimeout(function () { r(null); }, 8000); });
    }
    /* ऐप में: फ़ोन का असली कैमरा (RoadCam plugin) — पूरा रिज़ॉल्यूशन, लेंस वाला ज़ूम। झलक पेज के पीछे चलती है */
    var N = IS_NATIVE && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable('RoadCam') ? window.Capacitor.Plugins.RoadCam : null;
    var zm = $('.cam-zm', el), zh = null, steps = [];
    function zoomText(z) { return (z < 9.95 ? (Math.round(z * 10) / 10) : Math.round(z)) + '×'; }
    function paintZoom(z) {
      var on = 0; steps.forEach(function (s, i) { if (z >= s - 0.04) on = i; });
      $$('button', zm).forEach(function (b, i) { b.classList.toggle('on', i === on); b.textContent = i === on ? zoomText(z) : String(steps[i]).replace(/^0/, ''); });
    }
    function startNative() {
      document.documentElement.classList.add('camnat');
      return N.start().then(function (r) {
        if (C.shut) { N.stop(); return; }
        C.nat = true;
        var mn = Math.round(r.min * 10) / 10;
        steps = (mn < 0.95 ? [mn] : []).concat([1, 2, 3, 5, 10, 30].filter(function (s) { return s === 1 || s <= r.max + 0.01; }));
        zm.innerHTML = steps.map(function () { return '<button type="button"></button>'; }).join(''); zm.hidden = steps.length < 2;
        $$('button', zm).forEach(function (b, i) { b.onclick = function () { N.zoomTo({ ratio: i === 0 && mn < 0.95 ? r.min : steps[i] }); }; });
        paintZoom(1);
        Promise.resolve(N.addListener('zoom', function (z) { paintZoom(z.ratio); })).then(function (h) { zh = h; if (C.shut && h) h.remove(); });
        var fm = ['off', 'auto', 'on'], fi = 0, ft = ['⚡ बंद', '⚡ ऑटो', '⚡ चालू'];
        tor.hidden = !r.flash; tor.textContent = ft[0];
        tor.onclick = function () { fi = (fi + 1) % 3; N.flash({ mode: fm[fi] }); tor.textContent = ft[fi]; tor.classList.toggle('on', fi > 0); };
        var ring = $('.cam-ring', el), rt = null;
        $('.cam-tap', el).onclick = function (e) {
          N.focus({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
          ring.hidden = false; ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
          clearTimeout(rt); rt = setTimeout(function () { ring.hidden = true; }, 1100);
        };
        sh.disabled = false;
      }, function (e) { document.documentElement.classList.remove('camnat'); throw e; });
    }
    function snapNative() {
      return N.shoot().then(function (o) {
        return fetch(window.Capacitor.convertFileSrc(o.path)).then(function (r) { if (!r.ok) throw new Error('फोटो पढ़ी नहीं जा सकी'); return r.blob(); })
          .then(function (b) { N.done({ path: o.path }); return /jpe?g/i.test(b.type) ? b : new Blob([b], { type: 'image/jpeg' }); });
      });
    }
    /* ब्राउज़र/fallback: वीडियो का फ्रेम */
    function snapVideo() {
      var w = vid.videoWidth, h = vid.videoHeight; if (w < 64 || h < 64) return Promise.reject(new Error('कैमरा तैयार नहीं'));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(vid, 0, 0);
      return new Promise(function (res, rej) { cv.toBlob(function (b) { if (b) res(b); else rej(new Error('फोटो नहीं बनी — दोबारा खींचें')); }, 'image/jpeg', 0.95); });
    }
    function stop() { if (C.nat) { C.nat = false; N.stop(); document.documentElement.classList.remove('camnat'); if (zh && zh.remove) zh.remove(); } if (C.stream) { C.stream.getTracks().forEach(function (t) { t.stop(); }); C.stream = null; } vid.srcObject = null; sh.disabled = true; }
    function start() {
      if (C.stream || C.nat || C.starting || C.shut) return Promise.resolve();
      if (N) { var P0 = N; return startNative().catch(function (e) { if (e && e.code === 'DENIED' || C.shut) throw e; console.warn('native camera', e); P0.stop(); N = null; return start(); }); }
      C.starting = true;
      return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } } }).then(function (s) {
        C.starting = false;
        if (C.shut || document.hidden) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        C.stream = s; vid.srcObject = s;
        var tr = s.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
        tor.hidden = !cap.torch; torch = false; tor.classList.remove('on');
        tor.onclick = function () { torch = !torch; tr.applyConstraints({ advanced: [{ torch: torch }] }).catch(function () {}); tor.classList.toggle('on', torch); };
        return vid.play().catch(function () {}).then(function () {       // पहला असली फ्रेम आने पर ही शटर चालू
          return new Promise(function (r) { var t0 = Date.now(); (function look() { if (!C.stream || vid.videoWidth >= 64 || Date.now() - t0 > 6000) r(); else setTimeout(look, 60); })(); });
        }).then(function () { sh.disabled = !C.stream; });
      }, function (e) { C.starting = false; throw e; });
    }
    function vis() { if (C.nat) return; if (document.hidden) stop(); else start().catch(function () {}); }
    document.addEventListener('visibilitychange', vis);
    function quit() {                      // कैमरा बंद; जो फोटो सहेजी जा रही हैं वे पूरी होंगी
      if (C.shut) return;
      C.shut = true;
      document.removeEventListener('visibilitychange', vis); clearInterval(tick); el.remove(); document.documentElement.classList.remove('camnat'); Promise.resolve(C.jobs).then(stop);
      Promise.resolve(C.jobs).then(function () { return C.q; }).then(function () {
        if (gw !== null) navigator.geolocation.clearWatch(gw);
        if (!C.saved) return;
        return loadData().then(function () {
          toast(C.saved + ' फोटो सहेजी — ' + (App.ST.online ? 'अपलोड हो रही है' : 'internet मिलते ही अपलोड होगी'), 'ok', 3200);
          rerender();
        });
      }).catch(errToast);
    }
    pushOverlay({ close: quit });
    function save(x) {
      C.left++; info();
      C.q = C.q.then(function () { return x.geoP; }).then(function (g) {
        var tag = photoTag(null, 'camera', null, x.at, g);
        if (preset.svTag) { tag.sv = preset.svTag.sv; tag.ch = x.ch; }
        if (x.thumb) tag.th = 1;
        var name = (isRoad ? 'Road' + ctx.id : ctx.id) + '_' + localIso(x.at).replace(/[-:]/g, '').replace('T', '_') + '_' + x.n + '.jpg';
        if (tag.lat != null) {            // पता: मालूम हो तो अभी, वरना पीछे से (फोटो सहेजने में देर न हो)
          var ad = lsGet('rms_geoc', {})[tag.lat.toFixed(4) + ',' + tag.lng.toFixed(4)];
          if (ad) tag.addr = ad; else addrTodoAdd(name);
        }
        var meta = isRoad
          ? { roadIds: ctx.id, projectId: '', projectName: '', catNo: '', catName: 'साधारण दस्तावेज़', subType: C.set || 'Site Photographs' }
          : { projectId: ctx.id, projectName: ctx.name, catNo: '7', catName: (docCats().filter(function (c) { return c.no === '7'; })[0] || {}).name || 'Site Photographs', subType: C.set, linkedProjectIds: [] };
        meta.fileName = name; meta.mimeType = 'image/jpeg'; meta.uploadedBy = 'Mobile App'; meta.photoMeta = JSON.stringify(tag);
        return processImage(x.blob, null).then(function (b) { return Promise.all([blobToBuf(b), x.thumb ? blobToBuf(x.thumb) : null]); })
          .then(function (b) { return Engine.call('upload', { meta: meta, buf: b[0], thumb: b[1] }); });
      }).then(function () { C.saved++; }, function (e) { C.bad++; errToast(e); }).then(function () { C.left--; info(); });
    }
    sh.onclick = function () {
      sh.disabled = true;
      var at = new Date(), gP = geoNow(), ch = preset.svTag ? chNow() : 0, n = ++C.seq;
      var fl = $('.cam-fl', el); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
      try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
      var first = C.set === null;
      C.left++; info();                    // झलक बनते समय "पूरा हुआ" दबे तो भी यह फोटो छूटे नहीं
      var job = (C.nat ? snapNative() : snapVideo()).then(function (b) {
        if (!first) sh.disabled = !(C.nat || C.stream);
        return makeThumb(b).then(function (t) { return { blob: b, thumb: t, at: at, geoP: gP, ch: ch, n: n }; });
      }).then(function (x) {
        C.left--;
        if (x.thumb) { if (C.tu) URL.revokeObjectURL(C.tu); C.tu = URL.createObjectURL(x.thumb); $('i', th).style.backgroundImage = 'url(' + C.tu + ')'; }
        if (!first) { save(x); return; }
        sh.disabled = !(C.nat || C.stream); info();
        if (C.shut) return;
        C.first = x; $('img', pan).src = URL.createObjectURL(x.thumb || x.blob); pan.hidden = false; if (C.nat) N.gestures({ on: false });
      }).catch(function (e) { C.left--; info(); sh.disabled = !(C.nat || C.stream); errToast(e); });
      C.jobs = Promise.all([C.jobs, job]);
    };
    $$('.chip', pan).forEach(function (c) { c.onclick = function () { $$('.chip', pan).forEach(function (o) { o.classList.toggle('on', o === c); }); inp.value = c.dataset.v; }; });
    function unpan() { if (C.nat) N.gestures({ on: true }); URL.revokeObjectURL($('img', pan).src); pan.hidden = true; C.first = null; }
    $('[data-c=re]', el).onclick = unpan;
    $('[data-c=save]', el).onclick = function () { if (!C.first) return; C.set = inp.value.trim(); var x = C.first; unpan(); save(x); toast('सहेजी — अब खींचते जाएँ, हर फोटो अपने-आप सहेजेगी', 'ok', 2600); };
    $('[data-c=x]', el).onclick = $('[data-c=done]', el).onclick = function () { closeTop(false); };
    info();
    start().catch(function (e) {           // ऐप का कैमरा न खुले → फ़ोन का कैमरा (पुराना तरीका)
      console.warn('camera', e);
      if (C.shut) return;
      closeTop(false).then(function () { toast('ऐप का कैमरा नहीं खुला — फ़ोन का कैमरा खोल रहे हैं', 'err'); sysCamera(ctx, 'camera', preset); });
    });
  }

  /* source: 'camera' | 'gallery' | 'doc' | 'choose-photo' | null(चुनो) */
  function pickAndUpload(ctx, source, preset) {
    preset = preset || {};
    var choose = source ? Promise.resolve({ key: source === 'choose-photo' ? null : source }) : null;
    if (source === 'choose-photo' || !source) {
      var items = [{ icon: 'camera', label: 'कैमरा से फोटो', sub: 'अभी खींचें (स्थान व समय टैग सहित)', key: 'camera' },
        { icon: 'gallery', label: 'गैलरी से फोटो', sub: 'एक साथ कई चुन सकते हैं', key: 'gallery', tone: 'g' }];
      if (source !== 'choose-photo') items.push({ icon: 'file', label: 'दस्तावेज़ / PDF', sub: 'PDF, Word, Excel आदि', key: 'doc', tone: 'a' });
      choose = actionSheet('क्या जोड़ना है?', items);
    }
    choose.then(function (c) {
      if (!c || !c.key) return;
      var kind = c.key;
      // फोटो-सेक्शन का कैमरा → ऐप का लगातार कैमरा; दूसरी श्रेणी (दस्तावेज़ की फोटो) → फ़ोन का कैमरा
      if (kind === 'camera' && (ctx.kind === 'road' || !preset.catNo || preset.catNo === '7') && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) camShoot(ctx, preset);
      else sysCamera(ctx, kind, preset);
    });
  }
  /* फ़ोन का कैमरा / गैलरी / फ़ाइल चुनना → विवरण खिड़की */
  function sysCamera(ctx, kind, preset) {
    Promise.resolve().then(function () {
      var geoP = kind === 'camera' ? getGeo() : Promise.resolve(null);   // कैमरा खुलते ही GPS शुरू (टैग के लिए)
      pickFiles(kind).then(function (files) {
        if (!files.length) return;
        var big = files.filter(function (f) { return f.size > 50 * 1024 * 1024; });
        if (big.length) { toast('50MB से बड़ी फ़ाइल नहीं जोड़ी जा सकती: ' + big[0].name, 'err'); files = files.filter(function (f) { return big.indexOf(f) < 0; }); if (!files.length) return; }
        uploadDetails(ctx, kind, files, preset, geoP);
      });
    });
  }

  function uploadDetails(ctx, kind, files, preset, geoP) {
    var asDoc = kind === 'doc' || (ctx.kind !== 'road' && preset.catNo && preset.catNo !== '7') || !files.every(function (f) { return /^image\//.test(f.type) || isImg(f.name); });
    var images = !asDoc;
    var isRoad = ctx.kind === 'road';
    var cats = docCats();
    var defCat = preset.catNo || (images ? '7' : '');
    var DOC_TYPES = ['पत्र', 'आकलन / Estimate', 'तकनीकी स्वीकृति', 'प्रशासनिक / वित्तीय स्वीकृति', 'नाप-पुस्तिका (MB)', 'ड्राइंग / नक्शा', 'निरीक्षण टिप्पणी', 'जाँच / परीक्षण रिपोर्ट', 'बिल / भुगतान', 'अनुबंध / बॉन्ड', 'अन्य'];
    var folders = images ? ['Site Photographs', 'Inspection', 'Before Work', 'During Work', 'After Work'] : ['Inspection Note', 'Estimate', 'Letter', 'Drawing', 'Report'];
    if (preset.folder) folders = [preset.folder].concat(folders.filter(function (f) { return f !== preset.folder; }));
    var subs = images ? ['Before Work', 'During Work', 'After Work', 'Inspection'] : [];
    var body = '<div class="pgrid" id="up-prev" style="grid-template-columns:repeat(4,1fr)"></div>' +
      (asDoc
        ? (isRoad ? '' : '<div class="field mt16"><label for="up-cat">श्रेणी</label><select id="up-cat">' + cats.map(function (c) { return '<option value="' + esc(c.no) + '"' + (c.no === defCat ? ' selected' : '') + '>' + esc(c.no + '. ' + c.name) + '</option>'; }).join('') + '</select></div>') +
          '<div class="field mt16"><label for="up-type">दस्तावेज़ का प्रकार <span class="req">*</span></label><div class="chips" id="up-tc" style="padding:0 0 8px;flex-wrap:wrap">' + DOC_TYPES.map(function (t) { return '<button type="button" class="chip" data-v="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>' +
          '<input id="up-type" placeholder="ऊपर से चुनें या लिखें — जैसे: अधीक्षण अभियंता का पत्र"></div>' +
          '<div class="field mt12"><label for="up-note">टिप्पणी / नोट</label><textarea id="up-note" rows="3" placeholder="जैसे: पत्रांक 245/2026 दि. 10/12/2026 — चौड़ीकरण की स्वीकृति हेतु"></textarea></div>'
        : isRoad
        ? '<div class="field mt16"><label>फ़ोल्डर</label><div class="chips" id="up-fc" style="padding:0;flex-wrap:wrap">' + folders.map(function (f, i) { return '<button type="button" class="chip ' + (i === 0 ? 'on' : '') + '" data-v="' + esc(f) + '">' + esc(f) + '</button>'; }).join('') + '</div><input id="up-folder" class="mt8" value="' + esc(folders[0]) + '" placeholder="या अपना फ़ोल्डर नाम लिखें"></div>'
        : '<div class="field mt16"><label for="up-cat">श्रेणी</label><select id="up-cat">' + cats.map(function (c) { return '<option value="' + esc(c.no) + '"' + (c.no === defCat ? ' selected' : '') + '>' + esc(c.no + '. ' + c.name) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field mt12"><label for="up-sub">उप-प्रकार / विवरण</label>' + (subs.length ? '<div class="chips" id="up-sc" style="padding:0 0 8px;flex-wrap:wrap">' + subs.map(function (s) { return '<button type="button" class="chip" data-v="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>' : '') + '<input id="up-sub" placeholder="जैसे: Before Work, MB-1, Final Bill" value="' + esc(preset.sub || '') + '"></div>') +
      (preset.svTag ? '<div class="banner warn mt12">' + ic('route', 's') + '<div><b>चैनेज ' + esc(fmtCh(preset.svTag.ch)) + '</b>यह फोटो सर्वे के इस चैनेज के साथ टैग होगी</div></div>' : '') +
      (images ? '<div class="banner info mt16" id="up-tag">' + ic('pin', 's') + '<div><b>स्थान व समय टैग</b><span id="up-tagt">' + (kind === 'camera' ? 'GPS स्थान लिया जा रहा है…' : 'फोटो में दर्ज तारीख-समय/GPS (यदि हो) टैग होगा') + '</span><br><small>फोटो पर कुछ नहीं छपेगा — ज़रूरत पर "मुहर के साथ डाउनलोड" से लगेगा</small></div></div>' : '') +
      '<div id="up-prog" class="mt12" hidden><div class="muted" id="up-pt" style="font-size:13px"></div><div class="prog dark"><i style="width:0"></i></div></div>' +
      '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें (' + files.length + ')</button></div>';
    var working = false;
    sheet({
      title: (images ? files.length + ' फोटो' : files.length + ' दस्तावेज़') + ' जोड़ें', sub: ctx.name, body: body, sticky: true,
      mount: function (h) {
        var prev = $('#up-prev', h.el), urls = [];
        files.slice(0, 8).forEach(function (f) {
          var b = document.createElement('div'); b.className = 'ph';
          if (/^image\//.test(f.type)) { var u = URL.createObjectURL(f); urls.push(u); b.innerHTML = '<img alt="" src="' + u + '">'; }
          else { var k = fileKind(f.name); b.innerHTML = '<div class="file" style="height:100%;border:0;justify-content:center;flex-direction:column;gap:4px;padding:6px"><span class="f-ic ' + k[0] + '">' + k[1] + '</span><small style="font-size:10px;text-align:center;word-break:break-all">' + esc(f.name.slice(0, 30)) + '</small></div>'; }
          prev.appendChild(b);
        });
        if (images && $('#up-cat', h.el)) $('#up-cat', h.el).onchange = function () { $('#up-tag', h.el).hidden = this.value !== '7'; };
        $$('#up-fc .chip', h.el).forEach(function (c) { c.onclick = function () { $$('#up-fc .chip', h.el).forEach(function (x) { x.classList.toggle('on', x === c); }); $('#up-folder', h.el).value = c.dataset.v; }; });
        $$('#up-sc .chip', h.el).forEach(function (c) { c.onclick = function () { $$('#up-sc .chip', h.el).forEach(function (x) { x.classList.toggle('on', x === c); }); $('#up-sub', h.el).value = c.dataset.v; }; });
        $$('#up-tc .chip', h.el).forEach(function (c) { c.onclick = function () { $$('#up-tc .chip', h.el).forEach(function (x) { x.classList.toggle('on', x === c); }); $('#up-type', h.el).value = c.dataset.v === 'अन्य' ? '' : c.dataset.v; if (c.dataset.v === 'अन्य') $('#up-type', h.el).focus(); }; });
        if (images) {
          // पहली फोटो का EXIF (समय/GPS) — न हो तो कैमरा का GPS
          readExif(files[0]).then(function (ex) {
            var t = $('#up-tagt', h.el); if (!t) return;
            var when = ex && ex.t ? tagWhen({ t: ex.t }) : '';
            if (ex && ex.lat != null) { t.textContent = 'फोटो में दर्ज: ' + (when ? when + ' · ' : '') + 'GPS ' + ex.lat.toFixed(6) + ', ' + ex.lng.toFixed(6); return; }
            if (kind !== 'camera') { t.textContent = when ? 'फोटो में दर्ज समय: ' + when + ' (GPS दर्ज नहीं)' : 'फोटो में समय/GPS दर्ज नहीं — फ़ाइल का समय टैग होगा'; return; }
            geoP.then(function (g) { t.textContent = g ? 'GPS: ' + g.lat.toFixed(6) + ', ' + g.lng.toFixed(6) + ' (±' + Math.round(g.acc) + ' m)' : 'GPS नहीं मिला — सिर्फ़ तारीख-समय टैग होगा (फ़ोन का Location चालू करें)'; });
          });
        }
        $('[data-x=no]', h.el).onclick = function () { if (!working) { urls.forEach(URL.revokeObjectURL); h.dismiss(); } };
        $('[data-x=yes]', h.el).onclick = function () {
          if (working) return;
          var catNo = '', catName = '', subType = '', folder = '', note = '';
          if (asDoc) {
            var dt = $('#up-type', h.el).value.trim();
            if (!dt) { toast('दस्तावेज़ का प्रकार चुनें या लिखें', 'err'); $('#up-type', h.el).focus(); return; }
            note = $('#up-note', h.el).value.trim();
            folder = dt; subType = dt;
            if (!isRoad) { catNo = $('#up-cat', h.el).value; catName = (cats.filter(function (c) { return c.no === catNo; })[0] || {}).name || ''; }
          }
          else if (isRoad) { folder = $('#up-folder', h.el).value.trim() || 'Site Photographs'; }
          else {
            catNo = $('#up-cat', h.el).value;
            catName = (cats.filter(function (c) { return c.no === catNo; })[0] || {}).name || '';
            subType = $('#up-sub', h.el).value.trim();
          }
          working = true;
          $('[data-x=yes]', h.el).disabled = true; $('[data-x=no]', h.el).disabled = true;
          var pg = $('#up-prog', h.el); pg.hidden = false;
          var done = 0;
          var shotAt = new Date();   // कैमरा: खींचने का समय
          (images && kind === 'camera' ? Promise.race([geoP, new Promise(function (r) { setTimeout(function () { r(null); }, 8000); })]) : Promise.resolve(null)).then(function (geo) {
            var chain = Promise.resolve();
            files.forEach(function (f, i) {
              chain = chain.then(function () {
                $('#up-pt', h.el).textContent = 'सहेजा जा रहा है ' + (i + 1) + '/' + files.length + ' — ' + f.name;
                var isI = !asDoc && /^image\//.test(f.type) && !/gif|svg/.test(f.type);
                var noTag = !asDoc && !isRoad && catNo !== '7';       // दूसरी श्रेणी चुनी → GPS/समय टैग नहीं
                var camDoc = asDoc && kind === 'camera';
                var tagP = isI && !noTag ? readExif(f).then(function (ex) { var t = photoTag(ex, kind, f, shotAt, geo); if (preset.svTag) { t.sv = preset.svTag.sv; t.ch = preset.svTag.ch; } return t; }) : Promise.resolve(null);
                var tag = null;
                var prep = tagP.then(function (t) {
                  tag = t;
                  var aP = t && t.lat != null ? geoAddrQuick(t.lat, t.lng, 4000) : Promise.resolve('');   // पता — internet हो तो अभी
                  return Promise.all([aP, isI || camDoc ? processImage(f, null, camDoc ? 'high' : '') : f]).then(function (r) { if (r[0] && tag) tag.addr = r[0]; return r[1]; });
                });
                var thb = null;
                return prep.then(function (b) { return isI && tag ? makeThumb(b).then(function (t) { if (t) { thb = t; tag.th = 1; } return b; }) : b; }).then(function (blob) {
                  var base = isRoad ? 'Road' + ctx.id : ctx.id;
                  var name = isI ? base + '_' + stamp() + (files.length > 1 ? '_' + (i + 1) : '') + '.jpg' : f.name;
                  var meta = isRoad
                    ? { roadIds: ctx.id, projectId: '', projectName: '', catNo: '', catName: 'साधारण दस्तावेज़', subType: folder, fileName: name, mimeType: isI ? 'image/jpeg' : (f.type || 'application/octet-stream') }
                    : { projectId: ctx.id, projectName: ctx.name, catNo: catNo, catName: catName, subType: subType, linkedProjectIds: [], fileName: name, mimeType: isI ? 'image/jpeg' : (f.type || 'application/octet-stream') };
                  meta.uploadedBy = 'Mobile App';
                  if (tag) meta.photoMeta = JSON.stringify(tag);
                  else if ((asDoc || noTag) && (/^image\//.test(f.type) || isImg(f.name))) meta.photoMeta = '{"doc":1}';   // चित्र, पर दस्तावेज़ के रूप में
                  if (note) meta.docNote = note;
                  if (tag && tag.lat != null && !tag.addr) addrTodoAdd(name);   // पता बाद में (internet आने पर)
                  // Android WebView: Blob सीधे नहीं — bytes भेजो (InvalidBlob से बचाव)
                  return Promise.all([blobToBuf(blob), thb ? blobToBuf(thb) : null]).then(function (b) { return Engine.call('upload', { meta: meta, buf: b[0], thumb: b[1] }); });
                }).then(function () {
                  done++;
                  $('#up-prog i', h.el).style.width = Math.round(done / files.length * 100) + '%';
                });
              });
            });
            return chain;
          }).then(function () {
            urls.forEach(URL.revokeObjectURL);
            return loadData();
          }).then(function () {
            h.dismiss().then(function () {
              toast(done + (images ? ' फोटो' : ' फ़ाइल') + ' सहेजी — ' + (App.ST.online ? 'अपलोड हो रही है' : 'internet मिलते ही अपलोड होगी'), 'ok', 3200);
              rerender();
            });
          }).catch(function (e) {
            working = false;
            $('[data-x=yes]', h.el).disabled = false; $('[data-x=no]', h.el).disabled = false;
            errToast(e);
            loadData().then(rerender);
          });
        };
      }
    });
  }

  function getGeo() {
    return new Promise(function (res) {
      if (!navigator.geolocation) return res(null);
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; res(null); } }, 20000);
      navigator.geolocation.getCurrentPosition(function (p) {
        if (done) return; done = true; clearTimeout(t);
        res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy });
      }, function () { if (!done) { done = true; clearTimeout(t); res(null); } }, { enableHighAccuracy: true, timeout: 18000, maximumAge: 60000 });
    });
  }

  /* सूची/ग्रिड के लिए छोटी झलक (~30 KB) — मूल फोटो के साथ ही _t.jpg नाम से जाती है */
  function makeThumb(blob) {
    if (!window.createImageBitmap) return Promise.resolve(null);
    return createImageBitmap(blob, { resizeWidth: 480, resizeQuality: 'medium', imageOrientation: 'from-image' }).then(function (bm) {
      var cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
      cv.getContext('2d').drawImage(bm, 0, 0); if (bm.close) bm.close();
      return new Promise(function (r) { cv.toBlob(r, 'image/jpeg', 0.74); });
    }).catch(function () { return null; });
  }
  function hasThumb(d) { return /"th"\s*:\s*1/.test(S(d && d.Photo_Meta)); }
  function thumbUrl(l) { return S(l).split('?')[0].replace(/[^\/]*$/, '_t.jpg'); }
  function thumbImg(d, l) {
    return hasThumb(d) ? '<img alt="" loading="lazy" decoding="async" src="' + esc(thumbUrl(l)) + '" data-full="' + esc(l) + '" onerror="this.onerror=null;this.src=this.dataset.full">'
      : '<img alt="" loading="lazy" decoding="async" src="' + esc(l) + '">';
  }
  /* फोटो: आकार छोटा (जल्दी अपलोड, कम data) + वैकल्पिक मुहर */
  function processImage(file, mark, ql) {
    ql = ql || App.prefs.quality;
    if (ql === 'orig' && !mark && /jpe?g/i.test(file.type)) return Promise.resolve(file);      // कैमरे की फ़ाइल जस की तस
    var max = ql === 'orig' ? 8192 : ql === 'high' ? 2560 : 1920, q = ql === 'orig' ? 0.95 : ql === 'high' ? 0.9 : 0.82;
    var bmpP = window.createImageBitmap ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(file); }) : Promise.reject();
    return bmpP.catch(function () {
      return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = URL.createObjectURL(file); });
    }).then(function (src) {
      var w = src.width, h = src.height, sc = Math.min(1, max / Math.max(w, h));
      var cw = Math.round(w * sc), ch = Math.round(h * sc);
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      var g = cv.getContext('2d');
      g.drawImage(src, 0, 0, cw, ch);
      if (src.close) src.close();
      if (mark) drawStamp(g, cw, ch, mark.lines || []);
      return new Promise(function (res) { cv.toBlob(function (b) { res(b && (mark || b.size < file.size) ? b : file); }, 'image/jpeg', q); });
    }).catch(function () { return file; });
  }

  /* ═══════════ फोटो टैग (तारीख-समय, GPS) — फोटो पर नहीं, 4_Documents.Photo_Meta में ═══════════ */
  function blobToBuf(b) {
    if (b.arrayBuffer) return b.arrayBuffer();
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsArrayBuffer(b); });
  }
  function bufToB64(buf) {
    var u = new Uint8Array(buf), s = '', CH = 0x8000;
    for (var i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH));
    return btoa(s);
  }
  function localIso(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
  function tzStr(d) { var m = -d.getTimezoneOffset(), sg = m < 0 ? '-' : '+'; m = Math.abs(m); return sg + pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }

  /* JPEG EXIF से खींचने का समय + GPS (कैमरा/गैलरी फोटो में हो तो) */
  function readExif(file) {
    if (!/jpe?g/i.test(file.type || '') && !/\.jpe?g$/i.test(file.name || '')) return Promise.resolve(null);
    return blobToBuf(file.slice(0, 256 * 1024)).then(function (buf) { try { return parseExif(new DataView(buf)); } catch (e) { return null; } }).catch(function () { return null; });
  }
  function parseExif(v) {
    if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
    var o = 2;
    while (o + 10 < v.byteLength) {
      var mk = v.getUint16(o), len = v.getUint16(o + 2);
      if (mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) return parseTiff(v, o + 10);
      if ((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
      o += 2 + len;
    }
    return null;
  }
  function parseTiff(v, t) {
    var le = v.getUint16(t) === 0x4949;
    function u16(p) { return v.getUint16(p, le); }
    function u32(p) { return v.getUint32(p, le); }
    function ifd(off) { var out = {}, cnt = u16(t + off); for (var i = 0; i < cnt; i++) { var e = t + off + 2 + i * 12; out[u16(e)] = { cnt: u32(e + 4), at: e + 8 }; } return out; }
    function str(en) { var p = en.cnt > 4 ? t + u32(en.at) : en.at, r = ''; for (var i = 0; i < en.cnt; i++) { var c = v.getUint8(p + i); if (!c) break; r += String.fromCharCode(c); } return r; }
    function rats(en) { var p = t + u32(en.at), a = []; for (var i = 0; i < en.cnt; i++) a.push(u32(p + i * 8) / (u32(p + i * 8 + 4) || 1)); return a; }
    var r = {}, i0 = ifd(u32(t + 4)), dt = '';
    if (i0[0x8769]) { var ex = ifd(u32(i0[0x8769].at)); if (ex[0x9003]) dt = str(ex[0x9003]); if (ex[0x9011]) r.tz = str(ex[0x9011]); }
    if (!dt && i0[0x0132]) dt = str(i0[0x0132]);
    if (/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d/.test(dt) && dt.slice(0, 4) !== '0000') r.t = dt.slice(0, 10).replace(/:/g, '-') + 'T' + dt.slice(11, 19);
    if (i0[0x8825]) {
      var g = ifd(u32(i0[0x8825].at));
      if (g[2] && g[4]) {
        var la = rats(g[2]), lo = rats(g[4]);
        var lat = la[0] + (la[1] || 0) / 60 + (la[2] || 0) / 3600, lng = lo[0] + (lo[1] || 0) / 60 + (lo[2] || 0) / 3600;
        if (g[1] && str(g[1]) === 'S') lat = -lat;
        if (g[3] && str(g[3]) === 'W') lng = -lng;
        if ((lat || lng) && isFinite(lat) && isFinite(lng)) { r.lat = +lat.toFixed(6); r.lng = +lng.toFixed(6); }
      }
    }
    return r;
  }
  /* टैग: { t:'YYYY-MM-DDTHH:mm:ss' (स्थानीय), tz, ts:'exif|camera|file', lat, lng, acc, gs:'exif|gps' } */
  function photoTag(ex, kind, f, shotAt, geo) {
    ex = ex || {};
    var tag = {};
    if (ex.t) { tag.t = ex.t; tag.ts = 'exif'; }
    else { var d = kind === 'camera' ? shotAt : new Date(f.lastModified || Date.now()); tag.t = localIso(d); tag.ts = kind === 'camera' ? 'camera' : 'file'; }
    tag.tz = ex.tz || tzStr(new Date());
    if (ex.lat != null) { tag.lat = ex.lat; tag.lng = ex.lng; tag.gs = 'exif'; }
    else if (geo) { tag.lat = +geo.lat.toFixed(6); tag.lng = +geo.lng.toFixed(6); tag.acc = Math.round(geo.acc); tag.gs = 'gps'; }
    return tag;
  }
  function parseTag(d) {
    var raw = S(d && d.Photo_Meta); if (!raw) return null;
    try { var t = JSON.parse(raw); return t && t.t ? t : null; } catch (e) { return null; }
  }
  function tagWhen(t) { var x = String(t.t || ''); return x.length >= 16 ? x.slice(8, 10) + '/' + x.slice(5, 7) + '/' + x.slice(0, 4) + '  ' + x.slice(11, 16) : x; }

  /* फोटो के नीचे मुहर (पट्टी + सफ़ेद अक्षर) */
  function drawStamp(g, cw, ch, lines) {
    lines = lines.filter(Boolean); if (!lines.length) return;
    var fs = Math.max(14, Math.round(Math.min(cw, ch) * 0.028));
    var lh = fs * 1.35, pad = fs * 0.8, bh = lines.length * lh + pad * 2;
    var grd = g.createLinearGradient(0, ch - bh - fs * 2, 0, ch);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.35, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,.72)');
    g.fillStyle = grd; g.fillRect(0, ch - bh - fs * 2, cw, bh + fs * 2);
    g.fillStyle = '#fff'; g.textBaseline = 'top';
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 3;
    lines.forEach(function (t, i) {
      g.font = (i === 0 ? '700 ' : '500 ') + Math.round(i === 0 ? fs * 1.08 : fs) + 'px "Noto Sans Devanagari", sans-serif';
      var s2 = String(t);
      while (g.measureText(s2).width > cw - pad * 2 && s2.length > 4) s2 = s2.slice(0, -2);
      if (s2 !== String(t)) s2 += '…';
      g.fillText(s2, pad, ch - bh + pad + i * lh);
    });
    g.shadowBlur = 0;
  }
  function loadBitmap(blob) {
    var p = window.createImageBitmap ? createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(blob); }) : Promise.reject();
    return p.catch(function () { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = URL.createObjectURL(blob); }); });
  }
  function docBlob(d) {
    var l = S(d.Drive_Link), pm = /^pending:\/\/(.+)$/.exec(l);
    if (pm) return Engine.call('pendingBlob', { id: pm[1] }).then(function (r) { if (!r || !r.blob) throw new Error('फोटो फ़ोन में नहीं मिली'); return r.blob; });
    if (!navigator.onLine) return Promise.reject(new Error('फोटो लाने के लिए internet चाहिए'));
    return fetch(l, { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error('फोटो डाउनलोड नहीं हुई (' + r.status + ')'); return r.blob(); });
  }
  /* फ़ोन: Share-sheet (Gallery/Files/WhatsApp में सहेजें) · ब्राउज़र: सीधा डाउनलोड */
  function saveOrShare(blob, name) {
    var P = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins;
    if (P && P.Filesystem && P.Share) {
      return blobToBuf(blob).then(function (buf) {
        return P.Filesystem.writeFile({ path: name, data: bufToB64(buf), directory: 'CACHE' });
      }).then(function (w) {
        return P.Share.share({ title: name, files: [w.uri], dialogTitle: 'फोटो सहेजें / भेजें' });
      }).catch(function (e) { if (/cancel/i.test(String(e && (e.message || e)))) return; throw e; });
    }
    var u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
    return Promise.resolve();
  }

  /* ── RPMS मुहर: ऊपर-दाएँ सड़क/चैनेज (अलग रंग; मार्ग ID नहीं लिखते), नीचे-बाएँ GPS-कैमरा जैसी काली पट्टी + RPMS लोगो ──
     o = { name, rid, chain, addr, lat, lng, when, topColor, topBg:'navy|black|white|none' } */
  var RPMS_TOP_COLORS = [['#FFC83D', 'पीला'], ['#FF8A1F', 'नारंगी'], ['#FFFFFF', 'सफ़ेद'], ['#7CFC9A', 'हरा'], ['#6FD3FF', 'आसमानी']];
  var RPMS_TOP_BGS = [['navy', 'गहरा नीला'], ['black', 'काला'], ['white', 'सफ़ेद'], ['none', 'बिना पृष्ठभूमि']];
  function rpmsRR(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function rpmsWrap(g, text, maxW, maxLines) {
    var words = String(text || '').split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] += '…'; }
    return lines.map(function (l) { while (g.measureText(l).width > maxW && l.length > 3) l = l.slice(0, -2) + '…'; return l; });
  }
  function rpmsLogo(g, x, y, s) {
    g.save();
    var gr = g.createLinearGradient(x, y, x + s, y + s); gr.addColorStop(0, '#1f4b8f'); gr.addColorStop(1, '#2f74c8');
    rpmsRR(g, x, y, s, s, s * 0.16); g.fillStyle = gr; g.fill();
    g.lineWidth = Math.max(1, s * 0.02); g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
    // सड़क
    var top = y + s * 0.12, bot = y + s * 0.6, cx = x + s / 2;
    g.beginPath(); g.moveTo(cx - s * 0.05, top); g.lineTo(cx + s * 0.05, top); g.lineTo(cx + s * 0.33, bot); g.lineTo(cx - s * 0.33, bot); g.closePath();
    g.fillStyle = '#2b3442'; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * 0.02);
    g.beginPath(); g.moveTo(cx - s * 0.045, top); g.lineTo(cx - s * 0.29, bot); g.moveTo(cx + s * 0.045, top); g.lineTo(cx + s * 0.29, bot); g.stroke();
    g.fillStyle = '#FFC83D';
    for (var i = 0; i < 4; i++) { var t0 = 0.08 + i * 0.25, t1 = t0 + 0.13, yy0 = top + (bot - top) * t0, yy1 = top + (bot - top) * t1, w0 = s * (0.008 + 0.02 * t0), w1 = s * (0.008 + 0.02 * t1); g.beginPath(); g.moveTo(cx - w0, yy0); g.lineTo(cx + w0, yy0); g.lineTo(cx + w1, yy1); g.lineTo(cx - w1, yy1); g.fill(); }
    // अक्षर
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = '800 ' + Math.round(s * 0.24) + 'px Arial, Helvetica, sans-serif';
    g.fillText('RPMS', cx, y + s * 0.83);
    g.font = '600 ' + Math.max(6, Math.round(s * 0.068)) + 'px Arial, Helvetica, sans-serif';
    g.fillText('Road Project', cx, y + s * 0.915);
    g.fillText('Management System', cx, y + s * 0.985 - s * 0.005);
    g.restore();
  }
  function rpmsStamp(g, cw, ch, o) {
    o = o || {};
    var u = Math.min(cw, ch) / 1000, m = Math.round(22 * u);
    var HF = '"Noto Sans Devanagari", "Nirmala UI", Mangal, sans-serif';
    var DF = 'Roboto, Arial, Helvetica, "Noto Sans Devanagari", "Nirmala UI", sans-serif';
    g.save(); g.textAlign = 'left'; g.textBaseline = 'top';
    /* ऊपर-दाएँ */
    var tl = [];
    var col = o.topColor || '#FFC83D', bg = o.topBg || 'navy';
    if (bg === 'white' && col.toUpperCase() === '#FFFFFF') col = '#15366a';
    var f1 = Math.round(26 * u), f2 = Math.round(21 * u), maxW = cw * 0.46;
    g.font = '700 ' + f1 + 'px ' + HF;
    if (o.name && g.measureText(o.name).width > maxW * 1.7) { f1 = Math.round(21 * u); f2 = Math.round(19 * u); g.font = '700 ' + f1 + 'px ' + HF; }   // बहुत लंबा नाम → और छोटा
    if (o.name) rpmsWrap(g, o.name, maxW, 3).forEach(function (l) { tl.push([l, '700 ' + f1 + 'px ' + HF, f1]); });
    if (o.chain) tl.push(['चैनेज: ' + o.chain, '700 ' + f2 + 'px ' + HF, f2]);
    if (tl.length) {
      var w = 0; tl.forEach(function (l) { g.font = l[1]; w = Math.max(w, g.measureText(l[0]).width); });
      var pad = Math.round(11 * u), gap = Math.round(5 * u), bar = Math.round(5 * u);
      var h = tl.reduce(function (a, l) { return a + l[2] * 1.32; }, 0) - gap + pad * 2;
      var bw = w + pad * 2 + bar, bx = cw - m - bw, by = m;
      if (bg !== 'none') {
        rpmsRR(g, bx, by, bw, h, 12 * u);
        g.fillStyle = bg === 'black' ? 'rgba(0,0,0,.62)' : bg === 'white' ? 'rgba(255,255,255,.88)' : 'rgba(13,38,82,.82)';
        g.fill();
        g.fillStyle = o.topColor && o.topColor.toUpperCase() !== '#FFFFFF' ? o.topColor : '#FFC83D';
        g.save(); rpmsRR(g, bx, by, bw, h, 12 * u); g.clip(); g.fillRect(bx + bw - bar, by, bar, h); g.restore();
      }
      var yy = by + pad;
      g.textAlign = 'right';
      if (bg === 'none') { g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 6 * u; g.shadowOffsetX = g.shadowOffsetY = 1.5 * u; }
      tl.forEach(function (l) { g.font = l[1]; g.fillStyle = col; g.fillText(l[0], bx + bw - bar - pad, yy); yy += l[2] * 1.32; });
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = 0;
      g.textAlign = 'left';
    }
    /* नीचे-बाएँ: GPS कैमरा जैसी पट्टी */
    var bl = [];
    var fa = Math.round(27 * u), fb = Math.round(24 * u);
    var boxMax = Math.min(cw - m * 2, Math.max(cw * 0.62, 640 * u));
    var logoS0 = Math.round(118 * u), tPad = Math.round(14 * u);
    var textMax = (boxMax - logoS0 - tPad * 4) / 1.03;
    if (o.addr) { g.font = '700 ' + fa + 'px ' + DF; rpmsWrap(g, o.addr, textMax, 2).forEach(function (l) { bl.push([l, '700 ' + fa + 'px ' + DF, fa]); }); }
    if (o.lat != null && o.lng != null && isFinite(o.lat) && isFinite(o.lng)) bl.push(['Lat ' + (+o.lat).toFixed(6) + '°   Long ' + (+o.lng).toFixed(6) + '°', '400 ' + fb + 'px ' + DF, fb]);
    if (o.when) bl.push([o.when, '400 ' + fb + 'px ' + DF, fb]);
    if (bl.length) {
      var tw = 0; bl.forEach(function (l) { g.font = l[1]; tw = Math.max(tw, g.measureText(l[0]).width); });
      var th = bl.reduce(function (a, l) { return a + l[2] * 1.38; }, 0);
      var inner = Math.max(th, logoS0 * 0.82), logoS = Math.round(Math.min(logoS0, inner));
      var bh2 = Math.max(inner, logoS) + tPad * 2, bw2 = Math.min(boxMax, tPad * 4 + logoS + tw * 1.03);
      var x0 = m, y0 = ch - m - bh2;
      rpmsRR(g, x0, y0, bw2, bh2, 10 * u); g.fillStyle = 'rgba(0,0,0,.58)'; g.fill();
      rpmsLogo(g, x0 + tPad, y0 + (bh2 - logoS) / 2, logoS);
      var ty = y0 + (bh2 - th) / 2 + 1 * u, tx = x0 + tPad * 2 + logoS;
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'top';
      bl.forEach(function (l) { g.font = l[1]; g.fillText(l[0], tx, ty); ty += l[2] * 1.38; });
    }
    g.restore();
  }
  /* "17/12/2026 11:02 AM GMT +05:30" */
  function rpmsWhen(dv, tv, tz) {
    if (!dv) return '';
    var s = dv.slice(8, 10) + '/' + dv.slice(5, 7) + '/' + dv.slice(0, 4);
    if (tv) { var hh = +tv.slice(0, 2), mm = tv.slice(3, 5); s += ' ' + ((hh % 12) || 12) + ':' + mm + (hh < 12 ? ' AM' : ' PM'); }
    return s + ' GMT ' + (tz || '+05:30');
  }
  /* निर्देशांक से पता (OpenStreetMap) — सिर्फ़ बटन दबाने पर */
  function rpmsAddress(lat, lng) {
    return fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=hi,en&lat=' + lat + '&lon=' + lng)
      .then(function (r) { if (!r.ok) throw new Error('पता नहीं मिला (' + r.status + ')'); return r.json(); })
      .then(function (j) {
        var a = (j && j.address) || {};
        var parts = [a.village || a.hamlet || a.suburb || a.neighbourhood || a.town || a.city, a.county || a.state_district || a.city_district, a.state, a.postcode].filter(Boolean);
        var seen = {}; parts = parts.filter(function (p) { if (seen[p]) return false; seen[p] = 1; return true; });
        if (a.country && parts.indexOf(a.country) < 0) parts.push(a.country);
        return parts.length ? parts.join(', ') : String((j && j.display_name) || '');
      });
  }

  /* ── फोटो का पता अपने-आप (OpenStreetMap) ──
     खींचते समय internet हो तो तुरंत tag में 'addr'; न हो तो फ़ाइल का नाम सूची में —
     बाद में internet आने व सिंक होने पर पता लाकर tag में जोड़ देते हैं (setPhotoAddress). */
  var GEOQ = Promise.resolve(), GEO_LAST = 0;
  function geoAddr(lat, lng) {
    var k = (+lat).toFixed(4) + ',' + (+lng).toFixed(4), c = lsGet('rms_geoc', {});
    if (c[k]) return Promise.resolve(c[k]);
    var p = GEOQ.then(function () {   // OSM नियम: 1 अनुरोध / सेकंड
      var w = Math.max(0, GEO_LAST + 1100 - Date.now());
      return new Promise(function (r) { setTimeout(r, w); });
    }).then(function () {
      GEO_LAST = Date.now();
      return rpmsAddress(lat, lng);
    }).then(function (a) {
      if (a) { var c2 = lsGet('rms_geoc', {}), ks = Object.keys(c2); if (ks.length > 400) ks.slice(0, 100).forEach(function (x) { delete c2[x]; }); c2[k] = a; lsSet('rms_geoc', c2); }
      return a || '';
    });
    GEOQ = p.catch(function () {});
    return p;
  }
  function geoAddrQuick(lat, lng, ms) {
    if (navigator.onLine === false) return Promise.resolve('');
    return Promise.race([geoAddr(lat, lng).catch(function () { return ''; }), new Promise(function (r) { setTimeout(function () { r(''); }, ms || 4000); })]);
  }
  function addrTodoAdd(name) { var t = lsGet('rms_addr_todo', {}); t[name] = Date.now(); lsSet('rms_addr_todo', t); }
  var ADDRF = { busy: false, at: 0 };
  function addrFill(force) {
    if (ADDRF.busy || !App.ST || !App.ST.loggedIn || !App.D || navigator.onLine === false) return;
    if (!force && Date.now() - ADDRF.at < 60000) return;
    var todo = lsGet('rms_addr_todo', {}), names = Object.keys(todo);
    if (!names.length) return;
    ADDRF.busy = true; ADDRF.at = Date.now();
    var byName = {};
    (App.D.docs || []).forEach(function (d) { byName[S(d.File_Name)] = d; });
    var changed = 0, chain = Promise.resolve();
    names.slice(0, 25).forEach(function (n) {
      chain = chain.then(function () {
        var d = byName[n], t = d && parseTag(d);
        if (!d) { if (Date.now() - todo[n] > 30 * 864e5) delete todo[n]; return; }   // अभी सिंक नहीं / हट गई
        if (pendingLink(d.Drive_Link)) return;                                            // पहले फोटो सर्वर पर जाए
        if (!t || t.lat == null || t.addr) { delete todo[n]; return; }
        return geoAddr(t.lat, t.lng).then(function (a) {
          if (!a) return;
          return code('setPhotoAddress', S(d.Doc_ID), a).then(function () { delete todo[n]; changed++; });
        }).catch(function () {});
      });
    });
    chain.then(function () {
      var cur = lsGet('rms_addr_todo', {});
      Object.keys(cur).forEach(function (n) { if (names.indexOf(n) >= 0 && !(n in todo)) delete cur[n]; });
      lsSet('rms_addr_todo', cur);
      return changed ? loadData() : null;
    }).catch(function () {}).then(function () { ADDRF.busy = false; });
  }
  setInterval(function () { addrFill(); }, 90000);
  window.addEventListener('online', function () { setTimeout(function () { addrFill(true); }, 20000); });

  function stampImage(blob, o, maxSide) {
    return loadBitmap(blob).then(function (src) {
      var w = src.width, h = src.height, sc = Math.min(1, (maxSide || 4096) / Math.max(w, h));
      var cw = Math.round(w * sc), ch = Math.round(h * sc);
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      var g = cv.getContext('2d'); g.drawImage(src, 0, 0, cw, ch); if (src.close) src.close();
      rpmsStamp(g, cw, ch, o);
      return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error('फोटो नहीं बनी')); }, 'image/jpeg', 0.92); });
    });
  }
  /* मुहर के ऊपर-दाएँ: सड़क का नाम / मार्ग ID / चैनेज — फोटो किस सड़क की है, यहाँ से */
  /* ── परियोजना की सभी फोटो: चैनेज / तारीख / पता के साथ — क्रम, समूह, चुनकर एक साथ भेजें/सहेजें ── */
  function galItems(docs, svs) {
    var tracks = (svs || []).map(function (s) { return svDecode(s.Track); }).filter(function (t) { return t.length; });
    return docs.filter(isPhoto).map(function (d) {
      var tag = parseTag(d) || {}, ch = tag.ch != null ? num(tag.ch) : null, est = false;
      if (ch == null && tag.lat != null && tracks.length) {   // टैग में चैनेज नहीं → सर्वे-पथ से अनुमान (60 m तक)
        var bd = 60, k = Math.cos(tag.lat * Math.PI / 180);
        tracks.forEach(function (tr) { tr.forEach(function (p) {
          var dy = (p[0] - tag.lat) * 111320, dx = (p[1] - tag.lng) * 111320 * k, dd = Math.sqrt(dx * dx + dy * dy);
          if (dd < bd) { bd = dd; ch = p[2]; est = true; }
        }); });
      }
      var iso = tag.t ? S(tag.t).slice(0, 16) : (toISO(S(d.Upload_Date)) || '');
      return { d: d, tag: tag, ch: ch, est: est, iso: iso, day: iso.slice(0, 10), id: S(d.Doc_ID) + '|' + S(d.Drive_Link) };
    });
  }
  function galDmy(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—'; }
  /* key: स्थिति याद रखने हेतु (p:/r:/s:), svs: चैनेज-अनुमान के लिए सर्वे, noAdd: खाली होने पर "फोटो खींचें" न दिखाएँ */
  function galTab(tb, docs, ctx, key, svs, noAdd) {
    var U = App.ui.gal || (App.ui.gal = {});
    var st = U[key] || (U[key] = { sort: 'ch', group: 'none', sel: {}, selMode: false });
    var all = galItems(docs, svs);
    function list() {
      var a = all.slice();
      if (st.sort === 'ch') a.sort(function (x, y) { var A = x.ch == null ? 1e12 : x.ch, B = y.ch == null ? 1e12 : y.ch; return A - B || x.iso.localeCompare(y.iso); });
      else if (st.sort === 'old') a.sort(function (x, y) { return x.iso.localeCompare(y.iso); });
      else a.sort(function (x, y) { return y.iso.localeCompare(x.iso); });
      return a;
    }
    function card(x) {
      var l = S(x.d.Drive_Link), pm = /^pending:\/\/(.+)$/.exec(l), on = !!st.sel[x.id], tg = x.tag;
      return '<button class="gcard' + (on ? ' on' : '') + '" data-gid="' + esc(x.id) + '"><div class="gth">' +
        (pm ? '<img alt="" data-pend="' + esc(pm[1]) + '">' : thumbImg(x.d, l)) +
        (x.ch != null ? '<span class="gch' + (x.est ? ' est' : '') + '">' + (x.est ? '≈ ' : '') + esc(fmtCh(x.ch)) + '</span>' : '') +
        (pm ? '<span class="gpend">' + ic('clock', 'xs') + 'सिंक बाकी</span>' : '') +
        (st.selMode ? '<span class="gck">' + (on ? ic('ok', 'xs') : '') + '</span>' : '') + '</div>' +
        '<div class="gbd"><div class="g1">' + esc(galDmy(x.iso)) + (x.iso.length > 10 ? ' <span>' + esc(x.iso.slice(11, 16)) + '</span>' : '') + '</div>' +
        '<div class="g2">' + (tg.addr ? esc(tg.addr) : tg.lat != null ? esc((+tg.lat).toFixed(5) + ', ' + (+tg.lng).toFixed(5)) : '<i>GPS नहीं</i>') + '</div></div></button>';
    }
    function paint() {
      var a = list(), n = a.filter(function (x) { return st.sel[x.id]; }).length;
      if (!all.length) {
        tb.innerHTML = emptyHtml('camera', 'अभी कोई फोटो नहीं', 'फोटो खींचें — चैनेज, तारीख, GPS व पता अपने-आप टैग होंगे।') + (noAdd ? '' : '<button class="btn block tonal mt16" id="g-cam">' + ic('camera', 's') + ' फोटो खींचें</button>');
        if (!noAdd) $('#g-cam', tb).onclick = function () { pickAndUpload(ctx, 'camera', { catNo: '7' }); };
        return;
      }
      var seg = function (key, opts) { return '<div class="gseg">' + opts.map(function (o) { return '<button data-' + key + '="' + o[0] + '" class="' + (st[key] === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
      var h = '<div class="gbar">' + seg('sort', [['ch', 'चैनेज'], ['new', 'नई पहले'], ['old', 'पुरानी पहले']]) + seg('group', [['none', 'सभी'], ['day', 'दिन-वार'], ['km', 'किमी-वार']]) + '</div>' +
        '<div class="ghead"><span>' + a.length + ' फोटो' + (st.selMode ? ' · <b>' + n + ' चुनी</b>' : '') + '</span>' +
        (st.selMode ? '<button class="lnk" id="g-all">' + (n === a.length ? 'कोई नहीं' : 'सभी चुनें') + '</button><button class="lnk" id="g-done">रद्द</button>' : '<button class="lnk" id="g-sel">' + ic('ok', 'xs') + ' चुनें / भेजें</button>') + '</div>';
      if (st.group === 'none') h += '<div class="ggrid">' + a.map(card).join('') + '</div>';
      else {
        var cur = null, groups = [];
        a.forEach(function (x) {
          var k = st.group === 'day' ? x.day : (x.ch == null ? 'x' : String(Math.floor(x.ch / 1000)));
          if (!cur || cur.k !== k) { cur = { k: k, items: [] }; groups.push(cur); }
          cur.items.push(x);
        });
        groups.forEach(function (g) {
          var t = st.group === 'day' ? (g.k ? galDmy(g.k) : 'तारीख नहीं') : (g.k === 'x' ? 'चैनेज नहीं' : 'किमी ' + g.k + '  (' + g.k + '+000 – ' + g.k + '+999)');
          h += '<div class="sec-title">' + esc(t) + ' <span class="muted">' + g.items.length + '</span></div><div class="ggrid">' + g.items.map(card).join('') + '</div>';
        });
      }
      h += '<div class="muted mt12" style="font-size:12px">≈ = सर्वे-पथ से अनुमानित चैनेज · फोटो पर टैप करें — बड़ी दिखेगी, बगल में खिसकाकर आगे-पीछे देखें</div>';
      if (st.selMode) h += '<div class="gsave"><label class="gstamp"><input type="checkbox" id="g-stamp"' + (st.noStamp ? '' : ' checked') + '> मुहर के साथ</label><button class="btn" id="g-go"' + (n ? '' : ' disabled') + '>' + ic('share', 's') + ' ' + n + ' फोटो भेजें / सहेजें</button></div>';
      tb.innerHTML = h;
      hydratePending(tb);
      $$('[data-sort]', tb).forEach(function (b) { b.onclick = function () { st.sort = b.dataset.sort; paint(); }; });
      $$('[data-group]', tb).forEach(function (b) { b.onclick = function () { st.group = b.dataset.group; paint(); }; });
      if ($('#g-sel', tb)) $('#g-sel', tb).onclick = function () { st.selMode = true; paint(); };
      if ($('#g-done', tb)) $('#g-done', tb).onclick = function () { st.selMode = false; st.sel = {}; paint(); };
      if ($('#g-all', tb)) $('#g-all', tb).onclick = function () { var allOn = n === a.length; st.sel = {}; if (!allOn) a.forEach(function (x) { st.sel[x.id] = 1; }); paint(); };
      if ($('#g-stamp', tb)) $('#g-stamp', tb).onchange = function () { st.noStamp = !this.checked; };
      if ($('#g-go', tb)) $('#g-go', tb).onclick = function () { galSend(a.filter(function (x) { return st.sel[x.id]; }), !st.noStamp, ctx, this); };
      var ordered = a.map(function (x) { return x.d; });
      $$('[data-gid]', tb).forEach(function (b) { b.onclick = function () {
        var x = a.filter(function (y) { return y.id === b.dataset.gid; })[0]; if (!x) return;
        if (st.selMode) { if (st.sel[x.id]) delete st.sel[x.id]; else st.sel[x.id] = 1; paint(); return; }
        openDoc(x.d, ordered.slice().reverse(), ctx);   // viewer उल्टा क्रम लेता है — यहाँ वाला क्रम बना रहे
      }; });
    }
    paint();
  }
  function galStampOpts(x, ctx) {
    var def = stampDefaults(x.d, ctx), tag = x.tag, pref = lsGet('rms_stamp', { topColor: '#FFC83D', topBg: 'navy' });
    return { name: def.name, rid: def.rid, chain: x.ch != null ? fmtCh(x.ch) : '', addr: tag.addr || lsGet('rms_addr_' + (def.rid || x.d.Project_ID || ''), ''),
      lat: tag.lat != null ? +tag.lat : null, lng: tag.lng != null ? +tag.lng : null,
      when: x.iso ? rpmsWhen(x.iso.slice(0, 10), x.iso.slice(11, 16), tag.tz) : '', topColor: pref.topColor, topBg: pref.topBg };
  }
  function galName(x, i) {
    var base = S(x.d.File_Name || 'photo').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\s]+/g, '_');
    return String(i + 1).padStart(3, '0') + '_' + (x.ch != null ? 'CH' + fmtCh(x.ch).replace('+', '-') + '_' : '') + (x.day ? x.day + '_' : '') + base + '.jpg';
  }
  function galSend(sel, stamp, ctx, btn) {
    if (!sel.length) return;
    var P = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins;
    btn.disabled = true;
    var out = [], fails = 0, i = 0;
    function step() {
      if (i >= sel.length) return Promise.resolve();
      var x = sel[i], k = i; i++;
      btn.innerHTML = '<span class="spin" style="display:inline-block"></span> ' + (k + 1) + '/' + sel.length + ' तैयार…';
      return docBlob(x.d).then(function (b) { return stamp ? stampImage(b, galStampOpts(x, ctx)) : b; })
        .then(function (b) {
          var name = galName(x, k);
          if (P && P.Filesystem) return blobToBuf(b).then(function (buf) { return P.Filesystem.writeFile({ path: 'share/' + name, data: bufToB64(buf), directory: 'CACHE', recursive: true }); }).then(function (w) { out.push(w.uri); });
          return blobToBuf(b).then(function (buf) { out.push({ name: name, data: new Uint8Array(buf) }); });
        }).catch(function () { fails++; }).then(step);
    }
    step().then(function () {
      if (!out.length) throw new Error('कोई फोटो तैयार नहीं हो सकी (internet?)');
      if (P && P.Share) return P.Share.share({ title: out.length + ' फोटो', files: out, dialogTitle: 'फोटो भेजें / सहेजें' }).catch(function (e) { if (!/cancel/i.test(String(e && (e.message || e)))) throw e; });
      var nm = S(ctx.name || 'photos').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 50) + '_फोटो.zip';
      var u = URL.createObjectURL(galZip(out)), a = document.createElement('a');
      a.href = u; a.download = nm; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 120000);
    }).then(function () {
      if (fails) toast(fails + ' फोटो तैयार नहीं हो सकीं', 'err'); else if (!IS_NATIVE) toast('ZIP डाउनलोड हुई', 'ok');
    }).catch(errToast).then(function () {
      btn.disabled = false; btn.innerHTML = ic('share', 's') + ' ' + sel.length + ' फोटो भेजें / सहेजें';
      if (P && P.Filesystem) P.Filesystem.rmdir({ path: 'share', directory: 'CACHE', recursive: true }).catch(function () {});
    });
  }
  /* ZIP (बिना संपीड़न) — सिर्फ़ ब्राउज़र वाले ऐप में */
  var GAL_CRC = null;
  function galZip(files) {
    if (!GAL_CRC) { GAL_CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var q = 0; q < 8; q++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; GAL_CRC[n] = c >>> 0; } }
    function crc(u) { var r = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) r = GAL_CRC[(r ^ u[i]) & 0xFF] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0; }
    var parts = [], cen = [], off = 0, enc = new TextEncoder(), d = new Date();
    var dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    files.forEach(function (f) {
      var nm = enc.encode(f.name), cr = crc(f.data), sz = f.data.length, h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
      h.setUint32(14, cr, true); h.setUint32(18, sz, true); h.setUint32(22, sz, true); h.setUint16(26, nm.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
      c.setUint32(16, cr, true); c.setUint32(20, sz, true); c.setUint32(24, sz, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      parts.push(h.buffer, nm, f.data); cen.push(c.buffer, nm); off += 30 + nm.length + sz;
    });
    var cs = cen.reduce(function (s, b) { return s + b.byteLength; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [e.buffer]), { type: 'application/zip' });
  }

  function stampDefaults(d, ctx) {
    var X = App.X, tag = parseTag(d) || {}, r = null, sv = tag.sv && X.sv[String(tag.sv)];
    if (sv && X.road[S(sv.Road_ID)]) r = X.road[S(sv.Road_ID)];
    if (!r) splitIds(d.Road_IDs).some(function (id) { r = X.road[id] || null; return !!r; });
    if (!r && S(d.Project_ID)) { var prs = X.prByProj[S(d.Project_ID)] || []; if (prs.length === 1) r = X.road[S(prs[0].Road_ID)] || null; }
    var name = r ? S(r.Road_Name) : sv ? svName(sv) : (S(d.Project_ID) && X.proj[S(d.Project_ID)]) ? pname(X.proj[S(d.Project_ID)]) : ((ctx && ctx.name) || '');
    return { name: name, rid: r ? S(r.Road_ID) : '', chain: tag.ch != null ? fmtCh(tag.ch) : '' };
  }

  /* "मुहर के साथ डाउनलोड": मूल टैग वाला समय/स्थान भरा रहता है — चाहें तो बदलें */
  function stampDialog(d, ctx) {
    var tag = parseTag(d) || {};
    var def = stampDefaults(d, ctx);
    var pref = lsGet('rms_stamp', { topColor: '#FFC83D', topBg: 'navy' });
    var origDate = tag.t ? tag.t.slice(0, 10) : (toISO(S(d.Upload_Date)) || localIso(new Date()).slice(0, 10));
    var origTime = tag.t ? tag.t.slice(11, 16) : '';
    var srcTxt = { exif: 'फोटो में दर्ज', camera: 'खींचने का समय', file: 'फ़ाइल का समय' }[tag.ts] || 'अपलोड तारीख (समय दर्ज नहीं)';
    var hasG = tag.lat != null;
    var addr0 = tag.addr || lsGet('rms_addr_' + (def.rid || d.Project_ID || ''), '');
    var body =
      '<div class="stprev"><canvas id="st-cv"></canvas><div class="muted" id="st-msg">फोटो लोड हो रही है…</div></div>' +
      '<div class="stsec">ऊपर दाएँ — अलग रंग में</div>' +
      '<div class="field"><label for="st-1">सड़क का नाम</label><input id="st-1" value="' + esc(def.name) + '"></div>' +
      '<div class="row mt12">' +
      '<div class="field grow"><label for="st-ch">चैनेज</label><input id="st-ch" value="' + esc(def.chain) + '" placeholder="जैसे 2+350"></div></div>' +
      '<div class="field mt12"><label>अक्षरों का रंग</label><div class="chips stcol" id="st-tc" style="padding:0">' + RPMS_TOP_COLORS.map(function (c) { return '<button type="button" class="chip" data-v="' + c[0] + '"><i style="background:' + c[0] + '"></i>' + c[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="field mt12"><label>पृष्ठभूमि</label><div class="chips" id="st-bg" style="padding:0">' + RPMS_TOP_BGS.map(function (c) { return '<button type="button" class="chip" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="stsec">नीचे बाएँ — GPS कैमरा जैसा</div>' +
      '<div class="field"><label for="st-pl">स्थान का पता</label><div class="row"><input id="st-pl" class="grow" value="' + esc(addr0) + '" placeholder="जैसे: ग्राम रामपुर, वाराणसी, उत्तर प्रदेश 221001"><button type="button" class="btn sm tonal" id="st-geo"' + (hasG ? '' : ' disabled') + '>' + ic('pin', 's') + ' पता लाएँ</button></div></div>' +
      '<div class="row mt12" style="align-items:flex-end"><div class="field" style="flex:1.3"><label for="st-d">तारीख</label><input type="date" id="st-d" value="' + esc(origDate) + '"></div>' +
      '<div class="field" style="flex:1"><label for="st-tm">समय</label><input type="time" id="st-tm" value="' + esc(origTime) + '"></div></div>' +
      '<div class="muted mt8" style="font-size:12.5px">मूल: ' + esc(tag.t ? tagWhen(tag) : fmtDate(d.Upload_Date)) + ' (' + srcTxt + ') &nbsp;<button type="button" class="btn sm ghost" id="st-rs">मूल पर लौटें</button></div>' +
      '<label class="switch mt12 ' + (hasG ? 'on' : '') + '" id="st-g"><span class="grow"><span class="sl">GPS निर्देशांक छापें</span><br><span class="sd">' + (hasG ? tag.lat.toFixed(6) + ', ' + tag.lng.toFixed(6) + (tag.acc ? ' (±' + tag.acc + ' m)' : '') : 'इस फोटो में GPS दर्ज नहीं — नीचे लिख सकते हैं') + '</span></span><span class="sw"></span></label>' +
      '<div class="row mt8" id="st-gw"' + (hasG ? '' : ' hidden') + '><div class="field grow"><input id="st-la" inputmode="decimal" placeholder="अक्षांश (lat)" value="' + (hasG ? tag.lat : '') + '"></div><div class="field grow"><input id="st-lo" inputmode="decimal" placeholder="देशांतर (lng)" value="' + (hasG ? tag.lng : '') + '"></div></div>' +
      '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('download', 's') + ' डाउनलोड / शेयर</button></div>';
    sheet({
      title: 'मुहर के साथ डाउनलोड', sub: S(d.File_Name), body: body, sticky: true,
      mount: function (h) {
        var gEl = $('#st-g', h.el), src = null, blob = null, t = null;
        function opts() {
          var dv = $('#st-d', h.el).value, tv = $('#st-tm', h.el).value, la = null, lo = null;
          if (gEl.classList.contains('on')) { la = parseFloat($('#st-la', h.el).value); lo = parseFloat($('#st-lo', h.el).value); if (!isFinite(la) || !isFinite(lo)) la = lo = null; }
          return { name: $('#st-1', h.el).value.trim(), rid: def.rid, chain: $('#st-ch', h.el).value.trim(),
            addr: $('#st-pl', h.el).value.trim(), lat: la, lng: lo, when: rpmsWhen(dv, tv, tag.tz), topColor: pref.topColor, topBg: pref.topBg };
        }
        function paint() {
          if (!src) return;
          var cv = $('#st-cv', h.el), sc = Math.min(1, 1100 / Math.max(src.width, src.height));
          cv.width = Math.round(src.width * sc); cv.height = Math.round(src.height * sc);
          var g = cv.getContext('2d'); g.drawImage(src, 0, 0, cv.width, cv.height); rpmsStamp(g, cv.width, cv.height, opts());
        }
        function later() { clearTimeout(t); t = setTimeout(paint, 120); }
        function chips(id, key) {
          $$('#' + id + ' .chip', h.el).forEach(function (c) {
            c.classList.toggle('on', c.dataset.v === pref[key]);
            c.onclick = function () { pref[key] = c.dataset.v; lsSet('rms_stamp', pref); chips(id, key); paint(); };
          });
        }
        chips('st-tc', 'topColor'); chips('st-bg', 'topBg');
        $$('input', h.el).forEach(function (i) { i.addEventListener('input', later); });
        docBlob(d).then(function (b) { blob = b; return loadBitmap(b); }).then(function (bm) { src = bm; $('#st-msg', h.el).hidden = true; paint(); })
          .catch(function (e) { $('#st-msg', h.el).textContent = 'पूर्वावलोकन नहीं बना: ' + e.message; });
        gEl.onclick = function () { gEl.classList.toggle('on'); $('#st-gw', h.el).hidden = !gEl.classList.contains('on'); paint(); };
        $('#st-rs', h.el).onclick = function () { $('#st-d', h.el).value = origDate; $('#st-tm', h.el).value = origTime; paint(); };
        $('#st-geo', h.el).onclick = function () {
          var la = parseFloat($('#st-la', h.el).value), lo = parseFloat($('#st-lo', h.el).value);
          if (!isFinite(la) || !isFinite(lo)) { toast('GPS निर्देशांक नहीं हैं', 'err'); return; }
          if (!navigator.onLine) { toast('पता लाने के लिए internet चाहिए', 'err'); return; }
          var b = this; b.disabled = true;
          rpmsAddress(la, lo).then(function (a) { if (a) { $('#st-pl', h.el).value = a; paint(); } else toast('पता नहीं मिला', 'err'); })
            .catch(errToast).then(function () { b.disabled = false; });
        };
        $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
        var busy = false;
        $('[data-x=yes]', h.el).onclick = function () {
          if (busy) return;
          var o = opts(), dv = $('#st-d', h.el).value, tv = $('#st-tm', h.el).value;
          if (o.addr) lsSet('rms_addr_' + (o.rid || d.Project_ID || ''), o.addr);
          busy = true; var btn = $('[data-x=yes]', h.el); btn.disabled = true; btn.textContent = 'बन रही है…';
          var name = S(d.File_Name).replace(/\.[^.]+$/, '') + '_stamp' + (dv ? '_' + dv.replace(/-/g, '') : '') + (tv ? tv.replace(':', '') : '') + '.jpg';
          (blob ? Promise.resolve(blob) : docBlob(d)).then(function (b) { return stampImage(b, o); }).then(function (out) {
            return saveOrShare(out, name);
          }).then(function () { h.dismiss(); if (!IS_NATIVE) toast('फोटो डाउनलोड हुई', 'ok'); }).catch(function (e) {
            busy = false; btn.disabled = false; btn.innerHTML = ic('download', 's') + ' डाउनलोड / शेयर'; errToast(e);
          });
        };
      }
    });
  }

  /* होम → "फोटो खींचें": पहले सड़क चुनो */
  function quickPhoto() {
    pickRoad({ title: 'किस सड़क की फोटो?' }).then(function (rid) {
      if (!rid) return;
      var r = App.X.road[rid];
      pickAndUpload({ kind: 'road', id: rid, name: S(r.Road_Name), road: r }, 'camera');
    });
  }

  /* ═══════════════════════════ ROAD SURVEY (सड़क सर्वे) ═══════════════════════════
     सड़क पर चलते हुए GPS से चैनेज (दूरी) गिनता है; किसी भी चैनेज पर पुल, पुलिया, आबादी,
     रेलवे क्रॉसिंग आदि दर्ज करें; फोटो के साथ चैनेज टैग होता है।
     सर्वे चालू होने पर ही ऐप background में GPS लेता है (notification दिखता है) —
     बंद/रुकने पर background काम पूरी तरह बंद। */
  var SV_PURP = { road: ['सड़क सर्वे', 'road', ''], project: ['परियोजना सर्वे', 'proj', 'green'], 'new': ['नई सड़क प्रस्ताव', 'flag', 'amber'] };
  // key, नाम, चिह्न, खंड (से–तक), आकार-संकेत
  var SV_TYPES = [
    ['km', 'किमी पत्थर', '🪧', 0, 'पत्थर पर लिखा किमी'],
    ['culvert', 'पुलिया', '🕳️', 0, 'जैसे: 900mm Hume pipe / 1×2m slab'],
    ['bridge', 'पुल', '🌉', 0, 'जैसे: 3 स्पैन × 10m'],
    ['village', 'आबादी / गाँव', '🏘️', 1, 'गाँव का नाम विवरण में'],
    ['market', 'बाज़ार', '🏪', 1, ''],
    ['rail', 'रेलवे क्रॉसिंग', '🚆', 0, 'फाटक सहित / मानवरहित / ROB / RUB'],
    ['junction', 'चौराहा / जंक्शन', '✳️', 0, 'किस सड़क से मिलती है'],
    ['school', 'स्कूल / कॉलेज', '🏫', 0, ''],
    ['hospital', 'अस्पताल / PHC', '🏥', 0, ''],
    ['religious', 'धार्मिक स्थल', '🛕', 0, ''],
    ['curve', 'तीव्र मोड़', '↪️', 0, ''],
    ['damage', 'क्षति / गड्ढे', '⚠️', 1, 'लगभग क्षेत्रफल / गहराई'],
    ['drain', 'नाली / ड्रेन', '💧', 1, 'पक्की / कच्ची, चौड़ाई'],
    ['encroach', 'अतिक्रमण', '🚧', 1, ''],
    ['utility', 'बिजली खंभा / ट्रांसफ़ॉर्मर', '⚡', 0, ''],
    ['water', 'हैंडपंप / टंकी', '🚰', 0, ''],
    ['tree', 'पेड़', '🌳', 0, 'संख्या / प्रजाति'],
    ['other', 'अन्य', '📍', 0, '']
  ];
  var SV_T = {}; SV_TYPES.forEach(function (t) { SV_T[t[0]] = t; });
  var SV_QUICK = ['culvert', 'bridge', 'village', 'rail', 'junction', 'km', 'school', 'damage'];
  var SV_SIDES = ['बाएँ', 'दाएँ', 'दोनों ओर', 'सड़क पर'];
  function svType(k) { return SV_T[k] || [k, k || 'बिंदु', '📍', 0, '']; }
  function fmtCh(m) { m = Math.max(0, Math.round(+m || 0)); return Math.floor(m / 1000) + '+' + String(m % 1000).padStart(3, '0'); }
  function hav(a, b) {
    var R = 6371008.8, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    var x = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  function svDecode(str) {
    return S(str).split(';').map(function (p) { var a = p.split(','); return a.length >= 2 ? [+a[0], +a[1], +(a[2] || 0)] : null; })
      .filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]) && (p[0] || p[1]); });
  }
  function svEncode(tr) { return tr.map(function (p) { return (+p[0]).toFixed(6) + ',' + (+p[1]).toFixed(6) + ',' + Math.round(p[2]); }).join(';'); }
  function svName(s) {
    if (!s) return '';
    if (S(s.Title)) return S(s.Title);
    var X = App.X, r = X && X.road[S(s.Road_ID)], p = X && X.proj[S(s.Project_ID)];
    return S(s.New_Road_Name) || (r && S(r.Road_Name)) || (p && pname(p)) || S(s.Survey_ID);
  }
  /* बिना नाम का सर्वे → तारीख-समय से नाम; बाद में असली नाम लिखा जा सकता है */
  function svAutoName(d) {
    var h = d.getHours();
    return 'सर्वे ' + pad2(d.getDate()) + '-' + pad2(d.getMonth() + 1) + '-' + d.getFullYear() + ', ' + pad2(h % 12 || 12) + ':' + pad2(d.getMinutes()) + (h < 12 ? ' AM' : ' PM');
  }
  function svIsAuto(s) { return !!s && !S(s.Title) && /^सर्वे \d\d-\d\d-\d{4}, \d\d:\d\d [AP]M$/.test(S(s.New_Road_Name)); }
  /* एक टैप में: सड़क/परियोजना/नाम चुने बिना सर्वे शुरू (नई सड़क के प्रस्ताव में रहेगा) */
  function svQuick(btn) {
    if (btn) btn.disabled = true;
    var now = new Date();
    return code('saveSurvey', { Purpose: 'new', New_Road_Name: svAutoName(now), Start_Chainage_M: 0, End_Chainage_M: 0, Status: 'Running', Started_At: localIso(now), Track: '' }).then(function (res) {
      return loadData().then(function () { SVL = null; svBegin(res.id, 0); go('/survey/' + encodeURIComponent(res.id) + '/run'); });
    }).catch(function (e) { if (btn) btn.disabled = false; errToast(e); });
  }
  function svLen(s) { return Math.max(0, num(s.End_Chainage_M) - num(s.Start_Chainage_M)); }
  function svWhen(s) { var t = S(s.Started_At); return t.length >= 10 ? t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4) : t; }

  /* ── चालू सर्वे (live) — फ़ोन में सहेजा रहता है, ऐप बंद होकर खुले तो भी जारी ── */
  var SVL = lsGet('rms_sv_live', null);   // { id, ch0, dist, last:{lat,lng,t}, track:[[lat,lng,ch]], paused, open:{pointId:1} }
  var SVW = { gen: 0, watch: null, bg: null, fix: null, err: '', wake: null, saveT: 0, flushT: 0 };
  function svCh() { return SVL ? SVL.ch0 + SVL.dist : 0; }
  function svSaveLocal(force) { var t = Date.now(); if (!force && t - SVW.saveT < 3000) return; SVW.saveT = t; lsSet('rms_sv_live', SVL); }
  function svFlush() {
    if (!SVL) return Promise.resolve();
    SVW.flushT = Date.now();
    return code('saveSurvey', { Survey_ID: SVL.id, Track: svEncode(SVL.track), End_Chainage_M: Math.round(svCh()) }).catch(function (e) { console.warn('survey flush', e); });
  }
  function svOnFix(lat, lng, acc, t, spd) {
    var pf = SVW.fix, now = t || Date.now();
    if ((spd == null || spd < 0) && pf && now > pf.t) spd = Math.min(60, hav(pf, { lat: lat, lng: lng }) / ((now - pf.t) / 1000));   // गति न मिले तो खुद निकालो
    SVW.fix = { lat: lat, lng: lng, acc: acc, t: now, spd: spd }; SVW.err = '';
    if (!SVL || SVL.paused) return svPaint();
    if (!(acc <= 35)) return svPaint();                       // कमज़ोर GPS — दूरी में नहीं जोड़ते
    var cur = { lat: lat, lng: lng, t: SVW.fix.t };
    if (!SVL.last) {
      SVL.last = cur;
      var lt0 = SVL.track[SVL.track.length - 1];
      if (!lt0 || hav({ lat: lt0[0], lng: lt0[1] }, cur) >= 8) SVL.track.push([+lat.toFixed(6), +lng.toFixed(6), Math.round(svCh())]);
      svSaveLocal(true); return svPaint();
    }
    var d = hav(SVL.last, cur), dt = Math.max(0.001, (cur.t - SVL.last.t) / 1000);
    if (d < Math.max(5, Math.min(20, acc * 0.6))) return svPaint();   // खड़े रहने पर GPS का हिलना — नहीं गिनते
    if (d / dt > 42 && dt < 60) return svPaint();                     // ~150 km/h से तेज़ छलांग — GPS गड़बड़
    SVL.dist += d; SVL.last = cur;
    var lt = SVL.track[SVL.track.length - 1];
    if (!lt || hav({ lat: lt[0], lng: lt[1] }, cur) >= 8) SVL.track.push([+lat.toFixed(6), +lng.toFixed(6), Math.round(svCh())]);
    svSaveLocal();
    if (Date.now() - SVW.flushT > 60000) svFlush();
    svPaint();
  }
  function svBG() { var P = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins; return P && P.BackgroundGeolocation; }
  function svStartWatch() {
    if (SVW.watch != null || SVW.bg) return;
    var gen = ++SVW.gen, BG = svBG();
    if (BG) {
      SVW.bg = 'pending';
      Promise.resolve(BG.addWatcher({
        backgroundTitle: 'सड़क सर्वे चालू', backgroundMessage: 'चैनेज गिना जा रहा है — रोकने के लिए ऐप खोलें',
        requestPermissions: true, stale: false, distanceFilter: 0
      }, function (loc, err) {
        if (gen !== SVW.gen) return;
        if (err) {
          SVW.err = err.code === 'NOT_AUTHORIZED' ? 'Location की अनुमति / GPS बंद है' : (err.message || 'GPS त्रुटि');
          svPaint();
          if (err.code === 'NOT_AUTHORIZED') confirmDlg('Location अनुमति चाहिए', 'सर्वे के लिए फ़ोन का Location (GPS) चालू करें और ऐप को "हमेशा / ऐप उपयोग करते समय" अनुमति दें।', 'Settings खोलें').then(function (ok) { if (ok && BG.openSettings) BG.openSettings(); });
          return;
        }
        if (loc) svOnFix(loc.latitude, loc.longitude, loc.accuracy, loc.time, loc.speed);
      })).then(function (id) {
        if (gen !== SVW.gen) { try { BG.removeWatcher({ id: id }); } catch (e) {} return; }
        SVW.bg = id;
      }).catch(function (e) { if (gen === SVW.gen) { SVW.bg = null; SVW.err = (e && e.message) || 'GPS शुरू नहीं हुआ'; svPaint(); } });
    } else if (navigator.geolocation) {
      SVW.watch = navigator.geolocation.watchPosition(function (p) {
        if (gen === SVW.gen) svOnFix(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp, p.coords.speed);
      }, function (e) { SVW.err = e.code === 1 ? 'Location की अनुमति नहीं' : 'GPS नहीं मिल रहा'; svPaint(); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    } else SVW.err = 'इस फ़ोन में GPS उपलब्ध नहीं';
    svWake(true);
  }
  function svStopWatch() {
    SVW.gen++;
    var BG = svBG();
    if (SVW.bg && SVW.bg !== 'pending' && BG) { try { BG.removeWatcher({ id: SVW.bg }); } catch (e) {} }
    SVW.bg = null;
    if (SVW.watch != null) { navigator.geolocation.clearWatch(SVW.watch); SVW.watch = null; }
    SVW.fix = null;
    svWake(false);
  }
  /* स्क्रीन जलती रहे (ब्राउज़र/PWA में background GPS नहीं मिलता) */
  function svWake(on) {
    if (on && SVL && !SVL.paused && navigator.wakeLock && !SVW.wake && !document.hidden) {
      navigator.wakeLock.request('screen').then(function (w) { SVW.wake = w; w.addEventListener('release', function () { SVW.wake = null; }); }).catch(function () {});
    } else if (!on && SVW.wake) { SVW.wake.release().catch(function () {}); SVW.wake = null; }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (SVL) { svSaveLocal(true); svFlush(); } }
    else if (SVL && !SVL.paused) svWake(true);
  });

  function svBegin(id, ch0) {
    if (SVL && SVL.id !== id) { svFlush(); svStopWatch(); }
    if (!SVL || SVL.id !== id) {
      var s = App.X.sv[id] || {};
      var tr = svDecode(s.Track);
      var start = num(s.Start_Chainage_M), end = num(s.End_Chainage_M);
      SVL = { id: id, ch0: ch0 != null ? ch0 : (tr.length ? end : start), dist: 0, last: null, track: tr, paused: false, open: {} };
      if (tr.length && ch0 == null) { SVL.ch0 = start; SVL.dist = Math.max(0, end - start); }   // पुराना सर्वे आगे बढ़ाओ
    }
    SVL.paused = false; SVL.last = null;
    svSaveLocal(true);
    if (S((App.X.sv[id] || {}).Status) === 'Completed') code('saveSurvey', { Survey_ID: id, Status: 'Running', Ended_At: '' }).catch(errToast);
    svStartWatch();
    paintSvBar();
  }
  function svPauseToggle() {
    if (!SVL) return;
    SVL.paused = !SVL.paused;
    SVL.last = null;            // रुकने के दौरान की दूरी नहीं गिनते
    svSaveLocal(true);
    if (SVL.paused) { svFlush(); svStopWatch(); toast('सर्वे रुका — GPS बंद'); }
    else { svStartWatch(); toast('सर्वे फिर शुरू', 'ok', 1500); }
    svPaint(); paintSvBar();
  }
  function svFinish() {
    if (!SVL) return Promise.resolve();
    var id = SVL.id, ch = Math.round(svCh());
    var openIds = Object.keys(SVL.open || {});
    svStopWatch();
    var p = code('saveSurvey', { Survey_ID: id, Track: svEncode(SVL.track), End_Chainage_M: ch, Status: 'Completed', Ended_At: localIso(new Date()) });
    openIds.forEach(function (pid) { p = p.then(function () { return code('saveSurveyPoint', { Survey_ID: id, Point_ID: pid, Chainage_To_M: ch }); }); });
    SVL = null; lsSet('rms_sv_live', null);
    paintSvBar();
    return p.then(function () { return loadData(); });
  }

  /* हर screen पर नीचे छोटी पट्टी: "सर्वे चालू · 2+350" */
  function paintSvBar() {
    var b = $('#svbar');
    var show = SVL && App.ST.loggedIn && !(App.cur && /^\/survey\/[^/]+\/run$/.test(App.cur.path));
    if (!show) { if (b) b.remove(); return; }
    if (!b) {
      b = document.createElement('button'); b.id = 'svbar'; b.className = 'svbar';
      b.onclick = function () { if (SVL) go('/survey/' + encodeURIComponent(SVL.id) + '/run'); };
      document.body.appendChild(b);
    }
    b.classList.toggle('paused', !!SVL.paused);
    b.classList.toggle('nonav', !App.cur || !App.cur.opt.tab);
    b.innerHTML = '<span class="dot"></span>' + (SVL.paused ? 'सर्वे रुका है' : 'सर्वे चालू') + ' · <b>' + esc(fmtCh(svCh())) + '</b>' + ic('chev', 'xs');
  }
  function svPaint() {
    paintSvBar();
    if (!App.cur || !/^\/survey\/[^/]+\/run$/.test(App.cur.path) || !SVL) return;
    var ch = svCh(), f = SVW.fix;
    var el = $('#sv-ch'); if (el) el.textContent = fmtCh(ch);
    var d = $('#sv-dist'); if (d) d.textContent = (SVL.dist / 1000).toFixed(3) + ' km चले';
    var g = $('#sv-gps');
    if (g) {
      var cls = 'bad', txt;
      if (SVL.paused) { cls = 'mute'; txt = 'रुका है'; }
      else if (SVW.err) txt = SVW.err;
      else if (!f) txt = 'GPS खोज रहे हैं…';
      else { cls = f.acc <= 12 ? 'good' : f.acc <= 35 ? 'mid' : 'bad'; txt = 'GPS ±' + Math.round(f.acc) + ' m' + (f.acc > 35 ? ' (कमज़ोर)' : ''); }
      g.className = 'gpsq ' + cls; g.innerHTML = ic('gps', 'xs') + esc(txt);
    }
    var sp = $('#sv-spd'); if (sp) sp.textContent = f && f.spd != null && f.spd >= 0 ? Math.round(f.spd * 3.6) + ' km/h' : '—';
    var mp = svMapAlive(); if (mp) mp.update(SVL.track, App.X.ptsBySv[SVL.id] || [], f);
    var pb = $('#sv-pause'); if (pb) pb.innerHTML = ic(SVL.paused ? 'play' : 'pause', 's') + (SVL.paused ? ' जारी रखें' : ' रोकें');
  }

  /* ── असली नक्शा: Leaflet + मुफ़्त tiles (OpenStreetMap = सामान्य, Esri = सैटेलाइट).
     internet न हो तो tiles नहीं आएँगी पर पथ/बिंदु फिर भी दिखेंगे (Leaflet ही न हो तो पुराना रेखा-नक्शा). ── */
  var SVMAP = null;
  var MAP_SRC = {
    osm: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    carto: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
    sat: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    satRoads: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    satNames: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
  };
  function mapPref() { try { return localStorage.getItem('rms_maplayer') === 'sat' ? 'sat' : 'road'; } catch (e) { return 'road'; } }
  function svMapMount(el, o) {
    o = o || {};
    if (SVMAP) { try { SVMAP.destroy(); } catch (e) {} SVMAP = null; }
    if (!el) return null;
    if (!window.L) {   // Leaflet लोड न हो सका — पुराना रेखा-नक्शा
      el.innerHTML = '<canvas style="width:100%;height:100%;display:block"></canvas>';
      var cv = el.firstChild;
      SVMAP = { el: el, update: function (tr, pts, cur) { drawTrack(cv, tr, pts, cur); }, destroy: function () {} };
      return SVMAP;
    }
    var L = window.L, live = !!o.live, follow = live, fitted = false, ptKey = '';
    var map = L.map(el, { zoomControl: false, attributionControl: true, minZoom: 3, maxZoom: 20 });
    map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'bottomright', zoomInTitle: 'बड़ा', zoomOutTitle: 'छोटा' }).addTo(map);
    var layers = {
      road: (function () {
        var t = L.tileLayer(MAP_SRC.osm, { maxZoom: 20, maxNativeZoom: 19, crossOrigin: true, attribution: '© OpenStreetMap' }), bad = 0;
        t.on('tileerror', function () { if (++bad === 4 && navigator.onLine !== false) { t.setUrl(MAP_SRC.carto); map.attributionControl.addAttribution('© CARTO'); } });
        return t;
      })(),
      sat: L.layerGroup([
        L.tileLayer(MAP_SRC.sat, { maxZoom: 20, maxNativeZoom: 18, crossOrigin: true, attribution: 'Imagery © Esri' }),
        L.tileLayer(MAP_SRC.satRoads, { maxZoom: 20, maxNativeZoom: 18, crossOrigin: true, opacity: 0.9 }),
        L.tileLayer(MAP_SRC.satNames, { maxZoom: 20, maxNativeZoom: 18, crossOrigin: true })
      ])
    };
    var cur = mapPref();
    layers[cur].addTo(map);
    var pri = getComputedStyle(document.documentElement).getPropertyValue('--pri').trim() || '#1f4b8f';
    var casing = L.polyline([], { color: '#fff', weight: 9, opacity: 0.85, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(map);
    var line = L.polyline([], { color: pri, weight: 5, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(map);
    var start = L.circleMarker([0, 0], { radius: 7, color: '#fff', weight: 2.5, fillColor: '#157a3c', fillOpacity: 1 }).bindTooltip('शुरुआत');
    var ptsLayer = L.layerGroup().addTo(map);
    var accC = L.circle([0, 0], { radius: 10, color: '#0b6aa8', weight: 1, opacity: 0.4, fillColor: '#0b6aa8', fillOpacity: 0.13, interactive: false });
    var me = L.circleMarker([0, 0], { radius: 8, color: '#fff', weight: 3, fillColor: '#0b6aa8', fillOpacity: 1, interactive: false });

    /* ऊपर-दाएँ: नक्शा / सैटेलाइट;  ऊपर-बाएँ: मेरी जगह (या पूरा पथ), बड़ा करें */
    var tg = document.createElement('div'); tg.className = 'lmap-tg';
    tg.innerHTML = '<button type="button" data-ly="road">नक्शा</button><button type="button" data-ly="sat">सैटेलाइट</button>';
    var tools = document.createElement('div'); tools.className = 'lmap-tools';
    tools.innerHTML = (live ? '<button type="button" data-mt="me" title="मेरी जगह">' + ic('gps', 's') + '</button>' : '<button type="button" data-mt="fit" title="पूरा पथ">' + ic('route', 's') + '</button>') +
      '<button type="button" data-mt="full" title="बड़ा करें">' + ic('expand', 's') + '</button>';
    el.appendChild(tg); el.appendChild(tools);
    L.DomEvent.disableClickPropagation(tg); L.DomEvent.disableClickPropagation(tools);
    function paintTg() {
      $$('[data-ly]', tg).forEach(function (b) { b.classList.toggle('on', b.dataset.ly === cur); });
      var mb = $('[data-mt=me]', tools); if (mb) mb.classList.toggle('on', follow);
    }
    $$('[data-ly]', tg).forEach(function (b) { b.onclick = function () {
      if (b.dataset.ly === cur) return;
      map.removeLayer(layers[cur]); cur = b.dataset.ly; layers[cur].addTo(map);
      try { localStorage.setItem('rms_maplayer', cur); } catch (e) {}
      paintTg();
    }; });
    var last = { tr: [], pts: [], cur: null };
    $$('[data-mt]', tools).forEach(function (b) { b.onclick = function () {
      var t = b.dataset.mt;
      if (t === 'me') { follow = true; if (last.cur) map.setView([last.cur.lat, last.cur.lng], Math.max(map.getZoom(), 17)); paintTg(); }
      else if (t === 'fit') fitAll();
      else if (t === 'full') {
        var on = !el.classList.contains('full');
        el.classList.toggle('full', on); document.body.classList.toggle('lmap-open', on);
        b.innerHTML = ic(on ? 'close' : 'expand', 's');
        setTimeout(function () { map.invalidateSize(); if (follow && last.cur) map.panTo([last.cur.lat, last.cur.lng]); }, 60);
      }
    }; });
    map.on('dragstart', function () { if (follow) { follow = false; paintTg(); } });
    paintTg();

    function bounds() {
      var b = L.latLngBounds([]);
      last.tr.forEach(function (p) { b.extend([p[0], p[1]]); });
      last.pts.forEach(function (p) { if (num(p.Lat) && num(p.Lng)) b.extend([num(p.Lat), num(p.Lng)]); });
      if (last.cur) b.extend([last.cur.lat, last.cur.lng]);
      return b;
    }
    function fitAll() {
      var b = bounds(); if (!b.isValid()) return false;
      if (b.getNorthEast().distanceTo(b.getSouthWest()) < 60) map.setView(b.getCenter(), 17);
      else map.fitBounds(b, { padding: [36, 36], maxZoom: 18 });
      return true;
    }
    function update(tr, pts, c) {
      last = { tr: tr || [], pts: pts || [], cur: c || null };
      var ll = last.tr.map(function (p) { return [p[0], p[1]]; });
      if (live && c) ll.push([c.lat, c.lng]);
      line.setLatLngs(ll); casing.setLatLngs(ll);
      if (last.tr.length) { start.setLatLng([last.tr[0][0], last.tr[0][1]]); if (!map.hasLayer(start)) start.addTo(map); }
      var key = last.pts.map(function (p) { return S(p.Point_ID) + ':' + S(p.Chainage_To_M) + ':' + S(p.Type) + ':' + S(p.Detail); }).join('|');
      if (key !== ptKey) {
        ptKey = key; ptsLayer.clearLayers();
        last.pts.forEach(function (p) {
          if (!num(p.Lat) || !num(p.Lng)) return;
          var t = svType(S(p.Type)), to = S(p.Chainage_To_M);
          L.marker([num(p.Lat), num(p.Lng)], { icon: L.divIcon({ className: 'lmap-pt', html: '<span>' + t[2] + '</span>', iconSize: [30, 30], iconAnchor: [15, 15] }) })
            .bindPopup('<b>' + esc(t[1]) + '</b>' + (S(p.Detail) ? '<br>' + esc(p.Detail) : '') + '<br>चैनेज ' + esc(fmtCh(p.Chainage_M)) + (to !== '' ? ' – ' + esc(fmtCh(to)) : '') + (S(p.Side) ? ' · ' + esc(p.Side) : ''))
            .addTo(ptsLayer);
        });
      }
      if (c) {
        accC.setLatLng([c.lat, c.lng]).setRadius(Math.max(3, c.acc || 10)); me.setLatLng([c.lat, c.lng]);
        if (!map.hasLayer(me)) { accC.addTo(map); me.addTo(map); }
      } else if (map.hasLayer(me)) { map.removeLayer(me); map.removeLayer(accC); }
      if (!fitted) {
        if (live && c) { map.setView([c.lat, c.lng], 17); fitted = true; }
        else if (fitAll()) fitted = true;
        else if (!map._loaded) map.setView([22.5, 80], 5);   // अभी कोई स्थान नहीं — भारत
      } else if (live && follow && c) {
        var p = map.latLngToContainerPoint([c.lat, c.lng]), sz = map.getSize();
        if (p.x < sz.x * 0.3 || p.x > sz.x * 0.7 || p.y < sz.y * 0.3 || p.y > sz.y * 0.7) map.panTo([c.lat, c.lng], { animate: true, duration: 0.5 });
      }
    }
    SVMAP = {
      el: el, map: map, update: update,
      destroy: function () { document.body.classList.remove('lmap-open'); try { map.remove(); } catch (e) {} }
    };
    setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 80);
    return SVMAP;
  }
  function svMapAlive() { return SVMAP && document.body.contains(SVMAP.el) ? SVMAP : null; }

  /* GPS पथ का छोटा नक्शा (बिना internet — सिर्फ़ रेखा) */
  function drawTrack(cv, tr, pts, cur) {
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 300, H = cv.clientHeight || 160;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    var all = tr.map(function (p) { return [p[0], p[1]]; });
    pts.forEach(function (p) { if (num(p.Lat) && num(p.Lng)) all.push([num(p.Lat), num(p.Lng)]); });
    if (cur) all.push([cur.lat, cur.lng]);
    var css = getComputedStyle(document.documentElement);
    if (!all.length) { g.fillStyle = css.getPropertyValue('--txt3'); g.font = '13px sans-serif'; g.textAlign = 'center'; g.fillText('चलना शुरू करें — पथ यहाँ दिखेगा', W / 2, H / 2); return; }
    var la0 = Infinity, la1 = -Infinity, lo0 = Infinity, lo1 = -Infinity;
    all.forEach(function (p) { la0 = Math.min(la0, p[0]); la1 = Math.max(la1, p[0]); lo0 = Math.min(lo0, p[1]); lo1 = Math.max(lo1, p[1]); });
    var k = Math.cos((la0 + la1) / 2 * Math.PI / 180);
    var w = Math.max((lo1 - lo0) * k, 0.0003), h = Math.max(la1 - la0, 0.0003), pad = 16;
    var sc = Math.min((W - pad * 2) / w, (H - pad * 2) / h);
    var ox = (W - w * sc) / 2, oy = (H - h * sc) / 2;
    function X(p) { return ox + (p[1] - lo0) * k * sc; }
    function Y(p) { return H - oy - (p[0] - la0) * sc; }
    var pri = css.getPropertyValue('--pri').trim() || '#1f4b8f';
    if (tr.length > 1) {
      g.strokeStyle = pri; g.lineWidth = 4; g.lineJoin = 'round'; g.lineCap = 'round';
      g.beginPath(); tr.forEach(function (p, i) { if (i) g.lineTo(X(p), Y(p)); else g.moveTo(X(p), Y(p)); }); g.stroke();
    }
    if (tr.length) { g.fillStyle = '#157a3c'; g.beginPath(); g.arc(X(tr[0]), Y(tr[0]), 6, 0, 7); g.fill(); }
    g.font = '15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    pts.forEach(function (p) { if (num(p.Lat) && num(p.Lng)) g.fillText(svType(S(p.Type))[2], X([num(p.Lat), num(p.Lng)]), Y([num(p.Lat), num(p.Lng)])); });
    if (cur) {
      g.fillStyle = 'rgba(11,106,168,.18)'; g.beginPath(); g.arc(X([cur.lat, cur.lng]), Y([cur.lat, cur.lng]), 13, 0, 7); g.fill();
      g.fillStyle = '#0b6aa8'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(X([cur.lat, cur.lng]), Y([cur.lat, cur.lng]), 6.5, 0, 7); g.fill(); g.stroke();
    }
  }

  function svRow(s) {
    var pu = SV_PURP[S(s.Purpose)] || SV_PURP.road, live = SVL && SVL.id === S(s.Survey_ID);
    var n = (App.X.ptsBySv[S(s.Survey_ID)] || []).length, ph = (App.X.docsBySv[S(s.Survey_ID)] || []).length;
    var len = live ? svCh() - SVL.ch0 : svLen(s);
    return '<button class="item" data-go="/survey/' + encodeURIComponent(S(s.Survey_ID)) + '"><div class="av ' + pu[2] + '">' + ic(pu[1], 's') + '</div>' +
      '<div class="bd"><div class="t1">' + esc(svName(s)) + '</div><div class="t2"><span>' + esc(pu[0]) + '</span><span class="meta-dot">' + (len / 1000).toFixed(3) + ' km</span>' +
      (n ? '<span class="meta-dot">' + n + ' बिंदु</span>' : '') + (ph ? '<span class="meta-dot">' + ph + ' फोटो</span>' : '') + '<span class="meta-dot">' + esc(svWhen(s)) + '</span></div></div>' +
      '<div class="tr">' + (live ? '<span class="badge b-warn">' + (SVL.paused ? 'रुका' : 'चालू') + '</span>' : S(s.Status) === 'Completed' ? '<span class="badge b-ok">पूर्ण</span>' : '<span class="badge b-info">अधूरा</span>') + ic('chev', 'chev s') + '</div></button>';
  }
  /* सड़क/परियोजना के अंदर "सर्वे" टैब */
  function svTabHtml(tb, list, newPath) {
    tb.innerHTML = (list.length ? '<div class="list">' + list.slice().sort(function (a, b) { return S(b.Started_At).localeCompare(S(a.Started_At)); }).map(svRow).join('') + '</div>'
      : emptyHtml('route', 'अभी कोई सर्वे नहीं', 'सड़क पर चलते हुए चैनेज-वार पुल, पुलिया, आबादी, रेलवे क्रॉसिंग आदि दर्ज करें।')) +
      '<button class="btn block tonal mt16" id="svnew">' + ic('route', 's') + ' नया सर्वे शुरू करें</button>';
    $('#svnew', tb).onclick = function () { go(newPath); };
  }
  function roadWorkBanner(rid) {
    var w = App.X.work[rid];
    if (!w || !w.run.length) return '';
    return '<div class="banner warn wk-ban">' + ic('work', 's') + '<div class="grow"><b>इस सड़क पर काम चालू है</b>' + w.run.map(function (p) {
      return '<a href="#/project/' + encodeURIComponent(S(p.Project_ID)) + '">' + esc(pname(p)) + '</a>';
    }).join(' · ') + '</div></div>';
  }

  /* ── सर्वे सूची ── */
  route(/^\/surveys$/, function (view) {
    topbar({ title: 'सड़क सर्वे' });
    if (!App.D || !App.ST.hasData) return noData(view);
    var U = App.ui.sv || (App.ui.sv = { f: 'all' });
    var all = (App.D.surveys || []).slice().sort(function (a, b) { return S(b.Started_At).localeCompare(S(a.Started_At)); });
    var cnt = { road: 0, project: 0, 'new': 0 }; all.forEach(function (s) { cnt[S(s.Purpose)] = (cnt[S(s.Purpose)] || 0) + 1; });
    var chips = [['all', 'सभी', all.length], ['road', 'सड़क', cnt.road], ['project', 'परियोजना', cnt.project], ['new', 'नई सड़क', cnt['new']]];
    var live = SVL && App.X.sv[SVL.id];
    var h = '<div class="page">';
    if (live) h += '<button class="svlive mt8" data-go="/survey/' + encodeURIComponent(SVL.id) + '/run"><div class="sl-ic">' + ic('route') + '</div><div class="grow"><div class="sl-t">' + (SVL.paused ? 'सर्वे रुका है' : 'सर्वे चालू है') + '</div><div class="sl-n">' + esc(svName(live)) + '</div></div><div class="sl-ch">' + esc(fmtCh(svCh())) + '</div></button>';
    else h += '<div class="svintro mt8">' + ic('route') + '<div><b>सड़क पर चलते हुए सर्वे</b>शुरू करके चलते जाएँ — ऐप हर समय बताता रहेगा कि कितना चैनेज हो गया। पुल, पुलिया, आबादी, रेलवे क्रॉसिंग आदि उसी चैनेज पर दर्ज करें; फोटो पर भी चैनेज टैग होगा।</div></div>';
    if (!live) h += '<button class="btn block mt12" id="svquick">' + ic('play', 's') + ' बिना नाम तुरंत सर्वे शुरू करें</button><div class="muted" style="font-size:12px;text-align:center;margin-top:5px">सड़क चुनने की ज़रूरत नहीं — नाम अंत में पूछा जाएगा</div>';
    h += '<div class="chips">' + chips.map(function (c) { return '<button class="chip ' + (U.f === c[0] ? 'on' : '') + '" data-f="' + c[0] + '">' + esc(c[1]) + ' <span class="cnt">' + c[2] + '</span></button>'; }).join('') + '</div>' +
      '<div class="list mt8" id="svl"></div></div><button class="fab" id="svfab">' + ic('add') + 'नया सर्वे</button>';
    view.innerHTML = h;
    function paint() {
      var list = all.filter(function (s) { return U.f === 'all' || S(s.Purpose) === U.f; });
      $('#svl').innerHTML = list.length ? list.map(svRow).join('') : emptyHtml('route', 'कोई सर्वे नहीं', 'नीचे "नया सर्वे" दबाकर शुरू करें।');
    }
    $$('.chip', view).forEach(function (c) { c.onclick = function () { U.f = c.dataset.f; $$('.chip', view).forEach(function (x) { x.classList.toggle('on', x === c); }); paint(); }; });
    $('#svfab').onclick = function () { go('/survey/new'); };
    if ($('#svquick')) $('#svquick').onclick = function () { svQuick(this); };
    paint();
  }, { tab: 'survey', keepScroll: true });

  /* ── नया सर्वे ── */
  route(/^\/survey\/new(?:\?(road|proj)=([^&]+))?$/, function (view, qk, qv) {
    topbar({ title: 'नया सर्वे', back: true, backTo: '/surveys', sync: false });
    if (!App.D || !App.ST.hasData) return noData(view);
    var X = App.X;
    var st = { purpose: 'road', road: '', proj: '' };
    if (qk === 'road' && X.road[qv]) { st.road = qv; var w = X.work[qv]; if (w && w.run.length) { st.purpose = 'project'; st.proj = S(w.run[0].Project_ID); } }
    if (qk === 'proj' && X.proj[qv]) { st.purpose = 'project'; st.proj = qv; var prs0 = X.prByProj[qv] || []; if (prs0.length === 1) st.road = S(prs0[0].Road_ID); }
    view.innerHTML = '<form class="page flush nonav" id="f" novalidate><div class="form"><div class="fgroup">' +
      '<div class="field"><label>सर्वे किसलिए?</label><div class="svp" id="f-pu">' +
      [['road', 'road', 'सड़क', 'मौजूदा सड़क / परियोजना से पहले'], ['project', 'proj', 'चालू परियोजना', 'सड़क हो या न हो'], ['new', 'flag', 'नई सड़क', 'प्रस्ताव हेतु']].map(function (o) {
        return '<button type="button" data-v="' + o[0] + '">' + ic(o[1]) + '<b>' + o[2] + '</b><small>' + o[3] + '</small></button>';
      }).join('') + '</div></div>' +
      '<div class="field" id="w-proj"><label>परियोजना <span class="req">*</span></label><button type="button" class="selfield" id="f-proj"></button></div>' +
      '<div class="field" id="w-road"><label>सड़क <span class="req" id="road-req">*</span><span class="muted" id="road-opt" style="font-weight:500"> (वैकल्पिक)</span></label><button type="button" class="selfield" id="f-road"></button></div>' +
      '<div class="banner info" id="w-noroad" hidden>' + ic('info', 's') + '<div>इस परियोजना में कोई सड़क नहीं जुड़ी — कोई बात नहीं, सर्वे, बिंदु व फोटो सीधे परियोजना में सहेजे जाएँगे।</div></div>' +
      '<div id="w-new">' + fld('f-nn', 'प्रस्तावित सड़क का नाम (वैकल्पिक)', 'text', '', { ph: 'जैसे: ग्राम क से ग्राम ख तक सम्पर्क मार्ग', hint: 'अभी न पता हो तो खाली छोड़ें — नाम सर्वे के अंत में पूछा जाएगा' }) + '</div>' +
      fld('f-ti', 'सर्वे का शीर्षक (वैकल्पिक)', 'text', '', { ph: 'खाली छोड़ें तो सड़क का नाम' }) +
      fld('f-ch', 'शुरुआती चैनेज', 'number', '0', { suf: 'km', step: 'any', mode: 'decimal' }) +
      '<div class="field"><label for="f-rm">टिप्पणी</label><textarea id="f-rm" rows="2" placeholder="जैसे: किस ओर से शुरू, सर्वे दल"></textarea></div>' +
      '</div><div class="banner info">' + ic('info', 's') + '<div><b>कैसे काम करता है</b>"शुरू करें" दबाकर सड़क पर चलें/गाड़ी से चलें। GPS से चैनेज अपने-आप बढ़ता है। किमी पत्थर पर "चैनेज सुधारें" से सही करें। सर्वे चालू रहने तक ही ऐप पीछे (background) में GPS लेगा।</div></div>' +
      '</div><div class="savebar"><button type="button" class="btn ghost" data-back2>रद्द करें</button><button class="btn" id="fsave" type="submit">' + ic('play', 's') + ' शुरू करें</button></div></form>';
    function paint() {
      $$('#f-pu button', view).forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.purpose); });
      $('#w-proj').hidden = st.purpose !== 'project';
      var noRoads = st.purpose === 'project' && st.proj && !(X.prByProj[st.proj] || []).length;
      $('#w-road').hidden = st.purpose === 'new' || noRoads;
      $('#w-noroad').hidden = !noRoads;
      $('#road-req').hidden = st.purpose !== 'road'; $('#road-opt').hidden = st.purpose === 'road';
      $('#w-new').hidden = st.purpose !== 'new';
      var r = X.road[st.road], p = X.proj[st.proj];
      $('#f-road').innerHTML = (r ? '<span class="grow">' + esc(r.Road_Name) + '<br><small class="muted">ID ' + esc(r.Road_ID) + '</small></span>' : '<span class="grow ph">' + (st.purpose === 'project' ? 'बिना सड़क — सीधे परियोजना में' : 'सड़क चुनें…') + '</span>') + ic('chev', 's');
      $('#f-proj').innerHTML = (p ? '<span class="grow">' + esc(pname(p)) + '<br><small class="muted">' + esc(p.Project_ID) + ' · ' + esc((STATUS_P[S(p.Status)] || [p.Status])[0]) + '</small></span>' : '<span class="grow ph">परियोजना चुनें…</span>') + ic('chev', 's');
    }
    $$('#f-pu button', view).forEach(function (b) { b.onclick = function () { st.purpose = b.dataset.v; paint(); }; });
    $('#f-road').onclick = function () {
      if (st.purpose === 'project' && st.proj) {
        var prs = X.prByProj[st.proj] || [];
        if (!prs.length) { st.road = ''; paint(); return; }
        actionSheet('परियोजना की कौन-सी सड़क?', prs.map(function (pr) { var r = X.road[S(pr.Road_ID)] || {}; return { icon: 'road', label: S(r.Road_Name) || S(pr.Road_ID), sub: 'ID ' + S(pr.Road_ID) + (S(pr.KM_Numbers_Covered) ? ' · ' + S(pr.KM_Numbers_Covered) : ''), key: S(pr.Road_ID) }; })
          .concat([{ icon: 'proj', label: 'बिना सड़क', sub: 'सर्वे व फोटो सीधे परियोजना में', key: '__none', tone: 'a' }]))
          .then(function (c) { if (c) { st.road = c.key === '__none' ? '' : c.key; paint(); } });
        return;
      }
      pickRoad({ title: 'किस सड़क का सर्वे?' }).then(function (rid) { if (rid) { st.road = rid; paint(); } });
    };
    $('#f-proj').onclick = function () {
      var list = (App.D.projects || []).filter(function (p) { return S(p.Status) === 'Running' || S(p.Status) === 'Pending'; });
      if (!list.length) { toast('कोई चालू/लंबित परियोजना नहीं', 'err'); return; }
      actionSheet('कौन-सी परियोजना?', list.slice(0, 60).map(function (p) { return { icon: 'proj', label: pname(p), sub: S(p.Project_ID) + ' · ' + (STATUS_P[S(p.Status)] || [p.Status])[0], key: S(p.Project_ID), tone: S(p.Status) === 'Running' ? 'g' : 'a' }; }))
        .then(function (c) {
          if (!c) return;
          st.proj = c.key;
          var prs = X.prByProj[c.key] || [];
          if (!prs.some(function (pr) { return S(pr.Road_ID) === st.road; })) st.road = prs.length === 1 ? S(prs[0].Road_ID) : '';
          paint();
        });
    };
    $('[data-back2]', view).onclick = function () { back('/surveys'); };
    $('#f').onsubmit = function (e) {
      e.preventDefault();
      if (st.purpose === 'project' && !st.proj) { toast('परियोजना चुनें', 'err'); return; }
      if (st.purpose === 'road' && !st.road) { toast('सड़क चुनें', 'err'); return; }
      var nn = $('#f-nn').value.trim();
      if (st.purpose === 'new' && !nn && !$('#f-ti').value.trim()) nn = svAutoName(new Date());
      var ch0 = Math.round(num($('#f-ch').value) * 1000);
      var go2 = function () {
        busy('#fsave', true);
        var data = { Purpose: st.purpose, Road_ID: st.purpose === 'new' ? '' : st.road, Project_ID: st.purpose === 'project' ? st.proj : '', New_Road_Name: st.purpose === 'new' ? nn : '',
          Title: $('#f-ti').value.trim(), Start_Chainage_M: ch0, End_Chainage_M: ch0, Status: 'Running', Started_At: localIso(new Date()), Remarks: $('#f-rm').value.trim(), Track: '' };
        code('saveSurvey', data).then(function (res) {
          return loadData().then(function () {
            SVL = null;
            svBegin(res.id, ch0);
            go('/survey/' + encodeURIComponent(res.id) + '/run', true);
          });
        }).catch(function (er) { busy('#fsave', false); errToast(er); });
      };
      if (SVL) {
        confirmDlg('पहले वाला सर्वे चालू है', '"' + svName(App.X.sv[SVL.id]) + '" को समाप्त करके नया शुरू करें?', 'समाप्त करके आगे').then(function (ok) { if (ok) svFinish().then(go2); });
      } else go2();
    };
    paint();
  }, { form: true });

  /* ── चालू सर्वे (live) ── */
  route(/^\/survey\/([^/?]+)\/run$/, function (view, id) {
    var s = App.X && App.X.sv[id];
    if (!s) { topbar({ title: 'सर्वे', back: true, backTo: '/surveys' }); view.innerHTML = '<div class="page">' + emptyHtml('route', 'सर्वे नहीं मिला', '') + '</div>'; return; }
    if (!SVL || SVL.id !== id) {   // यह सर्वे चालू नहीं — विवरण पर जाओ
      go('/survey/' + encodeURIComponent(id), true); return;
    }
    if (!SVL.paused) svStartWatch();
    topbar({ title: svName(s), sub: (SV_PURP[S(s.Purpose)] || SV_PURP.road)[0], back: true, backTo: '/surveys' });
    view.innerHTML = '<div class="page flush nonav svrun">' +
      '<div class="chbox"><div class="lbl">वर्तमान चैनेज (किमी + मीटर)</div><div class="ch" id="sv-ch">' + esc(fmtCh(svCh())) + '</div>' +
      '<div class="meta"><span id="sv-gps" class="gpsq"></span><span id="sv-dist"></span><span>' + ic('clock', 'xs') + '<i id="sv-spd">—</i></span></div></div>' +
      '<div id="sv-map" class="svmap lmap"></div>' +
      '<div class="svbtns"><button class="btn" id="sv-cam">' + ic('camera', 's') + ' फोटो</button><button class="btn tonal" id="sv-add">' + ic('add', 's') + ' बिंदु दर्ज करें</button></div>' +
      '<div class="sec-title">एक टैप में दर्ज करें</div><div class="svq">' + SV_QUICK.map(function (k) { var t = svType(k); return '<button data-qt="' + k + '"><span>' + t[2] + '</span>' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div id="sv-open"></div><div id="sv-recent"></div>' +
      '</div><div class="savebar svctl"><button class="btn ghost" id="sv-pause"></button><button class="btn ghost" id="sv-fix">' + ic('edit', 's') + ' चैनेज सुधारें</button><button class="btn danger" id="sv-end">' + ic('stop', 's') + ' समाप्त</button></div>';
    var ctx = svCtx(s);
    function paintLists() {
      var pts = (App.X.ptsBySv[id] || []).slice().sort(function (a, b) { return num(b.Chainage_M) - num(a.Chainage_M); });
      var open = pts.filter(function (p) { return SVL && SVL.open && SVL.open[S(p.Point_ID)]; });
      $('#sv-open').innerHTML = open.length ? '<div class="sec-title">चालू खंड</div><div class="list">' + open.map(function (p) {
        var t = svType(S(p.Type));
        return '<div class="item svpt open"><div class="ptic">' + t[2] + '</div><div class="bd"><div class="t1">' + esc(t[1]) + (S(p.Detail) ? ' — ' + esc(p.Detail) : '') + '</div><div class="t2"><span>' + esc(fmtCh(p.Chainage_M)) + ' से चालू</span></div></div><button class="btn sm" data-close="' + esc(p.Point_ID) + '">यहाँ समाप्त</button></div>';
      }).join('') + '</div>' : '';
      $('#sv-recent').innerHTML = pts.length ? '<div class="sec-title">दर्ज बिंदु (' + pts.length + ')<button class="lnk" data-go="/survey/' + encodeURIComponent(id) + '">सभी देखें</button></div><div class="list">' + pts.slice(0, 6).map(svPtRow).join('') + '</div>' : '';
      $$('[data-close]', view).forEach(function (b) { b.onclick = function () {
        var pid = b.dataset.close, ch = Math.round(svCh());
        code('saveSurveyPoint', { Survey_ID: id, Point_ID: pid, Chainage_To_M: ch }).then(function () {
          delete SVL.open[pid]; svSaveLocal(true); return loadData();
        }).then(function () { toast('खंड ' + fmtCh(ch) + ' पर समाप्त', 'ok'); paintLists(); }).catch(errToast);
      }; });
      $$('[data-pt]', view).forEach(function (b) { b.onclick = function () { var p = pts.filter(function (x) { return S(x.Point_ID) === b.dataset.pt; })[0]; if (p) svPointSheet(s, p, paintLists); }; });
    }
    $('#sv-cam').onclick = function () { pickAndUpload(ctx, 'camera', svPreset(s)); };
    $('#sv-add').onclick = function () { svPointSheet(s, null, paintLists); };
    $$('[data-qt]', view).forEach(function (b) { b.onclick = function () { svPointSheet(s, null, paintLists, b.dataset.qt); }; });
    $('#sv-pause').onclick = svPauseToggle;
    $('#sv-fix').onclick = function () {
      sheet({ title: 'चैनेज सुधारें', sub: 'किमी पत्थर या ज्ञात स्थान पर सही चैनेज लिखें — आगे की गिनती इसी से होगी',
        body: fld('fx-ch', 'सही चैनेज', 'number', (svCh() / 1000).toFixed(3), { suf: 'km', step: 'any', mode: 'decimal' }) +
          '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' लागू करें</button></div>',
        mount: function (h) {
          $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
          $('[data-x=yes]', h.el).onclick = function () {
            var v = parseFloat($('#fx-ch', h.el).value);
            if (!isFinite(v) || v < 0) { toast('सही संख्या लिखें', 'err'); return; }
            if (SVL) { SVL.ch0 = Math.round(v * 1000) - SVL.dist; svSaveLocal(true); svFlush(); }
            h.dismiss().then(function () { toast('चैनेज ' + fmtCh(v * 1000) + ' किया गया', 'ok'); svPaint(); });
          };
        } });
    };
    $('#sv-end').onclick = function () {
      var cur = App.X.sv[id] || s;
      if (svIsAuto(cur)) {                 // बिना नाम शुरू किया था → अब पूछो; खाली छोड़ें तो तारीख-समय वाला नाम रहेगा
        sheet({ title: 'सर्वे समाप्त करें', sub: 'अंतिम चैनेज ' + fmtCh(svCh()) + ' · GPS बंद हो जाएगा',
          body: fld('sn-nm', 'इस सड़क / सर्वे का नाम', 'text', '', { ph: 'जैसे: ग्राम क से ग्राम ख तक मार्ग', hint: 'खाली छोड़ें तो नाम रहेगा: "' + S(cur.New_Road_Name) + '" — बाद में भी बदल सकते हैं' }) +
            '<div class="dlg-btns"><button class="btn ghost" data-x="no">सर्वे जारी रखें</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' समाप्त व सहेजें</button></div>',
          mount: function (h) {
            $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
            $('[data-x=yes]', h.el).onclick = function () {
              var n = $('#sn-nm', h.el).value.trim(); this.disabled = true;
              h.dismiss().then(function () { return svFinish(); }).then(function () { return n ? code('saveSurvey', { Survey_ID: id, New_Road_Name: n }).then(loadData) : null; })
                .then(function () { toast('सर्वे सहेजा गया' + (n ? ': ' + n : ''), 'ok'); go('/survey/' + encodeURIComponent(id), true); }).catch(errToast);
            };
          } });
        return;
      }
      confirmDlg('सर्वे समाप्त करें?', 'अंतिम चैनेज ' + fmtCh(svCh()) + ' दर्ज होगा और GPS बंद हो जाएगा। बाद में चाहें तो "आगे जारी रखें" कर सकते हैं।', 'समाप्त करें').then(function (ok) {
        if (!ok) return;
        svFinish().then(function () { toast('सर्वे सहेजा गया', 'ok'); go('/survey/' + encodeURIComponent(id), true); }).catch(errToast);
      });
    };
    paintLists();
    svMapMount($('#sv-map'), { live: true });
    svPaint();
    requestAnimationFrame(svPaint);
  }, { form: true });

  /* सर्वे की फोटो कहाँ जाएगी: परियोजना → परियोजना (Site Photographs); सड़क → सड़क; नई सड़क → सर्वे के नाम से */
  function svCtx(s) {
    var X = App.X, pu = S(s.Purpose);
    if (pu === 'project' && X.proj[S(s.Project_ID)]) { var p = X.proj[S(s.Project_ID)]; return { kind: 'project', id: S(p.Project_ID), name: pname(p), proj: p }; }
    if (pu !== 'new' && X.road[S(s.Road_ID)]) { var r = X.road[S(s.Road_ID)]; return { kind: 'road', id: S(r.Road_ID), name: S(r.Road_Name), road: r }; }
    return { kind: 'road', id: S(s.Survey_ID), name: svName(s) };
  }
  function svPreset(s) {
    var ch = SVL && SVL.id === S(s.Survey_ID) ? Math.round(svCh()) : num(s.End_Chainage_M);
    return { catNo: '7', sub: 'Survey', folder: 'Survey', svTag: { sv: S(s.Survey_ID), ch: ch }, live: true };
  }
  function svPtRow(p) {
    var t = svType(S(p.Type)), to = S(p.Chainage_To_M);
    var meta = [esc(fmtCh(p.Chainage_M)) + (to !== '' ? ' – ' + esc(fmtCh(to)) : (t[3] && SVL && SVL.open && SVL.open[S(p.Point_ID)] ? ' से चालू' : ''))];
    if (S(p.Side)) meta.push(esc(p.Side));
    if (S(p.Size)) meta.push(esc(p.Size));
    return '<button class="item svpt" data-pt="' + esc(p.Point_ID) + '"><div class="ptic">' + t[2] + '</div><div class="bd"><div class="t1">' + esc(t[1]) + (S(p.Detail) ? ' — ' + esc(p.Detail) : '') + '</div>' +
      '<div class="t2">' + meta.map(function (m, i) { return '<span' + (i ? ' class="meta-dot"' : '') + '>' + m + '</span>'; }).join('') + '</div>' + (S(p.Remarks) ? '<div class="t2"><span>' + esc(p.Remarks) + '</span></div>' : '') + '</div>' + ic('chev', 'chev s') + '</button>';
  }

  /* बिंदु दर्ज / बदलें */
  function svPointSheet(s, p, after, preType) {
    var id = S(s.Survey_ID), live = SVL && SVL.id === id;
    var type = p ? S(p.Type) : (preType || 'culvert');
    var side = p ? S(p.Side) : '';
    var ch = p ? num(p.Chainage_M) : (live ? Math.round(svCh()) : num(s.End_Chainage_M));
    var hasTo = p && S(p.Chainage_To_M) !== '';
    var openNow = p && live && SVL.open && SVL.open[S(p.Point_ID)];
    var body =
      '<div class="svtypes" id="pt-ty">' + SV_TYPES.map(function (t) { return '<button type="button" data-v="' + t[0] + '"><span>' + t[2] + '</span>' + esc(t[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="row2 mt12">' + fld('pt-ch', 'चैनेज', 'number', (ch / 1000).toFixed(3), { suf: 'km', step: 'any', mode: 'decimal' }) +
      '<div id="pt-tow">' + fld('pt-to', 'तक (खंड का अंत)', 'number', hasTo ? (num(p.Chainage_To_M) / 1000).toFixed(3) : '', { suf: 'km', step: 'any', mode: 'decimal', ph: live && !p ? 'आगे जाकर "यहाँ समाप्त"' : '' }) + '</div></div>' +
      fld('pt-de', 'विवरण / नाम', 'text', p ? S(p.Detail) : '', { ph: 'जैसे: ग्राम रामपुर, पुलिया क्षतिग्रस्त' }) +
      '<div class="field"><label>किस ओर</label><div class="chips" id="pt-sd" style="padding:0">' + SV_SIDES.map(function (x) { return '<button type="button" class="chip" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div></div>' +
      fld('pt-sz', 'आकार / माप', 'text', p ? S(p.Size) : '', { ph: '' }) +
      fld('pt-rm', 'टिप्पणी', 'text', p ? S(p.Remarks) : '') +
      '<div class="dlg-btns">' + (p ? '<button class="btn danger" data-x="del">' + ic('del', 's') + '</button>' : '<button class="btn ghost" data-x="no">रद्द</button>') +
      (!p ? '<button class="btn tonal" data-x="cam">' + ic('camera', 's') + ' + फोटो</button>' : '') +
      '<button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें</button></div>';
    sheet({
      title: p ? 'बिंदु बदलें' : 'बिंदु दर्ज करें', sub: svName(s), body: body,
      mount: function (h) {
        function paintT() {
          $$('#pt-ty button', h.el).forEach(function (b) { b.classList.toggle('on', b.dataset.v === type); });
          $$('#pt-sd .chip', h.el).forEach(function (b) { b.classList.toggle('on', b.dataset.v === side); });
          var t = svType(type);
          $('#pt-tow', h.el).hidden = !t[3];
          $('#pt-sz', h.el).placeholder = t[4] || 'जैसे: लंबाई, चौड़ाई, संख्या';
        }
        $$('#pt-ty button', h.el).forEach(function (b) { b.onclick = function () { type = b.dataset.v; paintT(); }; });
        $$('#pt-sd .chip', h.el).forEach(function (b) { b.onclick = function () { side = side === b.dataset.v ? '' : b.dataset.v; paintT(); }; });
        paintT();
        var on = $('#pt-ty button.on', h.el); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
        if ($('[data-x=no]', h.el)) $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
        if ($('[data-x=del]', h.el)) $('[data-x=del]', h.el).onclick = function () {
          h.dismiss().then(function () { return confirmDlg('बिंदु हटाएँ?', svType(type)[1] + ' — ' + fmtCh(ch), 'हटाएँ', true); }).then(function (ok) {
            if (!ok) return;
            code('deleteSurveyPoint', S(p.Point_ID)).then(function () { if (SVL && SVL.open) delete SVL.open[S(p.Point_ID)]; return loadData(); }).then(function () { toast('हटाया गया', 'ok'); if (after) after(); }).catch(errToast);
          });
        };
        function save(withPhoto) {
          var c = parseFloat($('#pt-ch', h.el).value);
          if (!isFinite(c) || c < 0) { toast('चैनेज सही लिखें', 'err'); return; }
          var t = svType(type), toV = $('#pt-to', h.el).value.trim();
          var f = SVW.fix;
          var data = { Survey_ID: id, Type: type, Chainage_M: Math.round(c * 1000), Chainage_To_M: t[3] && toV !== '' ? Math.round(parseFloat(toV) * 1000) : '',
            Detail: $('#pt-de', h.el).value.trim(), Side: side, Size: $('#pt-sz', h.el).value.trim(), Remarks: $('#pt-rm', h.el).value.trim() };
          if (p) data.Point_ID = S(p.Point_ID);
          else if (live && f && f.acc <= 60) { data.Lat = +f.lat.toFixed(6); data.Lng = +f.lng.toFixed(6); }
          var btn = $('[data-x=yes]', h.el); btn.disabled = true;
          code('saveSurveyPoint', data).then(function (res) {
            if (SVL && SVL.id === id) {
              SVL.open = SVL.open || {};
              if (t[3] && data.Chainage_To_M === '' && live && !p) SVL.open[res.id] = 1;   // खंड चालू — बाद में "यहाँ समाप्त"
              else if (data.Chainage_To_M !== '' || !t[3]) delete SVL.open[res.id];
              svSaveLocal(true);
              svFlush();
            }
            return loadData();
          }).then(function () {
            h.dismiss().then(function () {
              toast(t[1] + ' — ' + fmtCh(data.Chainage_M) + ' दर्ज', 'ok', 1800);
              if (after) after();
              if (withPhoto) { var pr = svPreset(s); pr.svTag.ch = data.Chainage_M; pr.live = false; pickAndUpload(svCtx(s), 'camera', pr); }
            });
          }).catch(function (e) { btn.disabled = false; errToast(e); });
        }
        $('[data-x=yes]', h.el).onclick = function () { save(false); };
        if ($('[data-x=cam]', h.el)) $('[data-x=cam]', h.el).onclick = function () { save(true); };
      }
    });
  }

  /* ── सर्वे विवरण ── */
  route(/^\/survey\/([^/?]+)$/, function (view, id) {
    var s = App.X && App.X.sv[id];
    if (!s) { topbar({ title: 'सर्वे', back: true, backTo: '/surveys' }); view.innerHTML = '<div class="page">' + emptyHtml('route', 'सर्वे नहीं मिला', 'यह हटाया जा चुका है या आपको दिखाई नहीं देता।') + '</div>'; return; }
    var X = App.X, pu = SV_PURP[S(s.Purpose)] || SV_PURP.road, live = SVL && SVL.id === id;
    var pts = (X.ptsBySv[id] || []).slice().sort(function (a, b) { return num(a.Chainage_M) - num(b.Chainage_M); });
    var photos = (X.docsBySv[id] || []).slice().sort(function (a, b) { return (num((parseTag(a) || {}).ch) - num((parseTag(b) || {}).ch)); });
    var tr = live ? SVL.track : svDecode(s.Track);
    var r = X.road[S(s.Road_ID)], p = X.proj[S(s.Project_ID)];
    var endCh = live ? svCh() : num(s.End_Chainage_M);
    topbar({ title: svName(s), sub: pu[0], back: true, backTo: '/surveys',
      actions: [{ icon: 'share', label: 'साझा करें', onClick: function () { svExport(s, pts); } }, { icon: 'edit', label: 'बदलें', onClick: function () { svEditSheet(s); } }] });
    var tab = App.ui.tabs['sv:' + id] || 'pts';
    view.innerHTML = '<div class="page flush nonav"><div class="dhead"><div class="id"><span class="badge ' + (pu[2] === 'amber' ? 'b-warn' : pu[2] === 'green' ? 'b-ok' : 'b-pri') + '">' + esc(pu[0]) + '</span>' +
      (live ? '<span class="badge b-warn">' + (SVL.paused ? 'रुका' : 'चालू') + '</span>' : S(s.Status) === 'Completed' ? '<span class="badge b-ok">पूर्ण</span>' : '<span class="badge b-info">अधूरा</span>') + '</div>' +
      '<h1>' + esc(svName(s)) + '</h1><div class="sub">' +
      (r ? '<a href="#/road/' + encodeURIComponent(S(r.Road_ID)) + '">' + ic('road', 'xs') + ' ' + esc(r.Road_Name) + '</a>' : '') +
      (p ? '<a href="#/project/' + encodeURIComponent(S(p.Project_ID)) + '">' + ic('proj', 'xs') + ' ' + esc(pname(p)) + '</a>' : '') +
      '<span>' + ic('clock', 'xs') + ' ' + esc(svWhen(s)) + '</span></div></div>' +
      (svIsAuto(s) ? '<button class="btn sm tonal" id="sv-name" style="margin:0 16px 12px">' + ic('edit', 's') + ' इस सर्वे का नाम लिखें</button>' : '') +
      '<div class="stats">' + stat(fmtCh(num(s.Start_Chainage_M)) + ' – ' + fmtCh(endCh), 'चैनेज') + stat(((endCh - num(s.Start_Chainage_M)) / 1000).toFixed(3) + ' km', 'लंबाई') + stat(pts.length, 'बिंदु') + stat(photos.length, 'फोटो') + '</div>' +
      '<div class="actions">' + (live ? '<button class="btn sm" id="sv-go">' + ic('route', 's') + ' चालू सर्वे खोलें</button>' : '<button class="btn sm" id="sv-cont">' + ic('play', 's') + ' आगे जारी रखें</button>') +
      '<button class="btn sm tonal" id="sv-padd">' + ic('add', 's') + ' बिंदु</button><button class="btn sm ghost" id="sv-pcam">' + ic('camera', 's') + ' फोटो</button></div>' +
      tabsHtml([['pts', 'बिंदु', pts.length], ['map', 'पथ'], ['photos', 'फोटो', photos.length], ['info', 'विवरण']], tab) +
      '<div class="tab-body" id="tb"></div></div>';
    if ($('#sv-name')) $('#sv-name').onclick = function () { svEditSheet(s); };
    var ctx = svCtx(s);
    function paintTab(t) {
      App.ui.tabs['sv:' + id] = t;
      var tb = $('#tb');
      if (t === 'pts') {
        tb.innerHTML = pts.length ? '<div class="svstrip">' + pts.map(function (q) {
          var ty = svType(S(q.Type)), to = S(q.Chainage_To_M);
          return '<button class="sp" data-pt="' + esc(q.Point_ID) + '"><div class="spch">' + esc(fmtCh(q.Chainage_M)) + (to !== '' ? '<small>तक ' + esc(fmtCh(to)) + '</small>' : '') + '</div><div class="spdot">' + ty[2] + '</div>' +
            '<div class="spbd"><div class="t1">' + esc(ty[1]) + (S(q.Detail) ? ' — ' + esc(q.Detail) : '') + '</div><div class="t2">' + [S(q.Side), S(q.Size), S(q.Remarks)].filter(Boolean).map(esc).join(' · ') + '</div></div></button>';
        }).join('') + '</div>' : emptyHtml('flag', 'अभी कोई बिंदु नहीं', 'पुल, पुलिया, आबादी, रेलवे क्रॉसिंग आदि चैनेज के साथ दर्ज करें।');
        $$('[data-pt]', tb).forEach(function (b) { b.onclick = function () { var q = pts.filter(function (x) { return S(x.Point_ID) === b.dataset.pt; })[0]; svPointSheet(s, q, function () { rerender(); }); }; });
      } else if (t === 'map') {
        tb.innerHTML = '<div class="svmap big lmap" id="sv-bmap"></div><div class="muted mt8" style="font-size:12.5px">' + tr.length + ' GPS बिंदु · हरा = शुरुआत · चिह्न = दर्ज बिंदु (टैप करें) · ऊपर से नक्शा / सैटेलाइट चुनें' + (tr.length ? '' : ' — इस सर्वे में GPS पथ नहीं') + '</div>';
        requestAnimationFrame(function () { var c = $('#sv-bmap'); if (c) { var mp = svMapMount(c, {}); if (mp) mp.update(tr, pts, live ? SVW.fix : null); } });
      } else if (t === 'photos') {
        galTab(tb, photos, ctx, 's:' + id, [s], true);
      } else {
        tb.innerHTML = kvHtml([['सर्वे ID', id], ['प्रकार', pu[0]], ['शीर्षक', svName(s), 1], ['सड़क', r ? r.Road_Name : (S(s.New_Road_Name) || ''), 1], ['परियोजना', p ? pname(p) : '', 1],
          ['शुरुआती चैनेज', fmtCh(num(s.Start_Chainage_M))], ['अंतिम चैनेज', fmtCh(endCh)], ['शुरू', S(s.Started_At).replace('T', ' ')], ['समाप्त', S(s.Ended_At).replace('T', ' ')],
          ['सर्वेकर्ता', s.Surveyed_By], ['GPS बिंदु', tr.length], ['टिप्पणी', s.Remarks, 1]]) +
          '<button class="btn danger block mt16" id="sv-del">' + ic('del', 's') + ' सर्वे हटाएँ</button>';
        $('#sv-del').onclick = function () {
          confirmDlg('सर्वे हटाएँ?', '"' + svName(s) + '" और इसके ' + pts.length + ' बिंदु हट जाएँगे। (फोटो सड़क/परियोजना में बनी रहेंगी)', 'हटाएँ', true).then(function (ok) {
            if (!ok) return;
            if (SVL && SVL.id === id) { svStopWatch(); SVL = null; lsSet('rms_sv_live', null); paintSvBar(); }
            code('deleteSurvey', id).then(function () { return loadData(); }).then(function () { toast('सर्वे हटाया गया', 'ok'); go('/surveys', true); }).catch(errToast);
          });
        };
      }
    }
    bindTabs(view, paintTab);
    paintTab(tab);
    if ($('#sv-go')) $('#sv-go').onclick = function () { go('/survey/' + encodeURIComponent(id) + '/run'); };
    if ($('#sv-cont')) $('#sv-cont').onclick = function () {
      var start = function () { svBegin(id); go('/survey/' + encodeURIComponent(id) + '/run'); };
      if (SVL) confirmDlg('दूसरा सर्वे चालू है', '"' + svName(App.X.sv[SVL.id]) + '" समाप्त करके यह जारी करें?', 'हाँ').then(function (ok) { if (ok) svFinish().then(start); });
      else confirmDlg('सर्वे आगे जारी रखें?', 'चैनेज ' + fmtCh(endCh) + ' से गिनती आगे बढ़ेगी। जहाँ पिछली बार रुके थे वहीं से चलना शुरू करें (या बाद में "चैनेज सुधारें")।', 'शुरू करें').then(function (ok) { if (ok) start(); });
    };
    $('#sv-padd').onclick = function () { svPointSheet(s, null, function () { rerender(); }); };
    $('#sv-pcam').onclick = function () { pickAndUpload(ctx, 'camera', svPreset(s)); };
  });

  function svEditSheet(s) {
    var id = S(s.Survey_ID), isNew = S(s.Purpose) === 'new';
    sheet({ title: 'नाम / विवरण बदलें', sub: id,
      body: (isNew ? fld('se-nn', 'सड़क / सर्वे का नाम', 'text', svIsAuto(s) ? '' : svName(s), { ph: svName(s) }) : fld('se-ti', 'सर्वे का नाम', 'text', S(s.Title), { ph: svName(s) })) +
        fld('se-st', 'शुरुआती चैनेज', 'number', (num(s.Start_Chainage_M) / 1000).toFixed(3), { suf: 'km', step: 'any', mode: 'decimal' }) +
        '<div class="field"><label for="se-rm">टिप्पणी</label><textarea id="se-rm" rows="2">' + esc(s.Remarks) + '</textarea></div>' +
        '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें</button></div>',
      mount: function (h) {
        $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
        $('[data-x=yes]', h.el).onclick = function () {
          var d = { Survey_ID: id, Remarks: $('#se-rm', h.el).value.trim() };
          if (isNew) { var nn = $('#se-nn', h.el).value.trim(); if (nn) { d.New_Road_Name = nn; d.Title = ''; } }      // खाली → पुराना नाम ही
          else d.Title = $('#se-ti', h.el).value.trim();
          var st = parseFloat($('#se-st', h.el).value);
          if (isFinite(st) && Math.round(st * 1000) !== num(s.Start_Chainage_M) && !(SVL && SVL.id === id)) {
            var shift = Math.round(st * 1000) - num(s.Start_Chainage_M);
            d.Start_Chainage_M = Math.round(st * 1000); d.End_Chainage_M = num(s.End_Chainage_M) + shift;
          }
          code('saveSurvey', d).then(function () { return loadData(); }).then(function () { h.dismiss().then(function () { toast('सहेजा गया', 'ok'); rerender(); }); }).catch(errToast);
        };
      } });
  }

  /* CSV (Excel में खुलता है) — WhatsApp/ईमेल से भेजें */
  function svExport(s, pts) {
    var q = function (v) { v = S(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [['चैनेज (किमी)', 'तक (किमी)', 'प्रकार', 'विवरण', 'किस ओर', 'आकार/माप', 'टिप्पणी', 'अक्षांश', 'देशांतर', 'समय']];
    pts.forEach(function (p) {
      rows.push([fmtCh(p.Chainage_M), S(p.Chainage_To_M) !== '' ? fmtCh(p.Chainage_To_M) : '', svType(S(p.Type))[1], p.Detail, p.Side, p.Size, p.Remarks, p.Lat, p.Lng, S(p.Time).replace('T', ' ')]);
    });
    var head = [['सर्वे', svName(s)], ['प्रकार', (SV_PURP[S(s.Purpose)] || SV_PURP.road)[0]], ['चैनेज', fmtCh(num(s.Start_Chainage_M)) + ' से ' + fmtCh(num(s.End_Chainage_M))], ['दिनांक', svWhen(s)], []];
    var csv = '﻿' + head.concat(rows).map(function (r) { return r.map(q).join(','); }).join('\r\n');
    var name = 'Survey_' + S(s.Survey_ID) + '.csv';
    saveOrShare(new Blob([csv], { type: 'text/csv' }), name).then(function () { if (!IS_NATIVE) toast('CSV डाउनलोड हुई', 'ok'); }).catch(errToast);
  }

  /* ऐप दोबारा खुला और सर्वे चालू था → GPS फिर शुरू (रुका हो तो नहीं) */
  function svResumeOnBoot() {
    if (!SVL) return;
    if (!App.X || !App.X.sv[SVL.id]) {
      // डेटा अभी नहीं/सर्वे हटा — local रहने दो, पर GPS नहीं
      paintSvBar(); return;
    }
    if (!SVL.paused) svStartWatch();
    paintSvBar();
  }

  /* ═══════════════════════════ ऐप अपडेट (APK) ═══════════════════════════
     वेबसाइट पर /app/apk.json में नए APK का versionCode रहता है (build/build-apk.js)।
     APK के अंदर CFG.apkCode है — सर्वर का बड़ा हो तो अपडेट सूचना। ब्राउज़र (PWA) में "Android ऐप डाउनलोड" दिखता है। */
  App.apk = null;
  var apkCheckedAt = 0;
  function apkSite() { return ((App.ST && App.ST.api) || DEFAULT_API || '').replace(/\/+$/, ''); }
  function checkApk(force) {
    var site = apkSite();
    if (!site || !navigator.onLine || (!force && Date.now() - apkCheckedAt < 6 * 3600 * 1000)) return;
    apkCheckedAt = Date.now();
    fetch(site + '/app/apk.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.file || !j.versionCode) return;
      var upd = IS_NATIVE && CFG.apkCode && j.versionCode > CFG.apkCode;
      var was = App.apk && App.apk.update;
      App.apk = { info: j, update: !!upd, url: site + '/app/' + j.file + '?v=' + j.versionCode };
      if (upd && !was) { toast('ऐप का नया संस्करण v' + j.versionName + ' उपलब्ध है'); if (/^\/(home|more)$/.test(curPath())) rerender(); }
      else if (!IS_NATIVE && /^\/more$/.test(curPath())) rerender();
    }).catch(function () { apkCheckedAt = 0; });
  }
  function apkItem() {
    var a = App.apk;
    if (IS_NATIVE) {
      var cur = '<div class="t2"><span>संस्करण ' + esc(CFG.apkName || VER) + '</span>' + (a && a.update ? '<span class="meta-dot" style="color:var(--pri);font-weight:700">नया v' + esc(a.info.versionName) + ' उपलब्ध</span>' : '') + '</div>';
      return '<button class="item" ' + (a && a.update ? 'data-apk="1"' : 'id="m-apkchk"') + '><div class="av ' + (a && a.update ? 'amber' : '') + '">' + ic('info', 's') + '</div><div class="bd"><div class="t1">' + (a && a.update ? 'ऐप अपडेट करें' : 'ऐप अपडेट जाँचें') + '</div>' + cur + '</div>' + ic('chev', 'chev s') + '</button>';
    }
    if (!a) return '';
    return '<button class="item" data-apk="1"><div class="av green">' + ic('info', 's') + '</div><div class="bd"><div class="t1">Android ऐप डाउनलोड करें</div><div class="t2"><span>v' + esc(a.info.versionName) + ' · ' + (a.info.size / 1048576).toFixed(1) + ' MB</span></div></div>' + ic('open', 'chev s') + '</button>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-apk]');
    if (b && App.apk) { e.preventDefault(); openLink(App.apk.url); toast('डाउनलोड पूरा होने पर फ़ाइल खोलकर इंस्टॉल करें'); return; }
    if (e.target.closest && e.target.closest('#m-apkchk')) { toast('जाँच रहे हैं…'); apkCheckedAt = 0; checkApk(true); setTimeout(function () { if (!(App.apk && App.apk.update)) toast('आपके पास नया संस्करण ही है'); }, 2500); }
  });

  /* ═══════════════════════════ MORE ═══════════════════════════ */
  route(/^\/more$/, function (view) {
    topbar({ title: 'अधिक' });
    var st = App.ST, n = (st.pending || 0) + (st.pendingFiles || 0);
    var site = (st.api || DEFAULT_API || '').replace(/\/+$/, '');
    view.innerHTML = '<div class="page">' +
      '<div class="card pad row mt8"><div class="av" style="width:52px;height:52px;border-radius:16px;background:var(--pri-c);color:var(--on-pri-c);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px">' + esc((st.name || st.user || '?').slice(0, 1).toUpperCase()) + '</div>' +
      '<div class="grow"><div style="font-weight:750;font-size:17px">' + esc(st.name || st.user) + '</div><div class="muted" style="font-size:13px">' + esc(st.user) + ' · ' + (st.role === 'admin' ? 'Admin' : 'User') + '</div></div></div>' +
      '<div class="sec-title">मेरा कार्यालय</div><div class="list">' +
      (function () { var tk = (App.D && App.D.tasks) || [], o = tk.filter(tkOpen), top = o.filter(function (t) { return S(t.Priority) === '1'; }).length;
        return '<button class="item" data-go="/tasks"><div class="av ' + (top ? 'red' : o.length ? 'amber' : '') + '">' + ic('flag', 's') + '</div><div class="bd"><div class="t1">आदेश / कार्य</div><div class="t2"><span>' + (o.length ? o.length + ' खुले कार्य' + (top ? ' · ' + top + ' अति आवश्यक' : '') : 'कोई खुला कार्य नहीं') + '</span><span class="meta-dot">' + tk.filter(function (t) { return !tkIsTask(t); }).length + ' परिपत्र</span></div></div>' + ic('chev', 'chev s') + '</button>'; })() +
      '<button class="item" data-go="/personal"><div class="av green">' + ic('folder', 's') + '</div><div class="bd"><div class="t1">व्यक्तिगत दस्तावेज़</div><div class="t2"><span>' + ((App.D && App.D.personal) || []).length + ' दस्तावेज़ · केवल आप देख सकते हैं</span></div></div>' + ic('chev', 'chev s') + '</button></div>' +
      '<div class="sec-title">सिंक</div><div class="list">' +
      '<button class="item" data-go="/sync"><div class="av ' + (n ? 'amber' : 'green') + '">' + ic('sync', 's') + '</div><div class="bd"><div class="t1">सिंक केंद्र</div><div class="t2"><span>' + (n ? n + ' बदलाव बाकी' : 'सब सिंक है') + '</span><span class="meta-dot">आख़िरी: ' + ago(st.lastSync) + '</span></div></div>' + ic('chev', 'chev s') + '</button></div>' +
      '<div class="sec-title">फोटो सेटिंग</div><div class="card pad">' +
      '<div class="muted" style="font-size:13px;margin-bottom:10px">फोटो पर कुछ नहीं छपता — तारीख-समय व GPS टैग के रूप में सहेजे जाते हैं। ज़रूरत पर फोटो खोलकर ' + ic('download', 'xs') + ' "मुहर के साथ डाउनलोड" करें।</div>' +
      '<div class="field"><label>फोटो गुणवत्ता</label><div class="chips" id="m-q" style="padding:0;flex-wrap:wrap">' + [['orig', 'मूल — कैमरे जैसी'], ['high', 'उच्च'], ['normal', 'सामान्य (तेज़ अपलोड)']].map(function (o) { return '<button class="chip ' + (App.prefs.quality === o[0] ? 'on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div><div class="muted" style="font-size:12px;margin-top:6px">मूल: 12 MP (3000×4000) JPG, लगभग 2.5–3 MB प्रति फोटो · सामान्य: लगभग 0.5 MB</div></div></div>' +
      '<div class="sec-title">अन्य</div><div class="list">' +
      (site ? '<button class="item" id="m-web"><div class="av">' + ic('globe', 's') + '</div><div class="bd"><div class="t1">वेबसाइट खोलें</div><div class="t2"><span>' + esc(site.replace(/^https?:\/\//, '')) + '</span></div></div>' + ic('open', 'chev s') + '</button>' : '') +
      apkItem() +
      '<button class="item" id="m-out"><div class="av grey">' + ic('logout', 's') + '</div><div class="bd"><div class="t1">लॉगआउट</div><div class="t2"><span>इस फ़ोन से खाता हटाएँ</span></div></div></button>' +
      '</div><div class="muted" style="text-align:center;font-size:12.5px;margin-top:28px">सड़क प्रबंधन · संस्करण ' + esc(VER) + '<br>बिना internet भी काम करता है — डेटा अपने-आप सिंक होता है</div></div>';
    $$('#m-q .chip', view).forEach(function (c) { c.onclick = function () { $$('#m-q .chip', view).forEach(function (x) { x.classList.toggle('on', x === c); }); App.prefs.quality = c.dataset.v; savePrefs(); }; });
    if ($('#m-web')) $('#m-web').onclick = function () { openLink(site); };
    $('#m-out').onclick = function () {
      var warn = n ? n + ' बदलाव अभी सर्वर पर नहीं गए हैं — लॉगआउट करने पर वे हमेशा के लिए खो जाएँगे!' : 'आप इस फ़ोन से लॉगआउट हो जाएँगे।';
      confirmDlg('लॉगआउट करें?', warn, n ? 'फिर भी लॉगआउट' : 'लॉगआउट', true).then(function (ok) {
        if (!ok) return;
        svStopWatch(); SVL = null; lsSet('rms_sv_live', null); paintSvBar();
        Engine.call('logout', { force: true }).then(function () { return Engine.call('status'); }).then(function (s) { App.ST = s; App.D = null; renderLogin(); });
      });
    };
  }, { tab: 'more' });

  /* ═══════════════ सड़क से जुड़े दूसरे विभागों के अधिकारी / कर्मचारी (नंबर, पता) — वेबसाइट के "अन्य विभाग" वाला ही डेटा ═══════════════ */
  function ofcData() { return (App.D && App.D.ofc) || { departments: [], officers: [], roadLinks: [] }; }
  function ofcDept(id) { var d = (ofcData().departments || []).filter(function (x) { return S(x.Dept_ID) === S(id); })[0]; return d ? S(d.Dept_Name) : ''; }
  function ofcById(id) { return (ofcData().officers || []).filter(function (o) { return S(o.Officer_ID) === S(id); })[0] || null; }
  /* सड़क के अधिकारी: सीधे जुड़े + उनके वरिष्ठ (Senior_Officer_ID की कड़ी) */
  function roadOfficers(rid) {
    var out = [], seen = {};
    (ofcData().roadLinks || []).filter(function (l) { return S(l.Road_ID) === S(rid); }).forEach(function (l) {
      var o = ofcById(l.Officer_ID); if (!o || seen[o.Officer_ID]) return;
      seen[o.Officer_ID] = 1; out.push({ o: o, direct: true });
      var cur = o, guard = 0;
      while (S(cur.Senior_Officer_ID) && guard++ < 8) {
        var s = ofcById(cur.Senior_Officer_ID); if (!s || seen[s.Officer_ID]) break;
        seen[s.Officer_ID] = 1; out.push({ o: s, direct: false }); cur = s;
      }
    });
    return out;
  }
  function telHref(p) { return 'tel:' + S(p).replace(/[^\d+]/g, ''); }
  function ofcCard(x) {
    var o = x.o, dept = ofcDept(o.Dept_ID);
    return '<div class="ofc' + (x.direct ? '' : ' senior') + '" data-ofc="' + esc(o.Officer_ID) + '">' +
      '<div class="ofc-h"><div class="av ' + (x.direct ? '' : 'grey') + '">' + ic('person', 's') + '</div><div class="grow"><div class="t1">' + esc(o.Officer_Name || '—') + '</div>' +
      '<div class="t2">' + [S(o.Designation), dept, S(o.Khand_Zone)].filter(Boolean).map(esc).join(' · ') + (x.direct ? '' : ' <span class="badge b-mute">वरिष्ठ</span>') + '</div></div>' +
      '<button class="icon-btn" data-om="' + esc(o.Officer_ID) + '" aria-label="बदलें">' + ic('edit', 's') + '</button></div>' +
      (S(o.Address) ? '<div class="ofc-l">' + ic('pin', 'xs') + esc(o.Address) + '</div>' : '') +
      (S(o.Email) ? '<div class="ofc-l">' + ic('mail', 'xs') + esc(o.Email) + '</div>' : '') +
      ((S(o.Phone) || S(o.Phone2)) ? '<div class="ofc-b">' + [S(o.Phone), S(o.Phone2)].filter(Boolean).map(function (p) { return '<a class="btn sm" href="' + esc(telHref(p)) + '">' + ic('phone', 's') + ' ' + esc(p) + '</a>'; }).join('') + '</div>' : '<div class="ofc-l muted">नंबर दर्ज नहीं</div>') +
      '</div>';
  }
  function ofcTab(tb, rid, rerun) {
    var list = roadOfficers(rid);
    tb.innerHTML = (list.length ? list.map(ofcCard).join('') : emptyHtml('person', 'कोई अधिकारी / कर्मचारी नहीं जुड़ा', 'बिजली, वन, सिंचाई, PMGSY, नगर पालिका आदि विभागों के संपर्क — नाम, नंबर व पता यहाँ रखें।')) +
      '<button class="btn block tonal mt16" id="ofc-add">' + ic('add', 's') + ' अधिकारी / कर्मचारी जोड़ें</button>';
    $('#ofc-add', tb).onclick = function () { ofcAddSheet(rid, rerun); };
    $$('[data-om]', tb).forEach(function (b) { b.onclick = function () {
      var o = ofcById(b.dataset.om); if (!o) return;
      var direct = (ofcData().roadLinks || []).some(function (l) { return S(l.Road_ID) === S(rid) && S(l.Officer_ID) === S(o.Officer_ID); });
      actionSheet(S(o.Officer_Name), [{ icon: 'edit', label: 'नंबर / पता बदलें', key: 'edit' }].concat(direct ? [{ icon: 'del', label: 'इस सड़क से हटाएँ', tone: 'r', key: 'unlink' }] : [])).then(function (c) {
        if (!c) return;
        if (c.key === 'edit') ofcEditSheet(o, null, rerun);
        else confirmDlg('इस सड़क से हटाएँ?', '"' + S(o.Officer_Name) + '" का संपर्क सुरक्षित रहेगा, सिर्फ़ इस सड़क से जुड़ाव हटेगा।', 'हटाएँ', true).then(function (ok) {
          if (ok) code('ofcUnlinkRoadOfficer', S(rid), S(o.Officer_ID)).then(function () { return loadData(); }).then(function () { toast('हटाया गया', 'ok'); rerun(); }).catch(errToast);
        });
      });
    }; });
  }
  /* पहले से दर्ज संपर्क चुनें, या नया जोड़ें */
  function ofcAddSheet(rid, rerun) {
    var linked = {}; (ofcData().roadLinks || []).forEach(function (l) { if (S(l.Road_ID) === S(rid)) linked[S(l.Officer_ID)] = 1; });
    var all = (ofcData().officers || []).filter(function (o) { return !linked[S(o.Officer_ID)]; });
    var items = [{ icon: 'add', label: 'नया संपर्क जोड़ें', sub: 'नाम, विभाग, नंबर, पता', key: '__new', tone: 'g' }].concat(all.slice(0, 120).map(function (o) {
      return { icon: 'person', label: S(o.Officer_Name), sub: [S(o.Designation), ofcDept(o.Dept_ID), S(o.Phone)].filter(Boolean).join(' · '), key: S(o.Officer_ID) };
    }));
    actionSheet('किसे जोड़ना है?', items).then(function (c) {
      if (!c) return;
      if (c.key === '__new') { ofcEditSheet(null, rid, rerun); return; }
      code('ofcLinkRoadOfficer', S(rid), c.key).then(function () { return loadData(); }).then(function () { toast('सड़क से जोड़ा गया', 'ok'); rerun(); }).catch(errToast);
    });
  }
  /* नया संपर्क (rid हो तो सड़क से भी जोड़ो) या पुराना बदलो */
  function ofcEditSheet(o, rid, rerun) {
    var depts = (ofcData().departments || []).map(function (d) { return S(d.Dept_Name); }).filter(Boolean);
    sheet({ title: o ? 'संपर्क बदलें' : 'नया अधिकारी / कर्मचारी', sub: o ? S(o.Officer_Name) : 'दूसरे विभाग का संपर्क',
      body: fld('of-nm', 'नाम', 'text', o ? S(o.Officer_Name) : '', { req: 1, ph: 'जैसे: श्री राम कुमार' }) +
        fld('of-dg', 'पद', 'text', o ? S(o.Designation) : '', { ph: 'जैसे: अवर अभियंता / लाइनमैन' }) +
        fld('of-dp', 'विभाग', 'text', o ? ofcDept(o.Dept_ID) : '', { ph: 'जैसे: विद्युत विभाग', list: 'of-dl', ro: !!o }) +
        '<datalist id="of-dl">' + depts.map(function (d) { return '<option value="' + esc(d) + '">'; }).join('') + '</datalist>' +
        fld('of-ph', 'मोबाइल नंबर', 'tel', o ? S(o.Phone) : '', { mode: 'tel', ph: '98XXXXXXXX' }) +
        fld('of-p2', 'दूसरा नंबर (वैकल्पिक)', 'tel', o ? S(o.Phone2) : '', { mode: 'tel' }) +
        fld('of-zn', 'खंड / क्षेत्र', 'text', o ? S(o.Khand_Zone) : '', { ph: 'जैसे: विद्युत वितरण खंड-2, जालौन' }) +
        '<div class="field"><label for="of-ad">पता</label><textarea id="of-ad" rows="2">' + esc(o ? S(o.Address) : '') + '</textarea></div>' +
        '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें</button></div>',
      mount: function (h) {
        $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
        $('[data-x=yes]', h.el).onclick = function () {
          var v = function (id) { return $('#' + id, h.el).value.trim(); };
          if (!v('of-nm')) { fieldErr('of-nm', 'नाम लिखें'); return; }
          var btn = this; btn.disabled = true;
          var p;
          if (o) {
            var rec = {}; Object.keys(o).forEach(function (k) { rec[k] = o[k]; });
            rec.Officer_Name = v('of-nm'); rec.Designation = v('of-dg'); rec.Phone = v('of-ph'); rec.Phone2 = v('of-p2'); rec.Khand_Zone = v('of-zn'); rec.Address = v('of-ad');
            p = code('ofcSaveRecord', 'OFC_Officers', rec);
          } else {
            p = code('addOfficerOFC', { Name: v('of-nm'), Designation: v('of-dg'), Department: v('of-dp'), Phone: v('of-ph'), Zone: v('of-zn'), Office_Address: v('of-ad') }).then(function (r) {
              var id = r && r.officer && r.officer.Officer_ID;
              if (!id) throw new Error('सहेजा नहीं जा सका');
              var q = v('of-p2') ? code('ofcSaveRecord', 'OFC_Officers', Object.assign({}, { Officer_ID: id, Dept_ID: r.officer.Dept_ID, Officer_Name: r.officer.Name, Designation: r.officer.Designation, Level_Rank: r.officer.Level_Rank, Senior_Officer_ID: '', Khand_Zone: r.officer.Zone, Address: r.officer.Office_Address, Phone: r.officer.Phone, Phone2: v('of-p2'), Email: '', Notes: '' })) : Promise.resolve();
              return q.then(function () { return rid ? code('ofcLinkRoadOfficer', S(rid), id) : null; });
            });
          }
          p.then(function () { return loadData(); }).then(function () { h.dismiss(); toast(o ? 'संपर्क अपडेट हुआ' : 'संपर्क जोड़ा गया', 'ok'); rerun(); })
            .catch(function (e) { btn.disabled = false; errToast(e); });
        };
      } });
  }

  /* ═══════════════ परियोजना वित्त: आवंटन + भुगतान (भुगतान प्रबंधन से) ═══════════════ */
  function payAmt(p) { return num(p.TotalAmount) || num(p.AmtF); }
  function payDate(p) { return S(p.PaidDate) || S(p.PDate); }
  function paintFin(tb, p, pid, fin, bills) {
    var cache = lsGet('rms_pay_' + pid, null), pays = (cache && cache.payments) || [];
    var allot = fin.filter(function (f) { return isIncome(f.Type); }), exp = fin.filter(function (f) { return !isIncome(f.Type); });
    var aSum = allot.reduce(function (a, f) { return a + num(f.Amount); }, 0), eSum = exp.reduce(function (a, f) { return a + num(f.Amount); }, 0);
    var paySum = pays.reduce(function (a, x) { return a + payAmt(x); }, 0), spent = paySum + eSum;
    var srt = pays.slice().sort(function (a, b) { return (num(a.BillNo) - num(b.BillNo)) || toISO(payDate(a)).localeCompare(toISO(payDate(b))); });
    var h = '<div class="stats" style="margin:0">' + stat(fmtAmt(aSum), 'प्राप्त आवंटन') + stat(fmtAmt(spent), 'खर्च (भुगतान)') +
      '<div class="stat"><div class="v money ' + (aSum - spent < 0 ? 'neg' : 'pos') + '">' + esc(aSum - spent < 0 ? '−' + fmtAmt(spent - aSum) : fmtAmt(aSum - spent)) + '</div><div class="l">हमारे पास शेष</div></div></div>';
    if (aSum && spent) { var pc = Math.min(100, Math.round(spent / aSum * 100)); h += '<div class="finbar"><i style="width:' + pc + '%"></i></div><div class="muted" style="font-size:12px;margin-top:4px">आवंटन का ' + pc + '% खर्च</div>'; }
    // भुगतान
    h += '<div class="sec-title">भुगतान <span class="muted" id="pay-st">' + (cache ? srt.length + ' भुगतान · ' + fmtAmt(paySum) : '') + '</span></div>';
    h += '<div id="pay-list">' + (srt.length ? '<div class="ledger card">' + srt.map(function (x) {
      return '<div class="lg"><div><div style="font-weight:700">भुगतान #' + esc(S(x.BillNo) || '—') + (S(x.BillType) ? ' <span class="badge b-mute">' + esc(x.BillType) + '</span>' : '') + '</div>' +
        '<div class="muted" style="font-size:12.5px">' + esc(fmtDate(payDate(x)) || '—') + (S(x.Remarks) ? ' · ' + esc(x.Remarks) : '') + '</div></div><div class="a out">' + esc(fmtAmt(payAmt(x))) + '</div></div>';
    }).join('') + '<div class="lg tot"><div><b>कुल भुगतान</b></div><div class="a out"><b>' + esc(fmtAmt(paySum)) + '</b></div></div></div>'
      : '<div class="muted" style="padding:8px 4px">' + (cache ? (cache.found === false ? 'इस परियोजना का भुगतान प्रबंधन में रिकॉर्ड नहीं मिला' : 'अभी कोई भुगतान दर्ज नहीं') : 'भुगतान लाए जा रहे हैं…') + '</div>') + '</div>';
    if (cache && cache.at) h += '<div class="muted" style="font-size:11.5px;margin-top:4px">भुगतान प्रबंधन से · ' + esc(ago(cache.at)) + ' अपडेट</div>';
    // आवंटन
    h += '<div class="sec-title">आवंटन (Allotment) प्राप्ति</div>' + (allot.length ? '<div class="ledger card">' + allot.map(function (f) {
      return '<div class="lg"><div><div style="font-weight:600">' + esc(S(f.Remark) || 'आवंटन') + '</div><div class="muted" style="font-size:12.5px">' + esc(fmtDate(f.Date)) + '</div></div><div class="a in">+' + esc(fmtAmt(f.Amount)) + '</div></div>';
    }).join('') + '</div>' : '<div class="muted" style="padding:8px 4px">अभी कोई आवंटन दर्ज नहीं</div>') +
      '<button class="btn block tonal mt12" id="add-allot">' + ic('add', 's') + ' आवंटन प्राप्ति दर्ज करें</button>';
    if (exp.length) h += '<div class="sec-title">अन्य व्यय</div><div class="ledger card">' + exp.map(function (f) {
      return '<div class="lg"><div><div style="font-weight:600">' + esc(S(f.Remark) || S(f.Type) || 'व्यय') + '</div><div class="muted" style="font-size:12.5px">' + esc(fmtDate(f.Date)) + '</div></div><div class="a out">−' + esc(fmtAmt(f.Amount)) + '</div></div>';
    }).join('') + '</div>';
    if (bills.length) h += '<div class="sec-title">बिल (पुराना रिकॉर्ड)</div><div class="list">' + bills.map(function (b) {
      return '<div class="item" style="cursor:default"><div class="av amber">' + ic('rupee', 's') + '</div><div class="bd"><div class="t1">' + esc(b.Payment_Cat || 'बिल') + ' ' + esc(b.Bill_Number || '') + '</div><div class="t2"><span>' + esc(fmtDate(b.Bill_Date)) + '</span></div></div><div class="tr"><b class="money">' + esc(fmtAmt(b.Total_With_GST || b.Bill_Amount)) + '</b></div></div>';
    }).join('') + '</div>';
    tb.innerHTML = h;
    $('#add-allot', tb).onclick = function () { allotSheet(pid, function () { paintFin(tb, App.X.proj[pid] || p, pid, App.X.finByProj[pid] || [], App.X.billByProj[pid] || []); }); };
    // ताज़ा भुगतान (internet हो तो) — 2 मिनट में एक बार
    if (navigator.onLine !== false && (!cache || Date.now() - (cache.at || 0) > 120000) && !paintFin.busy) {
      paintFin.busy = true;
      Engine.call('payments', { name: pname(p) }).then(function (r) {
        lsSet('rms_pay_' + pid, { found: r.found, payments: r.payments || [], at: Date.now() });
        if (document.body.contains(tb) && App.ui.tabs['proj:' + pid] === 'fin') paintFin(tb, p, pid, App.X.finByProj[pid] || fin, bills);
      }).catch(function () {
        var s2 = $('#pay-list', tb); if (s2 && !cache) s2.innerHTML = '<div class="muted" style="padding:8px 4px">भुगतान देखने के लिए internet चाहिए</div>';
      }).then(function () { paintFin.busy = false; });
    }
  }
  function allotSheet(pid, done) {
    sheet({ title: 'आवंटन प्राप्ति दर्ज करें', sub: pname(App.X.proj[pid] || {}),
      body: fld('al-amt', 'राशि', 'number', '', { suf: 'लाख ₹', step: 'any', mode: 'decimal', req: 1, ph: 'जैसे: 25.50' }) +
        fld('al-dt', 'प्राप्ति दिनांक', 'date', toISO(new Date().toISOString()), { req: 1 }) +
        '<div class="field"><label for="al-rm">विवरण</label><textarea id="al-rm" rows="2" placeholder="जैसे: शासनादेश सं. 1234/23-2026 दि. 10/12/2026 द्वारा प्रथम किश्त"></textarea></div>' +
        '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें</button></div>',
      mount: function (h) {
        $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
        $('[data-x=yes]', h.el).onclick = function () {
          var l = parseFloat($('#al-amt', h.el).value), d = $('#al-dt', h.el).value;
          if (!(l > 0)) { toast('राशि लिखें (लाख में)', 'err'); return; }
          if (!d) { toast('दिनांक चुनें', 'err'); return; }
          this.disabled = true;
          code('addAllotment', { pid: pid, amount: Math.round(l * 1e5), date: d, remark: $('#al-rm', h.el).value.trim() })
            .then(function () { return loadData(); })
            .then(function () { h.dismiss(); toast('आवंटन दर्ज हुआ', 'ok'); if (done) done(); })
            .catch(function (e) { errToast(e); });
        };
      } });
  }

  /* ═══════════════ व्यक्तिगत दस्तावेज़ (सिर्फ़ अपने — Owner) ═══════════════ */
  function openAnyLink(l, name) {
    openFile(l, name);
  }
  route(/^\/personal$/, function (view) {
    topbar({ title: 'व्यक्तिगत दस्तावेज़', back: true, backTo: '/more' });
    if (!App.D || !App.ST.hasData) return noData(view);
    var list = (App.D.personal || []).slice().sort(function (a, b) { return toISO(S(b.Upload_Date)).localeCompare(toISO(S(a.Upload_Date))); });
    view.innerHTML = '<div class="page">' +
      '<div class="banner info mt8">' + ic('info', 's') + '<div>अपने निजी कागज़ — नियुक्ति / पदोन्नति / स्थानांतरण आदेश, वेतन, प्रशिक्षण, पहचान-पत्र आदि। <b>केवल आप देख सकते हैं।</b></div></div>' +
      (list.length ? '<div class="list mt12">' + list.map(function (d) {
        var k = fileKind(d.File_Name), l = S(d.Drive_Link);
        return '<button class="file" data-pd="' + esc(d.Doc_ID) + '"><span class="f-ic ' + k[0] + '">' + k[1] + '</span><span class="grow"><div class="fn">' + esc(d.Subject || d.File_Name || 'दस्तावेज़') + '</div>' +
          '<div class="fm">' + (S(d.Issue_Date) ? '<span class="ftype">जारी ' + esc(fmtDate(d.Issue_Date)) + '</span>' : '') + '<span>' + esc(d.File_Name || '') + '</span>' + (pendingLink(l) ? '<span class="badge b-warn">सिंक बाकी</span>' : '') + '</div></span>' + ic('chev', 'chev s') + '</button>';
      }).join('') + '</div>' : emptyHtml('folder', 'अभी कोई व्यक्तिगत दस्तावेज़ नहीं', 'नीचे बटन से PDF या फोटो जोड़ें।')) +
      '<button class="btn block mt16" id="pd-add">' + ic('upload', 's') + ' व्यक्तिगत दस्तावेज़ जोड़ें</button></div>';
    $$('[data-pd]', view).forEach(function (b) { b.onclick = function () {
      var d = list.filter(function (x) { return S(x.Doc_ID) === b.dataset.pd; })[0]; if (!d) return;
      actionSheet(S(d.Subject) || S(d.File_Name), [{ icon: 'open', label: 'खोलें', sub: 'ऐप में ही देखें', key: 'open' }, { icon: 'download', label: 'डाउनलोड करें', key: 'dl', tone: 'g' }, { icon: 'del', label: 'हटाएँ', tone: 'r', key: 'del' }]).then(function (c) {
        if (!c) return;
        if (c.key === 'open') openAnyLink(d.Drive_Link, d.File_Name);
        else if (c.key === 'dl') downloadFile(d.Drive_Link, d.File_Name);
        else confirmDlg('दस्तावेज़ हटाएँ?', '"' + (S(d.Subject) || S(d.File_Name)) + '" हमेशा के लिए हट जाएगा।', 'हटाएँ', true).then(function (ok) {
          if (ok) code('deletePersonalDoc', S(d.Doc_ID)).then(afterSave('हटाया गया')).catch(errToast);
        });
      });
    }; });
    $('#pd-add', view).onclick = function () {
      actionSheet('क्या जोड़ना है?', [{ icon: 'file', label: 'फ़ाइल / PDF चुनें', sub: 'PDF, फोटो, Word आदि', key: 'doc' }, { icon: 'camera', label: 'कैमरा से फोटो', sub: 'कागज़ की फोटो खींचें', key: 'camera', tone: 'g' }]).then(function (c) {
        if (!c) return;
        pickFiles(c.key).then(function (files) { if (files.length) personalSheet(files); });
      });
    };
  });
  function personalSheet(files) {
    sheet({ title: files.length + ' व्यक्तिगत दस्तावेज़', sub: files.map(function (f) { return f.name; }).join(', ').slice(0, 80),
      body: fld('pd-sub', 'विषय / विवरण', 'text', '', { req: 1, ph: 'जैसे: पदोन्नति आदेश — सहायक अभियंता' }) +
        fld('pd-dt', 'जारी तिथि (वैकल्पिक)', 'date', '') +
        '<div id="pd-prog" class="mt12" hidden><div class="muted" id="pd-pt" style="font-size:13px"></div></div>' +
        '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें</button></div>',
      mount: function (h) {
        $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
        $('[data-x=yes]', h.el).onclick = function () {
          var sub = $('#pd-sub', h.el).value.trim(), dt = $('#pd-dt', h.el).value;
          if (!sub) { fieldErr('pd-sub', 'विषय / विवरण लिखें'); return; }
          var btn = this; btn.disabled = true; $('#pd-prog', h.el).hidden = false;
          var chain = Promise.resolve();
          files.forEach(function (f, i) {
            chain = chain.then(function () {
              $('#pd-pt', h.el).textContent = 'सहेजा जा रहा है ' + (i + 1) + '/' + files.length + ' — ' + f.name;
              var isI = /^image\//.test(f.type) && !/gif|svg/.test(f.type);
              return (isI ? processImage(f, null, 'high') : Promise.resolve(f)).then(function (b) { return blobToBuf(b); }).then(function (buf) {
                var name = isI ? f.name.replace(/\.[^.]+$/, '') + '.jpg' : f.name;
                return Engine.call('upload', { fn: 'uploadPersonalDoc', buf: buf, meta: { subject: files.length > 1 ? sub + ' (' + (i + 1) + ')' : sub, issueDate: dt ? toDMY(dt) : '', fileName: name, mimeType: isI ? 'image/jpeg' : (f.type || 'application/octet-stream') } });
              });
            });
          });
          chain.then(function () { return loadData(); }).then(function () { h.dismiss(); toast('व्यक्तिगत दस्तावेज़ सहेजा गया', 'ok'); rerender(); })
            .catch(function (e) { btn.disabled = false; errToast(e); });
        };
      } });
  }

  /* ═══════════════ आदेश / कार्य (Office Orders · Circulars · Tasks) ═══════════════ */
  var TK_PRI = { '1': ['अति आवश्यक', 'red'], '2': ['आवश्यक', 'amber'], '3': ['सामान्य', ''], '4': ['कम', 'grey'] };
  function tkIsTask(t) { return S(t.Kind) !== 'circular'; }
  function tkOpen(t) { return tkIsTask(t) && S(t.Status) !== 'Done'; }
  function tkToday() { return toISO(new Date().toISOString()); }
  function tkSortOpen(a, b) {
    var pa = num(a.Priority) || 3, pb = num(b.Priority) || 3;
    if (pa !== pb) return pa - pb;
    var da = S(a.Due_Date) || '9999', db = S(b.Due_Date) || '9999';
    if (da !== db) return da.localeCompare(db);
    return S(b.Created_At).localeCompare(S(a.Created_At));
  }
  /* हेड: एक ही विषय के सारे पत्र/आदेश एक जगह (जैसे "Bitumen भुगतान") — 19_Tasks का Head कॉलम */
  function tkHead(t) { return S(t.Head).trim(); }
  function tkHeads(list) {
    var m = {};
    (list || (App.D && App.D.tasks) || []).forEach(function (t) { var h = tkHead(t); if (h) (m[h] = m[h] || []).push(t); });
    return m;
  }
  function tkWhen(t) { return toISO(S(t.Letter_Date)) || S(t.Created_At); }
  function tkHeadRow(h, items) {
    var op = items.filter(tkOpen), top = op.some(function (t) { return S(t.Priority) === '1'; }), last = items.map(tkWhen).sort().pop();
    return '<button class="item" data-go="/taskhead/' + encodeURIComponent(h) + '"><div class="av ' + (top ? 'red' : op.length ? 'amber' : 'green') + '">' + ic('folder', 's') + '</div>' +
      '<div class="bd"><div class="t1">' + esc(h) + '</div><div class="t2"><span>' + items.length + ' पत्र</span>' + (last ? '<span class="meta-dot">आख़िरी ' + esc(fmtDate(last.slice(0, 10))) + '</span>' : '') + '</div></div>' +
      '<div class="tr">' + (op.length ? '<span class="badge b-warn">' + op.length + ' खुले</span>' : '') + ic('chev', 'chev s') + '</div></button>';
  }
  function tkRow(t, noHead) {
    var task = tkIsTask(t), pr = TK_PRI[S(t.Priority) || '3'] || TK_PRI['3'], done = S(t.Status) === 'Done';
    var due = S(t.Due_Date), over = task && !done && due && due < tkToday();
    var meta = [];
    if (noHead !== true && tkHead(t)) meta.push('<span class="tk-h">' + ic('folder', 'xs') + esc(tkHead(t)) + '</span>');
    if (S(t.Issued_By)) meta.push('<span>' + esc(t.Issued_By) + '</span>');
    if (S(t.Letter_No)) meta.push('<span class="meta-dot">पत्रांक ' + esc(t.Letter_No) + '</span>');
    if (S(t.Letter_Date)) meta.push('<span class="meta-dot">' + esc(fmtDate(t.Letter_Date)) + '</span>');
    return '<button class="item tk' + (done ? ' tk-done' : '') + '" data-go="/task/' + encodeURIComponent(S(t.Task_ID)) + '">' +
      '<div class="av ' + (task ? (done ? 'green' : pr[1]) : 'grey') + '">' + ic(task ? (done ? 'ok' : 'flag') : 'mail', 's') + '</div>' +
      '<div class="bd"><div class="t1">' + esc(t.Title || '(विषय नहीं)') + '</div><div class="t2">' + meta.join('') + '</div></div>' +
      '<div class="tr">' + (task ? (done ? '<span class="badge b-ok">पूर्ण</span>' : '<span class="badge tkp-' + (S(t.Priority) || '3') + '">' + esc(pr[0]) + '</span>') : '<span class="badge b-mute">परिपत्र</span>') +
      (over ? '<span class="badge b-err">' + esc(fmtDate(due)) + ' बीती</span>' : (task && !done && due ? '<span class="tk-due">' + esc(fmtDate(due)) + ' तक</span>' : '')) + ic('chev', 'chev s') + '</div></button>';
  }
  route(/^\/tasks$/, function (view) {
    topbar({ title: 'आदेश / कार्य', back: true, backTo: '/more' });
    if (!App.D || !App.ST.hasData) return noData(view);
    var U = App.ui.tk || (App.ui.tk = { f: 'open', q: '' });
    var all = App.D.tasks || [];
    var heads = tkHeads(all), cnt = { heads: Object.keys(heads).length, open: all.filter(tkOpen).length, circ: all.filter(function (t) { return !tkIsTask(t); }).length, done: all.filter(function (t) { return tkIsTask(t) && S(t.Status) === 'Done'; }).length, all: all.length };
    view.innerHTML = '<div class="page"><div class="search"><div class="search-box">' + ic('search', 's') + '<input id="tk-q" type="search" placeholder="विषय, अधिकारी, पत्रांक…" value="' + esc(U.q) + '"></div>' +
      '<div class="chips">' + [['open', 'खुले कार्य'], ['heads', 'हेड-वार'], ['circ', 'परिपत्र / स्थायी आदेश'], ['done', 'पूर्ण'], ['all', 'सभी']].map(function (c) {
        return '<button class="chip ' + (U.f === c[0] ? 'on' : '') + '" data-f="' + c[0] + '">' + esc(c[1]) + ' <span class="cnt">' + cnt[c[0]] + '</span></button>';
      }).join('') + '</div></div><div id="tk-l"></div></div>' +
      '<button class="fab" id="tk-new">' + ic('add') + 'नया आदेश</button>';
    function paint() {
      var q = U.q.toLowerCase();
      var l = all.filter(function (t) {
        if (U.f === 'open' && !tkOpen(t)) return false;
        if (U.f === 'circ' && tkIsTask(t)) return false;
        if (U.f === 'done' && !(tkIsTask(t) && S(t.Status) === 'Done')) return false;
        return !q || [t.Title, t.Head, t.Issued_By, t.Letter_No, t.Remarks].join(' ').toLowerCase().indexOf(q) >= 0;
      });
      if (U.f === 'open') l.sort(tkSortOpen);
      else l.sort(function (a, b) { return (toISO(S(b.Letter_Date)) || S(b.Created_At)).localeCompare(toISO(S(a.Letter_Date)) || S(a.Created_At)); });
      if (U.f !== 'open') {        // एक हेड के पत्र एक ही पंक्ति में सिमटे; खुले कार्य अलग-अलग (प्राथमिकता न छिपे)
        var g = tkHeads(l), hs = Object.keys(g).sort(function (a, b) { return g[b].map(tkWhen).sort().pop().localeCompare(g[a].map(tkWhen).sort().pop()); });
        var rest = U.f === 'heads' ? [] : l.filter(function (t) { return !tkHead(t); });
        $('#tk-l').innerHTML = hs.length + rest.length ? '<div class="list">' + hs.map(function (h) { return tkHeadRow(h, heads[h]); }).join('') + rest.map(function (t) { return tkRow(t); }).join('') + '</div>' :
          emptyHtml('folder', U.f === 'heads' && !q ? 'अभी कोई हेड नहीं' : 'कुछ नहीं मिला', U.f === 'heads' && !q ? 'नया आदेश जोड़ते समय "हेड" लिखें (जैसे Bitumen भुगतान) — उस विषय के सारे पत्र यहाँ एक जगह रहेंगे।' : '');
        return;
      }
      $('#tk-l').innerHTML = l.length ? '<div class="list">' + l.map(function (t) { return tkRow(t); }).join('') + '</div>' :
        emptyHtml('flag', U.f === 'open' ? 'कोई खुला कार्य नहीं' : 'कुछ नहीं मिला', U.f === 'open' ? 'नए आदेश/पत्र जोड़ें — काम वाले आदेश यहाँ प्राथमिकता के क्रम में खुले रहेंगे।' : '');
    }
    $$('[data-f]', view).forEach(function (b) { b.onclick = function () { U.f = b.dataset.f; $$('[data-f]', view).forEach(function (x) { x.classList.toggle('on', x === b); }); paint(); }; });
    $('#tk-q').oninput = function () { U.q = this.value; paint(); };
    $('#tk-new').onclick = function () { go('/task/new'); };
    paint();
  });
  /* एक हेड के सारे पत्र */
  route(/^\/taskhead\/([^?]+)$/, function (view, head) {
    var list = (App.D && App.D.tasks || []).filter(function (t) { return tkHead(t) === head; });
    topbar({ title: head, sub: list.length + ' पत्र / आदेश', back: true, backTo: '/tasks', actions: list.length ? [{ icon: 'edit', label: 'हेड का नाम बदलें', onClick: rename }] : [] });
    if (!App.D) return noData(view);
    var op = list.filter(tkOpen).sort(tkSortOpen), rest = list.filter(function (t) { return !tkOpen(t); }).sort(function (a, b) { return tkWhen(b).localeCompare(tkWhen(a)); });
    function rows(l) { return '<div class="list">' + l.map(function (t) { return tkRow(t, true); }).join('') + '</div>'; }
    view.innerHTML = '<div class="page">' + (list.length ? (op.length ? '<div class="sec-title">खुले कार्य <span class="muted">' + op.length + '</span></div>' + rows(op) : '') +
      (rest.length ? '<div class="sec-title">पत्र / परिपत्र <span class="muted">' + rest.length + '</span></div>' + rows(rest) : '') : emptyHtml('folder', 'इस हेड में कोई पत्र नहीं', 'नीचे से पत्र जोड़ें — एक साथ कई फ़ाइलें चुन सकते हैं।')) + '</div>' +
      '<button class="fab" id="th-add">' + ic('add') + 'पत्र जोड़ें</button>';
    $('#th-add').onclick = function () { go('/task/new?head=' + encodeURIComponent(head)); };
    function rename() {
      sheet({ title: 'हेड का नाम बदलें', sub: 'इसके सभी ' + list.length + ' पत्रों पर लागू होगा',
        body: fld('th-nm', 'हेड का नाम', 'text', head, { req: 1 }) + '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' सहेजें</button></div>',
        mount: function (h) {
          $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
          $('[data-x=yes]', h.el).onclick = function () {
            var n = $('#th-nm', h.el).value.trim(); if (!n) { fieldErr('th-nm', 'नाम लिखें'); return; }
            code('renameTaskHead', head, n).then(function () { return loadData(); }).then(function () { return h.dismiss(); }).then(function () { toast('हेड का नाम बदला', 'ok'); go('/taskhead/' + encodeURIComponent(n), true); }).catch(errToast);
          };
        } });
    }
  });
  route(/^\/task\/new(?:\?head=(.+))?$/, function (view, head) { taskForm(view, null, head); }, { form: true });
  route(/^\/task\/([^/?]+)\/edit$/, function (view, id) { taskForm(view, id); }, { form: true });
  route(/^\/task\/([^/?]+)$/, function (view, id) {
    var t = (App.D && App.D.tasks || []).filter(function (x) { return S(x.Task_ID) === id; })[0];
    topbar({ title: 'आदेश / कार्य', back: true, backTo: '/tasks', actions: t ? [{ icon: 'edit', label: 'बदलें', onClick: function () { go('/task/' + encodeURIComponent(id) + '/edit'); } }] : [] });
    if (!t) { view.innerHTML = '<div class="page">' + emptyHtml('flag', 'आदेश नहीं मिला', '') + '</div>'; return; }
    var task = tkIsTask(t), done = S(t.Status) === 'Done', pr = TK_PRI[S(t.Priority) || '3'] || TK_PRI['3'], p = S(t.Project_ID) && App.X.proj[S(t.Project_ID)];
    var due = S(t.Due_Date), over = task && !done && due && due < tkToday();
    view.innerHTML = '<div class="page">' +
      '<div class="dhead" style="padding:4px 0 10px"><div class="id">' + (task ? (done ? '<span class="badge b-ok">पूर्ण</span>' : '<span class="badge tkp-' + (S(t.Priority) || '3') + '">' + esc(pr[0]) + '</span><span class="badge b-warn">खुला कार्य</span>') : '<span class="badge b-mute">परिपत्र / स्थायी आदेश</span>') +
      (over ? '<span class="badge b-err">अंतिम तिथि बीत गई</span>' : '') + '</div><h1 style="font-size:20px">' + esc(t.Title) + '</h1></div>' +
      (tkHead(t) ? '<button class="item" style="margin-bottom:12px" data-go="/taskhead/' + encodeURIComponent(tkHead(t)) + '"><div class="av green">' + ic('folder', 's') + '</div><div class="bd"><div class="t1">' + esc(tkHead(t)) + '</div><div class="t2"><span>इस हेड के सभी ' + tkHeads()[tkHead(t)].length + ' पत्र देखें</span></div></div>' + ic('chev', 'chev s') + '</button>' : '') +
      kvHtml([['किसने दिया', t.Issued_By], ['पत्रांक', t.Letter_No], ['पत्र दिनांक', fmtDate(t.Letter_Date)], task ? ['अंतिम तिथि', fmtDate(due)] : null, p ? ['परियोजना', pname(p)] : null, ['टिप्पणी', t.Remarks, 1],
        done ? ['पूर्ण किया', fmtDate(t.Done_Date)] : null, done && S(t.Done_Note) ? ['क्या किया', t.Done_Note, 1] : null].filter(Boolean)) +
      (S(t.Drive_Link) ? '<button class="file mt12" id="tk-file"><span class="f-ic ' + fileKind(t.File_Name)[0] + '">' + fileKind(t.File_Name)[1] + '</span><span class="grow"><div class="fn">' + esc(t.File_Name || 'आदेश-पत्र') + '</div><div class="fm"><span>पत्र की प्रति</span>' + (pendingLink(t.Drive_Link) ? '<span class="badge b-warn">सिंक बाकी</span>' : '') + '</div></span>' + ic('open', 'chev s') + '</button>' : '') +
      '<div class="actions" style="padding:16px 0 0">' +
      (task ? (done ? '<button class="btn" id="tk-re">' + ic('back', 's') + ' फिर खोलें</button>' : '<button class="btn" id="tk-done">' + ic('ok', 's') + ' पूर्ण करें</button>') : '') +
      '<button class="btn ghost" id="tk-del">' + ic('del', 's') + ' हटाएँ</button></div></div>';
    if ($('#tk-file')) $('#tk-file').onclick = function () { openAnyLink(t.Drive_Link, t.File_Name); };
    if ($('#tk-re')) $('#tk-re').onclick = function () { code('setTaskStatus', id, 'Open').then(afterSave('कार्य फिर खुला')).catch(errToast); };
    if ($('#tk-done')) $('#tk-done').onclick = function () {
      sheet({ title: 'कार्य पूर्ण करें', sub: S(t.Title).slice(0, 80),
        body: '<div class="field"><label for="tk-dn">क्या किया (वैकल्पिक)</label><textarea id="tk-dn" rows="3" placeholder="जैसे: रिपोर्ट पत्रांक 310 दि. 18/12 द्वारा भेजी"></textarea></div>' +
          '<div class="dlg-btns"><button class="btn ghost" data-x="no">रद्द</button><button class="btn" data-x="yes">' + ic('ok', 's') + ' पूर्ण</button></div>',
        mount: function (h) {
          $('[data-x=no]', h.el).onclick = function () { h.dismiss(); };
          $('[data-x=yes]', h.el).onclick = function () { var n = $('#tk-dn', h.el).value.trim(); h.dismiss().then(function () { code('setTaskStatus', id, 'Done', n).then(afterSave('कार्य पूर्ण')).catch(errToast); }); };
        } });
    };
    $('#tk-del').onclick = function () {
      confirmDlg('हटाएँ?', '"' + S(t.Title).slice(0, 60) + '" हमेशा के लिए हट जाएगा।', 'हटाएँ', true).then(function (ok) {
        if (ok) code('deleteTask', id).then(function () { return loadData(); }).then(function () { toast('हटाया गया', 'ok'); go('/tasks', true); }).catch(errToast);
      });
    };
  });
  function taskForm(view, id, head0) {
    var t = id ? (App.D.tasks || []).filter(function (x) { return S(x.Task_ID) === id; })[0] : null;
    topbar({ title: t ? 'आदेश बदलें' : 'नया आदेश / कार्य', back: true, backTo: t ? '/task/' + encodeURIComponent(id) : '/tasks', sync: false });
    if (!App.D) return noData(view);
    var st = { kind: t ? (tkIsTask(t) ? 'task' : 'circular') : head0 ? 'circular' : 'task', files: [], pri: t ? (S(t.Priority) || '3') : '3', proj: t ? S(t.Project_ID) : '' }, heads = Object.keys(tkHeads()).sort();
    var issuers = {}; (App.D.tasks || []).forEach(function (x) { if (S(x.Issued_By)) issuers[S(x.Issued_By)] = 1; });
    view.innerHTML = '<form class="page flush nonav" id="f" novalidate><div class="form"><div class="fgroup">' +
      '<div class="field"><label>यह क्या है?</label><div class="svp" id="f-k">' +
      [['task', 'flag', 'कार्य', 'करना है — पूर्ण होने तक खुला'], ['circular', 'mail', 'परिपत्र / स्थायी आदेश', 'सिर्फ़ रखना — जैसे "टेस्ट रिपोर्ट लगाया करें"']].map(function (o) {
        return '<button type="button" data-v="' + o[0] + '">' + ic(o[1]) + '<b>' + o[2] + '</b><small>' + o[3] + '</small></button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label for="f-hd">हेड — एक विषय के सारे पत्र एक जगह (वैकल्पिक)</label><input id="f-hd" value="' + esc(t ? tkHead(t) : head0 || '') + '" placeholder="जैसे: Bitumen भुगतान">' +
      (heads.length ? '<div class="chips" id="f-hc" style="padding:8px 0 0;flex-wrap:wrap">' + heads.slice(0, 12).map(function (h) { return '<button type="button" class="chip" data-v="' + esc(h) + '">' + esc(h) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="field"><label>आदेश-पत्र की प्रति</label><button type="button" class="selfield" id="f-file"></button><div class="hint" id="f-fh"></div><div id="f-multi"></div></div>' +
      '<div class="field" id="w-ti"><label for="f-ti">आदेश / विषय <span class="req">*</span></label><textarea id="f-ti" rows="3" placeholder="जैसे: मार्ग का निरीक्षण कर आख्या 3 दिन में प्रस्तुत करें">' + esc(t ? t.Title : '') + '</textarea></div>' +
      '<div id="w-pri"><div class="field"><label>प्राथमिकता</label><div class="chips" id="f-pri" style="padding:0">' +
      ['1', '2', '3', '4'].map(function (k) { return '<button type="button" class="chip tkc-' + k + '" data-v="' + k + '">' + TK_PRI[k][0] + '</button>'; }).join('') + '</div></div>' +
      fld('f-due', 'अंतिम तिथि (वैकल्पिक)', 'date', t ? toISO(S(t.Due_Date)) : '') + '</div>' +
      fld('f-by', 'किसने दिया', 'text', t ? S(t.Issued_By) : '', { ph: 'जैसे: अधीक्षण अभियंता, वृत्त', list: 'tk-iss' }) +
      '<datalist id="tk-iss">' + Object.keys(issuers).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist>' +
      '<div class="row2" id="w-no">' + fld('f-no', 'पत्रांक', 'text', t ? S(t.Letter_No) : '', { ph: '245/2026' }) + fld('f-dt', 'पत्र दिनांक', 'date', t ? toISO(S(t.Letter_Date)) : '') + '</div>' +
      '<div class="field"><label>परियोजना (वैकल्पिक)</label><button type="button" class="selfield" id="f-proj"></button></div>' +
      '<div class="field"><label for="f-rm">टिप्पणी</label><textarea id="f-rm" rows="2">' + esc(t ? S(t.Remarks) : '') + '</textarea></div>' +
      '</div></div><div class="savebar"><button type="button" class="btn ghost" data-back2>रद्द करें</button><button class="btn" id="fsave" type="submit">' + ic('ok', 's') + ' सहेजें</button></div></form>';
    function paint() {
      $$('#f-k button', view).forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.kind); });
      $$('#f-pri .chip', view).forEach(function (b) { b.classList.toggle('on', b.dataset.v === st.pri); });
      $('#w-pri').hidden = st.kind !== 'task';
      var p = st.proj && App.X.proj[st.proj];
      $('#f-proj').innerHTML = (p ? '<span class="grow">' + esc(pname(p)) + '</span>' : '<span class="grow ph">कोई नहीं</span>') + ic('chev', 's');
      var n = st.files.length, many = n > 1;
      $('#f-file').innerHTML = '<span class="grow' + (n || (t && S(t.File_Name)) ? '' : ' ph') + '">' + esc(many ? n + ' फ़ाइलें — और जोड़ें' : n ? st.files[0].f.name : (t && S(t.File_Name)) || 'PDF / फोटो चुनें या खींचें') + '</span>' + ic('upload', 's');
      $('#f-fh').textContent = t ? '' : many ? 'हर फ़ाइल इसी हेड में अलग पत्र बनेगी — नीचे हर एक का विषय, पत्रांक, दिनांक लिखें' : 'एक साथ कई फ़ाइलें भी चुन सकते हैं';
      $('#w-ti').hidden = $('#w-no').hidden = many;
      $('#f-multi').innerHTML = many ? st.files.map(function (x, i) {
        var k = fileKind(x.f.name);
        return '<div class="tk-mf"><div class="tk-mh"><span class="f-ic ' + k[0] + '">' + k[1] + '</span><span class="grow">' + esc(x.f.name) + '</span><button type="button" class="icon-btn" data-rm="' + i + '" aria-label="हटाएँ">' + ic('close', 's') + '</button></div>' +
          '<input data-i="' + i + '" data-k="title" value="' + esc(x.title) + '" placeholder="विषय"><div class="row2 mt8"><input data-i="' + i + '" data-k="no" value="' + esc(x.no) + '" placeholder="पत्रांक"><input type="date" data-i="' + i + '" data-k="date" value="' + esc(x.date) + '"></div></div>';
      }).join('') : '';
      $$('#f-multi input', view).forEach(function (el) { el.oninput = el.onchange = function () { st.files[+el.dataset.i][el.dataset.k] = el.value; }; });
      $$('[data-rm]', view).forEach(function (b) { b.onclick = function () { st.files.splice(+b.dataset.rm, 1); paint(); }; });
      $('#fsave').innerHTML = ic('ok', 's') + (many ? ' ' + n + ' पत्र सहेजें' : ' सहेजें');
    }
    $$('#f-hc .chip', view).forEach(function (b) { b.onclick = function () { $('#f-hd').value = b.dataset.v; $$('#f-hc .chip', view).forEach(function (o) { o.classList.toggle('on', o === b); }); }; });
    $$('#f-k button', view).forEach(function (b) { b.onclick = function () { st.kind = b.dataset.v; paint(); }; });
    $$('#f-pri .chip', view).forEach(function (b) { b.onclick = function () { st.pri = b.dataset.v; paint(); }; });
    $('#f-proj').onclick = function () {
      var list = (App.D.projects || []).filter(function (p) { return S(p.Status) !== 'Dumped'; });
      actionSheet('किस परियोजना से जुड़ा?', [{ icon: 'close', label: 'कोई नहीं', key: '__none' }].concat(list.slice(0, 80).map(function (p) { return { icon: 'proj', label: pname(p), sub: S(p.Project_ID), key: S(p.Project_ID) }; })))
        .then(function (c) { if (c) { st.proj = c.key === '__none' ? '' : c.key; paint(); } });
    };
    $('#f-file').onclick = function () {
      actionSheet('आदेश-पत्र', [{ icon: 'file', label: 'फ़ाइल / PDF चुनें', key: 'doc' }, { icon: 'camera', label: 'कैमरा से पत्र की फोटो', key: 'camera', tone: 'g' }]).then(function (c) {
        if (!c) return;
        pickFiles(c.key).then(function (fs) {
          if (!fs.length) return;
          var add = fs.map(function (f) { return { f: f, title: c.key === 'camera' ? '' : f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '), no: '', date: '' }; });
          if (t) st.files = add.slice(0, 1);       // पुराने पत्र की एक ही प्रति
          else {
            if (st.files.length === 1) { var o = st.files[0]; o.title = $('#f-ti').value.trim() || o.title; o.no = $('#f-no').value.trim(); o.date = $('#f-dt').value; }
            st.files = st.files.concat(add);
          }
          paint();
        });
      });
    };
    $('[data-back2]', view).onclick = function () { back(t ? '/task/' + encodeURIComponent(id) : head0 ? '/taskhead/' + encodeURIComponent(head0) : '/tasks'); };
    $('#f').onsubmit = function (e) {
      e.preventDefault();
      var title = $('#f-ti').value.trim(), head = $('#f-hd').value.trim(), many = st.files.length > 1;
      if (many && !head) return fieldErr('f-hd', 'कई पत्र एक साथ रखने के लिए हेड का नाम लिखें');
      if (many && st.files.some(function (x) { return !x.title.trim(); })) { toast('हर पत्र का विषय लिखें', 'err'); return; }
      if (!many && !title) return fieldErr('f-ti', 'आदेश / विषय लिखें');
      busy('#fsave', true);
      var data = { Head: head, Kind: st.kind, Title: title, Priority: st.kind === 'task' ? st.pri : '', Due_Date: st.kind === 'task' ? $('#f-due').value : '',
        Issued_By: $('#f-by').value.trim(), Letter_No: $('#f-no').value.trim(), Letter_Date: $('#f-dt').value, Project_ID: st.proj, Remarks: $('#f-rm').value.trim() };
      if (t) data.Task_ID = id;
      function saveOne(f, d) {
        if (!f) return code('saveTask', d);
        var isI = /^image\//.test(f.type) && !/gif|svg/.test(f.type);
        return (isI ? processImage(f, null, 'high') : Promise.resolve(f)).then(function (b) { return blobToBuf(b); }).then(function (buf) {
          var name = isI ? 'आदेश_' + stamp() + '.jpg' : f.name;
          return Engine.call('upload', { fn: 'uploadTaskFile', buf: buf, meta: { fileName: name, mimeType: isI ? 'image/jpeg' : (f.type || 'application/octet-stream') } }).then(function (r) {
            if (!r || !r.success) throw new Error((r && r.msg) || 'फ़ाइल नहीं जुड़ी');
            d.Drive_Link = r.url; d.File_Name = name;
            return code('saveTask', d);
          });
        });
      }
      if (many) {
        var total = st.files.length, done = 0;
        var chain = Promise.resolve();
        st.files.slice().forEach(function (x) {
          chain = chain.then(function () {
            $('#fsave').textContent = 'सहेजा जा रहा है ' + (done + 1) + '/' + total;
            return saveOne(x.f, Object.assign({}, data, { Title: x.title.trim(), Letter_No: x.no.trim(), Letter_Date: x.date }));
          }).then(function () { done++; st.files.splice(st.files.indexOf(x), 1); });     // सहेजा गया — गड़बड़ी पर दोबारा दबाने से दोहराव न हो
        });
        chain.then(function () { return loadData(); }).then(function () { toast(done + ' पत्र "' + head + '" में सहेजे गए', 'ok'); go('/taskhead/' + encodeURIComponent(head), true); })
          .catch(function (er) { busy('#fsave', false); paint(); errToast(er); });
        return;
      }
      saveOne(st.files[0] && st.files[0].f, data).then(function (r) { return loadData().then(function () { return r; }); })
        .then(function (r) { toast(t ? 'आदेश अपडेट हुआ' : 'आदेश सहेजा गया', 'ok'); go(!t && head ? '/taskhead/' + encodeURIComponent(head) : '/task/' + encodeURIComponent(r.id || id), true); })
        .catch(function (er) { busy('#fsave', false); errToast(er); });
    };
    paint();
  }

  /* ═══════════════════════════ SYNC CENTER ═══════════════════════════ */
  var SHEET_HI = { '1_Roads_Master': 'सड़क', '2_Road_Sections': 'टुकड़ा', '3_Projects': 'परियोजना', '3B_Project_Roads': 'परियोजना-सड़क', '4_Documents': 'दस्तावेज़', '7_Annual_Plan': 'वार्षिक योजना', '5_Letters': 'पत्र', '14_Shares': 'साझा', '16_Surveys': 'सर्वे', '17_Survey_Points': 'सर्वे बिंदु' };
  var OP_HI = { append: 'नई प्रविष्टि', appendRaw: 'नई सूची', set: 'बदलाव', del: 'हटाया', delWhere: 'हटाया', hdr: 'नया कॉलम', ensureSheet: 'नई सूची', fileDel: 'फ़ाइल हटाई', clearSheet: 'सूची साफ़', deleteSheet: 'सूची हटाई' };
  route(/^\/sync$/, function (view) {
    topbar({ title: 'सिंक केंद्र', back: true, backTo: '/more', sync: false });
    view.innerHTML = '<div class="page nonav" id="sc"><div class="sk" style="height:140px;margin-top:8px"></div></div>';
    paintSyncCenter();
  });
  function paintSyncCenter() {
    if (!App.cur || App.cur.path !== '/sync') return;
    Engine.call('syncInfo').then(function (info) {
      var el = $('#sc'); if (!el) return;
      var st = info.status, n = st.pending + st.pendingFiles;
      var head;
      if (st.needLogin) head = ['err', 'लॉगिन ज़रूरी', 'लॉगिन की अवधि समाप्त हो गई है। दोबारा लॉगिन करते ही सिंक जारी रहेगा — आपका काम सुरक्षित है।'];
      else if (st.syncing) head = ['info', 'सिंक हो रहा है…', st.progress ? st.progress.label + (st.progress.total ? ' (' + st.progress.index + '/' + st.progress.total + ')' : '') : 'सर्वर से मिलान'];
      else if (!st.online) head = ['warn', 'ऑफ़लाइन', 'internet मिलते ही ' + (n ? n + ' बदलाव' : 'सब') + ' अपने-आप सिंक होंगे।'];
      else if (info.files.some(function (f) { return f.err; })) head = ['warn', info.files.filter(function (f) { return f.err; }).length + ' फ़ाइल नहीं जा सकी', 'बाकी सब काम सिंक होता रहेगा। "अभी सिंक करें" से उसे दोबारा भेजें, या नीचे से छोड़ दें।'];
      else if (n) head = ['warn', n + ' बदलाव बाकी', 'जल्द ही अपने-आप भेजे जाएँगे।'];
      else if (st.error) head = ['err', 'सिंक में समस्या', st.error];
      else head = ['info', 'सब कुछ सिंक है', 'आख़िरी सिंक: ' + ago(st.lastSync)];
      var h = '<div class="banner ' + head[0] + ' mt8">' + ic(head[0] === 'info' ? 'ok' : 'info', 's') + '<div class="grow"><b>' + esc(head[1]) + '</b>' + esc(head[2]) +
        (st.syncing && st.progress && st.progress.frac ? '<div class="prog dark"><i style="width:' + Math.round(st.progress.frac * 100) + '%"></i></div>' : '') + '</div></div>';
      h += '<div class="row mt12"><button class="btn grow" id="sc-now"' + (st.syncing ? ' disabled' : '') + '>' + ic('sync', 's') + ' अभी सिंक करें</button>' +
        (st.needLogin ? '<button class="btn danger" id="sc-login">लॉगिन</button>' : '<button class="btn ghost" id="sc-full"' + (st.syncing ? ' disabled' : '') + '>पूरा ताज़ा</button>') + '</div>';
      if (info.files.length) {
        h += '<div class="sec-title">अपलोड बाकी फ़ाइलें (' + info.files.length + ')</div><div class="list">' + info.files.map(function (f) {
          var k = fileKind(f.name);
          return '<div class="file"><span class="f-ic ' + k[0] + '">' + k[1] + '</span><span class="grow"><div class="fn">' + esc(f.name) + '</div><div class="fm"><span>' + bytes(f.size) + '</span><span>' + esc(f.folder) + '</span></div>' + (f.err ? '<div class="fnote" style="color:#ef4444">' + esc(f.err) + '</div>' : '') + '</span>' +
            (f.err ? '<button class="icon-btn" data-drop="' + esc(f.id) + '" aria-label="छोड़ें">' + ic('del', 's') + '</button>' : '') + '</div>';
        }).join('') + '</div>';
      }
      if (info.ops.length) {
        h += '<div class="sec-title">बाकी बदलाव (' + info.ops.length + ')</div><div class="card">' + info.ops.slice(0, 60).map(function (o) {
          return '<div class="logline" style="padding:10px 14px"><time>' + (o.at ? new Date(o.at).toLocaleTimeString('hi-IN', { hour: '2-digit', minute: '2-digit' }) : '') + '</time><span>' + esc((OP_HI[o.t] || o.t) + ' — ' + (SHEET_HI[o.s] || o.s || '') + (o.k ? ' ' + o.k : '')) + '</span></div>';
        }).join('') + (info.ops.length > 60 ? '<div class="muted" style="padding:10px 14px">…और ' + (info.ops.length - 60) + '</div>' : '') + '</div>';
      }
      h += '<div class="sec-title">गतिविधि</div>' + (info.log.length ? '<div class="card" style="padding:4px 14px">' + info.log.slice(0, 30).map(function (l) {
        return '<div class="logline ' + (l.kind === 'error' || l.kind === 'auth' ? 'err' : l.kind === 'warn' || l.kind === 'skip' ? 'warn' : '') + '"><time>' + new Date(l.t).toLocaleString('hi-IN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '</time><span>' + esc(l.msg) + '</span></div>';
      }).join('') + '</div>' : '<div class="muted" style="padding:4px">अभी कोई गतिविधि नहीं</div>');
      h += '<div class="sec-title">जानकारी</div>' + kvHtml([['सर्वर', (info.api || '').replace(/^https?:\/\//, '')], ['फ़ोन में डेटा', bytes(info.storage)], ['आख़िरी सिंक', st.lastSync ? new Date(st.lastSync).toLocaleString('hi-IN') : '—'], ['संस्करण', VER]]);
      if (n) h += '<button class="btn danger block mt24" id="sc-discard">' + ic('del', 's') + ' बाकी बदलाव रद्द करें</button><div class="muted" style="font-size:12px;text-align:center;margin-top:6px">सिर्फ़ तब, जब कोई बदलाव बार-बार अटक रहा हो</div>';
      el.innerHTML = h;
      $$('[data-drop]', el).forEach(function (b) { b.onclick = function () {
        confirmDlg('यह फ़ाइल छोड़ दें?', 'यह फ़ाइल सर्वर पर नहीं जाएगी और फ़ोन से भी हट जाएगी। बाकी काम पर असर नहीं।', 'छोड़ दें', true).then(function (ok) {
          if (ok) Engine.call('dropFile', { id: b.dataset.drop }).then(function () { return loadData(); }).then(function () { toast('फ़ाइल छोड़ी गई', 'ok'); paintSyncCenter(); }).catch(errToast);
        });
      }; });
      $('#sc-now').onclick = function () { doSync(false).then(paintSyncCenter); paintSyncCenter(); };
      if ($('#sc-full')) $('#sc-full').onclick = function () { doSync(true).then(paintSyncCenter); paintSyncCenter(); };
      if ($('#sc-login')) $('#sc-login').onclick = function () { renderLogin({ relogin: true }); };
      if ($('#sc-discard')) $('#sc-discard').onclick = function () {
        confirmDlg('बाकी बदलाव रद्द करें?', n + ' बदलाव (फोटो सहित) हमेशा के लिए हट जाएँगे और सर्वर पर कभी नहीं जाएँगे।', 'हाँ, रद्द करें', true).then(function (ok) {
          if (ok) Engine.call('discardPending').then(function () { return loadData(); }).then(function () { toast('रद्द किए गए'); paintSyncCenter(); });
        });
      };
    });
  }

  /* ═══════════════════════════ boot ═══════════════════════════ */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-go]');
    if (a) { e.preventDefault(); go(a.dataset.go); }
  });
  window.addEventListener('hashchange', render);

  /* फोन की जगह बचाओ: कैमरा से खिंची फोटो Capacitor "Android/data/…/files/Pictures" में रख देता है —
     ऐप उसकी अपनी कॉपी सहेज लेता है, और सर्वर पर पहुँचने के बाद वह कॉपी भी हट जाती है.
     इसलिए जब कोई फ़ाइल upload के लिए बाकी न हो (और upload खिड़की खुली न हो) तब ये बची फ़ाइलें हटा दो.
     (मुहर/भेजने के लिए बनी अस्थायी फ़ाइलें भी) */
  var CLEAN = { at: 0, busy: false };
  function phoneClean(force) {
    var P = IS_NATIVE && window.Capacitor && window.Capacitor.Plugins, FS = P && P.Filesystem;
    if (!FS || CLEAN.busy || !App.ST || App.ST.pendingFiles || App.ST.syncing) return;
    if (!force && Date.now() - CLEAN.at < 120000) return;
    if (document.querySelector('#up-prog')) return;   // फोटो सहेजने की खिड़की खुली है
    CLEAN.busy = true; CLEAN.at = Date.now();
    var old = Date.now() - 120000, n = 0;
    function sweep(dir, path, re) {
      return FS.readdir({ path: path, directory: dir }).then(function (r) {
        return Promise.all((r.files || []).map(function (f) {
          var nm = typeof f === 'string' ? f : f.name, mt = typeof f === 'string' ? 0 : (+f.mtime || 0), ty = typeof f === 'string' ? 'file' : f.type;
          if (ty === 'directory' || !re.test(nm) || (mt && mt > old)) return null;
          return FS.deleteFile({ path: (path ? path + '/' : '') + nm, directory: dir }).then(function () { n++; }).catch(function () {});
        }));
      }).catch(function () {});
    }
    sweep('EXTERNAL', 'Pictures', /\.(jpe?g|png|webp|heic)$/i)
      .then(function () { return sweep('CACHE', '', /\.(jpe?g|png|zip)$/i); })
      .then(function () { if (n) console.log('[clean] फोन से ' + n + ' पुरानी फोटो-फ़ाइलें हटाईं'); })
      .then(function () { CLEAN.busy = false; });
  }
  Engine.on('status', function (m) {
    var was = App.ST;
    App.ST = m.status;
    if (!m.status.pendingFiles && !m.status.syncing) setTimeout(phoneClean, 3000);
    paintSync(); paintHomeSync();
    if (App.cur) paintNav(App.cur.opt.tab);
    if (App.cur && App.cur.path === '/sync') paintSyncCenter();
    if (m.status.needLogin && !was.needLogin && !App.skipRelogin) toast('सिंक हेतु दोबारा लॉगिन करें (आपका काम सुरक्षित है)', 'err', 5000);
  });
  Engine.on('changed', function () { loadData().then(rerender); });
  Engine.on('toast', function (m) { toast(m.msg, m.kind); });

  function online(on) { Engine.call('setOnline', { online: on }).then(function (s) { App.ST = s; paintSync(); paintHomeSync(); }); }
  window.addEventListener('online', function () { online(true); toast('इंटरनेट वापस — सिंक हो रहा है', 'ok'); });
  window.addEventListener('offline', function () { online(false); toast('ऑफ़लाइन — काम जारी रखें, बाद में अपने-आप सिंक होगा'); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && App.ST.loggedIn) Engine.call('resume'); });
  setInterval(function () { if (!document.hidden && App.ST.loggedIn && navigator.onLine) Engine.call('resume'); }, 120000);
  setTimeout(function () { checkApk(); }, 4000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkApk(); });
  window.addEventListener('online', function () { checkApk(); });

  /* Android (native) back button */
  if (IS_NATIVE) {
    try {
      var CapApp = window.Capacitor.Plugins.App;
      if (CapApp) CapApp.addListener('backButton', function () {
        if (OV.length) { closeTop(false); return; }
        if (App.cur && App.cur.depth > 0) { back(); return; }
        if (curPath() !== '/home' && App.ST.loggedIn) { go('/home', true); return; }
        CapApp.minimizeApp ? CapApp.minimizeApp() : CapApp.exitApp();
      });
    } catch (e) {}
  }

  /* PWA: offline के लिए service worker (native app में ज़रूरत नहीं) */
  if (!IS_NATIVE && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  /* storage को "persistent" माँगो — browser ज़रूरत पड़ने पर भी डेटा न मिटाए */
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  bindScrollShadow();
  Engine.call('init', { defaultApi: DEFAULT_API }).then(function (st) {
    App.ST = st;
    Engine.call('setOnline', { online: navigator.onLine });
    var p = st.loggedIn && st.hasData ? loadData() : Promise.resolve();
    return p.then(function () {
      $('#app').hidden = false;
      if (st.loggedIn) { svResumeOnBoot(); setTimeout(function () { addrFill(true); }, 15000); }
      var sp = $('#splash'); sp.classList.add('out'); setTimeout(function () { sp.remove(); }, 300);
      render();
    });
  }).catch(function (e) {
    $('.splash-sub').textContent = 'शुरू नहीं हो सका: ' + e.message;
  });
})();
