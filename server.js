// ============================================================
// Zero-dependency Node server
// Serves the site + saves entries to data/registrations.csv
// ============================================================
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const CSV = path.join(DATA_DIR, 'registrations.csv');

const HEAD = ['Timestamp', 'EmpID', 'Name', 'Mobile', 'Gender', 'Route', 'PickupLocation', 'Food', 'Shift', 'TravelDays'];
const FIELDS = ['empId', 'name', 'mobile', 'gender', 'route', 'pickup', 'food', 'shift', 'days'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const esc = v => {
  v = String(v);
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};

function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else cell += ch;
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0]) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }

  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function ensureStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(CSV)) fs.writeFileSync(CSV, HEAD.join(',') + '\n');
  } catch (err) {
    console.error("⚠️ Failed to create data directory or CSV file:", err.message);
  }
}

function readAll() {
  ensureStore();
  if (!fs.existsSync(CSV)) return [];
  
  const content = fs.readFileSync(CSV, 'utf8');
  return parseCSV(content)
    .slice(1)
    .filter(r => r.length >= FIELDS.length + 1)
    .map(r => ({
      time: r[0],
      empId: r[1],
      name: r[2],
      mobile: r[3],
      gender: r[4],
      route: r[5],
      pickup: r[6],
      food: r[7],
      shift: r[8],
      days: r[9]
    }));
}

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function handleRegister(req, res) {
  let body = '';

  req.on('data', d => {
    body += d;
    if (body.length > 100000) req.destroy();
  });

  req.on('end', () => {
    try {
      let d;
      try { d = JSON.parse(body); }
      catch { return sendJSON(res, 400, { error: 'Invalid data format.' }); }

      for (const f of FIELDS) {
        d[f] = String(d[f] ?? '').trim().replace(/[\r\n]+/g, ' ').slice(0, 120);
      }

      if (FIELDS.some(f => !d[f])) {
        return sendJSON(res, 400, { error: 'Please fill in every field.' });
      }

      if (!/^[6-9]\d{9}$/.test(d.mobile)) {
        return sendJSON(res, 400, { error: 'Enter a valid 10-digit mobile number.' });
      }

      ensureStore();

      if (readAll().some(r => r.empId.toLowerCase() === d.empId.toLowerCase())) {
        return sendJSON(res, 409, { error: `Employee ID ${d.empId} is already registered.` });
      }

      const stamp = new Date().toLocaleString('en-IN', { hour12: false });
      const line = [stamp, d.empId, d.name, d.mobile, d.gender, d.route, d.pickup, d.food, d.shift, d.days]
        .map(esc)
        .join(',');

      // Attempt to write to the CSV file safely
      try {
        fs.appendFileSync(CSV, line + '\n');
        sendJSON(res, 201, { ok: true });
      } catch (err) {
        console.error("⚠️ File write error:", err.message);
        sendJSON(res, 500, { error: 'Could not save to CSV. Check file permissions.' });
      }

    } catch (err) {
      console.error("⚠️ Server Error:", err);
      sendJSON(res, 500, { error: 'Internal Server Error. Please check your terminal.' });
    }
  });

  req.on('error', () => sendJSON(res, 400, { error: 'Upload failed.' }));
}

function serveStatic(req, res) {
  let pathname = decodeURIComponent(req.url.split('?')[0]);
  if (pathname === '/') pathname = '/index.html';

  const file = path.join(ROOT, path.normalize(pathname));
  const blocked =
    file === path.join(ROOT, 'server.js') ||
    file === DATA_DIR ||
    file.startsWith(DATA_DIR + path.sep);

  if (!file.startsWith(ROOT + path.sep) || blocked) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    return res.end('Forbidden');
  }

  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }

    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(buf);
  });
}

// Ensure data folder exists before the server even starts
ensureStore();

const server = http.createServer((req, res) => {
  const pathname = req.url.split('?')[0];

  if (pathname === '/api/registrations') {
    if (req.method !== 'GET') return sendJSON(res, 405, { error: 'Method not allowed.' });
    return sendJSON(res, 200, readAll());
  }

  if (pathname === '/api/register') {
    if (req.method !== 'POST') return sendJSON(res, 405, { error: 'Method not allowed.' });
    return handleRegister(req, res);
  }

  if (pathname.startsWith('/api/')) {
    return sendJSON(res, 404, { error: 'Unknown endpoint.' });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    return res.end('Method not allowed');
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`\n  🚀 Engie Picnic registration running →  http://localhost:${PORT}\n`);
});
