/* ═══════════════════════════════════════════════════════════════
   MOBILE ENGINE — Web Worker (UI thread से अलग; app कभी hang नहीं होता)

   • website वाला ही Code.gs यहाँ चलता है (ID बनाना, owner, folders —
     सारे नियम हूबहू वही), पर data-layer offline-first है:
       base   = server की आख़िरी ज्ञात copy ('main' workbook)  — IndexedDB
       outbox = फ़ोन पर किए गए बदलाव (key-आधारित ops)          — IndexedDB
       work   = base + outbox  (Code.gs इसी पर पढ़ता/लिखता है)
   • internet मिलते ही outbox → server (row-number नहीं, ID से पंक्ति
     ढूँढकर), फिर ताज़ा data pull।
   • फोटो/दस्तावेज़ पहले फ़ोन में (IndexedDB) — sync पर Supabase Storage।
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ── worker में browser-globals के shim (platform/Code.gs के लिए) ── */
self.window = self;
(function () {
  var m = {};
  self.localStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem: function (k, v) { m[k] = String(v); },
    removeItem: function (k) { delete m[k]; },
    clear: function () { m = {}; }
  };
})();

importScripts('platform.js', 'code.js');

/* Code.gs का in-memory cache — pull/rebuild पर पूरा साफ़ करना है */
CacheService = (function () {
  var mem = {};
  var api = {
    get: function (k) { var e = mem[k]; if (!e) return null; if (e.exp < Date.now()) { delete mem[k]; return null; } return e.v; },
    put: function (k, v, ttl) { mem[k] = { v: String(v), exp: Date.now() + (ttl || 600) * 1000 }; },
    remove: function (k) { delete mem[k]; },
    removeAll: function (keys) { (keys || []).forEach(function (k) { delete mem[k]; }); },
    _clear: function () { mem = {}; }
  };
  return { getScriptCache: function () { return api; }, getUserCache: function () { return api; }, _api: api };
})();

/* ═══════════════ IndexedDB ═══════════════ */
var IDB = (function () {
  var dbp = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open('rms-mobile', 1);
      r.onupgradeneeded = function () {
        var db = r.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(store, mode), s = t.objectStore(store), out;
        out = fn(s);
        t.oncomplete = function () { res(out && 'result' in out ? out.result : undefined); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error || new Error('IDB abort')); };
      });
    });
  }
  return {
    get: function (store, k) { return tx(store, 'readonly', function (s) { return s.get(k); }); },
    put: function (store, k, v) { return tx(store, 'readwrite', function (s) { s.put(v, k); }); },
    del: function (store, k) { return tx(store, 'readwrite', function (s) { s.delete(k); }); },
    keys: function (store) { return tx(store, 'readonly', function (s) { return s.getAllKeys(); }); },
    clear: function (store) { return tx(store, 'readwrite', function (s) { s.clear(); }); }
  };
})();

/* ═══════════════ state ═══════════════ */
var ENG = {
  meta: { api: '', token: '', user: '', role: '', name: '', lastSync: 0, lastStamp: '' },
  base: null,        // { sheetName: rows[][] }
  work: null,
  outbox: [],
  files: {},         // tmpId → {name, mime, folder, size, created}
  log: [],           // sync घटनाएँ (आख़िरी 60)
  pushingUpTo: 0,    // outbox[0..n) अभी server पर जा रहे हैं — इनमें merge नहीं
  syncing: false,
  needLogin: false,
  online: true,
  lastError: '',
  progress: null,
  timer: null,
  backoff: 0,
  seq: 0
};

function nowIso() { return new Date().toISOString(); }
function clone(o) {
  if (o == null) return o;
  try { return structuredClone(o); } catch (e) { return JSON.parse(JSON.stringify(o)); }
}
function addLog(kind, msg) {
  ENG.log.unshift({ t: Date.now(), kind: kind, msg: String(msg) });
  if (ENG.log.length > 60) ENG.log.length = 60;
  IDB.put('kv', 'log', ENG.log).catch(function () {});
}
function S(v) { return v === null || v === undefined ? '' : String(v); }
function trimS(v) { return S(v).trim(); }

/* ═══════════════ ops — key-आधारित बदलाव ═══════════════
   हर op row-number के बजाय पंक्ति की पहली cell (ID) + पुरानी पूरी पंक्ति (m)
   से अपनी पंक्ति पहचानता है; cells column-नाम से लिखे जाते हैं। इसलिए
   server पर बीच में rows जुड़ें/हटें या columns खिसकें — सही जगह लिखा जाता है। */

function hdrOf(rows) { return (rows[0] || []).map(trimS); }
function colKey(hdr, i) { return hdr[i] ? hdr[i] : ('#' + (i + 1)); }

/* key (पहली cell) + m (पुरानी पंक्ति) से row index (0-आधारित, ≥1) ढूँढो; न मिले तो -1 */
function findRow(rows, k, m, strict) {
  var cand = [], i;
  for (i = 1; i < rows.length; i++) {
    if (k !== '' && trimS((rows[i] || [])[0]) === k) cand.push(i);
  }
  if (k === '' && m) {
    for (i = 1; i < rows.length; i++) if (sameRow(rows[i], m)) return i;
    return -1;
  }
  if (!cand.length) return -1;
  if (cand.length === 1 || !m) return cand[0];
  for (i = 0; i < cand.length; i++) if (sameRow(rows[cand[i]], m)) return cand[i];
  return strict ? -1 : cand[0];     // एक ही ID की कई पंक्तियाँ — delete में अंदाज़ा नहीं लगाते
}
function sameRow(a, b) {
  a = a || []; b = b || [];
  var n = Math.max(a.length, b.length);
  for (var i = 0; i < n; i++) if (S(a[i]) !== S(b[i])) return false;
  return true;
}
/* column-नाम → index; header में न हो तो (server mode में) अंत में नया column */
function colIndex(sheetRows, name, emit, sheetName) {
  if (name.charAt(0) === '#') return parseInt(name.slice(1), 10) - 1;
  var hdr = hdrOf(sheetRows);
  var i = hdr.indexOf(name);
  if (i >= 0) return i;
  if (!sheetRows[0]) sheetRows[0] = [];
  var pos = sheetRows[0].length;
  sheetRows[0][pos] = name;
  if (emit) emit({ op: 'setCells', args: { ss: 'main', sheet: sheetName, row: 1, col: pos + 1, values: [[name]] } });
  return pos;
}
function sheetOf(sheets, name, emit) {
  if (!Object.prototype.hasOwnProperty.call(sheets, name)) {
    sheets[name] = [];
    if (emit) emit({ op: 'ensureSheet', args: { ss: 'main', sheet: name } });
  }
  return sheets[name];
}

var ID_COL = /(_ID|_No)$/i;

/* op को किसी sheets-object पर लागू करो।
   emit दिया हो (server push) तो API calls भी बनाओ; ctx.serverMode में ID-टकराव सुलझाओ।
   लौटाता है: {skipped?:reason, remap?:{col,old,neu}} */
