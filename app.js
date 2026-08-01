// SafeTrack public map view
// Reads devices from the Netlify Function (/.netlify/functions/devices),
// which in turn reads/writes a Netlify Blobs store. Nothing here needs to
// change when devices or locations change — the admin panel handles that.

const DEVICES_ENDPOINT = '/.netlify/functions/devices';

const map = L.map('map', { zoomControl: true }).setView([28.5281727495656, 77.22767403699656], 13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; OpenStreetMap contributors',
  maxZoom: 19
}).addTo(map);

// Google-Maps-style teardrop pin, built as an SVG so it needs no external
// image assets and can be recolored via the fill attributes below.
function pinIcon(color) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 34 46">
      <path d="M17 0C7.6 0 0 7.6 0 17c0 12 17 29 17 29s17-17 17-29C34 7.6 26.4 0 17 0z" fill="${color}"/>
      <circle cx="17" cy="17" r="7" fill="#ffffff"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: 'safetrack-pin',
    iconSize: [34, 46],
    iconAnchor: [17, 46],
    popupAnchor: [0, -40]
  });
}

const ICON_ONLINE = pinIcon('#17b6a5');
const ICON_OFFLINE = pinIcon('#8fa4b8');

const markers = new Map();

function formatTimestamp(iso) {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'Unknown';
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function renderSidebar(devices) {
  const list = document.getElementById('device-list');
  const count = document.getElementById('device-count');
  count.textContent = `${devices.length} device${devices.length === 1 ? '' : 's'}`;

  if (devices.length === 0) {
    list.innerHTML = '<li class="device-list-empty">No devices yet. Add one from the Admin panel.</li>';
    return;
  }

  list.innerHTML = '';
  devices.forEach(d => {
    const li = document.createElement('li');
    li.className = 'device-card';
    li.innerHTML = `
      <div class="device-card-top">
        <span class="device-name">${escapeHtml(d.name)}</span>
        <span class="status-dot ${d.status === 'offline' ? 'offline' : ''}"></span>
      </div>
      <div class="device-meta">
        ${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}<br/>
        Updated ${formatTimestamp(d.updatedAt)}
      </div>
    `;
    li.addEventListener('click', () => {
      map.flyTo([d.lat, d.lng], 14, { duration: 0.6 });
      const m = markers.get(d.id);
      if (m) m.openPopup();
    });
    list.appendChild(li);
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderMarkers(devices) {
  markers.forEach(m => map.removeLayer(m));
  markers.clear();

  devices.forEach(d => {
    const icon = d.status === 'offline' ? ICON_OFFLINE : ICON_ONLINE;
    const marker = L.marker([d.lat, d.lng], { icon }).addTo(map);
    marker.bindPopup(`
      <div class="popup-title">${escapeHtml(d.name)}</div>
      <div class="popup-row">Latitude: <span>${d.lat.toFixed(6)}</span></div>
      <div class="popup-row">Longitude: <span>${d.lng.toFixed(6)}</span></div>
      <div class="popup-row">Last updated: <span>${formatTimestamp(d.updatedAt)}</span></div>
    `);
    markers.set(d.id, marker);
  });
}

async function loadDevices() {
  const statusEl = document.getElementById('status-text');
  try {
    statusEl.textContent = 'Refreshing devices…';
    const res = await fetch(DEVICES_ENDPOINT);
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    const data = await res.json();
    const devices = Array.isArray(data.devices) ? data.devices : [];
    renderSidebar(devices);
    renderMarkers(devices);
    statusEl.textContent = `Live — last refreshed ${new Date().toLocaleTimeString()}`;
  } catch (err) {
    console.error(err);
    statusEl.textContent = 'Could not reach the device backend. Is the site deployed on Netlify with Blobs enabled?';
  }
}

// Add static initial pin directly on load
const staticLat = 28.5281727495656;
const staticLng = 77.22767403699656;

const defaultPin = L.marker([staticLat, staticLng], { icon: ICON_ONLINE }).addTo(map);
defaultPin.bindPopup(`
  <div class="popup-title">Default Location</div>
  <div class="popup-row">Latitude: <span>${staticLat.toFixed(6)}</span></div>
  <div class="popup-row">Longitude: <span>${staticLng.toFixed(6)}</span></div>
`);

document.getElementById('refresh-btn').addEventListener('click', loadDevices);

loadDevices();
setInterval(loadDevices, 30000);
