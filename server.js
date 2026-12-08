'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const register = require('./api/register');
const registrations = require('./api/registrations');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, 'public');

const MAX_BODY_BYTES = 16384;

const PUBLIC_FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/css/style.css': ['css/style.css', 'text/css; charset=utf-8'],
  '/js/app.js': ['js/app.js', 'text/javascript; charset=utf-8'],
  '/js/config.js': ['js/config.js', 'text/javascript; charset=utf-8']
};

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'"
].join('; ');

function attachResponseHelpers(res) {
  res.status = code => {
    res.statusCode = code;
    return res;
  };

  res.json = payload => {
    if (res.writableEnded) return res;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(payload));

    return res;
  };
}

function sendText(res, code, text) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(text);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let chunks = [];
    let rejected = false;

    req.on('data', chunk => {
      if (rejected) return;

      size += chunk.length;

      if (size > MAX_BODY_BYTES) {
        rejected = true;
        chunks = [];

        const error = new Error('Request is too large.');
        error.status = 413;
        reject(error);
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!rejected) {
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });

    req.on('error', reject);

    req.on('aborted', () => {
      reject(new Error('Request aborted.'));
    });
  });
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required.');
  process.exit(1);
}

const server = http.createServer(async (req, res) => {
  attachResponseHelpers(res);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CSP);

  let pathname;

  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    return sendText(res, 400, 'Invalid request.');
  }

  try {
    if (pathname === '/api/register') {
      if (req.method === 'POST') {
        req.body = await readBody(req);
      }

      return await register(req, res);
    }

    if (pathname === '/api/registrations') {
      return await registrations(req, res);
    }

    if (pathname.startsWith('/api/')) {
      return res.status(404).json({ error: 'Unknown API endpoint.' });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return sendText(res, 405, 'Method not allowed.');
    }

    const file = PUBLIC_FILES[pathname];

    if (!file) {
      return sendText(res, 404, 'Not found.');
    }

    const [relativePath, contentType] = file;

    fs.readFile(path.join(ROOT, relativePath), (error, content) => {
      if (error) {
        return sendText(res, 404, 'Not found.');
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', content.length);
      res.setHeader('Cache-Control', 'no-cache');

      res.end(req.method === 'HEAD' ? undefined : content);
    });
  } catch (error) {
    if (res.writableEnded || res.destroyed) return;

    console.error('Request failed:', error.message);

    res.status(error.status || 500).json({
      error: error.status === 413
        ? 'Request is too large.'
        : 'Could not process the request.'
    });
  }
});

server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;

server.listen(PORT, HOST, () => {
  console.log(`Project Picnic local server listening on ${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));

  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