function applyOp(sheets, op, emit, ctx) {
  var rows, i, r, hdr;
  switch (op.t) {
    case 'ensureSheet':
      sheetOf(sheets, op.s, emit);
      return {};

    case 'deleteSheet':
      if (Object.prototype.hasOwnProperty.call(sheets, op.s)) {
        delete sheets[op.s];
        if (emit) emit({ op: 'deleteSheet', args: { ss: 'main', sheet: op.s } });
      }
      return {};

    case 'clearSheet':
      sheets[op.s] = [];
      if (emit) {
        emit({ op: 'deleteSheet', args: { ss: 'main', sheet: op.s } });
        emit({ op: 'ensureSheet', args: { ss: 'main', sheet: op.s } });
      }
      return {};

    case 'hdr': {                      // header में column नाम सुनिश्चित करो
      rows = sheetOf(sheets, op.s, emit);
      hdr = hdrOf(rows);
      if (hdr.indexOf(op.v) >= 0) return { skipped: 'exists' };
      if (!rows[0]) rows[0] = [];
      var pos = op.c - 1;
      if (emit && trimS(rows[0][pos]) !== '') pos = rows[0].length;   // server पर वह जगह भरी है → अंत में
      while (rows[0].length < pos) rows[0].push('');
      rows[0][pos] = op.v;
      if (emit) emit({ op: 'setCells', args: { ss: 'main', sheet: op.s, row: 1, col: pos + 1, values: [[op.v]] } });
      return {};
    }

    case 'appendRaw': {                // ख़ाली sheet की पहली (header) पंक्ति
      rows = sheetOf(sheets, op.s, emit);
      if (rows.length && emit) return { skipped: 'header exists' };
      rows.push(op.raw.slice());
      if (emit) emit({ op: 'appendRow', args: { ss: 'main', sheet: op.s, cells: op.raw } });
      return {};
    }

    case 'append': {
      rows = sheetOf(sheets, op.s, emit);
      if (!rows.length) {                    // header ही नहीं — positional
        rows.push(op.raw.slice());
        if (emit) emit({ op: 'appendRow', args: { ss: 'main', sheet: op.s, cells: op.raw } });
        return {};
      }
      var out = [], res = {};
      // ID-टकराव: server पर यही ID किसी दूसरी पंक्ति की है?
      if (ctx && ctx.serverMode && op.h[0] && ID_COL.test(op.h[0]) && trimS(op.raw[0]) !== '') {
        var key = trimS(op.raw[0]);
        var ex = findRow(rows, key, null);
        if (ex >= 0) {
          var hdrS = hdrOf(rows), same = true;
          for (i = 0; i < op.raw.length; i++) {
            var nm = op.h[i]; if (!nm) continue;
            var ci = hdrS.indexOf(nm);
            if (ci >= 0 && S(rows[ex][ci]) !== S(op.raw[i])) { same = false; break; }
          }
          if (same) return { skipped: 'already applied' };     // पिछली बार पहुँच गया था
          var neu = newIdLike(key, rows, ctx);
          res.remap = { col: op.h[0], old: key, neu: neu };
          op.raw[0] = neu;
        }
      }
      for (i = 0; i < op.raw.length; i++) {
        var idx = op.h[i] ? colIndex(rows, op.h[i], emit, op.s) : i;
        while (out.length < idx) out.push('');
        out[idx] = op.raw[i];
      }
      for (i = 0; i < out.length; i++) if (out[i] === undefined) out[i] = '';
      rows.push(out);
      if (emit) emit({ op: 'appendRow', args: { ss: 'main', sheet: op.s, cells: out } });
      return res;
    }

    case 'set': {
      rows = sheetOf(sheets, op.s, emit);
      r = findRow(rows, op.k, op.m);
      if (r < 0) return { skipped: 'row not found: ' + op.s + ' / ' + (op.k || '?') };
      var line = rows[r] || (rows[r] = []);
      var minC = Infinity, maxC = -1, names = Object.keys(op.cells);
      var idxs = names.map(function (nm) { return colIndex(rows, nm, emit, op.s); });
      names.forEach(function (nm, j) {
        var c = idxs[j];
        while (line.length <= c) line.push('');
        line[c] = op.cells[nm];
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      });
      if (emit && maxC >= 0) {
        var span = [];
        for (i = minC; i <= maxC; i++) span.push(line[i] === undefined ? '' : line[i]);
        emit({ op: 'setCells', args: { ss: 'main', sheet: op.s, row: r + 1, col: minC + 1, values: [span] } });
      }
      return {};
    }

    case 'del': {
      rows = sheetOf(sheets, op.s, emit);
      r = findRow(rows, op.k, op.m, true);
      if (r < 0) return { skipped: 'already deleted' };
      rows.splice(r, 1);
      if (emit) emit({ op: 'deleteRow', args: { ss: 'main', sheet: op.s, row: r + 1 } });
      return {};
    }

    case 'delWhere': {
      rows = sheetOf(sheets, op.s, emit);
      var c2 = hdrOf(rows).indexOf(op.c);
      if (c2 < 0) return { skipped: 'no column' };
      var any = false;
      for (i = rows.length - 1; i >= 1; i--) {
        if (S((rows[i] || [])[c2]) === op.v) { rows.splice(i, 1); any = true; }
      }
      if (emit && any) emit({ op: 'deleteRowsWhere', args: { ss: 'main', sheet: op.s, col: c2 + 1, value: op.v } });
      return {};
    }

    case 'fileDel':
      if (emit) emit({ op: 'deleteFile', args: { id: op.id }, soft: true });
      return {};
  }
  return { skipped: 'unknown op ' + op.t };
}

/* टकराने वाली ID जैसी नई ID: 'PRJ004' → PRJ00x, '12' → 13… (server + local + outbox सब देखकर) */
function newIdLike(old, rows, ctx) {
  var m = /^(.*?)(\d+)$/.exec(old);
  var prefix = m ? m[1] : old + '-', width = m ? m[2].length : 1;
  var numeric = /^\d+$/.test(old);
  var used = {};
  function mark(v) {
    v = trimS(v);
    var n;
    if (numeric) n = parseInt(v.replace(/\D/g, ''), 10);          // genRoadId_ जैसा — केवल अंक देखो
    else { if (v.indexOf(prefix) !== 0) return; n = parseInt(v.slice(prefix.length), 10); }
    if (!isNaN(n)) used[n] = 1;
  }
  rows.forEach(function (rw, i) { if (i) mark((rw || [])[0]); });
  var wr = ENG.work && ctx && ctx.sheet ? (ENG.work[ctx.sheet] || []) : [];
  wr.forEach(function (rw, i) { if (i) mark((rw || [])[0]); });
  ENG.outbox.forEach(function (o) { if (o.raw) mark(o.raw[0]); });
  var n = 1;
  if (numeric) { while (used[n]) n++; }                     // Road ID: सबसे छोटा ख़ाली अंक (website जैसा)
  else { Object.keys(used).forEach(function (k) { if (+k >= n) n = +k + 1; }); }
  var s = String(n);
  while (s.length < width) s = '0' + s;
  return prefix + s;
}

