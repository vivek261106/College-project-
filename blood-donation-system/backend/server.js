/**
 * Blood Donation Management System - Backend Server
 * Built with plain Node.js (no external packages required).
 * Run with: node server.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const url = require('url');

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

// ---------- Simple JSON "database" helpers ----------

function readDB() {
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return JSON.parse(raw);
}

function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// ---------- Utility helpers ----------

function sendJSON(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

// removes password field before sending user objects to client
function publicUser(user) {
  const { password, ...rest } = user;
  return rest;
}

// Adds 90 days to a date string (YYYY-MM-DD) -> returns YYYY-MM-DD
function addDays(dateStr, days) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

// ---------- API Route Handlers ----------

async function handleRegister(req, res) {
  const body = await readRequestBody(req);
  const { role, name, email, password, phone, city, bloodGroup, age, hospitalName } = body;

  if (!role || !name || !email || !password) {
    return sendJSON(res, 400, { error: 'Missing required fields.' });
  }
  if (role !== 'donor' && role !== 'recipient') {
    return sendJSON(res, 400, { error: 'Role must be donor or recipient.' });
  }
  if (role === 'donor' && !bloodGroup) {
    return sendJSON(res, 400, { error: 'Blood group is required for donors.' });
  }

  const db = readDB();
  const existing = db.users.find(
    u => u.email.toLowerCase() === email.toLowerCase() && u.role === role
  );
  if (existing) {
    return sendJSON(res, 409, { error: 'An account with this email already exists for this role.' });
  }

  const newUser = {
    id: db.nextUserId++,
    role,
    name,
    email,
    password: hashPassword(password),
    phone: phone || '',
    city: city || '',
    bloodGroup: role === 'donor' ? bloodGroup : undefined,
    age: role === 'donor' ? (age || '') : undefined,
    available: role === 'donor' ? true : undefined,
    lastDonationDate: role === 'donor' ? null : undefined,
    hospitalName: role === 'recipient' ? (hospitalName || '') : undefined
  };

  db.users.push(newUser);
  writeDB(db);

  return sendJSON(res, 201, { message: 'Registration successful.', user: publicUser(newUser) });
}

async function handleLogin(req, res) {
  const body = await readRequestBody(req);
  const { email, password, role } = body;

  if (!email || !password || !role) {
    return sendJSON(res, 400, { error: 'Missing required fields.' });
  }

  const db = readDB();
  const user = db.users.find(
    u => u.email.toLowerCase() === email.toLowerCase() && u.role === role
  );

  if (!user || user.password !== hashPassword(password)) {
    return sendJSON(res, 401, { error: 'Invalid email or password.' });
  }

  return sendJSON(res, 200, { message: 'Login successful.', user: publicUser(user) });
}

function handleSearchDonors(req, res, query) {
  const { bloodGroup, city } = query;
  const db = readDB();

  let donors = db.users.filter(u => u.role === 'donor' && u.available);

  if (bloodGroup) {
    donors = donors.filter(d => d.bloodGroup === bloodGroup);
  }
  if (city) {
    donors = donors.filter(d => d.city.toLowerCase().includes(city.toLowerCase()));
  }

  return sendJSON(res, 200, { donors: donors.map(publicUser) });
}

async function handleUpdateAvailability(req, res, donorId) {
  const body = await readRequestBody(req);
  const { available } = body;
  if (typeof available !== 'boolean') {
    return sendJSON(res, 400, { error: 'available must be true or false.' });
  }

  const db = readDB();
  const donor = db.users.find(u => u.id === Number(donorId) && u.role === 'donor');
  if (!donor) {
    return sendJSON(res, 404, { error: 'Donor not found.' });
  }

  donor.available = available;
  writeDB(db);

  return sendJSON(res, 200, { message: 'Availability updated.', user: publicUser(donor) });
}

async function handleCreateRequest(req, res) {
  const body = await readRequestBody(req);
  const { recipientId, donorId, unitsNeeded, urgency, message } = body;

  if (!recipientId || !donorId || !unitsNeeded) {
    return sendJSON(res, 400, { error: 'recipientId, donorId and unitsNeeded are required.' });
  }

  const db = readDB();
  const recipient = db.users.find(u => u.id === Number(recipientId) && u.role === 'recipient');
  const donor = db.users.find(u => u.id === Number(donorId) && u.role === 'donor');
  if (!recipient || !donor) {
    return sendJSON(res, 404, { error: 'Recipient or donor not found.' });
  }

  const request = {
    id: db.nextRequestId++,
    recipientId: Number(recipientId),
    donorId: Number(donorId),
    recipientName: recipient.name,
    recipientPhone: recipient.phone,
    hospitalName: recipient.hospitalName || '',
    donorName: donor.name,
    bloodGroup: donor.bloodGroup,
    unitsNeeded: Number(unitsNeeded),
    urgency: urgency || 'Normal',
    message: message || '',
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  db.requests.push(request);
  writeDB(db);

  return sendJSON(res, 201, { message: 'Blood request sent successfully.', request });
}

function handleGetRequests(req, res, query) {
  const { role, userId } = query;
  if (!role || !userId) {
    return sendJSON(res, 400, { error: 'role and userId are required.' });
  }

  const db = readDB();
  let requests;
  if (role === 'recipient') {
    requests = db.requests.filter(r => String(r.recipientId) === String(userId));
  } else if (role === 'donor') {
    requests = db.requests.filter(r => String(r.donorId) === String(userId));
  } else {
    return sendJSON(res, 400, { error: 'role must be donor or recipient.' });
  }

  requests = requests.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return sendJSON(res, 200, { requests });
}

async function handleUpdateRequest(req, res, requestId) {
  const body = await readRequestBody(req);
  const { status } = body;
  const validStatuses = ['accepted', 'declined', 'completed'];
  if (!validStatuses.includes(status)) {
    return sendJSON(res, 400, { error: 'status must be one of: ' + validStatuses.join(', ') });
  }

  const db = readDB();
  const request = db.requests.find(r => r.id === Number(requestId));
  if (!request) {
    return sendJSON(res, 404, { error: 'Request not found.' });
  }

  request.status = status;

  // When a donation is completed, update the donor's record:
  // set last donation date to today and mark them unavailable until the
  // standard 90-day rest period has passed.
  if (status === 'completed') {
    const donor = db.users.find(u => u.id === request.donorId);
    if (donor) {
      const today = new Date().toISOString().split('T')[0];
      donor.lastDonationDate = today;
      donor.available = false;
      donor.nextEligibleDate = addDays(today, 90);
    }
  }

  writeDB(db);

  return sendJSON(res, 200, { message: 'Request updated.', request });
}

function handleGetDonationHistory(req, res, query) {
  const { donorId } = query;
  if (!donorId) {
    return sendJSON(res, 400, { error: 'donorId is required.' });
  }
  const db = readDB();
  const history = db.requests
    .filter(r => String(r.donorId) === String(donorId) && r.status === 'completed')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return sendJSON(res, 200, { history });
}

// ---------- Static file serving for frontend ----------

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(FRONTEND_DIR, filePath);

  // Prevent directory traversal outside the frontend folder
  if (!filePath.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/html' });
      return res.end('<h1>404 - Page Not Found</h1><p><a href="/">Go home</a></p>');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

// ---------- Main request router ----------

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const query = parsed.query;

  if (req.method === 'OPTIONS') {
    return sendJSON(res, 200, {});
  }

  try {
    if (pathname === '/api/register' && req.method === 'POST') {
      return await handleRegister(req, res);
    }
    if (pathname === '/api/login' && req.method === 'POST') {
      return await handleLogin(req, res);
    }
    if (pathname === '/api/donors' && req.method === 'GET') {
      return handleSearchDonors(req, res, query);
    }
    if (pathname.match(/^\/api\/donors\/\d+\/availability$/) && req.method === 'PUT') {
      const id = pathname.split('/')[3];
      return await handleUpdateAvailability(req, res, id);
    }
    if (pathname === '/api/requests' && req.method === 'POST') {
      return await handleCreateRequest(req, res);
    }
    if (pathname === '/api/requests' && req.method === 'GET') {
      return handleGetRequests(req, res, query);
    }
    if (pathname.match(/^\/api\/requests\/\d+$/) && req.method === 'PUT') {
      const id = pathname.split('/').pop();
      return await handleUpdateRequest(req, res, id);
    }
    if (pathname === '/api/donations' && req.method === 'GET') {
      return handleGetDonationHistory(req, res, query);
    }
    if (pathname.startsWith('/api/')) {
      return sendJSON(res, 404, { error: 'API route not found.' });
    }

    // Anything else -> serve frontend static files
    return serveStatic(req, res, pathname);
  } catch (err) {
    console.error(err);
    return sendJSON(res, 500, { error: 'Internal server error.' });
  }
});

server.listen(PORT, () => {
  console.log('==============================================');
  console.log('  Blood Donation Management System is running!');
  console.log(`  Open your browser at: http://localhost:${PORT}`);
  console.log('==============================================');
});
