// ═══════════════════════════════════════════════════════════════
//  लोकल सर्वर — वेबसाइट + /api/db इसी PC पर (http://localhost:8888)
//  चलाएँ:  node build\local-server.js   (emulator.bat इसे अपने-आप चलाता है)
//
//  • deploy\ फ़ोल्डर serve करता है (वेबसाइट, /app मोबाइल ऐप, APK)
//  • /api/db → असली netlify/functions/db.mjs (वही code जो Netlify पर चलता है)
//  • Supabase का पता और service key .env.local के SUPABASE_PROJECT_REF + SUPABASE_ACCESS_TOKEN से
//    Supabase से माँगे जाते हैं। ये सिर्फ़ memory में रहते हैं, कहीं लिखे नहीं जाते।
//  ⚠ यह ASLI Supabase डेटा से जुड़ा है — यहाँ किया बदलाव असली डेटा में जाता है।
//  • लोकल login-token अलग गुप्त-कुंजी से बनते हैं। वे सिर्फ़ इसी लोकल सर्वर पर चलते हैं।
// ═══════════════════════════════════════════════════════════════
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const PROJ = path.join(__dirname, '..');
const ROOT = path.join(PROJ, 'deploy');
const PORT = Number(process.argv[2] || process.env.PORT || 8888);

function readEnvLocal() {
  const p = path.join(PROJ, '.env.local'), env = {};
  if (!fs.existsSync(p)) return env;
  fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  });
  return env;
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.apk': 'application/vnd.android.package-archive', '.md': 'text/plain; charset=utf-8'
};

async function setupEnv() {
  const env = readEnvLocal();
  const ref = env.SUPABASE_PROJECT_REF, tok = env.SUPABASE_ACCESS_TOKEN;
  if (!ref || !tok) throw new Error('.env.local में SUPABASE_PROJECT_REF / SUPABASE_ACCESS_TOKEN नहीं');
  const r = await fetch('https://api.supabase.com/v1/projects/' + encodeURIComponent(ref) + '/api-keys?reveal=true',
    { headers: { Authorization: 'Bearer ' + tok } });
  if (!r.ok) throw new Error('Supabase से key नहीं मिली (HTTP ' + r.status + ')');
  const keys = await r.json();
  const svc = keys.find((k) => k.name === 'service_role') || keys.find((k) => k.type === 'secret');
  if (!svc || !svc.api_key) throw new Error('Supabase service key नहीं मिली');
  process.env.SUPABASE_URL = 'https://' + ref + '.supabase.co';
  process.env.SUPABASE_SERVICE_KEY = svc.api_key;
  process.env.APP_SECRET = crypto.randomBytes(32).toString('hex');   // सिर्फ़ लोकल token
  process.env.APP_USERS = '-';                                          // users app_users टेबल से
}

function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0]);
  let file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) {
    if (!path.extname(p) && fs.existsSync(file + '.html')) file += '.html';
    else { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('404'); }
  }
  const ext = path.extname(file).toLowerCase();
  const h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': 'no-cache' };
  if (/\/app\/apk\.json$/.test(p)) h['access-control-allow-origin'] = '*';
  res.writeHead(200, h);
  fs.createReadStream(file).pipe(res);
}

async function main() {
  await setupEnv();
  const handler = (await import(pathToFileURL(path.join(PROJ, 'netlify', 'functions', 'db.mjs')).href)).default;

  http.createServer(async (req, res) => {
    try {
      if (req.url.split('?')[0] === '/api/db') {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const body = Buffer.concat(chunks);
        const request = new Request('http://localhost:' + PORT + req.url, {
          method: req.method, headers: req.headers, body: /^(GET|HEAD)$/.test(req.method) ? undefined : body
        });
        const out = await handler(request, {});
        const headers = {};
        out.headers.forEach((v, k) => { headers[k] = v; });
        res.writeHead(out.status, headers);
        res.end(Buffer.from(await out.arrayBuffer()));
        console.log(new Date().toLocaleTimeString('en-IN') + '  /api/db  ' + out.status + '  ' + (body.toString('utf8').match(/"op"\s*:\s*"(\w+)"/) || [, req.method])[1]);
        return;
      }
      serveStatic(req, res, req.url);
    } catch (e) {
      console.error('ERROR', e && e.message);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: String(e && e.message) }));
    }
  }).listen(PORT, () => {
    console.log('लोकल सर्वर तैयार: http://localhost:' + PORT + '   (वेबसाइट)  ·  http://localhost:' + PORT + '/app   (मोबाइल ऐप)');
    console.log('⚠ यह असली Supabase डेटा से जुड़ा है। बंद करने के लिए यह खिड़की बंद करें (या Ctrl+C)।');
  });
}

main().catch((e) => { console.error('लोकल सर्वर शुरू नहीं हुआ: ' + e.message); process.exit(1); });
