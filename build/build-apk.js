// ═══════════════════════════════════════════════════════════════
//  मोबाइल ऐप का Android APK बनाता है और उसे वेबसाइट (deploy/app/) पर रखता है
//  build-local.js इसे build-mobile.js के बाद अपने-आप चलाता है।
//
//  • APK तभी दोबारा बनता है जब ऐप का कोड बदला हो। बिना बदलाव पिछला APK ही लगता है।
//  • हर नए APK का versionCode +1 होता है, ताकि फ़ोन में पुराने के ऊपर install हो जाए।
//  • हस्ताक्षर-कुंजी: mobile/signing/road-mgmt.jks (पहली बार अपने-आप बनती है, git से बाहर)।
//    इसका पासवर्ड .env.local में APK_KEY_PASS है।
//    ⚠ यह कुंजी खो गई तो नया APK पुराने के ऊपर install नहीं होगा। इसका backup रखें।
//  • Java/Android SDK: JAVA_HOME / ANDROID_HOME, नहीं तो D:\android-tools।
//    ये न मिलें तो APK नहीं बनता और पिछला APK ही रहता है; build नहीं रुकता।
//  • बाहर रखी फ़ाइलें: deploy/app/road-mgmt.apk और deploy/app/apk.json
// ═══════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PROJ = path.join(__dirname, '..');
const MOB = path.join(PROJ, 'mobile');
const AND = path.join(MOB, 'android');
const DIST = path.join(MOB, 'dist');            // आख़िरी बना APK + apk.json (git से बाहर)
const DEP = path.join(PROJ, 'deploy', 'app');
const APK_NAME = 'road-mgmt.apk';
const log = (m) => console.log('[apk] ' + m);

function readEnvLocal() {
  const p = path.join(PROJ, '.env.local'), env = {};
  if (!fs.existsSync(p)) return env;
  fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  });
  return env;
}