/* ID बदली तो आगे के सभी ops में भी बदलो (Road_ID, Road_IDs, Project_ID… जैसे columns) */
function remapOps(ops, rm) {
  var family = rm.col.replace(/s$/, '');                        // Road_ID
  function fix(v, colName) {
    if (v === null || v === undefined) return v;
    var sv = String(v);
    if (!colName || !(colName === family || colName === family + 's' || colName === 'Res_ID' || colName === '#1' || colName === rm.col)) return v;
    if (trimS(sv) === rm.old) return rm.neu;
    if (sv.indexOf(',') >= 0) return sv.split(',').map(function (x) { return trimS(x) === rm.old ? rm.neu : x; }).join(',');
    return v;
  }
  ops.forEach(function (o) {
    if (o.raw && o.h) o.raw = o.raw.map(function (v, i) { return fix(v, o.h[i] || ('#' + (i + 1))); });
    if (o.cells) Object.keys(o.cells).forEach(function (nm) { o.cells[nm] = fix(o.cells[nm], nm); });
    if (o.k !== undefined && o.kc && (o.kc === family || o.kc === rm.col) && o.k === rm.old) o.k = rm.neu;
    if (o.m && o.mh) o.m = o.m.map(function (v, i) { return fix(v, o.mh[i] || ('#' + (i + 1))); });
  });
}

/* ═══════════════ outbox में op जोड़ना (+ merge) ═══════════════ */
function pushOp(op) {
  var ob = ENG.outbox, last = ob.length - 1;
  if (last >= ENG.pushingUpTo && last >= 0) {
    var p = ob[last];
    // लगातार एक ही पंक्ति पर set → एक op
    if (op.t === 'set' && p.t === 'set' && p.s === op.s && p.k === op.k && op.k !== '') {
      Object.keys(op.cells).forEach(function (k) { p.cells[k] = op.cells[k]; });
      return;
    }
    // अभी-अभी जोड़ी पंक्ति पर set → append में ही मिला दो
    if (op.t === 'set' && p.t === 'append' && p.s === op.s && op.k !== '' && trimS(p.raw[0]) === op.k) {
      Object.keys(op.cells).forEach(function (nm) {
        var i = p.h.indexOf(nm);
        if (nm.charAt(0) === '#') i = parseInt(nm.slice(1), 10) - 1;
        if (i < 0) { i = p.raw.length; p.h[i] = nm; }
        while (p.raw.length <= i) p.raw.push('');
        p.raw[i] = op.cells[nm];
      });
      return;
    }
  }
  op.oid = (++ENG.seq) + '-' + Date.now().toString(36);   // 'id' नहीं — fileDel का अपना id field है
  op.at = Date.now();
  ob.push(op);
}

/* ═══════════════ offline Sheet / Spreadsheet (Code.gs इन्हीं से बात करता है) ═══════════════ */
function OSheet(ss, name) { this.ss = ss; this.name = name; }
OSheet.prototype = Object.create(SBSheet_.prototype);
OSheet.prototype.constructor = OSheet;
OSheet.prototype._rows = function () {
  if (!Object.prototype.hasOwnProperty.call(ENG.work, this.name)) ENG.work[this.name] = [];
  return ENG.work[this.name];
};
OSheet.prototype._setCells = function (row, col, vals) {
  var rows = this._rows(), name = this.name;
  for (var r = 0; r < vals.length; r++) {
    var ri = row - 1 + r, line = vals[r] || [];
    if (ri === 0) {                                   // header
      for (var c = 0; c < line.length; c++) {
        var v = trimS(line[c]);
        if (!v) continue;
        var op = { t: 'hdr', s: name, c: col + c, v: v };
        pushOp(op); applyOp(ENG.work, op);
      }
      continue;
    }
    if (ri >= rows.length) {                          // पंक्ति अभी है ही नहीं → append
      while (rows.length < ri) { var blank = { t: 'append', s: name, raw: [''], h: hdrOf(rows).slice(0, 1) }; pushOp(blank); applyOp(ENG.work, blank); }
      var raw = [];
      for (var c1 = 0; c1 < col - 1; c1++) raw.push('');
      line.forEach(function (x) { raw.push(x); });
      var hh = hdrOf(rows);
      var ap = rows.length ? { t: 'append', s: name, raw: raw, h: hh.slice(0, raw.length) } : { t: 'appendRaw', s: name, raw: raw };
      pushOp(ap); applyOp(ENG.work, ap);
      continue;
    }
    var hdr = hdrOf(rows), cur = rows[ri] || [], cells = {}, changed = false;
    for (var c2 = 0; c2 < line.length; c2++) {
      var ci = col - 1 + c2;
      if (S(cur[ci]) === S(line[c2])) continue;
      cells[colKey(hdr, ci)] = line[c2];
      changed = true;
    }
    if (!changed) continue;
    var sop = { t: 'set', s: name, k: trimS(cur[0]), kc: hdr[0] || '#1', m: cur.slice(), mh: hdr.slice(0, cur.length), cells: cells };
    pushOp(sop); applyOp(ENG.work, sop);
  }
};
OSheet.prototype._clearRange = function (row, col, nrows, ncols) {
  var vals = [];
  for (var r = 0; r < nrows; r++) { var l = []; for (var c = 0; c < ncols; c++) l.push(''); vals.push(l); }
  var rows = this._rows();
  // header साफ़ करना असामान्य है — सिर्फ़ data rows
  if (row === 1) { vals.shift(); row = 2; }
  vals = vals.slice(0, Math.max(0, rows.length - (row - 1)));
  if (vals.length) this._setCells(row, col, vals);
};
OSheet.prototype.setName = function () { throw new Error('मोबाइल में शीट का नाम नहीं बदला जा सकता'); };
OSheet.prototype.appendRow = function (arr) {
  var rows = this._rows(), raw = arr.map(sbVal_), op;
  if (!rows.length) op = { t: 'appendRaw', s: this.name, raw: raw };
  else op = { t: 'append', s: this.name, raw: raw, h: hdrOf(rows).slice(0, raw.length) };
  pushOp(op); applyOp(ENG.work, op);
  return this;
};
OSheet.prototype.deleteRow = function (rowIdx) {
  var rows = this._rows();
  if (rowIdx < 2 || rowIdx > rows.length) return this;
  var cur = rows[rowIdx - 1] || [], hdr = hdrOf(rows);
  var op = { t: 'del', s: this.name, k: trimS(cur[0]), kc: hdr[0] || '#1', m: cur.slice(), mh: hdr.slice(0, cur.length) };
  pushOp(op);
  rows.splice(rowIdx - 1, 1);              // local: ठीक वही पंक्ति (duplicate keys पर भी सही)
  return this;
};
OSheet.prototype.deleteRowsWhere = function (col, value) {
  var rows = this._rows(), hdr = hdrOf(rows), name = hdr[col - 1];
  var v = S(value);
  if (!name) {   // नाम-रहित column — एक-एक पंक्ति
    for (var i = rows.length - 1; i >= 1; i--) if (S((rows[i] || [])[col - 1]) === v) this.deleteRow(i + 1);
    return this;
  }
  var op = { t: 'delWhere', s: this.name, c: name, v: v };
  pushOp(op); applyOp(ENG.work, op);
  return this;
};
OSheet.prototype.clearContents = function () {
  var op = { t: 'clearSheet', s: this.name };
  pushOp(op); applyOp(ENG.work, op);
  return this;
};

