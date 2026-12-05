/* =====================================================
   Sports in G-10 - map page
   1. Settings   2. Map   3. State   4. Helpers
   5. Drawing    6. Near tool   7. Controls   8. Start
   ===================================================== */

/* ---------- 1. Settings ---------- */

// Colour and icon for each kind of place
const TYPE_COLORS = {
  gym: '#7B4FD1', cricket: '#1E8A5A', football: '#1F6FD1', court: '#D6336C',
  park: '#6FA83A', ground: '#B5832B', other: '#5B6B7E'
};
const TYPE_ICONS = {
  gym:      '<path d="M6 9v6M9 7v10M15 7v10M18 9v6M9 12h6"/>',
  cricket:  '<path d="M4 20l9-9 3 3-9 9z"/><circle cx="18" cy="6" r="2.2"/>',
  football: '<circle cx="12" cy="12" r="8"/><path d="M12 8.5l3 2.2-1.1 3.5h-3.8L9 10.7z"/>',
  court:    '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4v16"/>',
  park:     '<path d="M12 3l5.5 8h-3.5l4.5 6.5H5.5L10 11H6.5z"/><path d="M12 17.5V21"/>',
  ground:   '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M12 6v12"/><circle cx="12" cy="12" r="2.5"/>',
  other:    '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/>'
};

const INTRO_MIN_MS = 1300;   // the intro screen stays at least this long

/* ---------- 2. Map ---------- */

const map = L.map('map', { zoomControl: false, zoomSnap: 0.25 }).setView([33.6775, 73.0175], 13);
// Base maps the person can choose from
const baseMaps = {
  'Street map': L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    { maxZoom: 19, attribution: 'Tiles &copy; Esri' }),

  'OpenStreetMap': L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }),

  'Satellite': L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    { maxZoom: 19, attribution: 'Tiles &copy; Esri' })
};

// Start with the street map and add the switch button (top right)
baseMaps['Street map'].addTo(map);
L.control.layers(baseMaps, null, { position: 'topright', collapsed: false }).addTo(map);
L.control.zoom({ position: 'bottomright' }).addTo(map);
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);

const markerLayer = L.layerGroup().addTo(map);

/* ---------- 3. State ---------- */

let allFeatures = [];            // every facility from the database
let nearResults = null;          // results of the "near a point" tool, or null
let boundaryLayer = null;        // G-10 outline
let nearCircle = null;           // circle drawn by the near tool
let originMarker = null;         // pulse marker at the picked point
let isPicking = false;           // true while we wait for a click on the map
const activeTypes = new Set();   // types selected in the filter

/* ---------- 4. Helpers ---------- */

const $ = id => document.getElementById(id);
const isMobile = () => window.matchMedia('(max-width: 800px)').matches;

// Escape text before it goes into HTML
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Turn the type text from the database into one of our type keys
function typeKey(type = '') {
  const t = type.toLowerCase();
  if (t.includes('gym'))      return 'gym';
  if (t.includes('cricket'))  return 'cricket';
  if (t.includes('football')) return 'football';
  if (t.includes('court'))    return 'court';
  if (t.includes('park'))     return 'park';
  if (t.includes('ground'))   return 'ground';
  return 'other';
}

