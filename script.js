/* ══════════════════════════════════════
   MÉTÉO APP — script.js
   ══════════════════════════════════════ */

// ── MAP ───────────────────────────────────────────────────────────────────────
const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors'
      }
    },
    layers: [{ id: 'osm-layer', type: 'raster', source: 'osm' }]
  },
  center: [2.3522, 48.8566],
  zoom: 10
});

map.addControl(new maplibregl.NavigationControl(), 'bottom-right');

// ── DOM ───────────────────────────────────────────────────────────────────────
const popup         = document.getElementById('weather-popup');
const closeBtn      = document.getElementById('close-popup');
const weatherTitle  = document.getElementById('weather-title');
const currentDiv    = document.getElementById('current-weather');
const forecastDiv   = document.getElementById('forecast-container');
const loadingEl     = document.getElementById('loading');
const cityInput     = document.getElementById('city-input');

const detailPanel   = document.getElementById('detail-panel');
const detailBack    = document.getElementById('detail-back');
const detailTitle   = document.getElementById('detail-title');
const detailSummary = document.getElementById('detail-summary');
const detailHours   = document.getElementById('detail-hours');

// ── STATE ─────────────────────────────────────────────────────────────────────
let lastData = null;  // stores the full API response for the current location
let lastLat  = 48.8566;
let lastLon  = 2.3522;

// ── HELPERS ───────────────────────────────────────────────────────────────────
function setLoading(v) { loadingEl.classList.toggle('visible', v); }

function getWeatherIcon(code) {
  if (code === 0)  return '☀️';
  if (code <= 2)   return '🌤️';
  if (code <= 3)   return '⛅';
  if (code <= 48)  return '🌫️';
  if (code <= 57)  return '🌧️';
  if (code <= 67)  return '🌦️';
  if (code <= 77)  return '❄️';
  if (code <= 82)  return '🌧️';
  if (code <= 86)  return '🌨️';
  return '⛈️';
}

function pad(n) { return String(n).padStart(2, '0'); }

// ── API ───────────────────────────────────────────────────────────────────────

/**
 * Fetches daily + hourly weather from Open-Meteo.
 * Hourly fields: temperature_2m, apparent_temperature, precipitation,
 *                wind_speed_10m, wind_direction_10m, weather_code, relative_humidity_2m
 */
async function getWeather(lat, lon) {
  setLoading(true);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current_weather=true&timezone=auto` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code` +
    `&hourly=temperature_2m,apparent_temperature,precipitation,wind_speed_10m,wind_direction_10m,weather_code,relative_humidity_2m`;

  try {
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } catch (err) {
    console.error('❌ getWeather:', err);
    return null;
  } finally {
    setLoading(false);
  }
}

// ── MAIN WEATHER VIEW ─────────────────────────────────────────────────────────
function showWeather(data, city = 'Point sélectionné') {
  lastData = data;

  if (!data || !data.current_weather) {
    weatherTitle.textContent = 'Météo indisponible';
    currentDiv.innerHTML = `<p style="color:var(--text-muted);text-align:center">Impossible de récupérer les données.</p>`;
    popup.dataset.visible = 'true';
    return;
  }

  weatherTitle.textContent = city.split(',').slice(0, 2).join(',');

  // Current conditions
  const cw = data.current_weather;
  currentDiv.innerHTML = `
    <div class="cw-icon">${getWeatherIcon(cw.weather_code ?? cw.weathercode)}</div>
    <div class="cw-details">
      <div class="cw-temp">${cw.temperature}°C</div>
      <div class="cw-meta">
        <span>💨 ${cw.windspeed} km/h</span>
        <span>🧭 ${cw.winddirection}°</span>
      </div>
    </div>
  `;

  // 7-day grid
  const daily = data.daily;
  forecastDiv.innerHTML = '';
  const count = Math.min(7, daily.time.length);

  for (let i = 0; i < count; i++) {
    const date   = new Date(daily.time[i]);
    const dayStr = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' });
    const card   = document.createElement('div');
    card.className = 'forecast-card';
    card.dataset.dayIndex = i;
    card.innerHTML = `
      <div class="forecast-date">${dayStr}</div>
      <div class="forecast-icon">${getWeatherIcon(daily.weather_code[i])}</div>
      <div class="forecast-temp">
        <span class="max">${daily.temperature_2m_max[i]}°</span> /
        <span class="min">${daily.temperature_2m_min[i]}°</span><br>
        <span class="rain">🌧 ${daily.precipitation_sum[i]} mm</span>
      </div>
    `;
    card.addEventListener('click', () => showDayDetail(i));
    forecastDiv.appendChild(card);
  }

  popup.dataset.visible = 'true';
  detailPanel.dataset.visible = 'false';
}

