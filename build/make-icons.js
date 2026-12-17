// ═══════════════════════════════════════════════════════════════
//  App icon generator — बिना किसी बाहरी library के PNG बनाता है
//  (नीली पृष्ठभूमि पर perspective सड़क + पीली center-line)
//  चलाएँ: node build\make-icons.js   (build-mobile.js इसे अपने-आप चलाता है)
// ═══════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PROJ = path.join(__dirname, '..');

// ── PNG encoder ──
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ── geometry ──
function inPoly(x, y, pts) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function inRound(x, y, r) {          // rounded square 0..1
  const cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// सड़क — content space 0..1
const TOP = 0.30, BOT = 0.86;
const roadL = (y) => 0.47 + (0.18 - 0.47) * (y - TOP) / (BOT - TOP);
const roadR = (y) => 1 - roadL(y);
const ROAD = [[roadL(BOT), BOT], [roadL(TOP), TOP], [roadR(TOP), TOP], [roadR(BOT), BOT]];
function stripe(off, wB, wT) {     // किनारे की सफ़ेद पट्टी
  const l = (y) => roadL(y) + off * (y - TOP + 0.08) / (BOT - TOP + 0.08);
  return [[l(BOT), BOT], [l(TOP), TOP], [l(TOP) + wT, TOP], [l(BOT) + wB, BOT]];
}
const mirror = (p) => p.map(([x, y]) => [1 - x, y]).reverse();
const EDGE_L = stripe(0.045, 0.028, 0.006), EDGE_R = mirror(EDGE_L);
const DASHES = [[0.76, 0.86], [0.615, 0.69], [0.505, 0.555], [0.42, 0.452], [0.355, 0.375]].map(([a, b]) => {
  const w = (y) => 0.007 + 0.03 * (y - TOP) / (BOT - TOP);
  return [[0.5 - w(b), b], [0.5 - w(a), a], [0.5 + w(a), a], [0.5 + w(b), b]];
});

function shade(u, v, mode) {
  // mode: 'any' (rounded, full), 'mask' (full-bleed, content 80%), 'fg' (transparent, content 62%)
  let inside = true;
  if (mode === 'any') inside = inRound(u, v, 0.22);
  let bg = null;
  if (mode !== 'fg' && inside) {
    const t = (u + v) / 2;
    const a = hex('#1b4389'), b = hex('#3d8be0');
    bg = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 255];
    // हल्का "सूरज"
    if ((u - 0.74) ** 2 + (v - 0.24) ** 2 < 0.0075) bg = [255, 214, 102, 255];
  }
  if (!inside) return [0, 0, 0, 0];
  const k = mode === 'any' ? 1 : mode === 'mask' ? 0.8 : 0.62;
  const x = (u - 0.5) / k + 0.5, y = (v - 0.5) / k + 0.5 + (mode === 'any' ? 0 : 0.02);
  if (inPoly(x, y, ROAD)) {
    if (DASHES.some((d) => inPoly(x, y, d))) return [251, 191, 36, 255];
    if (inPoly(x, y, EDGE_L) || inPoly(x, y, EDGE_R)) return [255, 255, 255, 255];
    return [38, 48, 66, 255];
  }
  return bg || [0, 0, 0, 0];
}

function render(size, mode) {
  const ss = 4, out = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const c = shade((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size, mode);
      r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3];
    }
    const o = (py * size + px) * 4;
    if (a) { out[o] = r / a; out[o + 1] = g / a; out[o + 2] = b / a; }
    out[o + 3] = a / (ss * ss);
  }
  return png(size, size, out);
}

function write(file, buf) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf); }

function makeAll() {
  const web = path.join(PROJ, 'mobile', 'src', 'icons');
  write(path.join(web, 'icon-192.png'), render(192, 'any'));
  write(path.join(web, 'icon-512.png'), render(512, 'any'));
  write(path.join(web, 'maskable-512.png'), render(512, 'mask'));
  // Android launcher icons (Capacitor project में copy होते हैं)
  const res = path.join(PROJ, 'mobile', 'android-res');
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    write(path.join(res, 'mipmap-' + d, 'ic_launcher.png'), render(Math.round(48 * k), 'any'));
    write(path.join(res, 'mipmap-' + d, 'ic_launcher_round.png'), render(Math.round(48 * k), 'any'));
    write(path.join(res, 'mipmap-' + d, 'ic_launcher_foreground.png'), render(Math.round(108 * k), 'fg'));
  }
  console.log('icons ✔');
}

if (require.main === module) makeAll();
module.exports = { makeAll };