const colorOf = type => TYPE_COLORS[typeKey(type)];
const iconSvg = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${TYPE_ICONS[key]}</svg>`;

// Small message at the bottom of the screen
function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3500);
}

// Count a number up from 0 so the numbers feel alive
function countUp(element, target, duration = 1000) {
  const start = performance.now();
  const step = now => {
    const progress = Math.min((now - start) / duration, 1);
    element.textContent = Math.round(target * (1 - Math.pow(1 - progress, 3)));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Space to keep free on the map so nothing hides behind the panel
function viewPadding() {
  if (isMobile()) {
    return { paddingTopLeft: [20, 40], paddingBottomRight: [20, window.innerHeight * 0.54] };
  }
  const left = document.body.classList.contains('panel-off') ? 40 : 430;
  return { paddingTopLeft: [left, 40], paddingBottomRight: [40, 40] };
}

/* ---------- 5. Drawing ---------- */

// Apply the type filter and the name search
function getVisibleFeatures() {
  const query = $('search').value.trim().toLowerCase();
  return (nearResults || allFeatures).filter(f =>
    (!activeTypes.size || activeTypes.has(f.properties.facility_type)) &&
    (!query || f.properties.name.toLowerCase().includes(query)));
}

// HTML for the pop-up card of one place
function buildPopup(props, lat, lng) {
  const rows = [
    ['Sector', props.sector],
    ['Sports', props.sports],
    ['Surface', props.surface],
    ['Access', props.access],
    ['Floodlights', props.lighting == null ? null : (props.lighting ? 'Yes' : 'No')],
    ['Open hours', props.open_hours],
    ['Distance', props.distance_m != null ? props.distance_m + ' m away' : null],
    ['Notes', props.description]
  ].filter(row => row[1]);          // show only the facts we have

  return `
    <div style="--c:${colorOf(props.facility_type)}">
      <div class="pop-top">
        <small>${escapeHtml(props.facility_type || 'Facility')}</small>
        <h3>${escapeHtml(props.name)}</h3>
      </div>
      <div class="pop-body">
        <dl>
          ${rows.map(r => `<dt>${r[0]}</dt><dd>${escapeHtml(r[1])}</dd>`).join('')}
          <dt>Location</dt><dd>${lat.toFixed(5)}, ${lng.toFixed(5)}</dd>
        </dl>
        <div class="pop-actions">
          <a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noopener">Directions</a>
          <button type="button" data-zoom>Zoom in</button>
        </div>
      </div>
    </div>`;
}

// Draw markers and the list. "intro" makes the markers drop in one by one.
function draw(intro = false) {
  markerLayer.clearLayers();
  const list = $('list');
  list.innerHTML = '';
  const features = getVisibleFeatures();

  $('count').textContent = nearResults
    ? `${features.length} within ${$('radius').value} m`
    : `${features.length} of ${allFeatures.length} places`;

  if (!features.length) {
    list.innerHTML = `<li class="empty">${nearResults
      ? 'Nothing found in this distance. Try a bigger distance or clear the filters.'
      : 'No place matches your search.'}</li>`;
    return;
  }

  features.forEach((feature, index) => {
    const props = feature.properties;
    const key = typeKey(props.facility_type);
    const [lng, lat] = feature.geometry.coordinates;
    const delay = intro ? 900 + index * 50 : Math.min(index, 10) * 20;

    // Marker
    const icon = L.divIcon({
      className: 'mk-wrap', iconSize: [38, 38], iconAnchor: [19, 19], popupAnchor: [0, -22],
      html: `<div class="mk" style="--c:${TYPE_COLORS[key]};--d:${delay}ms">${iconSvg(key)}</div>`
    });
    const marker = L.marker([lat, lng], { icon, title: props.name })
      .bindPopup(buildPopup(props, lat, lng), {
        autoPanPaddingTopLeft: isMobile() ? [20, 40] : [430, 30]
      })
      .addTo(markerLayer);
    marker.on('popupopen', () => marker.getElement()?.classList.add('sel'));
    marker.on('popupclose', () => marker.getElement()?.classList.remove('sel'));

    // List row
    const row = document.createElement('li');
    row.style.setProperty('--i', Math.min(index, 12));
    row.innerHTML = `
      <button class="item" style="--c:${TYPE_COLORS[key]}">
        <span class="badge">${iconSvg(key)}</span>
        <span>
          <span class="t">${escapeHtml(props.name)}</span>
          <span class="s">${escapeHtml(props.facility_type || '')}</span>
        </span>
        ${props.distance_m != null ? `<span class="d">${props.distance_m} m</span>` : ''}
      </button>`;
    row.firstElementChild.onclick = () => {
      map.flyTo([lat, lng], 17.5, { duration: 0.9 });
      setTimeout(() => marker.openPopup(), 600);
      if (isMobile()) $('panel').classList.add('collapsed');
    };
    list.appendChild(row);
  });
}

// Show or hide a type in the filter, and keep chips and bar in sync
function toggleType(type) {
  activeTypes.has(type) ? activeTypes.delete(type) : activeTypes.add(type);
  document.querySelectorAll('.chip').forEach(chip =>
    chip.setAttribute('aria-pressed', activeTypes.has(chip.dataset.type)));
  document.querySelectorAll('.seg').forEach(seg =>
    seg.classList.toggle('on', activeTypes.has(seg.dataset.type)));
  $('mix').classList.toggle('filtering', activeTypes.size > 0);
  draw();
}

// Count places per type
function countByType() {
  const counts = {};
  allFeatures.forEach(f => {
    const type = f.properties.facility_type || 'Other';
    counts[type] = (counts[type] || 0) + 1;
  });
  return counts;
}

// Filter chips (the biggest type comes first)
function buildChips() {
  const counts = countByType();
  const box = $('chips');
  box.innerHTML = '';
  Object.keys(counts).sort((a, b) => counts[b] - counts[a]).forEach(type => {
    const chip = document.createElement('button');
    chip.className = 'chip';
    chip.dataset.type = type;
    chip.setAttribute('aria-pressed', 'false');
    chip.style.setProperty('--c', colorOf(type));
    chip.innerHTML = `<i></i>${escapeHtml(type)} <b>${counts[type]}</b>`;
    chip.onclick = () => toggleType(type);
    box.appendChild(chip);
  });
}

// Coloured bar in the header: each piece grows to its share
function buildMixBar() {
  const counts = countByType();
  const box = $('mix');
  box.innerHTML = '';
  Object.keys(counts).sort((a, b) => counts[b] - counts[a]).forEach(type => {
    const seg = document.createElement('button');
    seg.className = 'seg';
    seg.dataset.type = type;
    seg.title = `${type}: ${counts[type]}`;
    seg.style.setProperty('--c', colorOf(type));
    seg.onclick = () => toggleType(type);
    box.appendChild(seg);
    requestAnimationFrame(() => requestAnimationFrame(() => { seg.style.flexGrow = counts[type]; }));
  });
}

/* ---------- 6. Near tool (the server runs a PostGIS distance query) ---------- */

function stopPicking() {
  isPicking = false;
  map.getContainer().style.cursor = '';
  $('pickBtn').classList.remove('armed');
  $('pickBtn').textContent = 'Pick on map';
}

function startPicking() {
  isPicking = true;
  map.getContainer().style.cursor = 'crosshair';
  $('pickBtn').classList.add('armed');
  $('pickBtn').textContent = 'Click the map';
  showToast('Click anywhere on the map');
  if (isMobile()) $('panel').classList.add('collapsed');
}

async function findNear(lat, lng) {
  stopPicking();
  const radius = Number($('radius').value);

  // Draw the search circle and the pulse at its centre
  if (nearCircle) map.removeLayer(nearCircle);
  if (originMarker) map.removeLayer(originMarker);
  nearCircle = L.circle([lat, lng], { radius, color: '#FF6B3D', weight: 2, fillOpacity: 0.08 }).addTo(map);
  originMarker = L.marker([lat, lng], {
    interactive: false,
    icon: L.divIcon({ className: 'origin-wrap', iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="origin"><i></i></div>' })
  }).addTo(map);

  try {
    const response = await fetch(`/api/nearby?lat=${lat}&lng=${lng}&radius=${radius}`);
    nearResults = (await response.json()).features;
    $('clearNear').hidden = false;
    $('panel').classList.remove('collapsed');
    map.flyToBounds(nearCircle.getBounds(), { ...viewPadding(), maxZoom: 17, duration: 1 });
    draw();
  } catch (error) {
    console.error(error);
    showToast('Could not reach the server.');
  }
}

function clearNear() {
  nearResults = null;
  if (nearCircle) map.removeLayer(nearCircle);
  if (originMarker) map.removeLayer(originMarker);
  nearCircle = originMarker = null;
  $('clearNear').hidden = true;
  draw();
  fitAll();
}

/* ---------- 7. Controls ---------- */

// Fly to the whole G-10 area
function fitAll() {
  if (boundaryLayer) map.flyToBounds(boundaryLayer.getBounds(), { ...viewPadding(), duration: 1.4 });
}

// Open the zoom button inside a pop-up
map.on('popupopen', event => {
  const button = event.popup.getElement().querySelector('[data-zoom]');
  if (button) button.onclick = () => map.flyTo(event.popup.getLatLng(), 18.5, { duration: 0.8 });
});
map.on('click', event => { if (isPicking) findNear(event.latlng.lat, event.latlng.lng); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') stopPicking(); });

$('search').addEventListener('input', () => draw());
$('radius').addEventListener('input', () => { $('radiusOut').textContent = $('radius').value + ' m'; });
$('pickBtn').addEventListener('click', startPicking);
$('clearNear').addEventListener('click', clearNear);
$('fitAll').addEventListener('click', fitAll);
$('sheetHandle').addEventListener('click', () => $('panel').classList.toggle('collapsed'));
$('closePanel').addEventListener('click', () => document.body.classList.add('panel-off'));
$('openPanel').addEventListener('click', () => document.body.classList.remove('panel-off'));

$('locate').addEventListener('click', () => {
  if (!navigator.geolocation) return showToast('Location is not available in this browser.');
  navigator.geolocation.getCurrentPosition(
    position => findNear(position.coords.latitude, position.coords.longitude),
    () => showToast('Could not get your location. Use "Pick on map" instead.'));
});

/* ---------- 8. Start ---------- */

// Hide the intro screen, then slide the panel in
function finishIntro() {
  $('splash').classList.add('hide');
  document.body.classList.add('ready');
  setTimeout(() => $('splash').remove(), 1000);
}

async function start() {
  const minimumWait = new Promise(resolve => setTimeout(resolve, INTRO_MIN_MS));
  try {
    const [facilities, boundary] = await Promise.all([
      fetch('/api/facilities').then(r => r.json()),
      fetch('/api/boundary').then(r => r.json())
    ]);
    allFeatures = facilities.features;

    boundaryLayer = L.geoJSON(boundary, {
      style: { color: '#0F3D2E', weight: 2.5, dashArray: '10 8', fillColor: '#0F3D2E', fillOpacity: 0.05, className: 'boundary' }
    }).addTo(map);

    buildChips();
    buildMixBar();
    await minimumWait;
    finishIntro();

    countUp($('statPlaces'), allFeatures.length);
    countUp($('statTypes'), Object.keys(countByType()).length, 800);
    setTimeout(fitAll, 500);   // fly from the city view into G-10
    draw(true);
  } catch (error) {
    console.error(error);
    await minimumWait;
    finishIntro();
    $('count').textContent = 'No data';
    $('list').innerHTML = '<li class="empty">Could not load the data. Check that PostgreSQL and the Node server are running.</li>';
  }
}

start();
