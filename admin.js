// SafeTrack admin panel
// Auth: Netlify Identity (real account creation + login, no code needed to
// manage users — the widget's "Invite users" / signup flow handles it).
// Data: same /.netlify/functions/devices endpoint the public map reads,
// but POST/DELETE require a signed-in user, which the function verifies
// via the Authorization header Netlify Identity attaches automatically.

const DEVICES_ENDPOINT = '/.netlify/functions/devices';

let currentUser = null;
let editingId = null;
let devicesCache = [];

// ---- Netlify Identity wiring ----

netlifyIdentity.on('init', user => {
  currentUser = user;
  refreshAuthUI();
  if (user) loadDevices();
});

netlifyIdentity.on('login', user => {
  currentUser = user;
  netlifyIdentity.close();
  refreshAuthUI();
  loadDevices();
});

netlifyIdentity.on('logout', () => {
  currentUser = null;
  refreshAuthUI();
});

netlifyIdentity.init();

document.getElementById('gate-login').addEventListener('click', () => netlifyIdentity.open('login'));
document.getElementById('gate-signup').addEventListener('click', () => netlifyIdentity.open('signup'));

document.getElementById('auth-btn').addEventListener('click', () => {
  if (currentUser) {
    netlifyIdentity.logout();
  } else {
    netlifyIdentity.open('login');
  }
});

function refreshAuthUI() {
  const gate = document.getElementById('gate');
  const main = document.getElementById('admin-main');
  const authBtn = document.getElementById('auth-btn');
  const userEmail = document.getElementById('user-email');

  if (currentUser) {
    gate.hidden = true;
    main.hidden = false;
    authBtn.textContent = 'Sign out';
    userEmail.textContent = currentUser.email || '';
    initMapIfNeeded();
  } else {
    gate.hidden = false;
    main.hidden = true;
    authBtn.textContent = 'Sign in';
    userEmail.textContent = '';
  }
}

function authHeaders() {
  const token = currentUser && currentUser.token && currentUser.token.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ---- Map ----

let map = null;
let marker = null;

function initMapIfNeeded() {
  if (map) return;
  map = L.map('admin-map').setView([20, 0], 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(map);

  map.on('click', e => {
    setMarker(e.latlng.lat, e.latlng.lng);
  });
}

function setMarker(lat, lng) {
  document.getElementById('device-lat').value = lat.toFixed(6);
  document.getElementById('device-lng').value = lng.toFixed(6);
  if (marker) {
    marker.setLatLng([lat, lng]);
  } else {
    marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      document.getElementById('device-lat').value = pos.lat.toFixed(6);
      document.getElementById('device-lng').value = pos.lng.toFixed(6);
    });
  }
}

// Keep the marker in sync if coordinates are typed manually
['device-lat', 'device-lng'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => {
    const lat = parseFloat(document.getElementById('device-lat').value);
    const lng = parseFloat(document.getElementById('device-lng').value);
    if (!isNaN(lat) && !isNaN(lng) && map) {
      setMarker(lat, lng);
      map.setView([lat, lng], Math.max(map.getZoom(), 10));
    }
  });
});

// ---- Device list + form ----

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatTimestamp(iso) {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

async function loadDevices() {
  try {
    const res = await fetch(DEVICES_ENDPOINT);
    const data = await res.json();
    devicesCache = Array.isArray(data.devices) ? data.devices : [];
    renderTable();
  } catch (err) {
    console.error(err);
  }
}

function renderTable() {
  const body = document.getElementById('device-table-body');
  if (devicesCache.length === 0) {
    body.innerHTML = '<tr><td colspan="5" class="table-empty">No devices yet.</td></tr>';
    return;
  }
  body.innerHTML = '';
  devicesCache.forEach(d => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(d.name)}</td>
      <td>${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}</td>
      <td><span class="status-pill ${d.status}">${d.status}</span></td>
      <td>${formatTimestamp(d.updatedAt)}</td>
      <td class="row-actions">
        <button data-action="edit" data-id="${d.id}">Edit</button>
        <button data-action="delete" data-id="${d.id}" class="danger">Delete</button>
      </td>
    `;
    body.appendChild(tr);
  });

  body.querySelectorAll('button[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => startEdit(btn.dataset.id));
  });
  body.querySelectorAll('button[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', () => deleteDevice(btn.dataset.id));
  });
}

function startEdit(id) {
  const d = devicesCache.find(x => x.id === id);
  if (!d) return;
  editingId = id;
  document.getElementById('form-title').textContent = `Edit ${d.name}`;
  document.getElementById('device-name').value = d.name;
  document.getElementById('device-lat').value = d.lat;
  document.getElementById('device-lng').value = d.lng;
  document.getElementById('device-status').value = d.status;
  document.getElementById('cancel-edit-btn').hidden = false;
  setMarker(d.lat, d.lng);
  map.setView([d.lat, d.lng], 12);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('cancel-edit-btn').addEventListener('click', resetForm);

function resetForm() {
  editingId = null;
  document.getElementById('form-title').textContent = 'Add a device';
  document.getElementById('device-name').value = '';
  document.getElementById('device-lat').value = '';
  document.getElementById('device-lng').value = '';
  document.getElementById('device-status').value = 'online';
  document.getElementById('cancel-edit-btn').hidden = true;
  document.getElementById('form-status').textContent = '';
  document.getElementById('form-status').className = 'form-status';
}

document.getElementById('save-btn').addEventListener('click', async () => {
  const name = document.getElementById('device-name').value.trim();
  const lat = parseFloat(document.getElementById('device-lat').value);
  const lng = parseFloat(document.getElementById('device-lng').value);
  const status = document.getElementById('device-status').value;
  const statusEl = document.getElementById('form-status');

  if (!name) {
    statusEl.textContent = 'Enter a device name.';
    statusEl.className = 'form-status err';
    return;
  }
  if (isNaN(lat) || isNaN(lng)) {
    statusEl.textContent = 'Click the map or enter latitude and longitude.';
    statusEl.className = 'form-status err';
    return;
  }

  try {
    const res = await fetch(DEVICES_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ id: editingId, name, lat, lng, status })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Save failed');

    statusEl.textContent = 'Saved.';
    statusEl.className = 'form-status ok';
    resetForm();
    if (marker) { map.removeLayer(marker); marker = null; }
    loadDevices();
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.className = 'form-status err';
  }
});

async function deleteDevice(id) {
  if (!confirm('Remove this device?')) return;
  try {
    const res = await fetch(DEVICES_ENDPOINT, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ id })
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Delete failed');
    }
    loadDevices();
  } catch (err) {
    alert(err.message);
  }
}
