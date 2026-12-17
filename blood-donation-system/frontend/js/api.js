// Small helper wrapper around fetch() for talking to our backend API.
const API_BASE = '/api';

async function apiRequest(endpoint, method = 'GET', body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(API_BASE + endpoint, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

// ---------- Session helpers (kept simple using localStorage) ----------

function saveSession(user) {
  localStorage.setItem('bloodDonationUser', JSON.stringify(user));
}

function getSession() {
  const raw = localStorage.getItem('bloodDonationUser');
  return raw ? JSON.parse(raw) : null;
}

function clearSession() {
  localStorage.removeItem('bloodDonationUser');
}

function requireLogin(expectedRole) {
  const user = getSession();
  if (!user || user.role !== expectedRole) {
    window.location.href = 'index.html';
    return null;
  }
  return user;
}

function logout() {
  clearSession();
  window.location.href = 'index.html';
}

function showMessage(elementId, text, type) {
  const el = document.getElementById(elementId);
  el.textContent = text;
  el.className = 'message ' + type;
}
