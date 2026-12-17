// ═══════════════════════════════════════════════════════════════
//  Road Management — single-file app builder
//  चलाएँ:  node build\build-local.js   (या test.bat / push.bat)
//
//  क्या करता है:
//  1. Dashboard.html + Payment.html + Code.gs + build\*.js को जोड़कर
//     "Road Management.html" (एक-फ़ाइल app) बनाता है
//  2. deploy\ फ़ोल्डर ताज़ा करता है (index.html + Road Estimater)
//     — यही फ़ोल्डर hosting (Netlify/cPanel) पर जाता है
// ═══════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

const PROJ = path.join(__dirname, '..');     // प्रोजेक्ट root
const HERE = __dirname;                       // build folder

const dash     = fs.readFileSync(path.join(PROJ, 'Dashboard.html'), 'utf8');
const pay      = fs.readFileSync(path.join(PROJ, 'Payment.html'), 'utf8');
const codegs   = fs.readFileSync(path.join(PROJ, 'Code.gs'), 'utf8');
const platform = fs.readFileSync(path.join(HERE, 'platform-server.js'), 'utf8');
const bridge   = fs.readFileSync(path.join(HERE, 'payment-bridge.js'), 'utf8');
const boot     = fs.readFileSync(path.join(HERE, 'boot-client.js'), 'utf8');

// JS-string escape जो <script> block में 100% सुरक्षित हो
const LS = String.fromCharCode(8232);  // U+2028
const PS = String.fromCharCode(8233);  // U+2029
const esc = (s) => JSON.stringify(s)
  .split('<').join('\\u003c')
  .split(LS).join('\\u2028')
  .split(PS).join('\\u2029');

for (const [name, src] of [['bridge', bridge], ['boot', boot], ['platform', platform], ['Code.gs', codegs]]) {
  if (src.toLowerCase().indexOf('</' + 'script') !== -1) throw new Error(name + ' में raw close-tag है!');
}

const SO = '<' + 'script>';
const SC = '<' + '/script>';

// Payment.html में bridge inject (page-scripts से पहले)
const payLocal = pay.replace(/<head>/i, '<head>\n' + SO + '\n' + bridge + '\n' + SC);

// मुख्य पेज में boot inject (<body> के तुरंत बाद)
const injected =
  '\n' + SO + '\n' +
  'window.__SRC_PLATFORM__ = ' + esc(platform) + ';\n' +
  'window.__SRC_CODEGS__ = ' + esc(codegs) + ';\n' +
  'window.__PAYMENT_HTML__ = ' + esc(payLocal) + ';\n' +
  'window._BUILD_TS = ' + JSON.stringify(new Date().toLocaleString('en-IN')) + ';\n' +
  boot + '\n' +
  SC + '\n';

let out = dash.replace(/<body>/i, '<body>' + injected);
if (out === dash) throw new Error('Dashboard.html में <body> नहीं मिला!');

const outFile = path.join(PROJ, 'Road Management.html');
fs.writeFileSync(outFile, out, 'utf8');
console.log('[1/2] Road Management.html —', (out.length / 1024 / 1024).toFixed(2), 'MB');

// deploy फ़ोल्डर ताज़ा करें
const dep = path.join(PROJ, 'deploy');
fs.mkdirSync(dep, { recursive: true });
fs.copyFileSync(outFile, path.join(dep, 'index.html'));

// भुगतान-ऐप को असली URL (/payment.html) से भी सर्व करें — dashboard इसे srcdoc के बजाय इसी URL से
// iframe में लोड करता है (Edge/Chromium के srcdoc-iframe regression से बचाव)। सीधे खोलने पर dashboard पर भेज दो।
const payGuard = SO.replace('>', ' data-guard>') +
  'try{if(window.parent===window)location.replace("./");}catch(e){location.replace("./");}' +
  SC;
const payServed = payLocal.replace(/<head>/i, '<head>\n' + payGuard);
fs.writeFileSync(path.join(dep, 'payment.html'), payServed, 'utf8');

fs.cpSync(path.join(PROJ, 'Road Estimater'), path.join(dep, 'Road Estimater'), { recursive: true });

// सुरक्षा: deploy वाले Estimator में login-guard inject करें —
// सीधा URL खोलने पर बिना login मुख्य पेज पर भेज देता है।
// (source Road Estimater अछूता रहता है; guard सिर्फ़ deploy-copy में)
const estIdx = path.join(dep, 'Road Estimater', 'index.html');
let est = fs.readFileSync(estIdx, 'utf8');
const guard = SO.replace('>', ' data-guard>') +
  'try{if(!sessionStorage.getItem("rms_token")){document.documentElement.style.visibility="hidden";location.replace("../");}}catch(e){document.documentElement.style.visibility="hidden";location.replace("../");}' +
  SC;
est = est.replace(/<head>/i, '<head>\n' + guard);
// cache-busting — per-BUILD version (हर refresh पर cache से; सिर्फ़ नए build पर दोबारा download → live साइट तेज़)
const ver = Date.now().toString(36);
// source का per-load document.write loader → deploy में स्थिर versioned <script> (हर refresh पर app.js दोबारा download न हो)
est = est.replace(/<script>document\.write\([\s\S]*?<\/script>/, '<script src="app.js?v=' + ver + '"></script>');
est = est.replace(/src="app\.js"/g, 'src="app.js?v=' + ver + '"');
est = est.replace(/href="styles\.css"/g, 'href="styles.css?v=' + ver + '"');
fs.writeFileSync(estIdx, est, 'utf8');
console.log('[2/2] deploy\\ ताज़ा — index.html + Road Estimater (login-guard सहित)');

// मोबाइल ऐप — deploy\app (वेबसाइट पर /app) + mobile\www (Android APK)
require('./build-mobile.js').build();
require('./build-apk.js').build();
console.log('OK ✔');