function OSpreadsheet(id) { this.id = id; }
OSpreadsheet.prototype.getId = function () { return this.id; };
OSpreadsheet.prototype.getUrl = function () { return ''; };
OSpreadsheet.prototype.getName = function () { return 'Road Management System'; };
OSpreadsheet.prototype.getSheetByName = function (name) {
  return Object.prototype.hasOwnProperty.call(ENG.work, name) ? new OSheet(this, name) : null;
};
OSpreadsheet.prototype.insertSheet = function (name) {
  name = name || ('Sheet' + (Object.keys(ENG.work).length + 1));
  if (!Object.prototype.hasOwnProperty.call(ENG.work, name)) {
    var op = { t: 'ensureSheet', s: name };
    pushOp(op); applyOp(ENG.work, op);
  }
  return new OSheet(this, name);
};
OSpreadsheet.prototype.getSheets = function () {
  var self2 = this;
  return Object.keys(ENG.work).map(function (n) { return new OSheet(self2, n); });
};
OSpreadsheet.prototype.deleteSheet = function (sheet) {
  var op = { t: 'deleteSheet', s: sheet.getName() };
  pushOp(op); applyOp(ENG.work, op);
  return this;
};

var OSBApp = {
  getActiveSpreadsheet: function () { return new OSpreadsheet('main'); },
  openById: function (id) {
    if (String(id) === 'main') return new OSpreadsheet('main');
    throw new Error('यह भाग (भुगतान/MB) अभी मोबाइल ऐप में उपलब्ध नहीं है');
  },
  create: function () { throw new Error('मोबाइल ऐप में नई workbook नहीं बनती'); },
  flush: function () {},
  getUi: SBUi_.getUi,
  newDataValidation: SBUi_.newDataValidation
};

/* ── फ़ाइलें: offline में पहले फ़ोन में, sync पर Storage ── */
function OFile(rec) { this.rec = rec || {}; }
OFile.prototype.getId = function () { return this.rec.id; };
OFile.prototype.getName = function () { return this.rec.name || ''; };
OFile.prototype.getUrl = function () { return this.rec.url || ''; };
OFile.prototype.setName = function () { return this; };
OFile.prototype.setSharing = function () { return this; };
OFile.prototype.moveTo = function () { return this; };
OFile.prototype.getLastUpdated = function () { return new Date(); };
OFile.prototype.getBlob = function () { throw new Error('मोबाइल में उपलब्ध नहीं'); };
OFile.prototype.makeCopy = function () { throw new Error('मोबाइल में उपलब्ध नहीं'); };
OFile.prototype.setTrashed = function (flag) {
  if (!flag) return this;
  var id = String(this.rec.id || '');
  if (id.indexOf('tmp-') === 0) { dropPendingFile(id); return this; }
  pushOp({ t: 'fileDel', id: id });
  return this;
};

function OFolder(path) { this.path = String(path || ''); }
OFolder.prototype = Object.create(SBFolder_.prototype);
OFolder.prototype.constructor = OFolder;
OFolder.prototype.getId = function () { return this.path || 'root'; };
OFolder.prototype.getName = function () { var p = this.path.split('/'); return p[p.length - 1] || 'root'; };
OFolder.prototype.getUrl = function () { return ''; };
OFolder.prototype.createFolder = function (name) { return new OFolder(this.path ? this.path + '/' + name : String(name)); };
OFolder.prototype.getFoldersByName = function (name) {
  var f = this.createFolder(name), done = false;
  return { hasNext: function () { return !done; }, next: function () { done = true; return f; } };
};
OFolder.prototype.createFile = function (blob) {
  var p = self.__PENDING;
  if (!p) throw new Error('फ़ाइल डेटा नहीं मिला');
  self.__PENDING = null;
  var rec = { name: blob.getName() || p.name || 'file', mime: blob.getContentType() || p.mime, folder: this.path, size: p.size || 0, created: nowIso() };
  ENG.files[p.tmpId] = rec;
  return new OFile({ id: p.tmpId, name: rec.name, url: 'pending://' + p.tmpId });
};
OFolder.prototype.getFiles = function () { return { hasNext: function () { return false; }, next: function () { return null; } }; };
OFolder.prototype.getFilesByName = OFolder.prototype.getFiles;
OFolder.prototype.getFilesByType = OFolder.prototype.getFiles;
OFolder.prototype.setTrashed = function () { return this; };
OFolder.prototype.setSharing = function () { return this; };

var ODrive = {
  Access: SBDrive.Access,
  Permission: SBDrive.Permission,
  getRootFolder: function () { return new OFolder(''); },
  getFolderById: function (id) { return new OFolder(id === 'root' ? '' : String(id || '')); },
  createFolder: function (name) { return new OFolder(String(name)); },
  getFileById: function (id) { return new OFile({ id: String(id || '').trim() }); }
};

SBApp = OSBApp;
SBDrive = ODrive;

/* ═══════════════ persistence ═══════════════ */
var _saveT = null;
function saveOutbox() {
  return Promise.all([
    IDB.put('kv', 'outbox', ENG.outbox),
    IDB.put('kv', 'files', ENG.files),
    IDB.put('kv', 'seq', ENG.seq)
  ]);
}
function saveMeta() { return IDB.put('kv', 'meta', ENG.meta); }
function saveBase() { return IDB.put('kv', 'base', ENG.base); }

function rebuildWork() {
  ENG.work = clone(ENG.base || {});
  ENG.outbox.forEach(function (op) { try { applyOp(ENG.work, op); } catch (e) { console.warn('replay', e); } });
  CacheService._api._clear();
}

function dropPendingFile(tmpId) {
  delete ENG.files[tmpId];
  IDB.del('files', tmpId).catch(function () {});
}

/* ═══════════════ network ═══════════════ */
function apiUrl() { return (ENG.meta.api || '').replace(/\/+$/, '') + '/api/db'; }

function api(op, args, opt) {
  opt = opt || {};
  var ctrl = new AbortController();
  var to = setTimeout(function () { ctrl.abort(); }, opt.timeout || 45000);
  return fetch(apiUrl(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ op: op, token: opt.noToken ? undefined : ENG.meta.token, args: args || {} }),
    signal: ctrl.signal,
    cache: 'no-store'
  }).then(function (res) {
    return res.text().then(function (t) {
      var j = null;
      try { j = JSON.parse(t); } catch (e) {}
      if (res.status === 401) { var e1 = new Error('सत्र समाप्त — दोबारा लॉगिन करें'); e1.auth = true; throw e1; }
      if (!j || j.ok !== true) {
        var e2 = new Error((j && j.error) || ('सर्वर त्रुटि (' + res.status + ')'));
        e2.status = res.status; e2.server = true;
        throw e2;
      }
      return j.result;
    });
  }, function (err) {
    var e3 = new Error(err && err.name === 'AbortError' ? 'सर्वर से जवाब नहीं मिला (समय समाप्त)' : 'इंटरनेट/सर्वर से संपर्क नहीं');
    e3.net = true;
    throw e3;
  }).finally(function () { clearTimeout(to); });
}

/* batch op (नया backend) — न हो तो एक-एक call */
var BATCH_OK = null;
function execCalls(calls) {
  if (!calls.length) return Promise.resolve();
  if (BATCH_OK !== false && calls.length > 1) {
    return api('batch', { calls: calls.map(function (c) { return { op: c.op, args: c.args, soft: !!c.soft }; }) }, { timeout: 60000 })
      .then(function () { BATCH_OK = true; })
      .catch(function (e) {
        if (e.server && /अज्ञात op|unknown op/i.test(e.message)) { BATCH_OK = false; return execCalls(calls); }
        throw e;
      });
  }
  var p = Promise.resolve();
  calls.forEach(function (c) {
    p = p.then(function () {
      return api(c.op, c.args).catch(function (e) { if (c.soft && e.server) return null; throw e; });
    });
  });
  return p;
}

