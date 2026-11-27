const API_BASE = '/api';

function getAuthHeaders() {
  const token = localStorage.getItem('leakloop_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function getAuthOnlyHeader() {
  const token = localStorage.getItem('leakloop_token');
  const headers = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// Auth
export async function login(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to log in');
  return data;
}

export async function getMe() {
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: getAuthHeaders()
  });
  if (!res.ok) throw new Error('Session invalid');
  return res.json();
}

export async function getPlumbers() {
  const res = await fetch(`${API_BASE}/auth/plumbers`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  return data.plumbers || [];
}

// Locations
export async function getLocations() {
  const res = await fetch(`${API_BASE}/locations`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch locations');
  return data.locations || [];
}

export async function getLocation(id) {
  const res = await fetch(`${API_BASE}/locations/${id}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch location');
  return data.location;
}

export async function getAllQRCodes() {
  const res = await fetch(`${API_BASE}/locations/qr/all`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch QR codes');
  return data.locations || [];
}

export async function createLocation(locationData) {
  const res = await fetch(`${API_BASE}/locations`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(locationData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create location');
  return data;
}

export async function updateLocation(id, locationData) {
  const res = await fetch(`${API_BASE}/locations/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(locationData)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update location');
  return data;
}

// Tickets & Reporting (Public User)
export async function checkActiveLeakAtLocation(locationId) {
  const res = await fetch(`${API_BASE}/tickets/active-by-location/${locationId}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to check active leaks');
  return data;
}

export async function reportLeak(formData) {
  let res;
  try {
    res = await fetch(`${API_BASE}/tickets`, {
      method: 'POST',
      body: formData
    });
  } catch (netErr) {
    throw new Error('Network error: Unable to reach the campus server. Please ensure your phone is connected to the same Wi-Fi.');
  }

  let data = {};
  try {
    data = await res.json();
  } catch (parseErr) {
    throw new Error(`Server returned status ${res.status}. Please try again.`);
  }

  if (!res.ok) {
    const error = new Error(data.error || 'Failed to submit report');
    error.status = res.status;
    error.existingTicket = data.existingTicket;
    throw error;
  }
  return data;
}

export async function trackTicket(ticketNumber) {
  const res = await fetch(`${API_BASE}/tickets/track/${encodeURIComponent(ticketNumber)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to find ticket');
  return data.ticket;
}

export async function alertStillLeaking(ticketId) {
  const res = await fetch(`${API_BASE}/tickets/${ticketId}/still-leaking`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to alert maintenance');
  return data;
}

export async function verifyFix(ticketId, isFixed, feedbackNote = '') {
  const res = await fetch(`${API_BASE}/tickets/${ticketId}/verify-fix`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isFixed, feedbackNote })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to submit verification');
  return data;
}

// Plumber Tasks
export async function getPlumberTasks() {
  const res = await fetch(`${API_BASE}/plumber/tasks`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load plumber tasks');
  return data.tasks || [];
}

export async function startPlumberWork(ticketId) {
  const res = await fetch(`${API_BASE}/plumber/tasks/${ticketId}/start-work`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to start work');
  return data;
}

export async function uploadPlumberAfterPhoto(ticketId, formData) {
  const res = await fetch(`${API_BASE}/plumber/tasks/${ticketId}/upload-after-photo`, {
    method: 'POST',
    headers: getAuthOnlyHeader(),
    body: formData
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to upload photo proof');
  return data;
}

export async function markPlumberFixed(ticketId) {
  const res = await fetch(`${API_BASE}/plumber/tasks/${ticketId}/mark-fixed`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to mark ticket as fixed');
  return data;
}

// Monthly Inspections
export async function getInspections(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') query.append(k, v);
  });
  const res = await fetch(`${API_BASE}/inspections?${query.toString()}`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load inspections');
  return data;
}

export async function getInspectionStats(month) {
  const url = month ? `${API_BASE}/inspections/stats?month=${encodeURIComponent(month)}` : `${API_BASE}/inspections/stats`;
  const res = await fetch(url, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load inspection stats');
  return data;
}

export async function submitInspection(id, formData) {
  const res = await fetch(`${API_BASE}/inspections/${id}/submit`, {
    method: 'POST',
    headers: getAuthOnlyHeader(),
    body: formData
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to submit inspection');
  return data;
}

export async function generateInspections() {
  const res = await fetch(`${API_BASE}/inspections/generate`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to generate inspections');
  return data;
}

// Notifications
export async function getNotifications() {
  const res = await fetch(`${API_BASE}/notifications`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load notifications');
  return data;
}

export async function markNotificationRead(id) {
  const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  return res.json();
}

export async function markAllNotificationsRead() {
  const res = await fetch(`${API_BASE}/notifications/read-all`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  return res.json();
}

// Admin APIs
export async function getAdminDashboard() {
  const res = await fetch(`${API_BASE}/admin/dashboard`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load dashboard metrics');
  return data.metrics;
}

export async function getAdminTickets(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') params.append(k, v);
  });
  const res = await fetch(`${API_BASE}/admin/tickets?${params.toString()}`, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load tickets');
  return data.tickets || [];
}

export async function reassignPlumber(ticketId, plumberId) {
  const res = await fetch(`${API_BASE}/admin/tickets/${ticketId}/reassign`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ plumber_id: plumberId })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to reassign plumber');
  return data;
}

export async function getMonthlyReport(month) {
  const url = month ? `${API_BASE}/admin/reports/monthly?month=${encodeURIComponent(month)}` : `${API_BASE}/admin/reports/monthly`;
  const res = await fetch(url, {
    headers: getAuthHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load monthly report');
  return data;
}

export async function updateSettings(settingsObj) {
  const res = await fetch(`${API_BASE}/settings`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(settingsObj)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update settings');
  return data;
}

// Settings & Time Engine
export async function getSettings() {
  const res = await fetch(`${API_BASE}/settings`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to fetch settings');
  return data;
}

export async function skipTime(hours = 24) {
  const res = await fetch(`${API_BASE}/settings/time-skip`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hours })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to advance time');
  return data;
}

export async function resetTime() {
  const res = await fetch(`${API_BASE}/settings/time-reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to reset time');
  return data;
}