// ── DAY DETAIL VIEW ───────────────────────────────────────────────────────────
function showDayDetail(dayIndex) {
  if (!lastData) return;

  const daily  = lastData.daily;
  const hourly = lastData.hourly;

  // Highlight selected card
  document.querySelectorAll('.forecast-card').forEach((c, i) => {
    c.classList.toggle('active', i === dayIndex);
  });

  // Header title
  const date = new Date(daily.time[dayIndex]);
  const fullDay = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  detailTitle.textContent = fullDay.charAt(0).toUpperCase() + fullDay.slice(1);

  // Day summary card
  detailSummary.innerHTML = `
    <div class="ds-icon">${getWeatherIcon(daily.weather_code[dayIndex])}</div>
    <div class="ds-info">
      <div class="ds-temps">
        <span class="max">${daily.temperature_2m_max[dayIndex]}°</span>
        <span class="sep">/</span>
        <span class="min">${daily.temperature_2m_min[dayIndex]}°</span>
      </div>
      <div class="ds-tags">
        <span class="ds-tag">🌧 ${daily.precipitation_sum[dayIndex]} mm</span>
      </div>
    </div>
  `;

  // Hourly rows — filter hours belonging to this day
  const dayStr = daily.time[dayIndex]; // "2025-06-10"
  const nowHour = new Date().getHours();
  const isToday = dayStr === new Date().toISOString().slice(0, 10);

  detailHours.innerHTML = '';

  hourly.time.forEach((isoTime, idx) => {
    if (!isoTime.startsWith(dayStr)) return;

    const hour     = new Date(isoTime).getHours();
    const temp     = hourly.temperature_2m[idx];
    const feels    = hourly.apparent_temperature[idx];
    const precip   = hourly.precipitation[idx];
    const wind     = hourly.wind_speed_10m[idx];
    const wdir     = hourly.wind_direction_10m[idx];
    const humidity = hourly.relative_humidity_2m[idx];
    const wcode    = hourly.weather_code[idx];

    const row = document.createElement('div');
    row.className = 'hour-row' + (isToday && hour === nowHour ? ' current-hour' : '');

    row.innerHTML = `
      <span class="hr-time">${pad(hour)}h${isToday && hour === nowHour ? ' 🔵' : ''}</span>
      <span class="hr-icon">${getWeatherIcon(wcode)}</span>
      <span class="hr-temp">${temp}° <span class="hr-feels">res. ${feels}°</span></span>
      <span class="hr-wind">💨 ${wind} km/h</span>
      <span class="hr-rain">💧 ${humidity}%</span>
    `;

    // Clic → détail heure
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => showHourDetail({
      hour, temp, feels, precip, wind, wdir, humidity, wcode, isToday, nowHour
    }));

    detailHours.appendChild(row);
  });

  // Scroll to current hour if today
  if (isToday) {
    const currentRow = detailHours.querySelector('.current-hour');
    if (currentRow) setTimeout(() => currentRow.scrollIntoView({ block: 'center', behavior: 'smooth' }), 80);
  }

  popup.dataset.visible = 'true';   // keep main panel visible behind
  detailPanel.dataset.visible = 'true';
}

// ── HOUR DETAIL ──────────────────────────────────────────────────────────────

function getWindLabel(deg) {
  const dirs = ['N','NE','E','SE','S','SO','O','NO'];
  return dirs[Math.round(deg / 45) % 8];
}