/* बड़ी फ़ाइल: signed URL पर सीधे PUT (progress सहित) */
function putBlob(url, blob, mime, onProg) {
  return new Promise(function (res, rej) {
    var x = new XMLHttpRequest();
    x.open('PUT', url, true);
    x.setRequestHeader('content-type', mime || 'application/octet-stream');
    x.setRequestHeader('x-upsert', 'true');
    x.timeout = 10 * 60 * 1000;
    x.upload.onprogress = function (e) { if (e.lengthComputable && onProg) onProg(e.loaded / e.total); };
    x.onload = function () { if (x.status >= 200 && x.status < 300) res(); else { var er = new Error('Storage त्रुटि ' + x.status); er.server = true; rej(er); } };
    x.onerror = function () { var er = new Error('अपलोड के बीच इंटरनेट टूट गया'); er.net = true; rej(er); };
    x.ontimeout = function () { var er = new Error('अपलोड समय समाप्त'); er.net = true; rej(er); };
    x.send(blob);
  });
}

/* ═══════════════ status → UI ═══════════════ */
function pendingCount() { return ENG.outbox.length + Object.keys(ENG.files).length; }
function status() {
  return {
    syncing: ENG.syncing,
    online: ENG.online,
    pending: ENG.outbox.length,
    pendingFiles: Object.keys(ENG.files).length,
    lastSync: ENG.meta.lastSync,
    needLogin: ENG.needLogin,
    error: ENG.lastError,
    progress: ENG.progress,
    user: ENG.meta.user, name: ENG.meta.name, role: ENG.meta.role,
    loggedIn: !!ENG.meta.token,
    api: ENG.meta.api,
    hasData: !!ENG.base
  };
}
function emitStatus() { self.postMessage({ type: 'status', status: status() }); }
function emitChanged(reason) { self.postMessage({ type: 'changed', reason: reason || '' }); }

/* ═══════════════ SYNC ═══════════════ */
function scheduleSync(ms) {
  if (ENG.timer) clearTimeout(ENG.timer);
  ENG.timer = setTimeout(function () { ENG.timer = null; sync({}); }, ms == null ? 1500 : ms);
}

var _syncP = null;
function sync(opt) {
  opt = opt || {};
  if (_syncP) { ENG.again = true; return _syncP; }     // चलते सिंक के बीच नया बदलाव → ख़त्म होते ही फिर
  if (!ENG.meta.token || !ENG.meta.api) return Promise.resolve(status());
  if (ENG.needLogin) return Promise.resolve(status());
  ENG.syncing = true; ENG.lastError = ''; emitStatus();
  _syncP = (async function () {
    try {
      var bad = await uploadFiles(!!opt.manual);      // कोई एक फ़ाइल अटके तो भी बाकी सब आगे बढ़ता है
      await pushOutbox();
      await pull(!!opt.force);
      if (bad) { ENG.lastError = bad + ' फ़ाइल नहीं जा सकी — सिंक केंद्र में देखें'; scheduleSync(120000); }
      ENG.meta.lastSync = Date.now();
      ENG.backoff = 0;
      ENG.online = true;
      await saveMeta();
    } catch (e) {
      ENG.lastError = e.message || String(e);
      if (e.auth) { ENG.needLogin = true; addLog('auth', ENG.lastError); }
      else if (e.net) { ENG.online = false; }
      else addLog('error', ENG.lastError);
      // दोबारा कोशिश — बढ़ते अंतराल पर
      if (!e.auth) {
        ENG.backoff = Math.min((ENG.backoff || 15000) * 2, 5 * 60 * 1000);
        scheduleSync(ENG.backoff);
      }
    } finally {
      ENG.syncing = false; ENG.progress = null; ENG.pushingUpTo = 0;
      _syncP = null;
      if (ENG.again) { ENG.again = false; if (!ENG.needLogin && ENG.online) scheduleSync(400); }
      emitStatus();
    }
    return status();
  })();
  return _syncP;
}

// फ़ोन में रखी फ़ाइल → Blob (नया रूप: ArrayBuffer; पुराना: Blob)
function storedBlob(r) {
  if (!r) return null;
  if (r.buf) return new Blob([r.buf], { type: r.mime || 'application/octet-stream' });
  return r.blob || null;
}

