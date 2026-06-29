/**
 * Sumoriya Organic — Backend Server
 * ----------------------------------
 * Zero-dependency Node.js server (uses only built-in modules).
 * No npm install needed. Run with:  node server.js
 *
 * What it does:
 *   - Serves the marketing website from /public  (http://localhost:3000)
 *   - Serves an admin leads dashboard at         /admin
 *   - Captures leads from the contact form:      POST /api/leads
 *   - Returns all captured leads as JSON:        GET  /api/leads
 *   - Persists leads to a simple JSON file:      leads.json
 *
 * This is intentionally framework-free so it runs anywhere Node is installed.
 * See README.md for production-hardening notes (real DB, auth, HTTPS).
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const LEADS_FILE = path.join(__dirname, 'leads.json');

/* ---------------------------------------------------------------------------
 * MIME types for static file serving
 * ------------------------------------------------------------------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8'
};

/* ---------------------------------------------------------------------------
 * Lead storage helpers (flat JSON file — simple + dependency-free)
 * ------------------------------------------------------------------------- */
function readLeads() {
  try {
    if (!fs.existsSync(LEADS_FILE)) return [];
    const raw = fs.readFileSync(LEADS_FILE, 'utf8').trim();
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.error('Could not read leads.json:', err.message);
    return [];
  }
}

function writeLeads(leads) {
  fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf8');
}

/* ---------------------------------------------------------------------------
 * Response helpers
 * ------------------------------------------------------------------------- */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS));
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8' }, CORS));
  res.end(text);
}

/* ---------------------------------------------------------------------------
 * Static file serving (with path-traversal protection)
 * ------------------------------------------------------------------------- */
function serveStatic(req, res, urlPath) {
  // Map "/" -> index.html and "/admin" -> admin.html
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';

  // Resolve and ensure the path stays inside PUBLIC_DIR
  const filePath = path.join(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    return sendText(res, 403, 'Forbidden');
  }

  fs.stat(filePath, function (err, stat) {
    if (err || !stat.isFile()) {
      return sendText(res, 404, '404 — Page not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ---------------------------------------------------------------------------
 * Lead validation
 * ------------------------------------------------------------------------- */
function validateLead(data) {
  const errors = [];
  const name = (data.name || '').toString().trim();
  const phone = (data.phone || '').toString().trim();

  if (name.length < 2) errors.push('Naam zaroori hai (kam se kam 2 akshar).');

  // Accept Indian mobile formats: digits, optional +91 / spaces / dashes
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.length < 10) errors.push('Sahi phone number daalein (kam se kam 10 digit).');

  return { errors, name, phone };
}

/* ---------------------------------------------------------------------------
 * API: collect request body
 * ------------------------------------------------------------------------- */
function collectBody(req, limit, cb) {
  let body = '';
  let aborted = false;
  req.on('data', function (chunk) {
    body += chunk;
    if (body.length > limit) {
      aborted = true;
      cb(new Error('Payload too large'));
      req.destroy();
    }
  });
  req.on('end', function () {
    if (!aborted) cb(null, body);
  });
}

/* ---------------------------------------------------------------------------
 * Request router
 * ------------------------------------------------------------------------- */
const server = http.createServer(function (req, res) {
  const url = req.url || '/';
  const method = req.method || 'GET';

  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, CORS);
    return res.end();
  }

  // ---- API: create a lead ----
  if (url === '/api/leads' && method === 'POST') {
    return collectBody(req, 100 * 1024, function (err, body) {
      if (err) return sendJSON(res, 413, { ok: false, error: 'Payload too large' });

      let data;
      try {
        data = JSON.parse(body || '{}');
      } catch (e) {
        return sendJSON(res, 400, { ok: false, error: 'Invalid JSON' });
      }

      const { errors, name, phone } = validateLead(data);
      if (errors.length) {
        return sendJSON(res, 422, { ok: false, errors: errors });
      }

      const lead = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        name: name,
        phone: phone,
        city: (data.city || '').toString().trim(),
        interest: (data.interest || '').toString().trim(),
        message: (data.message || '').toString().trim(),
        createdAt: new Date().toISOString()
      };

      try {
        const leads = readLeads();
        leads.push(lead);
        writeLeads(leads);
      } catch (e) {
        console.error('Failed to save lead:', e.message);
        return sendJSON(res, 500, { ok: false, error: 'Could not save lead' });
      }

      console.log('New lead captured:', lead.name, '| ' + lead.phone + ' | ' + (lead.interest || '-'));
      return sendJSON(res, 201, { ok: true, lead: lead });
    });
  }

  // ---- API: list all leads ----
  if (url === '/api/leads' && method === 'GET') {
    const leads = readLeads();
    // Newest first
    leads.sort(function (a, b) {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    return sendJSON(res, 200, { ok: true, count: leads.length, leads: leads });
  }

  // ---- API: simple health check ----
  if (url === '/api/health' && method === 'GET') {
    return sendJSON(res, 200, { ok: true, status: 'up', time: new Date().toISOString() });
  }

  // ---- Everything else: static files ----
  if (method === 'GET' || method === 'HEAD') {
    return serveStatic(req, res, url);
  }

  return sendText(res, 405, 'Method Not Allowed');
});

server.listen(PORT, function () {
  console.log('');
  console.log('  Sumoriya Organic server running');
  console.log('  ---------------------------------');
  console.log('  Website:  http://localhost:' + PORT);
  console.log('  Admin:    http://localhost:' + PORT + '/admin');
  console.log('  Leads API: http://localhost:' + PORT + '/api/leads');
  console.log('  Leads saved to: leads.json');
  console.log('');
  console.log('  Press Ctrl+C to stop.');
  console.log('');
});