function findTools(env) {
  const base = env.ANDROID_TOOLS || 'D:\\android-tools';
  let java = process.env.JAVA_HOME || '';
  let sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || '';
  let gradle = '';
  if (fs.existsSync(base)) {
    const ls = fs.readdirSync(base);
    if (!java) { const j = ls.find((n) => /^jdk-?17/i.test(n)); if (j) java = path.join(base, j); }
    if (!sdk && fs.existsSync(path.join(base, 'sdk'))) sdk = path.join(base, 'sdk');
    const g = ls.filter((n) => /^gradle-\d/.test(n)).sort().pop();
    if (g) gradle = path.join(base, g, 'bin', process.platform === 'win32' ? 'gradle.bat' : 'gradle');
  }
  const javaExe = java && path.join(java, 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
  const wrapper = path.join(AND, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
  if (!javaExe || !fs.existsSync(javaExe) || !sdk || !fs.existsSync(sdk)) return null;
  return { java, javaExe, sdk, gradle: gradle && fs.existsSync(gradle) ? gradle : wrapper };
}

// ऐप के सभी स्रोतों का hash: बदला न हो तो APK दोबारा नहीं बनता
function inputsHash(api) {
  const h = crypto.createHash('sha256');
  h.update('api:' + api + '\n');
  const walk = (p) => {
    if (!fs.existsSync(p)) return;
    const st = fs.statSync(p);
    if (st.isDirectory()) fs.readdirSync(p).sort().forEach((n) => walk(path.join(p, n)));
    else { h.update(path.relative(PROJ, p).split(path.sep).join('/') + '\n'); h.update(fs.readFileSync(p)); }
  };
  [path.join(MOB, 'src'), path.join(PROJ, 'Code.gs'), path.join(PROJ, 'build', 'platform-server.js'),
    path.join(MOB, 'android-res'), path.join(MOB, 'capacitor.config.json'), path.join(MOB, 'package.json'),
    path.join(AND, 'app', 'build.gradle'), path.join(AND, 'app', 'src', 'main', 'AndroidManifest.xml'),
    path.join(AND, 'app', 'src', 'main', 'java'), path.join(AND, 'app', 'src', 'main', 'res')].forEach(walk);
  return h.digest('hex').slice(0, 16);
}

function ensureKeystore(tools, env) {
  const ks = path.join(MOB, 'signing', 'road-mgmt.jks');
  let pass = env.APK_KEY_PASS;
  if (fs.existsSync(ks)) {
    if (!pass) { log('⚠ mobile/signing/road-mgmt.jks है पर .env.local में APK_KEY_PASS नहीं — debug कुंजी से बनेगा'); return null; }
    return { file: ks, pass, alias: 'roadmgmt' };
  }
  pass = pass || crypto.randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 16);
  fs.mkdirSync(path.dirname(ks), { recursive: true });
  const keytool = path.join(tools.java, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool');
  const r = spawnSync(keytool, ['-genkeypair', '-v', '-keystore', ks, '-alias', 'roadmgmt', '-keyalg', 'RSA', '-keysize', '2048',
    '-validity', '10000', '-storepass', pass, '-keypass', pass, '-dname', 'CN=Road Management, O=Road Management, C=IN'],
  { encoding: 'utf8' });
  if (r.status !== 0) { log('⚠ हस्ताक्षर-कुंजी नहीं बनी: ' + (r.stderr || '').slice(0, 300)); return null; }
  if (!env.APK_KEY_PASS) {
    const envFile = path.join(PROJ, '.env.local');
    const prev = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
    fs.writeFileSync(envFile, prev + (prev && !/\n$/.test(prev) ? '\n' : '') +
      '\n# Android ऐप की हस्ताक्षर-कुंजी (mobile/signing/road-mgmt.jks) का पासवर्ड — इसे और कुंजी-फ़ाइल को सुरक्षित रखें\nAPK_KEY_PASS=' + pass + '\n', 'utf8');
  }
  log('नई हस्ताक्षर-कुंजी बनी: mobile/signing/road-mgmt.jks (backup रखें!)');
  return { file: ks, pass, alias: 'roadmgmt' };
}

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const n of fs.readdirSync(src)) {
    const s = path.join(src, n), d = path.join(dst, n);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

function publish() {
  // dist से deploy/app में (deploy/app हर build में नया बनता है)
  const apk = path.join(DIST, APK_NAME), meta = path.join(DIST, 'apk.json');
  if (!fs.existsSync(apk) || !fs.existsSync(meta) || !fs.existsSync(DEP)) return false;
  fs.copyFileSync(apk, path.join(DEP, APK_NAME));
  fs.copyFileSync(meta, path.join(DEP, 'apk.json'));
  return true;
}

function build(opts) {
  opts = opts || {};
  const env = readEnvLocal();
  const api = (process.env.MOBILE_SITE_URL || env.MOBILE_SITE_URL || '').replace(/\/+$/, '');
  const www = path.join(MOB, 'www');
  if (!fs.existsSync(AND) || !fs.existsSync(www)) { log('mobile/android या mobile/www नहीं — SKIP'); return publish(); }

  const hash = inputsHash(api);
  const prevMeta = fs.existsSync(path.join(DIST, 'apk.json')) ? JSON.parse(fs.readFileSync(path.join(DIST, 'apk.json'), 'utf8')) : null;
  if (!opts.force && prevMeta && prevMeta.hash === hash && fs.existsSync(path.join(DIST, APK_NAME))) {
    publish();
    log('ऐप में बदलाव नहीं — पिछला APK v' + prevMeta.versionName + ' ही लगा');
    return true;
  }

  const tools = findTools(env);
  if (!tools) { log('⚠ Java/Android SDK नहीं मिला — APK नहीं बना' + (prevMeta ? ' (पिछला v' + prevMeta.versionName + ' ही लगा)' : '')); return publish(); }

  const pkg = JSON.parse(fs.readFileSync(path.join(MOB, 'package.json'), 'utf8'));
  const code = ((prevMeta && prevMeta.versionCode) || 0) + 1;
  const name = pkg.version.replace(/\.\d+$/, '') + '.' + code;   // 1.0.0 → 1.0.<code>

  // Capacitor plugins (package.json) Android प्रोजेक्ट में जोड़ें
  if (fs.existsSync(path.join(MOB, 'node_modules', '@capacitor', 'cli'))) {
    const cs = spawnSync('npx', ['cap', 'sync', 'android'], { cwd: MOB, encoding: 'utf8', shell: true });
    if (cs.status !== 0) log('⚠ cap sync विफल: ' + ((cs.stderr || '') + (cs.stdout || '')).slice(-300));
  } else log('⚠ mobile/node_modules नहीं — पहले "cd mobile && npm install" चलाएँ (plugins के लिए)');

  // APK के अंदर जाने वाला web-ऐप: ऐप को अपना versionCode पता हो (update सूचना के लिए)
  const assets = path.join(AND, 'app', 'src', 'main', 'assets', 'public');
  fs.rmSync(assets, { recursive: true, force: true });
  copyDir(www, assets);
  const cfgP = path.join(assets, 'config.js');
  fs.writeFileSync(cfgP, fs.readFileSync(cfgP, 'utf8').replace(/\};\s*$/, '') + ', apkCode: ' + code + ', apkName: ' + JSON.stringify(name) + ' };\n', 'utf8');
  fs.copyFileSync(path.join(MOB, 'capacitor.config.json'), path.join(AND, 'app', 'src', 'main', 'assets', 'capacitor.config.json'));
  fs.writeFileSync(path.join(AND, 'local.properties'), 'sdk.dir=' + tools.sdk.replace(/\\/g, '\\\\').replace(/:/g, '\\:') + '\n', 'utf8');

  const key = ensureKeystore(tools, readEnvLocal());
  const args = ['assembleRelease', '--no-daemon', '-q', '-PrmsVersionCode=' + code, '-PrmsVersionName=' + name];
  if (key) args.push('-PrmsStoreFile=' + path.relative(path.join(AND, 'app'), key.file).split(path.sep).join('/'), '-PrmsStorePass=' + key.pass, '-PrmsKeyAlias=' + key.alias);

  log('APK बन रहा है v' + name + ' … (1–3 मिनट)');
  const t0 = Date.now();
  const r = spawnSync(tools.gradle, args, {
    cwd: AND, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, JAVA_HOME: tools.java, ANDROID_HOME: tools.sdk, JAVA_TOOL_OPTIONS: '' }
  });
  const out = path.join(AND, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (r.status !== 0 || !fs.existsSync(out)) {
    log('⚠ APK नहीं बना' + (prevMeta ? ' (पिछला v' + prevMeta.versionName + ' ही लगा)' : '') + ':\n' + ((r.stderr || '') + (r.stdout || '')).split(/\r?\n/).filter(Boolean).slice(-15).join('\n'));
    return publish();
  }
  fs.mkdirSync(DIST, { recursive: true });
  fs.copyFileSync(out, path.join(DIST, APK_NAME));
  const d = new Date();
  const meta = {
    file: APK_NAME, versionCode: code, versionName: name, size: fs.statSync(out).size, hash,
    date: String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(),
    signed: key ? 'release' : 'debug'
  };
  fs.writeFileSync(path.join(DIST, 'apk.json'), JSON.stringify(meta, null, 2), 'utf8');
  publish();
  log('APK तैयार v' + name + ' — ' + (meta.size / 1048576).toFixed(1) + ' MB, ' + Math.round((Date.now() - t0) / 1000) + 's → deploy/app/' + APK_NAME);
  return true;
}

if (require.main === module) build({ force: process.argv.includes('--force') });
module.exports = { build };
