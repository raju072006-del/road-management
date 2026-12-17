// ═══════════════════════════════════════════════════════════════
//  Mobile app builder
//  चलाएँ: node build\build-mobile.js   (build-local.js भी इसे अपने-आप चलाता है)
//
//  mobile\src  +  Code.gs  +  build\platform-server.js
//     → deploy\app\     (वेबसाइट पर /app — फ़ोन के Chrome से "Install" होने वाला ऐप)
//     → mobile\www\     (Android APK का web-हिस्सा — Capacitor)
//
//  APK के लिए सर्वर का पता:  .env.local में  MOBILE_SITE_URL=https://आपकी-साइट.netlify.app
//  (न हो तो ऐप पहली बार login स्क्रीन पर पता पूछ लेता है)
// ═══════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

const PROJ = path.join(__dirname, '..');
const SRC = path.join(PROJ, 'mobile', 'src');

function readEnvLocal() {
  const p = path.join(PROJ, '.env.local');
  const o = {};
  if (!fs.existsSync(p)) return o;
  fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
    if (m && !m[2].startsWith('#')) o[m[1]] = m[2];
  });
  return o;
}

function copyDir(from, to, skip) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip && skip(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b, skip); else fs.copyFileSync(a, b);
  }
}

function build(opts) {
  opts = opts || {};
  const pkg = JSON.parse(fs.readFileSync(path.join(PROJ, 'mobile', 'package.json'), 'utf8'));
  const ver = pkg.version + '-' + Date.now().toString(36);
  const env = readEnvLocal();
  const api = (process.env.MOBILE_SITE_URL || env.MOBILE_SITE_URL || '').replace(/\/+$/, '');

  if (!fs.existsSync(path.join(SRC, 'icons', 'icon-512.png'))) require('./make-icons.js').makeAll();

  const platform = fs.readFileSync(path.join(PROJ, 'build', 'platform-server.js'), 'utf8');
  const codegs = fs.readFileSync(path.join(PROJ, 'Code.gs'), 'utf8');

  const outs = [path.join(PROJ, 'deploy', 'app'), path.join(PROJ, 'mobile', 'www')];
  for (const out of outs) {
    fs.rmSync(out, { recursive: true, force: true });
    copyDir(SRC, out);
    fs.writeFileSync(path.join(out, 'engine', 'platform.js'), platform, 'utf8');
    fs.writeFileSync(path.join(out, 'engine', 'code.js'), codegs, 'utf8');
    fs.writeFileSync(path.join(out, 'config.js'),
      'window.RMS_CONFIG = ' + JSON.stringify({ version: ver, api: api }) + ';\n', 'utf8');
    for (const f of ['index.html', 'sw.js']) {
      const p = path.join(out, f);
      fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split('__VER__').join(ver), 'utf8');
    }
  }

  // Android launcher icons (android प्रोजेक्ट बन चुका हो तो)
  const andRes = path.join(PROJ, 'mobile', 'android', 'app', 'src', 'main', 'res');
  if (fs.existsSync(andRes)) copyDir(path.join(PROJ, 'mobile', 'android-res'), andRes);

  if (!opts.quiet) console.log('[mobile] ऐप तैयार — v' + ver + '  (deploy\\app + mobile\\www)' + (api ? '' : '  ⚠ MOBILE_SITE_URL नहीं — APK login पर सर्वर पता पूछेगा'));
  return { ver, api };
}

if (require.main === module) build();
module.exports = { build };