function showHourDetail({ hour, temp, feels, precip, wind, wdir, humidity, wcode, isToday, nowHour }) {
  const hourDetail = document.getElementById('hour-detail');
  const hdTitle    = document.getElementById('hd-title');
  const hdGrid     = document.getElementById('hd-grid');

  // Highlight selected row
  document.querySelectorAll('.hour-row').forEach(r => r.classList.remove('selected'));
  const rows = document.querySelectorAll('.hour-row');
  rows.forEach(r => {
    if (r.querySelector('.hr-time') && r.querySelector('.hr-time').textContent.startsWith(pad(hour) + 'h')) {
      r.classList.add('selected');
    }
  });

  hdTitle.textContent = `${pad(hour)}h00 — détail complet`;

  // Determine sky conditions from weather code
  const conditions = {
    0: 'Ciel dégagé', 1: 'Principalement dégagé', 2: 'Partiellement nuageux',
    3: 'Couvert', 45: 'Brouillard', 48: 'Brouillard givrant',
    51: 'Bruine légère', 61: 'Pluie légère', 63: 'Pluie modérée', 65: 'Pluie forte',
    71: 'Neige légère', 73: 'Neige modérée', 75: 'Neige forte',
    80: 'Averses légères', 81: 'Averses modérées', 82: 'Averses violentes',
    95: 'Orage', 99: 'Orage avec grêle'
  };
  const conditionText = conditions[wcode] ?? `Code ${wcode}`;

  const items = [
    { label: 'Température',   value: `${temp}°`,      unit: 'Celsius',          emoji: '🌡️' },
    { label: 'Ressenti',      value: `${feels}°`,     unit: 'Celsius',          emoji: '🤔' },
    { label: 'Précipitations',value: `${precip}`,     unit: 'mm',               emoji: '🌧️' },
    { label: 'Humidité',      value: `${humidity}`,   unit: '%',                emoji: '💧' },
    { label: 'Vent',          value: `${wind}`,       unit: 'km/h',             emoji: '💨' },
    { label: 'Direction',     value: getWindLabel(wdir), unit: `${wdir}°`,      emoji: '<span class="hd-arrow" style="transform:rotate(${wdir}deg)">↑</span>' },
    { label: 'Conditions',    value: getWeatherIcon(wcode), unit: conditionText, emoji: '' },
    { label: 'Heure locale',  value: `${pad(hour)}h`, unit: isToday && hour === nowHour ? '← maintenant' : '', emoji: '🕐' },
  ];

  hdGrid.innerHTML = items.map(it => `
    <div class="hd-item">
      <span class="hd-label">${it.emoji} ${it.label}</span>
      <span class="hd-value">${it.value}</span>
      <span class="hd-unit">${it.unit}</span>
    </div>
  `).join('');

  hourDetail.dataset.visible = 'true';

  // Scroll the detail card into view
  setTimeout(() => hourDetail.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
}

// ── BACK BUTTON ───────────────────────────────────────────────────────────────
detailBack.addEventListener('click', () => {
  detailPanel.dataset.visible = 'false';
  document.getElementById('hour-detail').dataset.visible = 'false';
  document.querySelectorAll('.forecast-card').forEach(c => c.classList.remove('active'));
});

// ── CLOSE MAIN POPUP ─────────────────────────────────────────────────────────
closeBtn.addEventListener('click', () => {
  popup.dataset.visible   = 'false';
  detailPanel.dataset.visible = 'false';
});

// ── SEARCH ────────────────────────────────────────────────────────────────────
async function doSearch() {
  const query = cityInput.value.trim();
  if (!query) return;

  setLoading(true);
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
      { headers: { 'Accept-Language': 'fr' } }
    );
    const results = await resp.json();
    if (!results.length) { alert('Ville introuvable !'); return; }

    const { lat, lon, display_name } = results[0];
    lastLat = +lat; lastLon = +lon;
    map.flyTo({ center: [+lon, +lat], zoom: 11, duration: 1800, essential: true });

    const data = await getWeather(+lat, +lon);
    showWeather(data, display_name);
  } catch (err) {
    console.error('Erreur doSearch:', err);
    alert('Erreur lors de la recherche.');
  } finally {
    setLoading(false);
  }
}

document.getElementById('search-btn').addEventListener('click', doSearch);
cityInput.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });

// ── MAP CLICK ─────────────────────────────────────────────────────────────────
let clickMarker = null;

map.on('click', async e => {
  const { lat, lng: lon } = e.lngLat;
  lastLat = lat; lastLon = lon;

  if (clickMarker) clickMarker.remove();
  const el = document.createElement('div');
  el.style.cssText = `
    width:12px;height:12px;border-radius:50%;
    background:#4fc3f7;
    box-shadow:0 0 0 4px rgba(79,195,247,0.3),0 0 0 8px rgba(79,195,247,0.1);
  `;
  clickMarker = new maplibregl.Marker({ element: el }).setLngLat([lon, lat]).addTo(map);

  const data = await getWeather(lat, lon);
  showWeather(data, `${lat.toFixed(3)}° N, ${lon.toFixed(3)}° E`);
});

// ── INIT Paris ────────────────────────────────────────────────────────────────
map.on('load', async () => {
  const data = await getWeather(lastLat, lastLon);
  showWeather(data, 'Paris, Île-de-France');
});

// ── LAYER TOGGLE ─────────────────────────────────────────────────────────────

const TILE_SOURCES = {
  osm: {
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors'
  },
  satellite: {
    tiles: [
      'https://mt0.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
      'https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
      'https://mt2.google.com/vt/lyrs=s&x={x}&y={y}&z={z}',
      'https://mt3.google.com/vt/lyrs=s&x={x}&y={y}&z={z}'
    ],
    attribution: '© Google Satellite'
  }
};

let currentLayer = 'osm';

function switchLayer(target) {
  if (target === currentLayer) return;
  currentLayer = target;

  const center = map.getCenter();
  const zoom   = map.getZoom();
  const bearing = map.getBearing();
  const pitch  = map.getPitch();

  const src = TILE_SOURCES[target];

  map.setStyle({
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: src.tiles,
        tileSize: 256,
        attribution: src.attribution
      }
    },
    layers: [{ id: 'osm-layer', type: 'raster', source: 'osm' }]
  });

  // Restore camera position after style reload
  map.once('styledata', () => {
    map.jumpTo({ center, zoom, bearing, pitch });
  });

  // Update filter
  document.getElementById('map').style.filter =
    target === 'satellite' ? 'brightness(1) saturate(1.05)' : 'brightness(0.85) saturate(0.9)';

  // Update buttons
  document.querySelectorAll('.layer-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.layer === target);
  });
}

document.querySelectorAll('.layer-btn').forEach(btn => {
  btn.addEventListener('click', () => switchLayer(btn.dataset.layer));
});