/* op में (लिखे जाने वाले हिस्से में) अभी अपलोड न हुई फ़ाइल? — m (पुरानी पंक्ति) नहीं देखते */
function opText(op) { return JSON.stringify([op.raw || 0, op.cells || 0]); }
function opPending(op) { return opText(op).indexOf('pending://') >= 0; }
function fileUsed(ref) { return ENG.outbox.some(function (o) { return opText(o).indexOf(ref) >= 0; }); }
/* storage key के लिए सादा अंग्रेज़ी नाम (असली नाम registerFile व शीट में रहता है) */
function keyName(n) {
  var m = /^([\s\S]*?)(\.[A-Za-z0-9]{1,8})?$/.exec(String(n || ''));
  return ((m[1] || '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._-]+|[._-]+$/g, '').slice(0, 80) || 'file') + (m[2] || '').toLowerCase();
}

/* सिंक से पहले ही हटाई गई पंक्ति (जिसकी फ़ाइल अभी गई नहीं) — सर्वर ने उसे देखा ही नहीं,
   इसलिए जोड़ना + बदलना + हटाना तीनों रद्द, और फ़ाइल भी भूल जाओ */
function pruneDeleted() {
  if (ENG.pushingUpTo) return;
  for (var i = 0; i < ENG.outbox.length; i++) {
    var ob = ENG.outbox, a = ob[i];
    if (a.t !== 'append' || !opPending(a)) continue;
    var key = trimS(a.raw[0]), end = -1, dropEnd = false;
    for (var j = i + 1; j < ob.length; j++) {
      var o = ob[j];
      if (o.s !== a.s) continue;
      if (o.t === 'del' && key !== '' && o.k === key) { end = j; dropEnd = true; break; }
      if (o.t === 'delWhere') { var ci = a.h.indexOf(o.c); if (ci >= 0 && S(a.raw[ci]) === o.v) { end = j; break; } }
      if (o.t === 'deleteSheet' || o.t === 'clearSheet') { end = j; break; }
    }
    if (end < 0) continue;
    var gone = [];
    ENG.outbox = ob.filter(function (x, n) {
      var rm = n === i || (n > i && n < end && x.t === 'set' && x.s === a.s && x.k === key) || (n === end && dropEnd);
      if (rm) gone.push(x);
      return !rm;
    });
    forgetFiles(gone);
    i--;
  }
}
function forgetFiles(ops) {
  var m = ops.map(opText).join(' ').match(/pending:\/\/[A-Za-z0-9-]+/g) || [];
  m.forEach(function (ref) { if (!fileUsed(ref)) dropPendingFile(ref.slice(10)); });
}

/* अटकी फ़ाइल छोड़ दो: दस्तावेज़/फोटो की पंक्ति ही हटेगी; आदेश आदि की पंक्ति बिना फ़ाइल के रहेगी */
var FILE_ROWS = { '4_Documents': 1, '15_Personal_Docs': 1 };
function dropFileOps(tmp) {
  var ref = 'pending://' + tmp, keys = {};
  ENG.outbox.forEach(function (o) { if (o.t === 'append' && FILE_ROWS[o.s] && opText(o).indexOf(ref) >= 0) keys[o.s + '|' + trimS(o.raw[0])] = 1; });
  ENG.outbox = ENG.outbox.filter(function (o) { return !keys[o.s + '|' + (o.raw ? trimS(o.raw[0]) : S(o.k))]; });
  replaceEverywhere(ref, '');
  dropPendingFile(tmp);
  rebuildWork();
}

/* हर फ़ाइल अलग: एक में त्रुटि आए तो उसे छोड़कर अगली। लौटाता है — कितनी नहीं जा सकीं */
async function uploadFiles(manual) {
  pruneDeleted();
  // पंक्ति में ज़िक्र है पर फ़ाइल फ़ोन में रही ही नहीं (पहले हटाई गई) → उसे मत ढूँढो
  (ENG.outbox.map(opText).join(' ').match(/pending:\/\/[A-Za-z0-9-]+/g) || []).forEach(function (r) { if (!ENG.files[r.slice(10)]) dropFileOps(r.slice(10)); });
  var ids = Object.keys(ENG.files), bad = 0, netErr = 0;
  for (var i = 0; i < ids.length; i++) {
    var tmp = ids[i], rec = ENG.files[tmp];
    if (!rec) continue;                                             // इसी बीच हटा दी गई
    var ref = 'pending://' + tmp;
    if (!fileUsed(ref)) {
      // किसी पंक्ति में नहीं: हटाई जा चुकी (या पंक्ति अभी बन रही है — इसलिए थोड़ा रुककर)
      if (!(Date.now() - Date.parse(rec.created) < 10 * 60000)) { dropPendingFile(tmp); await saveOutbox(); }
      continue;
    }
    if (rec.err && !manual && Date.now() < (rec.next || 0)) { bad++; continue; }
    try {
      var srec = await IDB.get('files', tmp), sblob = storedBlob(srec);
      if (!sblob) { addLog('error', 'फ़ाइल फ़ोन में नहीं मिली, इसलिए छोड़ी: ' + rec.name); dropFileOps(tmp); await saveOutbox(); emitChanged('drop'); continue; }
      ENG.progress = { label: rec.name, index: i + 1, total: ids.length, frac: 0 };
      emitStatus();
      var sig = await api('signUpload', { name: keyName(rec.name), thumb: !!srec.thumb });
      var lastEmit = 0;
      await putBlob(sig.uploadUrl, sblob, rec.mime, function (f) {
        if (ENG.progress) ENG.progress.frac = f;
        var t = Date.now(); if (t - lastEmit > 400) { lastEmit = t; emitStatus(); }
      });
      // छोटी झलक — न जा सके तो भी फोटो नहीं रुकती (सूची में पूरी फोटो दिख जाती है)
      if (srec.thumb && sig.thumbUrl) await putBlob(sig.thumbUrl, new Blob([srec.thumb], { type: 'image/jpeg' }), 'image/jpeg').catch(function () {});
      var reg = await api('registerFile', { id: sig.id, path: sig.path, name: rec.name, folder: rec.folder, mime: rec.mime, size: sblob.size });
      netErr = 0;
      if (!fileUsed(ref)) {                                         // अपलोड के बीच ही हटा दी गई
        dropPendingFile(tmp); await saveOutbox();
        await api('deleteFile', { id: sig.id }).catch(function () {});
        continue;
      }
      // outbox + local copy में pending:// → असली URL
      replaceEverywhere(ref, (reg && reg.url) || '');
      delete ENG.files[tmp];
      await IDB.del('files', tmp);
      await saveOutbox();
      addLog('ok', 'फ़ाइल अपलोड: ' + rec.name);
    } catch (e) {
      if (e.auth) throw e;
      if (e.net && (++netErr >= 2 || self.navigator.onLine === false)) throw e;   // सच में internet नहीं
      bad++;
      rec.err = e.message || String(e);
      rec.tries = (rec.tries || 0) + 1;
      rec.next = e.net ? 0 : Date.now() + Math.min(60000 * Math.pow(2, rec.tries - 1), 30 * 60000);
      addLog('error', rec.name + ' — ' + rec.err + ' (बाकी फ़ाइलें नहीं रुकेंगी)');
      await saveOutbox();
    }
  }
  ENG.progress = null;
  return bad;
}
function replaceEverywhere(from, to) {
  function fix(v) { return (typeof v === 'string' && v.indexOf(from) >= 0) ? v.split(from).join(to) : v; }
  ENG.outbox.forEach(function (o) {
    if (o.raw) o.raw = o.raw.map(fix);
    if (o.cells) Object.keys(o.cells).forEach(function (k) { o.cells[k] = fix(o.cells[k]); });
    if (o.m) o.m = o.m.map(fix);
  });
  Object.keys(ENG.work || {}).forEach(function (sn) {
    (ENG.work[sn] || []).forEach(function (rw) { for (var i = 0; i < rw.length; i++) rw[i] = fix(rw[i]); });
  });
  CacheService._api._clear();
}

async function pushOutbox() {
  if (!ENG.outbox.length) return;
  var held = {}, heldOps = [];
  // जिस पंक्ति की फ़ाइल अभी नहीं गई — वह पंक्ति और उसी के आगे के बदलाव रुकें; बाकी सब जाएँ
  function keyOf(op) { return op.s + '|' + (op.raw ? trimS(op.raw[0]) : S(op.k)); }
  function mustHold(op) {
    if (opPending(op)) return true;
    if (op.t === 'set' || op.t === 'del' || op.t === 'append') return !!held[keyOf(op)];
    if (op.t === 'delWhere') return heldOps.some(function (h) { if (h.s !== op.s || !h.raw) return false; var ci = h.h ? h.h.indexOf(op.c) : -1; return ci >= 0 && S(h.raw[ci]) === op.v; });
    if (op.t === 'deleteSheet' || op.t === 'clearSheet') return heldOps.some(function (h) { return h.s === op.s; });
    return false;
  }
  if (ENG.outbox.every(opPending)) return;
  var server = (await api('loadAll', { ss: 'main' }, { timeout: 90000 })) || {};
  var queue = ENG.outbox.slice();                  // इस बार इतने ops; बीच में नए आएँ तो अगली बार
  ENG.pushingUpTo = queue.length;
  var total = queue.length, sent = 0, at = 0;
  ENG.progress = { label: 'बदलाव भेजे जा रहे हैं', index: 0, total: total, frac: 0 };
  emitStatus();
  while (at < queue.length) {
    // छोटे समूह: एक server-call (batch) में कई ops
    var calls = [], batch = [];
    while (at < queue.length && batch.length < 12 && calls.length < 30) {
      var op = queue[at++];
      if (mustHold(op)) { held[keyOf(op)] = 1; heldOps.push(op); continue; }
      var res = applyOp(server, op, function (c) { calls.push(c); }, { serverMode: true, sheet: op.s });
      if (res.skipped && res.skipped !== 'already applied' && res.skipped !== 'exists') addLog('skip', 'छोड़ा (' + op.s + '): ' + res.skipped);
      if (res.remap) {
        remapOps(ENG.outbox.slice(ENG.outbox.indexOf(op) + 1), res.remap);
        addLog('warn', res.remap.col + ' "' + res.remap.old + '" पहले ही किसी और ने ले ली थी — नई ID "' + res.remap.neu + '" दी गई');
        self.postMessage({ type: 'toast', msg: 'ID बदली: ' + res.remap.old + ' → ' + res.remap.neu + ' (टकराव)' });
      }
      batch.push(op);
    }
    if (!batch.length) continue;
    await execCalls(calls);
    batch.forEach(function (o) { var x = ENG.outbox.indexOf(o); if (x >= 0) { ENG.outbox.splice(x, 1); ENG.pushingUpTo--; } });
    sent += batch.length;
    ENG.progress.index = sent; ENG.progress.frac = sent / total;
    await saveOutbox();
    emitStatus();
  }
  ENG.pushingUpTo = 0;
  if (sent) addLog('ok', sent + ' बदलाव सर्वर पर पहुँचे');
}

async function pull(force) {
  // server पर कुछ बदला ही नहीं तो पूरा download मत करो
  var st = '';
  try { st = (await api('mainStamp', {})) || ''; }
  catch (e) { if (e.auth || e.net) throw e; }      // पुराना backend (op नहीं) — हमेशा पूरा pull
  if (!force && ENG.base && st && st === ENG.meta.lastStamp) return;
  var data = await api('loadAll', { ss: 'main' }, { timeout: 90000 });
  ENG.base = data || {};
  ENG.meta.lastStamp = st;
  await saveBase();
  rebuildWork();
  emitChanged('pull');
}

/* ═══════════════ UI के लिए data ═══════════════ */
function snapshot() {
  var p = getPrimaryData();
  var s = getSecondaryData();
  return {
    roads: p.roads, projects: p.projects, letters: p.letters,
    sections: s.sections, projRoads: s.projRoads, docs: s.docs, finance: s.finance,
    plan: s.plan, bills: s.bills, workTypes: s.workTypes, roadTypes: s.roadTypes,
    surfaces: s.surfaces, docCats: s.docCats,
    surveys: s.surveys || [], surveyPts: s.surveyPts || [],
    ofc: s.ofc || { departments: [], officers: [], roadLinks: [] },
    tasks: s.tasks || [], personal: (function () { try { return getPersonalDocs() || []; } catch (e) { return []; } })(),
    me: { user: ENG.meta.user, name: ENG.meta.name, role: ENG.meta.role }
  };
}

/* Code.gs के वे functions जिन्हें app बुला सकता है */
var ALLOWED = {
  addRoad: 1, updateRoad: 1, dumpRoad: 1, restoreRoad: 1,
  addProject: 1, updateProject: 1, saveProjectDocSettings: 1,
  addRoadToProject: 1, updateProjectRoad: 1, deleteProjectRoad: 1,
  updateDocumentMeta: 1, mobDeleteDoc: 1,
  saveSurvey: 1, deleteSurvey: 1, saveSurveyPoint: 1, deleteSurveyPoint: 1,
  setPhotoAddress: 1,
  saveTask: 1, setTaskStatus: 1, deleteTask: 1, addAllotment: 1, deletePersonalDoc: 1,
  setProjRoadStatus: 1, renameTaskHead: 1,
  addOfficerOFC: 1, ofcSaveRecord: 1, ofcLinkRoadOfficer: 1, ofcUnlinkRoadOfficer: 1
};
/* फ़ाइल के साथ चलने वाले functions (फ़ाइल पहले फ़ोन में, फिर सिंक) */
var UPLOAD_FN = { uploadFileToDrive: 1, uploadPersonalDoc: 1, uploadTaskFile: 1 };

function callCode(fn, args) {
  if (!ALLOWED[fn]) throw new Error('अनुमति नहीं: ' + fn);
  if (!ENG.work) throw new Error('डेटा अभी लोड नहीं हुआ — पहले internet से एक बार sync करें');
  var res = (fn === 'mobDeleteDoc' ? mobDeleteDoc : self[fn]).apply(null, args || []);
  CacheService._api._clear();
  return res;
}

/* दस्तावेज़ हटाना — Doc_ID के साथ फ़ाइल-link भी मिलाकर (एक ही Doc_ID की कई पंक्तियाँ हो सकती हैं) */
function mobDeleteDoc(docId, link) {
  var ss = SBApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('4_Documents');
  if (!sheet) return { success: false, msg: 'दस्तावेज़ सूची नहीं मिली' };
  var vals = sheet.getDataRange().getValues();
  var hdr = vals[0].map(function (h) { return String(h).trim(); });
  var dC = hdr.indexOf('Doc_ID'), lC = hdr.indexOf('Drive_Link');
  for (var r = 1; r < vals.length; r++) {
    if (trimS(vals[r][dC]) !== trimS(docId)) continue;
    if (link !== undefined && lC >= 0 && trimS(vals[r][lC]) !== trimS(link)) continue;
    var lnk = trimS(vals[r][lC]);
    sheet.deleteRow(r + 1);
    var still = sheet.getDataRange().getValues().some(function (row) { return trimS(row[lC]) === lnk; });
    if (!still && lnk) {
      var pm = /^pending:\/\/(.+)$/.exec(lnk);
      if (pm) dropPendingFile(pm[1]);
      else {
        var m = lnk.match(/\/(?:d|f)\/([a-zA-Z0-9_-]+)\//);
        if (m) pushOp({ t: 'fileDel', id: m[1] });
      }
    }
    return { success: true };
  }
  return { success: false, msg: 'दस्तावेज़ नहीं मिला' };
}

/* ═══════════════ message handler ═══════════════ */
var handlers = {
  init: async function (a) {
    ENG.meta = Object.assign(ENG.meta, (await IDB.get('kv', 'meta')) || {});
    if (a && a.defaultApi && !ENG.meta.api) ENG.meta.api = a.defaultApi;
    ENG.base = (await IDB.get('kv', 'base')) || null;
    ENG.outbox = (await IDB.get('kv', 'outbox')) || [];
    ENG.files = (await IDB.get('kv', 'files')) || {};
    ENG.seq = (await IDB.get('kv', 'seq')) || 0;
    ENG.log = (await IDB.get('kv', 'log')) || [];
    __CU = ENG.meta.user || '';
    __ROLE = ENG.meta.role || '';
    rebuildWork();
    if (ENG.meta.token) scheduleSync(300);
    return status();
  },

  login: async function (a) {
    var apiBase = String(a.api || ENG.meta.api || '').trim().replace(/\/+$/, '');
    if (!apiBase) throw new Error('सर्वर का पता दर्ज करें');
    // लोकल टेस्ट-सर्वर (इसी PC/emulator) http पर चलता है; बाकी सब https
    var isLocal = /^(https?:\/\/)?(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?(\/|$)/i.test(apiBase);
    apiBase = apiBase.replace(/^https?:\/\//i, '');
    apiBase = (isLocal ? 'http://' : 'https://') + apiBase;
    var prevApi = ENG.meta.api;
    ENG.meta.api = apiBase;
    var r;
    try {
      r = await api('login', { user: a.user, pass: a.pass, device: 'mobile' }, { noToken: true, timeout: 30000 });
    } catch (e) { ENG.meta.api = prevApi; throw e; }
    if (!r || !r.success) { ENG.meta.api = prevApi; return { success: false, message: (r && r.message) || 'लॉगिन विफल' }; }
    var uname = String(a.user || '').trim();
    if (ENG.meta.user && ENG.meta.user !== uname && pendingCount() > 0 && !a.discard) {
      ENG.meta.api = prevApi;
      return { success: false, needDiscard: true, message: '"' + ENG.meta.user + '" के ' + pendingCount() + ' बदलाव अभी sync नहीं हुए। पहले उसी user से लॉगिन करके sync करें, या उन्हें हटाकर आगे बढ़ें।' };
    }
    if (ENG.meta.user && ENG.meta.user !== uname) {
      ENG.outbox = []; ENG.files = {}; await IDB.clear('files'); await saveOutbox();
      ENG.meta.lastStamp = '';
    }
    ENG.meta.token = r.token; ENG.meta.user = uname; ENG.meta.role = r.role || 'user'; ENG.meta.name = r.name || uname;
    __CU = uname; __ROLE = ENG.meta.role;
    ENG.needLogin = false; ENG.lastError = '';
    await saveMeta();
    rebuildWork();
    // पहली बार — पूरा data लाओ
    await sync({ force: !ENG.base });
    return { success: true, status: status() };
  },

  logout: async function (a) {
    if (pendingCount() > 0 && !(a && a.force)) {
      return { success: false, message: pendingCount() + ' बदलाव अभी सर्वर पर नहीं गए हैं।' };
    }
    ENG.meta.token = ''; ENG.outbox = []; ENG.files = {};
    await IDB.clear('files'); await saveOutbox(); await saveMeta();
    return { success: true };
  },

  status: async function () { return status(); },
  snapshot: async function () {
    var n = ENG.outbox.length;
    var snap = snapshot();
    if (ENG.outbox.length !== n) { await saveOutbox(); scheduleSync(2000); }   // पढ़ते समय कोई ज़रूरी sheet/column बना हो
    return snap;
  },

  call: async function (a) {
    var res = callCode(a.fn, a.args);
    pruneDeleted();
    await saveOutbox();
    emitStatus();
    scheduleSync(1200);
    return res;
  },

  /* फ़ाइल/फोटो: पहले फ़ोन में, फिर Code.gs से 4_Documents में पंक्ति */
  upload: async function (a) {
    if (!ENG.work) throw new Error('डेटा अभी लोड नहीं हुआ');
    var tmp = 'tmp-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    // Android WebView में File/Blob सीधे IndexedDB में नहीं लिखता ("InvalidBlob") — इसलिए bytes (ArrayBuffer) रखते हैं
    var buf = a.buf || (a.blob ? await a.blob.arrayBuffer() : null);
    if (!buf || !buf.byteLength) throw new Error('फ़ाइल खाली है या पढ़ी नहीं जा सकी');
    var size = buf.byteLength;
    await IDB.put('files', tmp, { buf: buf, thumb: a.thumb || null, name: a.meta.fileName, mime: a.meta.mimeType });
    self.__PENDING = { tmpId: tmp, size: size, name: a.meta.fileName, mime: a.meta.mimeType };
    var res;
    try {
      var ufn = a.fn && UPLOAD_FN[a.fn] ? a.fn : 'uploadFileToDrive';
      res = self[ufn](Object.assign({}, a.meta, { base64: '', pendingFile: true }));
    } finally { self.__PENDING = null; }
    if (!res || !res.success) { await IDB.del('files', tmp); delete ENG.files[tmp]; throw new Error((res && res.msg) || 'सहेजा नहीं जा सका'); }
    if (ENG.files[tmp]) ENG.files[tmp].size = size;
    CacheService._api._clear();
    await saveOutbox();
    emitStatus();
    scheduleSync(800);
    return res;
  },

  /* परियोजना के भुगतान (भुगतान प्रबंधन की स्प्रेडशीट — परियोजना के नाम से) — सिर्फ़ internet से पढ़ना */
  payments: async function (a) {
    var name = String((a && a.name) || '').trim();
    if (!name) return { found: false, payments: [] };
    var list = (await api('listSS', {})) || [];
    var m = list.filter(function (x) { return x && x.id !== 'main' && String(x.name || '').trim() === name; })[0];
    if (!m) return { found: false, payments: [] };
    var all = (await api('loadAll', { ss: m.id }, { timeout: 60000 })) || {};
    var rows = all.Payments || [];
    if (!rows.length) return { found: true, payments: [] };
    var H = (rows[0] || []).map(function (h) { return String(h).trim(); });
    var out = rows.slice(1).map(function (r) { var o = {}; H.forEach(function (k, i) { if (k) o[k] = r[i]; }); return o; })
      .filter(function (o) { return Object.keys(o).some(function (k) { return o[k] !== '' && o[k] != null; }); });
    return { found: true, payments: out, at: Date.now() };
  },

  pendingBlob: async function (a) {
    var r = await IDB.get('files', a.id);
    if (r && a.thumb && r.thumb) return { blob: new Blob([r.thumb], { type: 'image/jpeg' }), name: r.name, mime: 'image/jpeg' };
    return r ? { blob: storedBlob(r), name: r.name, mime: r.mime } : null;
  },

  sync: async function (a) {
    if (ENG.timer) { clearTimeout(ENG.timer); ENG.timer = null; }
    ENG.backoff = 0;
    return sync({ force: a && a.force, manual: true });
  },

  /* अटकी हुई एक फ़ाइल छोड़ना (सिंक केंद्र से) */
  dropFile: async function (a) {
    if (_syncP) { try { await _syncP; } catch (e) {} }
    if (ENG.files[a.id]) { addLog('warn', 'फ़ाइल छोड़ी गई: ' + ENG.files[a.id].name); dropFileOps(a.id); await saveOutbox(); ENG.lastError = ''; emitStatus(); emitChanged('drop'); scheduleSync(300); }
    return status();
  },

  setOnline: async function (a) {
    var was = ENG.online;
    ENG.online = !!a.online;
    if (ENG.online && (!was || pendingCount())) scheduleSync(500);
    emitStatus();
    return status();
  },

  resume: async function () {
    if (ENG.meta.token && !ENG.syncing) scheduleSync(300);
    return status();
  },

  syncInfo: async function () {
    var files = Object.keys(ENG.files).map(function (k) { return Object.assign({ id: k }, ENG.files[k]); });
    var ops = ENG.outbox.map(function (o) {
      return { t: o.t, s: o.s, k: o.k || (o.raw ? o.raw[0] : ''), at: o.at };
    });
    var bytes = 0;
    try { var est = await navigator.storage.estimate(); bytes = est.usage || 0; } catch (e) {}
    return { ops: ops, files: files, log: ENG.log, storage: bytes, status: status(), api: ENG.meta.api };
  },

  discardPending: async function () {
    ENG.outbox = []; ENG.files = {};
    await IDB.clear('files'); await saveOutbox();
    rebuildWork(); emitStatus(); emitChanged('discard');
    return status();
  }
};

self.onmessage = function (ev) {
  var m = ev.data || {};
  var h = handlers[m.cmd];
  if (!h) { self.postMessage({ type: 'reply', id: m.id, error: 'unknown cmd ' + m.cmd }); return; }
  Promise.resolve().then(function () { return h(m.args || {}); }).then(function (res) {
    self.postMessage({ type: 'reply', id: m.id, result: res });
  }, function (err) {
    self.postMessage({ type: 'reply', id: m.id, error: (err && err.message) || String(err) });
  });
};

self.addEventListener('online', function () { handlers.setOnline({ online: true }); });
self.addEventListener('offline', function () { ENG.online = false; emitStatus(); });
