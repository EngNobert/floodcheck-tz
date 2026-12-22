<<<<<<< C:/Users/user/AppData/Local/Temp/claude/s/939778847325/scratchpad/head.js
(() => {
'use strict';
/* ================= config ================= */
const SB_URL = 'https://jiswpvhvxtngcwfzccwp.supabase.co';
const SB_KEY = 'sb_publishable_yXy-mVbmsBH6f7C-TT4Ajw_C8J8li-i'; // publishable: safe in the browser, RLS protects data
const sb = window.supabase ? supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const RP = [2, 10, 25, 50, 100];
const REGIONAL_P24 = { 2: 85, 10: 140, 25: 170, 50: 195, 100: 220 }; // fallback, coastal Tanzania mm/24h

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 1) => (v == null || isNaN(v) ? '–' : Number(v).toFixed(d));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = { cfg: {}, site: null, plot: null, mode: null, drawPts: [], result: null, frames: [], playing: false, lang: 'en', reports: [], repPt: null };

/* ================= geo helpers ================= */
const R = 6378137;
const toM = (lon, lat) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const toLL = (x, y) => [x / R * 180 / Math.PI, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI];
function ringArea(ring, lat) { // m2
  let a = 0; const k = Math.cos(lat * Math.PI / 180) ** 2;
  for (let i = 0; i < ring.length - 1; i++) { const p = toM(...ring[i]), q = toM(...ring[i + 1]); a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a / 2) * k;
}
function centroid(ring) { let x = 0, y = 0, n = ring.length - 1 || 1; for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; } return [x / n, y / n]; }
function distM(a, b) { const k = Math.PI / 180, dLa = (b[1] - a[1]) * k, dLo = (b[0] - a[0]) * k; const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * k) * Math.cos(b[1] * k) * Math.sin(dLo / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(s)); }
function makeDomain(lon, lat, sizeKm, N) {
  const [cx, cy] = toM(lon, lat), k = 1 / Math.cos(lat * Math.PI / 180), half = sizeKm * 500 * k;
  const D = { N, lon, lat, west: cx - half, east: cx + half, north: cy + half, south: cy - half, cell: 2 * half / N, dx: sizeKm * 1000 / N };
  const [w, n] = toLL(D.west, D.north), [e, s] = toLL(D.east, D.south);
  D.bbox = { w, s, e, n }; D.coords = [[w, n], [e, n], [e, s], [w, s]];
  return D;
}
const cellOf = (D, lon, lat) => { const [x, y] = toM(lon, lat); return [Math.floor((x - D.west) / D.cell), Math.floor((D.north - y) / D.cell)]; };

/* ================= map ================= */
const PHONE = innerWidth < 900 || matchMedia('(pointer:coarse)').matches;
const map = new maplibregl.Map({
  container: 'map', center: [39.25, -6.81], zoom: 11.5, maxPitch: PHONE ? 70 : 80, attributionControl: { compact: true },
  pixelRatio: Math.min(devicePixelRatio || 1, PHONE ? 1.75 : 2), fadeDuration: PHONE ? 0 : 300, maxTileCacheSize: PHONE ? 120 : null, // lighter on phones
  style: {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar' },
      osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' },
      dem: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 15, attribution: 'Terrain: Mapzen/AWS (SRTM)' },
      dem2: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 15 },
      ofm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © OpenStreetMap' },
    },
    layers: [
      { id: 'osm', type: 'raster', source: 'osm', layout: { visibility: 'none' } },
      { id: 'sat', type: 'raster', source: 'sat' },
      { id: 'hs', type: 'hillshade', source: 'dem2', paint: { 'hillshade-exaggeration': 0.2, 'hillshade-shadow-color': '#000' } },
    ],
  },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

const empty = { type: 'FeatureCollection', features: [] };
const floodCanvas = document.createElement('canvas'); floodCanvas.width = floodCanvas.height = innerWidth < 900 ? 640 : 768;
const smallCanvas = document.createElement('canvas');
const mapReady = new Promise((res) => { const chk = () => (map.getSource('plot') && map.getSource('domain') ? res() : setTimeout(chk, 150)); chk(); }); // the layers below exist
map.on('load', () => {
  map.addSource('community', { type: 'geojson', data: empty });
  map.addSource('domain', { type: 'geojson', data: empty });
  map.addSource('plot', { type: 'geojson', data: empty });
  map.addSource('draw', { type: 'geojson', data: empty });
  map.addSource('bld', { type: 'geojson', data: empty });
  map.addLayer({ id: 'domain', type: 'line', source: 'domain', paint: { 'line-color': '#ffffff', 'line-width': 1, 'line-dasharray': [4, 3], 'line-opacity': .7 } });
  const BCOL = ['step', ['coalesce', ['get', 'd'], 0], '#d6d3cc', 0.05, '#f1c21b', 0.15, '#ff832b', 0.5, '#da1e28'];
  map.addLayer({ id: 'bld3d', type: 'fill-extrusion', source: 'bld', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': BCOL, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': .9 } });
  map.addLayer({ id: 'bld2d', type: 'fill', source: 'bld', layout: { visibility: 'none' }, filter: ['>', ['coalesce', ['get', 'd'], 0], 0.05], paint: { 'fill-color': BCOL, 'fill-opacity': .85, 'fill-outline-color': '#161616' } });
  map.addLayer({ id: 'plot-fill', type: 'fill', source: 'plot', paint: { 'fill-color': '#8BC741', 'fill-opacity': .12 } });
  map.addLayer({ id: 'plot-line', type: 'line', source: 'plot', paint: { 'line-color': '#8BC741', 'line-width': 3 } });
  map.addLayer({ id: 'plot-pt', type: 'circle', source: 'plot', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 8, 'circle-color': '#8BC741', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'draw-line', type: 'line', source: 'draw', paint: { 'line-color': '#f1c21b', 'line-width': 2, 'line-dasharray': [2, 1] } });
  map.addLayer({ id: 'draw-pt', type: 'circle', source: 'draw', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#f1c21b', 'circle-stroke-color': '#161616', 'circle-stroke-width': 1 } });
  map.addLayer({ id: 'community', type: 'circle', source: 'community', paint: {
    'circle-radius': ['case', ['==', ['get', 'kind'], 'report'], 6, 4],
    'circle-color': ['match', ['get', 'level'], 'low', '#24a148', 'moderate', '#f1c21b', 'high', '#ff832b', 'very high', '#da1e28', 'report', '#0043ce', '#8d8d8d'],
    'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  addNameLayers();
  loadCommunity();
  map.on('click', 'community', (e) => {
    const p = e.features[0].properties;
    const html = p.kind === 'report'
      ? `<b>Flood report</b><br>Water: ${esc(p.depth)}${p.year ? ' (' + esc(p.year) + ')' : ''}<br>${esc(p.note || '')}`
      : `<b>Checked plot</b><br>Risk: ${esc(p.level)} (${esc(p.score)}/100)<br>Max water ${esc(p.depth)} m in 1-in-${esc(p.rp)} storm`;
    new maplibregl.Popup({ closeButton: true }).setLngLat(e.lngLat).setHTML(html).addTo(map);
  });
});

function ensureOverlay(D) {
  const src = map.getSource('flood');
  if (src) { src.setCoordinates(D.coords); return; }
  map.addSource('flood', { type: 'canvas', canvas: floodCanvas, coordinates: D.coords, animate: false });
  map.addLayer({ id: 'flood', type: 'raster', source: 'flood', paint: { 'raster-opacity': 0.92, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, 'domain');
}


/* hybrid satellite: roads, place names, street names, rivers and landmarks on top of the photo (OpenStreetMap data) */
const NAME_LAYERS = ['nm-road', 'nm-water', 'nm-street', 'nm-poi', 'nm-place-small', 'nm-place'];
function addNameLayers() {
  const halo = { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.4, 'text-halo-blur': 0.3 };
  const NM = ['coalesce', ['get', 'name'], ['get', 'name:latin'], ['get', 'name:en']];
  map.addLayer({ id: 'nm-road', type: 'line', source: 'ofm', 'source-layer': 'transportation', minzoom: 12, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false],
    paint: { 'line-color': 'rgba(255,255,255,.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 1.2, 0.4], 18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 5, ['secondary', 'tertiary'], 3.5, 2]] } });
  map.addLayer({ id: 'nm-water', type: 'symbol', source: 'ofm', 'source-layer': 'waterway', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': NM, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.1 },
    paint: { ...halo, 'text-color': '#bfe3ff' } });
  map.addLayer({ id: 'nm-street', type: 'symbol', source: 'ofm', 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': NM, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 14], 'text-max-angle': 30 }, paint: halo });
  map.addLayer({ id: 'nm-poi', type: 'symbol', source: 'ofm', 'source-layer': 'poi', minzoom: 16, filter: ['has', 'name'], layout: { 'text-field': NM, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8, 'text-anchor': 'top', 'text-offset': [0, 0.3] },
    paint: { ...halo, 'text-color': '#ffe9a8' } });
  map.addLayer({ id: 'nm-place-small', type: 'symbol', source: 'ofm', 'source-layer': 'place', minzoom: 11, filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet', 'isolated_dwelling', 'locality'], true, false],
    layout: { 'text-field': NM, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 15], 'text-transform': 'uppercase', 'text-letter-spacing': 0.06, 'text-max-width': 9 }, paint: halo });
  map.addLayer({ id: 'nm-place', type: 'symbol', source: 'ofm', 'source-layer': 'place', filter: ['match', ['get', 'class'], ['city', 'town'], true, false],
    layout: { 'text-field': NM, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 14, 20], 'text-max-width': 9 }, paint: halo });
  setNames(localStorage.getItem('fc-names') !== '0');
}
function setNames(on) {
  const sat = map.getLayoutProperty('sat', 'visibility') !== 'none';
  for (const id of NAME_LAYERS) map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on && sat ? 'visible' : 'none');
  $('#namesBtn').classList.toggle('on', on); $('#namesBtn').setAttribute('aria-pressed', String(on)); $('#namesBtn').hidden = !sat;
}
let namesOn = localStorage.getItem('fc-names') !== '0';
$('#namesBtn').onclick = () => { namesOn = !namesOn; localStorage.setItem('fc-names', namesOn ? '1' : '0'); setNames(namesOn); };
/* base, 3D, layer */
$('#baseBtn').onclick = () => {
  const sat = map.getLayoutProperty('sat', 'visibility') !== 'none';
  map.setLayoutProperty('sat', 'visibility', sat ? 'none' : 'visible');
  map.setLayoutProperty('osm', 'visibility', sat ? 'visible' : 'none');
  $('#baseBtn').textContent = sat ? 'Satellite' : 'Street map';
  setNames(namesOn);
};
let is3D = false;
function set3D(on) {
  is3D = on; $('#d3Btn').classList.toggle('on', on);
  if (on) { map.setTerrain({ source: 'dem', exaggeration: 1.6 }); map.setLayoutProperty('hs', 'visibility', 'none'); map.setLayoutProperty('bld3d', 'visibility', 'visible'); map.easeTo({ pitch: PHONE ? 55 : 62, bearing: -20, duration: 900 }); }
  else { map.setTerrain(null); map.setLayoutProperty('hs', 'visibility', 'visible'); map.setLayoutProperty('bld3d', 'visibility', 'none'); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); }
}
// keep 3D alive: if the phone drops the 3D drawing (low memory) or the terrain is switched off by a style change, put it back
map.on('webglcontextlost', () => { S.glLost = true; });
map.on('webglcontextrestored', () => { S.glLost = false; if (is3D) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); if (typeof drawOverlay === 'function' && S.model) drawOverlay(); map.triggerRepaint(); });
map.on('zoomend', () => { if (is3D && !map.getTerrain()) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && is3D) { if (!map.getTerrain()) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); map.triggerRepaint(); } });
/* grab the map picture right after a frame is drawn (no need to keep every frame in memory) */
const grabMap = () => new Promise((res) => { map.once('render', () => res(map.getCanvas())); map.triggerRepaint(); });
$('#d3Btn').onclick = () => set3D(!is3D);
$('#anal').onchange = () => drawOverlay();
$('#wstyle').onchange = () => { drawOverlay(); styleBuildings(); };

/* ================= search ================= */
let qTimer;
$('#q').addEventListener('input', () => {
  clearTimeout(qTimer);
  const v = $('#q').value.trim();
  if (v.length < 3) { $('#searchres').style.display = 'none'; return; }
  qTimer = setTimeout(async () => {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=tz&q=${encodeURIComponent(v)}`);
      const j = await r.json();
      $('#searchres').innerHTML = j.length ? j.map((p, i) => `<button data-i="${i}">${esc(p.display_name)}</button>`).join('') : '<div style="padding:12px 16px;color:#6f6f6f">No place found</div>';
      $('#searchres').style.display = 'block';
      $('#searchres').querySelectorAll('button').forEach((b) => b.onclick = () => {
        const p = j[+b.dataset.i]; $('#searchres').style.display = 'none';
        map.flyTo({ center: [+p.lon, +p.lat], zoom: 16 });
        setSite([+p.lon, +p.lat], null, p.display_name.split(',').slice(0, 2).join(','));
      });
    } catch { /* offline */ }
  }, 450);
});

/* ================= choosing the site ================= */
function hint(t) { const h = $('#hint'); h.textContent = t || ''; h.style.display = t ? 'block' : 'none'; }
function setMode(m) {
  if (S.mode === 'walk' && m !== 'walk') stopWalk();
  S.mode = m; $('#pickBtn').classList.toggle('on', m === 'pick'); $('#drawBtn').classList.toggle('on', m === 'draw'); $('#walkBtn').classList.toggle('on', m === 'walk');
  map.getCanvas().style.cursor = m && m !== 'walk' ? 'crosshair' : '';
  $('#drawBar').hidden = !(m === 'draw' || m === 'walk'); $('#dbCorner').style.display = m === 'walk' ? '' : 'none';
  if (m === 'pick') hint('Tap the plot on the map');
  else if (m === 'draw') { S.drawPts = []; S.hover = null; updDraw(); hint('Tap each corner of the plot. Drag a number to move it.'); }
  else if (m === 'walk') { S.drawPts = []; updDraw(); hint('Stand at a corner and press “Add corner here”. Walk to the next corner and repeat.'); startWalk(); }
  else if (m === 'report') hint('Tap where the flood happened');
  else { hint(''); S.hover = null; updDraw(); }
}
$('#pickBtn').onclick = () => setMode(S.mode === 'pick' ? null : 'pick');
$('#drawBtn').onclick = () => setMode(S.mode === 'draw' ? null : 'draw');
$('#walkBtn').onclick = () => setMode(S.mode === 'walk' ? null : 'walk');
$('#dbUndo').onclick = () => { S.drawPts.pop(); updDraw(); };
$('#dbCancel').onclick = () => { S.drawPts = []; setMode(null); };
$('#dbFinish').onclick = () => finishDraw();

/* plot geometry: side lengths and area on the ground */
const segLen = (a, b) => distM(a, b);
function ringArea(pts) {
  if (pts.length < 3) return 0;
  const k = Math.PI / 180, lat0 = pts.reduce((s, p) => s + p[1], 0) / pts.length, mx = 6371000 * Math.cos(lat0 * k) * k, my = 6371000 * k;
  let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * mx * q[1] * my - q[0] * mx * p[1] * my; }
  return Math.abs(a) / 2;
}
const areaTxt = (a) => `${a < 10000 ? Math.round(a).toLocaleString() + ' m²' : (a / 10000).toFixed(2) + ' ha'} · ${(a / 4046.86).toFixed(2)} acres`;
let vMarks = [], sMarks = [];
function updDraw() {
  const P = S.drawPts, live = S.mode === 'draw' && S.hover ? [...P, S.hover] : P;
  const f = [];
  if (live.length > 1) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: live } });
  if (live.length > 2) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [live.at(-1), live[0]] } });
  if (S.walkTrail?.length > 1) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: S.walkTrail } });
  map.getSource('draw')?.setData({ type: 'FeatureCollection', features: f });
  // numbered, draggable corners
  vMarks.forEach((m) => m.remove()); sMarks.forEach((m) => m.remove()); vMarks = []; sMarks = [];
  P.forEach((p, i) => {
    const el = document.createElement('div'); el.className = 'vx' + (i === 0 ? ' first' : ''); el.textContent = i + 1;
    el.title = i === 0 && P.length > 2 ? 'Tap to close the plot' : 'Drag to move';
    el.addEventListener('click', (e) => { e.stopPropagation(); if (i === 0 && P.length > 2 && S.mode === 'draw') finishDraw(); });
    const m = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(p).addTo(map);
    m.on('drag', () => { const l = m.getLngLat(); S.drawPts[i] = [l.lng, l.lat]; updSides(); });
    m.on('dragend', () => updDraw());
    vMarks.push(m);
  });
  updSides();
}
function updSides() {
  const P = S.drawPts, live = S.mode === 'draw' && S.hover ? [...P, S.hover] : P;
  sMarks.forEach((m) => m.remove()); sMarks = [];
  const n = live.length, closed = n > 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = live[i], b = live[(i + 1) % n], L = segLen(a, b); if (L < 1) continue;
    const el = document.createElement('div'); el.className = 'seg'; el.textContent = L < 1000 ? `${L.toFixed(1)} m` : `${(L / 1000).toFixed(2)} km`;
    sMarks.push(new maplibregl.Marker({ element: el }).setLngLat([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).addTo(map));
  }
  if (!$('#drawBar').hidden) {
    const per = live.reduce((s, p, i) => i ? s + segLen(live[i - 1], p) : s, 0) + (closed ? segLen(live.at(-1), live[0]) : 0);
    $('#dbInfo').innerHTML = `${P.length} corner${P.length === 1 ? '' : 's'}` + (n > 1 ? ` · boundary ${Math.round(per)} m` : '') + (closed ? ` · area <b>${areaTxt(ringArea(live))}</b>` : '') + (S.mode === 'walk' ? `<br>${S.gpsTxt || 'Waiting for GPS…'}` : '');
    $('#dbFinish').disabled = P.length < 3;
  }
}
map.on('mousemove', (e) => { if (S.mode === 'draw' && S.drawPts.length) { S.hover = [e.lngLat.lng, e.lngLat.lat]; const f = []; const live = [...S.drawPts, S.hover]; f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: live } }); if (live.length > 2) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [S.hover, S.drawPts[0]] } }); map.getSource('draw')?.setData({ type: 'FeatureCollection', features: f }); updSides(); } });

/* walk the boundary with the phone GPS */
let gpsMark = null;
function startWalk() {
  if (!navigator.geolocation) { hint('This device has no GPS.'); return; }
  S.walkTrail = []; S.gpsFix = null;
  S.walkId = navigator.geolocation.watchPosition((p) => {
    const ll = [p.coords.longitude, p.coords.latitude], acc = p.coords.accuracy;
    S.gpsFix = { ll, acc }; S.walkTrail.push(ll); if (S.walkTrail.length > 2000) S.walkTrail.shift();
    S.gpsTxt = `GPS accurate to about ${Math.round(acc)} m` + (acc > 15 ? ' — wait a moment or step into the open for better accuracy' : '');
    if (!gpsMark) { const el = document.createElement('div'); el.className = 'me'; gpsMark = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map); map.flyTo({ center: ll, zoom: 18 }); } else gpsMark.setLngLat(ll);
    $('#dbCorner').disabled = false; updDraw();
  }, (e) => { S.gpsTxt = 'GPS not available: ' + e.message; updSides(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  $('#dbCorner').disabled = true;
}
function stopWalk() { if (S.walkId != null) navigator.geolocation.clearWatch(S.walkId); S.walkId = null; S.walkTrail = []; gpsMark?.remove(); gpsMark = null; }
$('#dbCorner').onclick = () => { if (S.gpsFix) { S.drawPts.push(S.gpsFix.ll); updDraw(); } };

function finishDraw() {
  if (S.drawPts.length < 3) return;
  const ring = [...S.drawPts, S.drawPts[0]], area = ringArea(S.drawPts);
  S.drawPts = []; S.hover = null; setMode(null); updDraw();
  setSite(centroid(ring), { type: 'Polygon', coordinates: [ring] }, `Drawn plot (${areaTxt(area)})`);
}
map.on('click', (e) => {
  const ll = [e.lngLat.lng, e.lngLat.lat];
  if (S.mode === 'pick') { setMode(null); setSite(ll, null, 'Chosen point'); }
  else if (S.mode === 'draw') {
    if (S.drawPts.length > 2) { const p0 = map.project(S.drawPts[0]); if (Math.hypot(p0.x - e.point.x, p0.y - e.point.y) < 14) return finishDraw(); }
    S.drawPts.push(ll); updDraw();
  } else if (S.mode === 'report') {
    S.repPt = ll; setMode(null);
    $('#repWhere').textContent = `Place: ${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}`;
    $('#repSend').disabled = false; openModal('repModal');
  }
});
map.on('dblclick', (e) => { if (S.mode === 'draw') { e.preventDefault(); finishDraw(); } });

/* on site: live "you are here" with accuracy, coordinates, and where you are against the plot and the flood */
const HERE = { id: null, fix: null, mark: null, place: null, first: true };
function inRing(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
function distM(a, b) { const k = Math.PI / 180, x = (b[0] - a[0]) * k * Math.cos((a[1] + b[1]) / 2 * k), y = (b[1] - a[1]) * k; return Math.hypot(x, y) * 6371000; }
function compass(a, b) { const k = Math.PI / 180, ang = Math.atan2((b[0] - a[0]) * Math.cos(a[1] * k), b[1] - a[1]) / k; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((ang + 360) % 360) / 45) % 8]; }
function circleGeo(ll, r) { const pts = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI, dx = r * Math.cos(a), dy = r * Math.sin(a); pts.push([ll[0] + dx / (111320 * Math.cos(ll[1] * Math.PI / 180)), ll[1] + dy / 110540]); } return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } }; }
function hereModel(ll) { // ground height and flood water from the last check at this exact spot
  const M = S.model; if (!M || !S.maxh) return null; const D = M.D, [x, y] = toM(ll[0], ll[1]);
  const i = Math.floor((x - D.west) / D.cell), j = Math.floor((D.north - y) / D.cell); if (i < 0 || j < 0 || i >= D.N || j >= D.N) return null;
  const c = j * D.N + i; return { z: M.z[c], h: S.maxh[c], label: S.result?.mainLabel };
}
function hereRender() {
  const f = HERE.fix, card = $('#hereCard'); if (!f) { card.innerHTML = '<h4>Finding you…<button class="x" id="hereX" aria-label="Stop">×</button></h4><div class="helper">Allow location when asked. Outdoors, away from walls, is most accurate.</div>'; $('#hereX').onclick = hereStop; return; }
  const [lon, lat] = f.ll, plot = S.plot?.type === 'Polygon' ? S.plot.coordinates[0] : null;
  let rel = '';
  if (plot) { const inside = inRing(f.ll, plot); const c = centroid(plot); rel = inside ? '<span class="tag in">You are inside the plot</span>' : `<span class="tag out">Outside the plot: ${Math.round(distM(f.ll, c))} m from its centre, which is to your ${compass(f.ll, c)}</span>`; }
  else if (S.site) { const d = distM(f.ll, S.site); rel = d < Math.max(15, f.acc) ? '<span class="tag in">You are at the chosen spot</span>' : `<span class="tag out">${Math.round(d)} m from the chosen spot, to your ${compass(f.ll, S.site)}</span>`; }
  const m = hereModel(f.ll);
  const water = m ? (m.h > 0.05 ? `In the ${esc(m.label || 'storm tested')}: <b>${m.h.toFixed(2)} m of water</b> right where you stand.` : `In the ${esc(m.label || 'storm tested')}: <b>dry</b> right where you stand.`) : '';
  card.innerHTML = `<h4>You are here<button class="x" id="hereX" aria-label="Stop">×</button></h4>
    <div class="co">${lat.toFixed(6)}, ${lon.toFixed(6)}</div>
    <div class="helper">Accurate to about ${Math.round(f.acc)} m${f.alt != null ? ` · GPS height ${Math.round(f.alt)} m` : ''}${m ? ` · ground ${m.z.toFixed(1)} m (model)` : ''}${HERE.place ? ` · ${esc(HERE.place)}` : ''}${f.acc > 20 ? '. Wait a few seconds or step into the open.' : ''}</div>
    ${rel ? `<div style="margin-top:6px">${rel}</div>` : ''}${water ? `<div style="margin-top:6px">${water}</div>` : ''}
    <div class="row"><button class="btn sm" id="hereUse">Check this spot</button><button class="btn ghost sm" id="hereCopy">Copy</button><button class="btn ghost sm" id="hereShare">Share</button></div>`;
  $('#hereX').onclick = hereStop;
  $('#hereUse').onclick = () => { hereStop(); setSite(f.ll, null, `My GPS spot (±${Math.round(f.acc)} m)`); goStep(1); };
  const txt = `${lat.toFixed(6)}, ${lon.toFixed(6)} (±${Math.round(f.acc)} m) https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
  $('#hereCopy').onclick = async () => { try { await navigator.clipboard.writeText(txt); $('#hereCopy').textContent = 'Copied'; } catch (e) { prompt('Copy:', txt); } };
  $('#hereShare').onclick = () => navigator.share ? navigator.share({ title: 'My location', text: txt }).catch(() => {}) : window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}
function hereStart() {
  if (!navigator.geolocation) { maji('This device cannot share its location.'); return; }
  if (HERE.id != null) { hereStop(); return; }
  HERE.first = true; HERE.fix = null; $('#hereBtn').classList.add('on'); $('#hereCard').classList.add('on'); hereRender();
  HERE.id = navigator.geolocation.watchPosition((p) => {
    const ll = [p.coords.longitude, p.coords.latitude]; HERE.fix = { ll, acc: p.coords.accuracy, alt: p.coords.altitude };
    if (!HERE.mark) { const el = document.createElement('div'); el.className = 'me live'; HERE.mark = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map); } else HERE.mark.setLngLat(ll);
    const src = map.getSource('hereAcc'), fc = { type: 'FeatureCollection', features: [circleGeo(ll, p.coords.accuracy)] };
    if (src) src.setData(fc); else { map.addSource('hereAcc', { type: 'geojson', data: fc }); map.addLayer({ id: 'hereAcc', type: 'fill', source: 'hereAcc', paint: { 'fill-color': '#1A5FB4', 'fill-opacity': 0.15, 'fill-outline-color': '#1A5FB4' } }); }
    if (HERE.first) { HERE.first = false; map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 17) });
      fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=16&lat=${ll[1].toFixed(5)}&lon=${ll[0].toFixed(5)}`).then((r) => r.json()).then((j) => { const a = j.address || {}; HERE.place = [a.suburb || a.neighbourhood || a.village || a.quarter, a.city_district || a.county, a.city || a.town || a.state].filter(Boolean).slice(0, 2).join(', ') || null; hereRender(); }).catch(() => {}); }
    hereRender();
  }, (e) => { $('#hereCard').innerHTML = `<h4>Location not available<button class="x" id="hereX" aria-label="Close">×</button></h4><div class="helper">${e.code === 1 ? 'Location is blocked. Allow it for this site in the browser settings, then try again.' : esc(e.message)}</div>`; $('#hereX').onclick = hereStop; navigator.geolocation.clearWatch(HERE.id); HERE.id = null; $('#hereBtn').classList.remove('on'); },
  { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function hereStop() { if (HERE.id != null) navigator.geolocation.clearWatch(HERE.id); HERE.id = null; HERE.fix = null; HERE.mark?.remove(); HERE.mark = null; if (map.getLayer('hereAcc')) { map.removeLayer('hereAcc'); map.removeSource('hereAcc'); } $('#hereBtn').classList.remove('on'); $('#hereCard').classList.remove('on'); }
$('#hereBtn').onclick = hereStart;
$('#gpsBtn').onclick = () => { if (innerWidth <= 900 && window.sheetTo) sheetTo('peek'); if (HERE.id == null) hereStart(); };

$('#fileBtn').onclick = () => $('#fileIn').click();
$('#fileIn').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { const gj = await readGeoFile(f); useGeo(gj, f.name); }
  catch (err) { alert('Could not read this file: ' + err.message); }
};
async function readGeoFile(file) {
  const n = file.name.toLowerCase();
  if (n.endsWith('.kmz')) {
    const zip = await JSZip.loadAsync(file);
    const k = Object.keys(zip.files).find((x) => x.toLowerCase().endsWith('.kml'));
    if (!k) throw new Error('No KML inside the KMZ');
    return toGeoJSON.kml(new DOMParser().parseFromString(await zip.file(k).async('string'), 'text/xml'));
  }
  if (n.endsWith('.kml')) return toGeoJSON.kml(new DOMParser().parseFromString(await file.text(), 'text/xml'));
  return JSON.parse(await file.text());
}
function useGeo(gj, name) {
  const feats = gj.type === 'FeatureCollection' ? gj.features : gj.type === 'Feature' ? [gj] : [{ type: 'Feature', geometry: gj }];
  const flat = [];
  for (const f of feats) {
    const g = f?.geometry; if (!g) continue;
    if (g.type === 'GeometryCollection') g.geometries.forEach((x) => flat.push(x)); else flat.push(g);
  }
  let poly = flat.find((g) => g.type === 'Polygon') || flat.find((g) => g.type === 'MultiPolygon');
  if (poly?.type === 'MultiPolygon') poly = { type: 'Polygon', coordinates: poly.coordinates.sort((a, b) => b[0].length - a[0].length)[0] };
  if (!poly) {
    const ln = flat.find((g) => g.type === 'LineString' && g.coordinates.length > 3);
    if (ln) { const c = ln.coordinates.map((p) => p.slice(0, 2)); if (c[0][0] !== c.at(-1)[0]) c.push(c[0]); poly = { type: 'Polygon', coordinates: [c] }; }
  }
  if (poly) {
    poly.coordinates = [poly.coordinates[0].map((p) => [p[0], p[1]])];
    const ring = poly.coordinates[0], c = centroid(ring);
    let w = 180, s = 90, e = -180, n = -90; ring.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
    map.fitBounds([[w, s], [e, n]], { padding: 120, maxZoom: 18 });
    return setSite(c, poly, name);
  }
  const pt = flat.find((g) => g.type === 'Point');
  if (pt) { map.flyTo({ center: pt.coordinates.slice(0, 2), zoom: 16 }); return setSite(pt.coordinates.slice(0, 2), null, name); }
  throw new Error('No plot shape or point found');
}
function setSite(ll, poly, name) {
  S.site = ll; S.plot = poly; S.siteName = name || '';
  const feat = poly ? { type: 'Feature', geometry: poly } : { type: 'Feature', geometry: { type: 'Point', coordinates: ll } };
  map.getSource('plot')?.setData({ type: 'FeatureCollection', features: [feat] });
  const area = poly ? ringArea(poly.coordinates[0], ll[1]) : null;
  $('#siteInfo').innerHTML = `<span class="tag info">${esc(name || 'Site')}</span> ${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}${area ? ` · plot ${area > 10000 ? (area / 10000).toFixed(2) + ' ha' : Math.round(area) + ' m²'}` : ' · a 30 m plot around the point is checked'}`;
  $('#runBtn').disabled = false; $('#next1').disabled = false;
}

/* ================= storm UI ================= */
$('#storm').onchange = () => {
  const v = $('#storm').value;
  $('#customWrap').style.display = v === 'custom' ? '' : 'none';
  $('#pastWrap').style.display = v === 'past' ? '' : 'none';
  $('#monthWrap').style.display = v === 'month' ? '' : 'none';
  $('#dur').disabled = v === 'fc' || v === 'past' || v === 'month';
  $('#stormHelp').textContent = v === 'month' ? 'Replays every rainy day of a real month (ERA5 hourly rain), with the ground getting wetter from one storm to the next.' : v === 'past' ? 'Replays the real hourly rain recorded for that day (ERA5). Compare the result with what people saw.' : v === 'fc' ? 'Uses the hourly rain forecast (Open-Meteo) for the wettest 24 hours of the coming week.'
    : v === 'custom' ? 'Type the rain total you want to test, e.g. 100 mm is a very heavy Dar storm.'
    : 'Rain amounts come from 35 years of rainfall records for this exact place.';
};

/* ================= progress ================= */
const STEP_NAMES = [['dem', 'Ground shape (3D elevation)'], ['osm', 'Buildings, roads, streams (OpenStreetMap)'], ['rain', 'Rain history and storm size'], ['river', 'River flows upstream (GloFAS)'], ['hydro', 'Flow paths and low spots'], ['sim', 'Live flood simulation'], ['scan', 'Testing 5 storm sizes'], ['report', 'Writing your report']];
function stepsInit() {
  const ul = $('#steps'); ul.hidden = false;
  ul.innerHTML = STEP_NAMES.map(([k, t]) => `<li id="st-${k}"><span class="dot"></span>${t}<small></small></li>`).join('');
}
function step(k, cls, note) { const li = $('#st-' + k); if (!li) return; li.className = cls; if (note != null) li.querySelector('small').textContent = note; }

/* ================= data: elevation ================= */
async function loadTile(z, x, y) {
  const r = await fetch(DEM_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y));
  if (!r.ok) throw new Error('DEM tile ' + r.status);
  const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, 256, 256).data;
}
/* Copernicus GLO-30 (TanDEM-X, 2011–2015): newer and sharper than SRTM (2000), fewer artefacts in towns.
   Read as raw float heights from Microsoft Planetary Computer; SRTM Terrarium tiles are the fallback. */
function parseNpy(buf) {
  const u = new Uint8Array(buf), v = u[6], hl = v === 1 ? (u[8] | u[9] << 8) : new DataView(buf).getUint32(8, true), off = (v === 1 ? 10 : 12) + hl;
  return new Float32Array(buf.slice(off)); // shape (2,256,256): heights, then mask (255 = valid)
}
async function copTiles(D, z, x0, x1, y0, y1) {
  const r = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['cop-dem-glo-30'], bbox: [D.bbox.w, D.bbox.s, D.bbox.e, D.bbox.n], limit: 10 }) });
  if (!r.ok) throw new Error('cop search');
  const items = (await r.json()).features || []; if (!items.length) throw new Error('no cop');
  const tiles = {}, jobs = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const out = new Float32Array(65536).fill(NaN); tiles[x + ',' + y] = out;
    for (const it of items) jobs.push(fetch(`${PC}/data/v1/collections/cop-dem-glo-30/items/${it.id}/tiles/WebMercatorQuad/${z}/${x}/${y}@1x.npy?assets=data`).then((q) => q.ok ? q.arrayBuffer() : null).then((b) => {
      if (!b) return; const f = parseNpy(b); for (let k = 0; k < 65536; k++) if (f[65536 + k] > 0) out[k] = f[k]; }));
  }
  await Promise.all(jobs);
  for (const k in tiles) { const t = tiles[k]; let bad = 0; for (let i = 0; i < 65536; i++) if (t[i] !== t[i]) bad++; if (bad > 6000) throw new Error('cop gaps'); }
  return tiles;
}
async function getDEM(D) {
  const z = Math.max(9, Math.min(15, Math.ceil(Math.log2(156543 * Math.cos(D.lat * Math.PI / 180) / D.dx)))), n = 2 ** z, W = 2 * Math.PI * R;
  const gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const x0 = Math.floor(gx(D.west) / 256), x1 = Math.floor(gx(D.east) / 256), y0 = Math.floor(gy(D.north) / 256), y1 = Math.floor(gy(D.south) / 256);
  let tiles = null, fl = null;
  try { if (S.cfg.dem === 'srtm') throw new Error('srtm chosen'); fl = await copTiles(D, z, x0, x1, y0, y1); D.demSrc = 'Copernicus GLO-30'; }
  catch (e) {
    tiles = {}; const jobs = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push(loadTile(z, x, y).then((d) => { tiles[x + ',' + y] = d; }));
    await Promise.all(jobs); D.demSrc = 'SRTM';
  }
  const px = (X, Y) => {
    const tx = Math.floor(X / 256), ty = Math.floor(Y / 256), ix = Math.min(255, Math.max(0, Math.floor(X - tx * 256))), iy = Math.min(255, Math.max(0, Math.floor(Y - ty * 256)));
    if (fl) { const t = fl[tx + ',' + ty]; const v = t ? t[iy * 256 + ix] : NaN; return v === v ? v : 0; }
    const t = tiles[tx + ',' + ty]; if (!t) return 0;
    const o = (iy * 256 + ix) * 4; return t[o] * 256 + t[o + 1] + t[o + 2] / 256 - 32768;
  };
  const N = D.N, zz = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const X = gx(D.west + (i + 0.5) * D.cell) - 0.5, Y = gy(D.north - (j + 0.5) * D.cell) - 0.5;
    const fx = Math.floor(X), fy = Math.floor(Y), a = X - fx, b = Y - fy;
    zz[j * N + i] = (px(fx, fy) * (1 - a) + px(fx + 1, fy) * a) * (1 - b) + (px(fx, fy + 1) * (1 - a) + px(fx + 1, fy + 1) * a) * b;
  }
  if (D.dx > 40 || fl) return zz; // Copernicus is clean enough; smooth only SRTM
  // light smoothing of SRTM speckle (3x3 mean, one pass)
  const out = new Float32Array(zz);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    let s = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += zz[(j + dj) * N + i + di];
    out[j * N + i] = s / 9;
  }
  return out;
}

/* ================= data: OpenStreetMap ================= */
async function getOSM(D) {
  const b = `${D.bbox.s},${D.bbox.w},${D.bbox.n},${D.bbox.e}`;
  const q = `[out:json][timeout:30];(way["railway"="rail"](${b});way["man_made"~"^(embankment|dyke)$"](${b});way["waterway"](${b});way["natural"~"^(water|wetland)$"](${b});relation["natural"~"^(water|wetland)$"](${b});way["landuse"](${b});way["leisure"~"^(park|pitch|garden|golf_course)$"](${b});way["natural"~"^(wood|scrub|grassland|sand|beach)$"](${b});way["building"](${b});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street)$"](${b}););out geom qt;`;
  // ask all mirrors at once, keep the first good answer
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
  try {
    return await Promise.any(OVERPASS.map(async (url) => {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      if (!r.ok) throw new Error('Overpass ' + r.status);
      const j = await r.json();
      if (!Array.isArray(j.elements) || (!j.elements.length && /error|timeout/i.test(j.remark || ''))) throw new Error('Overpass busy');
      return j.elements;
    }));
  } finally { clearTimeout(t); ctl.abort(); }
}

/* OpenStreetMap via OpenFreeMap vector tiles (fast CDN, no key); Overpass is the fallback */
let VTLIB = null, VTURL = null;
async function getVT(D) {
  if (!VTLIB) {
    const [a, b, tj] = await Promise.all([import('https://esm.sh/@mapbox/vector-tile@2.0.3'), import('https://esm.sh/pbf@4.0.1'), fetch('https://tiles.openfreemap.org/planet').then((r) => r.json())]);
    VTLIB = { VectorTile: a.VectorTile, Pbf: b.default }; VTURL = tj.tiles[0];
  }
  const z = 14, n = 2 ** z, tx = (lon) => Math.floor((lon + 180) / 360 * n), ty = (lat) => Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
  const jobs = [];
  for (let x = tx(D.bbox.w); x <= tx(D.bbox.e); x++) for (let y = ty(D.bbox.n); y <= ty(D.bbox.s); y++)
    jobs.push(fetch(VTURL.replace('{z}', z).replace('{x}', x).replace('{y}', y)).then((r) => r.arrayBuffer()).then((buf) => ({ x, y, vt: new VTLIB.VectorTile(new VTLIB.Pbf(buf)) })));
  const tiles = await Promise.all(jobs), els = [];
  const rings = (g) => g.type === 'Polygon' || g.type === 'MultiLineString' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : [];
  const take = (t, layer, fn) => { const l = t.vt.layers[layer]; if (!l) return; for (let i = 0; i < l.length; i++) { const f = l.feature(i), gj = f.toGeoJSON(t.x, t.y, z), tags = fn(f.properties, gj.geometry.type); if (!tags) continue;
    // a multi-part building is many separate buildings: keep each one apart (merged, the 3D layer draws long smears)
    const parts = tags.building && gj.geometry.type === 'MultiPolygon' ? gj.geometry.coordinates.map((c) => ({ type: 'Polygon', coordinates: c })) : [gj.geometry];
    for (const g of parts) els.push({ type: 'vt', tags, rs: rings(g), poly: /Polygon/.test(g.type) }); } };
  const ROAD = { motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', service: 'service' };
  for (const t of tiles) {
    take(t, 'water', (p) => ({ natural: 'water' }));
    take(t, 'waterway', (p) => ({ waterway: p.class }));
    take(t, 'landcover', (p) => p.class === 'wetland' ? { natural: 'wetland' } : p.class === 'wood' ? { natural: 'wood' } : ['grass', 'farmland', 'scrub'].includes(p.class) ? { landuse: 'grass' } : null);
    take(t, 'landuse', (p) => ['residential', 'commercial', 'industrial', 'retail', 'railway', 'military'].includes(p.class) ? { landuse: p.class } : ['cemetery', 'pitch', 'park', 'playground', 'stadium'].includes(p.class) ? { landuse: 'grass' } : null);
    take(t, 'park', () => ({ landuse: 'grass' }));
    take(t, 'building', (p) => ({ building: 'yes', height: String(p.render_height || 4) }));
    take(t, 'transportation', (p, type) => /Polygon/.test(type) ? null : p.class === 'rail' ? { railway: 'rail', bridge: p.brunnel === 'bridge' ? 'yes' : '' } : ROAD[p.class] ? { highway: ROAD[p.class], bridge: p.brunnel === 'bridge' ? 'yes' : '' } : null);
  }
  return els;
}
function osmLayers(els) {
  const L = { water: [], wetland: [], green: [], built: [], bld: [], roads: [], chan: [], bank: [], trees: [] };
  const roadW = { motorway: 14, trunk: 12, primary: 10, secondary: 8, tertiary: 7, residential: 5, unclassified: 5, living_street: 4, service: 3.5 };
  const chanW = { river: [14, 2.0], stream: [4, 1.0], canal: [6, 1.2], drain: [2.5, 0.7], ditch: [2, 0.6] };
  const ringsOf = (el) => {
    if (el.type === 'vt') return el.rs;
    if (el.type === 'way' && el.geometry) return [el.geometry.map((p) => [p.lon, p.lat])];
    if (el.type === 'relation' && el.members) return el.members.filter((m) => m.geometry && m.role !== 'inner').map((m) => m.geometry.map((p) => [p.lon, p.lat]));
    return [];
  };
  for (const el of els) {
    const t = el.tags || {}; const rs = ringsOf(el); if (!rs.length) continue;
    const closed = el.type === 'vt' ? el.poly : rs[0].length > 3 && rs[0][0][0] === rs[0].at(-1)[0] && rs[0][0][1] === rs[0].at(-1)[1];
    if (t.building) { const h = Math.min(120, el.type === 'vt' ? Math.max(3, +t.height || 4) : (+t['building:levels'] || (+t.height ? +t.height / 3 : 1)) * 3.2);
      if (el.type === 'relation') rs.forEach((r) => L.bld.push({ rings: [r], h })); else L.bld.push({ rings: rs, h }); continue; }
    if (t.waterway) {
      if (t.waterway === 'riverbank' || (closed && (el.type === 'relation' || el.type === 'vt'))) { L.water.push({ rings: rs }); continue; }
      const c = chanW[t.waterway]; if (c) L.chan.push({ rings: rs, w: c[0], burn: c[1], kind: t.waterway });
      continue;
    }
    if (t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin') { L.water.push({ rings: rs }); continue; }
    if (t.natural === 'wetland') { L.wetland.push({ rings: rs }); continue; }
    // railways and main roads usually sit on raised banks that hold water back (not on bridges)
    if (t.railway === 'rail' && t.bridge !== 'yes' && t.tunnel !== 'yes') { L.bank.push({ rings: rs, w: 10, h: 1.5 }); continue; }
    if (t.highway && roadW[t.highway]) { L.roads.push({ rings: rs, w: roadW[t.highway] }); if (['motorway', 'trunk', 'primary'].includes(t.highway) && t.bridge !== 'yes') L.bank.push({ rings: rs, w: roadW[t.highway], h: 0.5 }); continue; }
    if (t.natural === 'wood' || t.landuse === 'forest') { L.trees.push({ rings: rs }); L.green.push({ rings: rs }); continue; }
    if ((t.man_made === 'embankment' || t.man_made === 'dyke') && !closed) { L.bank.push({ rings: rs, w: 8, h: 1.5 }); continue; }
    if (['grass', 'forest', 'meadow', 'farmland', 'orchard', 'recreation_ground', 'cemetery', 'village_green', 'allotments', 'plant_nursery'].includes(t.landuse) || t.leisure || ['wood', 'scrub', 'grassland'].includes(t.natural)) { if (closed || el.type === 'relation') L.green.push({ rings: rs }); continue; }
    if (['residential', 'commercial', 'industrial', 'retail', 'construction', 'railway', 'military'].includes(t.landuse)) { if (closed || el.type === 'relation') L.built.push({ rings: rs }); continue; }
  }
  return L;
}
function rasterize(D, items, mode, widthKey) {
  const N = D.N, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const P = (lon, lat) => { const [x, y] = toM(lon, lat); return [(x - D.west) / D.cell, (D.north - y) / D.cell]; };
  for (const it of items) {
    g.beginPath();
    for (const r of it.rings) r.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    if (mode === 'fill') g.fill('evenodd'); else { g.lineWidth = Math.max(1, (widthKey ? it[widthKey] : 4) / D.dx); g.stroke(); }
  }
  const d = g.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) out[k] = d[k * 4 + 3] / 255;
  return out;
}
function burnGrid(D, chan) { // deepest burn per cell
  const out = new Float32Array(D.N * D.N);
  for (const depth of [0.6, 0.7, 1.0, 1.2, 2.0]) {
    const items = chan.filter((c) => c.burn === depth); if (!items.length) continue;
    const m = rasterize(D, items, 'line', 'w');
    for (let k = 0; k < m.length; k++) if (m[k] > 0.35) out[k] = Math.max(out[k], depth * Math.min(1, m[k] * 1.4));
  }
  return out;
}

/* ================= data: rain and rivers ================= */
function gumbel(maxima, T) {
  const n = maxima.length, mu = maxima.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(maxima.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1));
  const K = -Math.sqrt(6) / Math.PI * (0.5772 + Math.log(Math.log(T / (T - 1))));
  return mu + K * sd;
}
async function getRainClimate(lat, lon) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=1991-01-01&end_date=${UPTO}&daily=precipitation_sum&timezone=auto`;
  const r = await fetch(url); if (!r.ok) throw new Error('rain ' + r.status);
  const j = await r.json(); const t = j.daily.time, p = j.daily.precipitation_sum;
  const ann = {}, mon = new Array(12).fill(0), mm = Array.from({ length: 12 }, () => ({})); let maxDay = { v: 0, d: '' };
  for (let i = 0; i < t.length; i++) {
    const v = p[i] ?? 0, y = t[i].slice(0, 4), m = +t[i].slice(5, 7) - 1;
    ann[y] = Math.max(ann[y] || 0, v); mon[m] += v;
    const two = v + (i ? p[i - 1] ?? 0 : 0); mm[m][y] = Math.max(mm[m][y] || 0, v, two / Math.pow(2, 0.33)); // wettest day (or 2-day spell, as a 24 h equivalent) of each month and year
    if (v > maxDay.v) maxDay = { v, d: t[i] };
  }
  const years = Object.keys(ann).length, maxima = Object.values(ann);
  const P24 = {}; const coastal = lon > 38.4 && lon < 40.6 && lat > -11 && lat < -4.5; // ERA5 smooths out coastal convective storms
  for (const T of RP) P24[T] = Math.max(gumbel(maxima, T) * 1.3, coastal ? REGIONAL_P24[T] : 25); // 1.3: grid-to-point correction
  return { P24, monthly: mon.map((v) => v / years), monMax: mm.map((o) => Object.values(o).map((v) => v * 1.3)), maxDay, years, source: `ERA5 1991–${UPTO.slice(0, 4)} (Open-Meteo), Gumbel fit ×1.3` + (coastal ? ', not below coastal Tanzania design values' : '') };
}
async function getForecast(lat, lon) {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=precipitation&forecast_days=7&timezone=auto`);
  const j = await r.json(); const p = j.hourly.precipitation.map((v) => v || 0), t = j.hourly.time;
  let best = 0, bi = 0; for (let i = 0; i + 24 <= p.length; i++) { const s = p.slice(i, i + 24).reduce((a, b) => a + b, 0); if (s > best) { best = s; bi = i; } }
  return { hourly: p.slice(bi, bi + 24), start: t[bi], total: best };
}
async function getPastStorm(lat, lon, date) {
  // real floods in Dar follow several wet days: take the wettest 48 h around the date, plus the 5 days of rain before it
  const ds = (n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=${ds(-7)}&end_date=${ds(1)}&hourly=precipitation&timezone=auto`);
  const cal = calibFor([lon, lat]), mult = S.cfg.rainMult || (cal ? cal.rainMult : 1);
  const j = await r.json(); const p = (j.hourly?.precipitation || []).map((v) => (v || 0) * 1.3 * mult); // grid-to-point factor (+ test multiplier)
  const from = 6 * 24; // window must start on or after the day before the date
  let best = 0, bi = from; for (let i = from; i + 48 <= p.length; i++) { const s = p.slice(i, i + 48).reduce((a, b) => a + b, 0); if (s > best) { best = s; bi = i; } }
  let h = p.slice(bi, bi + 48); let lead = 0; while (h.length > 1 && h.at(-1) < 0.2) h.pop(); while (h.length > 1 && h[0] < 0.2) { h.shift(); lead++; }
  const p5 = p.slice(Math.max(0, bi - 120), bi).reduce((a, b) => a + b, 0) / 1.3 / mult; // antecedent 5-day rain (as recorded)
  // second opinion: NASA POWER (MERRA-2, bias-corrected), open, no login. Use whichever records more over the same 48 h.
  const era = h.reduce((a, b) => a + b, 0) / 1.3 / mult; let nasa = null;
  if (S.cfg.nasa !== false) try {
    const st = new Date(j.hourly.time[bi + lead] + ':00+03:00'), en = new Date(st.getTime() + h.length * 3600e3), f = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
    const q = await fetch(`https://power.larc.nasa.gov/api/temporal/hourly/point?parameters=PRECTOTCORR&community=AG&longitude=${lon.toFixed(3)}&latitude=${lat.toFixed(3)}&start=${f(st)}&end=${f(en)}&format=JSON&time-standard=UTC`);
    const v = (await q.json()).properties.parameter.PRECTOTCORR; let sum = 0;
    for (const [k, x] of Object.entries(v)) { const t = Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10)); if (t >= st.getTime() && t < en.getTime() && x > 0) sum += x; }
    nasa = sum;
  } catch (e) { /* NASA unreachable: ERA5 alone */ }
  // third opinion: NASA GPM IMERG satellite rain (half-hourly, through our server, which holds the NASA login)
  let imerg = null, imergSrc = null;
  if (S.cfg.imerg !== false) try {
    const st = new Date(j.hourly.time[bi + lead] + ':00+03:00'), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 30000);
    const q = await fetch(SB_URL + '/functions/v1/floodcheck-rain', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ lat, lon, start: st.toISOString(), hours: h.length }) });
    clearTimeout(to); const g = await q.json(); if (q.ok && g.halfHourMm) { imerg = g.total; imergSrc = g.source; }
  } catch (e) { /* NASA IMERG not set up or unreachable */ }
  // use the record that saw the most rain (gauges show all three under-read big tropical downpours)
  const most = Math.max(era, nasa ?? 0, imerg ?? 0);
  if (most > era) h = h.map((x) => x * most / Math.max(era, 1));
  return { hourly: h, start: j.hourly.time[bi + lead], total: h.reduce((a, b) => a + b, 0), p5, era, nasa, imerg, imergSrc };
}
/* a whole real month: hourly rain, with long dry spells cut out so it runs fast */
async function getMonthStorm(lat, lon, ym) {
  const [y, m] = ym.split('-').map(Number), first = new Date(Date.UTC(y, m - 1, 1)), last = new Date(Date.UTC(y, m, 0));
  const pre = new Date(first.getTime() - 5 * 864e5), endD = new Date(Math.min(last.getTime(), new Date(UPTO).getTime())), iso = (d) => d.toISOString().slice(0, 10);
  if (endD < first) throw new Error('That month is not in the records yet.');
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=${iso(pre)}&end_date=${iso(endD)}&hourly=precipitation&timezone=auto`);
  if (!r.ok) throw new Error('rain archive ' + r.status);
  const j = await r.json(), cal = calibFor([lon, lat]), mult = S.cfg.rainMult || (cal ? cal.rainMult : 1);
  const p = (j.hourly?.precipitation || []).map((v) => (v || 0) * 1.3 * mult), tm = j.hourly.time, s0 = 5 * 24;
  const p5 = p.slice(0, s0).reduce((a, b) => a + b, 0) / 1.3 / mult;
  // keep an hour if it rained in it or in the 36 h before (water is still moving); tighten if the month is very wet
  let keep = [];
  for (const win of [24, 12, 6, 3]) {
    keep = []; for (let i = s0; i < p.length; i++) { let w = 0; for (let k = Math.max(0, i - win); k <= i; k++) w += p[k]; if (w >= 2) keep.push(i); }
    if (keep.length <= 240) break;
  }
  if (!keep.length) keep = [s0];
  const days = new Set(); for (let i = s0; i < p.length; i++) if (p[i] > 0.5) days.add(tm[i].slice(0, 10));
  return { hourly: keep.map((i) => p[i]), times: keep.map((i) => tm[i]), total: keep.reduce((a, i) => a + p[i], 0), monthTotal: p.slice(s0).reduce((a, b) => a + b, 0) / 1.3 / mult, p5, wetDays: days.size, ym };
}
async function getRiver(lat, lon) {
  const r = await fetch(`https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&daily=river_discharge&start_date=1984-01-01&end_date=${UPTO}`);
  if (!r.ok) throw new Error('river ' + r.status);
  const j = await r.json(); const t = j.daily.time, q = j.daily.river_discharge;
  const ann = {}, all = [];
  for (let i = 0; i < t.length; i++) if (q[i] != null) { const y = t[i].slice(0, 4); ann[y] = Math.max(ann[y] || 0, q[i]); all.push(q[i]); }
  all.sort((a, b) => a - b);
  const Q = {}; for (const T of RP) Q[T] = Math.max(0, gumbel(Object.values(ann), T));
  const byDay = {}; for (let i = 0; i < t.length; i++) if (q[i] != null) byDay[t[i]] = q[i];
  return { Q, median: all[Math.floor(all.length / 2)] || 0, byDay };
}
function hyetograph(P24, Dh) { // 10-min blocks, alternating block, peak at 40%
  const m = Dh * 6, cum = [0];
  for (let k = 1; k <= m; k++) cum.push(P24 * Math.pow((k / 6) / 24, 0.33));
  const inc = []; for (let k = 1; k <= m; k++) inc.push(cum[k] - cum[k - 1]);
  inc.sort((a, b) => b - a);
  const out = new Array(m).fill(0), pk = Math.floor(0.4 * m); let L = pk - 1, Rr = pk + 1; out[pk] = inc[0];
  for (let k = 1; k < m; k++) { if ((k % 2 === 1 && Rr < m) || L < 0) out[Rr++] = inc[k]; else out[L--] = inc[k]; }
  return out;
}

/* ================= hydrology: terrain analysis ================= */
class Heap {
  constructor(n) { this.k = new Float64Array(n); this.v = new Int32Array(n); this.n = 0; }
  push(k, v) { let i = this.n++; const K = this.k, V = this.v; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() {
    const K = this.k, V = this.v, top = V[0], k = K[--this.n], v = V[this.n]; let i = 0;
    for (;;) { let l = 2 * i + 1; if (l >= this.n) break; const r = l + 1; if (r < this.n && K[r] < K[l]) l = r; if (K[l] >= k) break; K[i] = K[l]; V[i] = V[l]; i = l; }
    K[i] = k; V[i] = v; return top;
  }
}
function hydro(z, N, dx, sea, chanMask) {
  const C = N * N, fill = new Float32Array(z), closed = new Uint8Array(C), order = new Int32Array(C), H = new Heap(C);
  let k = 0;
  for (let c = 0; c < C; c++) { const i = c % N, j = (c / N) | 0; if (i === 0 || j === 0 || i === N - 1 || j === N - 1 || sea[c]) { closed[c] = 1; H.push(fill[c], c); } }
  const DI = [-1, 0, 1, -1, 1, -1, 0, 1], DJ = [-1, -1, -1, 0, 0, 1, 1, 1], DD = [Math.SQRT2, 1, Math.SQRT2, 1, 1, Math.SQRT2, 1, Math.SQRT2];
  while (H.n) {
    const c = H.pop(); order[k++] = c; const i = c % N, j = (c / N) | 0;
    for (let d = 0; d < 8; d++) { const ii = i + DI[d], jj = j + DJ[d]; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const nb = jj * N + ii; if (closed[nb]) continue; closed[nb] = 1; fill[nb] = Math.max(z[nb], fill[c] + 1e-3); H.push(fill[nb], nb); }
  }
  const rcv = new Int32Array(C).fill(-1);
  for (let c = 0; c < C; c++) {
    const i = c % N, j = (c / N) | 0; if (i === 0 || j === 0 || i === N - 1 || j === N - 1 || sea[c]) continue;
    let best = 0, bi = -1;
    for (let d = 0; d < 8; d++) { const nb = (j + DJ[d]) * N + i + DI[d]; const s = (fill[c] - fill[nb]) / DD[d]; if (s > best) { best = s; bi = nb; } }
    rcv[c] = bi;
  }
  const acc = new Float32Array(C).fill(1);
  for (let q = C - 1; q >= 0; q--) { const c = order[q]; if (rcv[c] >= 0) acc[rcv[c]] += acc[c]; }
  const thr = 50000 / (dx * dx); // 5 ha catchment = a stream
  const drain = new Uint8Array(C), dElev = new Float32Array(C), hand = new Float32Array(C);
  for (let q = 0; q < C; q++) {
    const c = order[q];
    drain[c] = acc[c] >= thr || chanMask[c] > 0 || sea[c] ? 1 : 0;
    dElev[c] = drain[c] || rcv[c] < 0 ? z[c] : dElev[rcv[c]];
    hand[c] = Math.max(0, z[c] - dElev[c]);
  }
  const dep = new Float32Array(C); for (let c = 0; c < C; c++) dep[c] = Math.max(0, fill[c] - z[c] - 0.02);
  return { fill, rcv, acc, drain, hand, dep, thr };
}

/* ================= hydraulics: 2D flood model (web worker) ================= */
function simWorkerSrc() {
  self.onmessage = function (e) {
    const d = e.data, N = d.N, dx = d.dx, z = d.z, nn = d.n, cn = d.cn, sea = d.sea, drain = d.drain, rain = d.rain, g = 9.81;
    const C = N * N, h = new Float32Array(C), qx = new Float32Array((N + 1) * N), qy = new Float32Array(N * (N + 1));
    const S = new Float32Array(C), fcap = new Float32Array(C), cq = new Float32Array(C), maxh = new Float32Array(C), wet = new Float32Array(C);
    let seaMax = 0.05;
    for (let c = 0; c < C; c++) {
      S[c] = 25400 / Math.max(30, Math.min(99.5, cn[c])) - 254;
      fcap[c] = sea[c] ? 0 : Math.min(8, Math.max(0, (95 - cn[c]) * 0.25)) / 3600000; // m/s: CN 75 ≈ 5 mm/h, CN 90 ≈ 1 mm/h
      if (sea[c]) { h[c] = Math.max(0, d.seaLevel - z[c]); seaMax = Math.max(seaMax, h[c]); }
    }
    const T = d.hours * 3600, inf = d.inflow || [], OUT = 0.07; // sqrt(0.005) boundary slope
    let t = 0, cumP = 0, nextF = 0, hmax = seaMax, step = 0;
    function frame() { // depth + flow velocity (m/s) at cell centres
      const u = new Float32Array(C), v = new Float32Array(C);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, hh = Math.max(h[c], 0.05), fx = j * (N + 1) + i; u[c] = 0.5 * (qx[fx] + qx[fx + 1]) / hh; v[c] = 0.5 * (qy[c] + qy[c + N]) / hh; }
      self.postMessage({ type: 'frame', t, h: h.slice(), u, v }, [u.buffer, v.buffer]);
    }
    while (t < T) {
      const dt = Math.min(0.7 * dx / Math.sqrt(g * Math.max(hmax, 0.05)), 20);
      if (!d.quick && t >= nextF) { frame(); nextF += d.frameEvery; }
      const blk = Math.floor(t / 600), rate = blk < rain.length ? rain[blk] / 600 : 0, P = cumP + rate * dt;
      if (rate > 0) for (let c = 0; c < C; c++) {
        if (sea[c]) continue; const s = S[c], ia = 0.2 * s;
        const q = P > ia ? (P - ia) * (P - ia) / (P + 0.8 * s) : 0; h[c] += (q - cq[c]) / 1000; cq[c] = q;
      }
      cumP = P;
      // drains: full while it rains hard on soaked ground, then they empty again
      const dRate = rate > 0.5 / 600 && d.drainFullInRain ? 0 : d.drainRate;
      if (dRate > 0) { const loss = dRate * dt; for (let c = 0; c < C; c++) if (drain[c] && h[c] > 0) h[c] = h[c] > loss ? h[c] - loss : 0; }
      // standing water keeps soaking into open ground at the soil's final rate (run-on infiltration)
      if (d.pondLoss !== false) for (let c = 0; c < C; c++) if (h[c] > 0 && fcap[c] > 0) { const l = fcap[c] * dt; h[c] = h[c] > l ? h[c] - l : 0; }
      for (let s = 0; s < inf.length; s++) { const I = inf[s], kq = Math.min(I.q.length - 1, blk), v = I.q[kq] * dt / (dx * dx) / I.idx.length; for (let m = 0; m < I.idx.length; m++) h[I.idx[m]] += v; }
      for (let j = 0; j < N; j++) {
        const r = j * N, fr = j * (N + 1);
        for (let i = 1; i < N; i++) {
          const a = r + i - 1, b = a + 1, f = fr + i, za = z[a], zb = z[b], ea = za + h[a], eb = zb + h[b];
          const hf = (ea > eb ? ea : eb) - (za > zb ? za : zb);
          if (hf <= 0.002) { qx[f] = 0; continue; }
          const n2 = 0.5 * (nn[a] + nn[b]), q0 = qx[f];
          let q = (q0 - g * hf * dt * (eb - ea) / dx) / (1 + g * dt * n2 * n2 * Math.abs(q0) / (hf * hf * Math.cbrt(hf)));
          const lim = hf * Math.sqrt(g * hf); if (q > lim) q = lim; else if (q < -lim) q = -lim; qx[f] = q;
        }
        const a0 = r, aN = r + N - 1;
        qx[fr] = h[a0] > 0.005 && !sea[a0] ? -Math.pow(h[a0], 5 / 3) * OUT / nn[a0] : 0;
        qx[fr + N] = h[aN] > 0.005 && !sea[aN] ? Math.pow(h[aN], 5 / 3) * OUT / nn[aN] : 0;
      }
      for (let j = 1; j < N; j++) for (let i = 0; i < N; i++) {
        const a = (j - 1) * N + i, b = a + N, f = j * N + i, za = z[a], zb = z[b], ea = za + h[a], eb = zb + h[b];
        const hf = (ea > eb ? ea : eb) - (za > zb ? za : zb);
        if (hf <= 0.002) { qy[f] = 0; continue; }
        const n2 = 0.5 * (nn[a] + nn[b]), q0 = qy[f];
        let q = (q0 - g * hf * dt * (eb - ea) / dx) / (1 + g * dt * n2 * n2 * Math.abs(q0) / (hf * hf * Math.cbrt(hf)));
        const lim = hf * Math.sqrt(g * hf); if (q > lim) q = lim; else if (q < -lim) q = -lim; qy[f] = q;
      }
      for (let i = 0; i < N; i++) {
        const a0 = i, aN = (N - 1) * N + i;
        qy[i] = h[a0] > 0.005 && !sea[a0] ? -Math.pow(h[a0], 5 / 3) * OUT / nn[a0] : 0;
        qy[N * N + i] = h[aN] > 0.005 && !sea[aN] ? Math.pow(h[aN], 5 / 3) * OUT / nn[aN] : 0;
      }
      hmax = seaMax;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const c = j * N + i;
        if (sea[c]) { h[c] = Math.max(0, d.seaLevel - z[c]); continue; }
        const fx = j * (N + 1) + i; let v = h[c] + dt * (qx[fx] - qx[fx + 1] + qy[c] - qy[c + N]) / dx;
        if (v < 0) v = 0; h[c] = v;
        if (v > maxh[c]) maxh[c] = v; if (v > 0.15) wet[c] += dt; if (v > hmax) hmax = v;
      }
      t += dt; step++;
      if (step % 150 === 0) self.postMessage({ type: 'progress', t, T });
    }
    if (!d.quick) frame();
    self.postMessage({ type: 'done', maxh, wet, steps: step }, [maxh.buffer, wet.buffer]);
  };
}
const WORKER_URL = URL.createObjectURL(new Blob(['(' + simWorkerSrc.toString() + ')()'], { type: 'text/javascript' }));
function runSim(job, onFrame, onProgress) {
  return new Promise((resolve, reject) => {
    const w = new Worker(WORKER_URL);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'frame') onFrame?.(m); else if (m.type === 'progress') onProgress?.(m);
      else if (m.type === 'done') { w.terminate(); resolve(m); }
    };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message)); };
    w.postMessage(job);
  });
}


/* ================= upstream catchments (regional 16 km terrain) ================= */
async function getUpstreamDEM(D) {
  const RN = 224, Rg = makeDomain(D.lon, D.lat, 64, RN); // 64 km box (~290 m cells): whole catchments of town rivers like the Msimbazi
  const zr = await getDEM(Rg); return { Rg, zr };
}
function upstreamEntries({ Rg, zr }, D, z, sea) {
  const RN = Rg.N, C = RN * RN, seaR = new Uint8Array(C); for (let c = 0; c < C; c++) seaR[c] = zr[c] <= 0 ? 1 : 0;
  const hy = hydro(zr, RN, Rg.dx, seaR, new Float32Array(C));
  // highest ground upstream of each cell, for the slope
  const top = new Float32Array(zr); const order = [...Array(C).keys()].sort((a, b) => hy.fill[b] - hy.fill[a]);
  for (const c of order) if (hy.rcv[c] >= 0) top[hy.rcv[c]] = Math.max(top[hy.rcv[c]], top[c]);
  const inside = (c) => { const x = Rg.west + ((c % RN) + 0.5) * Rg.cell, y = Rg.north - (((c / RN) | 0) + 0.5) * Rg.cell; return x > D.west && x < D.east && y > D.south && y < D.north; };
  const A1 = (Rg.dx * Rg.dx) / 1e6, raw = [];
  for (let c = 0; c < C; c++) {
    const r = hy.rcv[c]; if (r < 0 || inside(c) || !inside(r)) continue;
    const A = hy.acc[c] * A1; if (A < 0.3) continue;
    const Lkm = 1.4 * Math.pow(A, 0.6), Sl = Math.max(0.002, (top[c] - zr[c]) / (Lkm * 1000));
    const tc = 0.0195 * Math.pow(Lkm * 1000, 0.77) * Math.pow(Sl, -0.385) / 60; // Kirpich, hours
    const x = Rg.west + ((r % RN) + 0.5) * Rg.cell, y = Rg.north - (((r / RN) | 0) + 0.5) * Rg.cell;
    const i = Math.min(D.N - 3, Math.max(2, Math.floor((x - D.west) / D.cell))), j = Math.min(D.N - 3, Math.max(2, Math.floor((D.north - y) / D.cell)));
    raw.push({ A, tc, i, j });
  }
  raw.sort((a, b) => b.A - a.A);
  const keep = [];
  for (const e of raw) if (!keep.some((k) => Math.hypot(k.i - e.i, k.j - e.j) < 6)) keep.push(e);
  return keep.slice(0, 8).map((e) => {
    // put the water in the lowest cells near the entry
    const cand = []; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const c = (e.j + dj) * D.N + e.i + di; if (!sea[c]) cand.push(c); }
    cand.sort((a, b) => z[a] - z[b]);
    return { ...e, idx: cand.slice(0, 3) };
  });
}
function coarsen(c) {
  const N = c.N, M = N >> 1, C = M * M, o = { N: M, dx: c.dx * 2, seaLevel: c.seaLevel, drainRate: c.drainRate, drainFullInRain: c.drainFullInRain, pondLoss: c.pondLoss, z: new Float32Array(C), n: new Float32Array(C), cn: new Float32Array(C), sea: new Uint8Array(C), drain: new Uint8Array(C) };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = j * M + i, a = [2 * j * N + 2 * i, 2 * j * N + 2 * i + 1, (2 * j + 1) * N + 2 * i, (2 * j + 1) * N + 2 * i + 1];
    let zs = 0, zmin = 1e9, ns = 0, cs = 0, ss = 0, ds = 0;
    for (const q of a) { zs += c.z[q]; zmin = Math.min(zmin, c.z[q]); ns += c.n[q]; cs += c.cn[q]; ss += c.sea[q]; ds += c.drain[q]; }
    o.z[k] = 0.5 * (zs / 4) + 0.5 * zmin; // keep channels and hollows
    o.n[k] = ns / 4; o.cn[k] = cs / 4; o.sea[k] = ss >= 2 ? 1 : 0; o.drain[k] = ds >= 2 ? 1 : 0;
  }
  return o;
}



/* buildings coloured by how deep the water gets around them */
function bldData(depth) {
  return { type: 'FeatureCollection', features: (S.bld || []).map(({ b, cells }) => { let d = 0; if (depth) for (const c of cells) d = Math.max(d, depth[c]); return { type: 'Feature', properties: { h: b.h, d: +d.toFixed(2) }, geometry: { type: 'Polygon', coordinates: b.rings } }; }) };
}
function styleBuildings(depth) {
  if (!S.bld || !map.getSource('bld')) return;
  map.getSource('bld').setData(bldData(depth || S.peakH));
  map.setLayoutProperty('bld2d', 'visibility', $('#wstyle').value === 'mud' ? 'none' : 'visible');
}
/* ================= realistic water renderer ================= */
const RES = innerWidth < 900 ? 640 : 768; // lighter on phones
const ENG = [[0.03, [30, 90, 255]], [0.2, [0, 190, 235]], [0.5, [40, 200, 90]], [1.0, [250, 215, 0]], [2.0, [230, 30, 30]]];
const BLUE = [[0.03, [170, 235, 255]], [0.3, [60, 170, 240]], [1.0, [20, 90, 200]], [2.0, [10, 45, 150]]];
function ramp(R, d) { if (d <= R[0][0]) return R[0][1]; for (let k = 1; k < R.length; k++) if (d <= R[k][0]) { const [d0, c0] = R[k - 1], [d1, c1] = R[k], f = (d - d0) / (d1 - d0); return [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f]; } return R.at(-1)[1]; }
const NOISE = (() => { // tileable 256² value noise, 3 octaves: the water surface texture
  const S0 = 256, out = new Float32Array(S0 * S0), rnd = (n) => { const r = new Float32Array(n * n); for (let k = 0; k < n * n; k++) r[k] = Math.random(); return r; };
  for (const [n, w] of [[16, 0.5], [32, 0.3], [64, 0.2]]) {
    const g = rnd(n), f = S0 / n;
    for (let y = 0; y < S0; y++) for (let x = 0; x < S0; x++) {
      const gx = x / f, gy = y / f, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % n) * n + x0 % n], b = g[(y0 % n) * n + (x0 + 1) % n], c = g[((y0 + 1) % n) * n + x0 % n], d = g[((y0 + 1) % n) * n + (x0 + 1) % n];
      out[y * S0 + x] += w * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
    }
  }
  return out;
})();
let HI = null; // building footprints at render resolution: water goes around roofs
function buildHiMasks(D, L) {
  const c = document.createElement('canvas'); c.width = c.height = RES;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff';
  const k = RES / D.N, P = (lon, lat) => { const [x, y] = toM(lon, lat); return [(x - D.west) / D.cell * k, (D.north - y) / D.cell * k]; };
  for (const b of L.bld) { g.beginPath(); for (const r of b.rings) r.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.fill(); }
  const d = g.getImageData(0, 0, RES, RES).data; HI = new Uint8Array(RES * RES); for (let q = 0; q < RES * RES; q++) HI[q] = d[q * 4 + 3] > 140 ? 1 : 0;
}

/* tree canopy from the satellite photo: tree tops stay above the flood, like in real aerial pictures */
async function addCanopy(D) {
  const z = D.dx * D.N > 2600 ? 16 : 17, n = 2 ** z, W = 2 * Math.PI * R;
  const gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const X0 = gx(D.west), X1 = gx(D.east), Y0 = gy(D.north), Y1 = gy(D.south);
  const tx0 = Math.floor(X0 / 256), tx1 = Math.floor(X1 / 256), ty0 = Math.floor(Y0 / 256), ty1 = Math.floor(Y1 / 256);
  const cv = document.createElement('canvas'); cv.width = RES; cv.height = RES;
  const g = cv.getContext('2d', { willReadFrequently: true }); const sx = RES / (X1 - X0), sy = RES / (Y1 - Y0);
  const jobs = [];
  for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) jobs.push(fetch(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`).then((r) => r.blob()).then(createImageBitmap).then((bm) => g.drawImage(bm, (x * 256 - X0) * sx, (y * 256 - Y0) * sy, 256 * sx + 1, 256 * sy + 1)));
  await Promise.all(jobs);
  if (S.model?.D !== D || !HI) return;
  const px = g.getImageData(0, 0, RES, RES).data;
  // tree crowns are dark green AND rough (light and shadow inside the crown); grass is smooth and lighter
  const lum = new Float32Array(RES * RES); for (let q = 0; q < RES * RES; q++) lum[q] = (px[q * 4] + px[q * 4 + 1] + px[q * 4 + 2]) / 3;
  for (let y = 2; y < RES - 2; y++) for (let x = 2; x < RES - 2; x++) {
    const q = y * RES + x, r = px[q * 4], gg = px[q * 4 + 1], b = px[q * 4 + 2], v = lum[q];
    if (HI[q] || !(gg > r + 8 && gg >= b && v < 90 && v > 15)) continue;
    let rough = 0; for (const o of [-2, 2, -2 * RES, 2 * RES, -2 * RES - 2, 2 * RES + 2]) rough += Math.abs(lum[q + o] - v);
    if (rough > 55) HI[q] = 2;
  }
  // remove single speckles, keep crowns
  const out = HI.slice();
  for (let y = 1; y < RES - 1; y++) for (let x = 1; x < RES - 1; x++) { const q = y * RES + x; if (HI[q] !== 2) continue; let k = 0; for (const o of [-1, 1, -RES, RES]) if (HI[q + o]) k++; if (k < 2) out[q] = 0; }
  // close small gaps inside crowns
  const grown = out.slice();
  for (let y = 1; y < RES - 1; y++) for (let x = 1; x < RES - 1; x++) { const q = y * RES + x; if (out[q]) continue; let k = 0; for (const o of [-1, 1, -RES, RES]) if (out[q + o] === 2) k++; if (k >= 3) grown[q] = 2; }
  HI = grown; drawOverlay();
  findRoofs(D, px, lum);
}

/* AI roof finder: metal and tile roofs on the photo that OpenStreetMap does not have yet (user must confirm) */
function findRoofs(D, px, lum) {
  const P = RES * RES, roof = new Uint8Array(P), m = D.cell * D.N / RES;
  for (let y = 1; y < RES - 1; y++) for (let x = 1; x < RES - 1; x++) {
    const q = y * RES + x; if (HI[q]) continue;
    const r = px[q * 4], g = px[q * 4 + 1], b = px[q * 4 + 2], v = lum[q];
    const smooth = Math.abs(lum[q - 1] - v) + Math.abs(lum[q + 1] - v) + Math.abs(lum[q - RES] - v) + Math.abs(lum[q + RES] - v) < 36;
    const red = r > g + 25 && r > b + 30 && r > 100, blue = b > r + 20 && b > g, teal = g > r + 20 && b > r + 20 && Math.abs(g - b) < 30, metal = Math.abs(r - g) < 12 && Math.abs(g - b) < 14 && v > 150;
    if (smooth && (red || blue || teal || metal)) roof[q] = 1;
  }
  const seen = new Uint8Array(P), out = [], [sx, sy] = toM(S.site[0], S.site[1]);
  for (let q0 = 0; q0 < P; q0++) {
    if (!roof[q0] || seen[q0]) continue;
    const st = [q0]; seen[q0] = 1; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, osm = 0;
    while (st.length) { const q = st.pop(), x = q % RES, y = (q / RES) | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const o of [-1, 1, -RES, RES]) { const w = q + o; if (w >= 0 && w < P && roof[w] && !seen[w]) { seen[w] = 1; st.push(w); } } }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (HI[y * RES + x] === 1) osm++;
    const bw = (x1 - x0 + 1) * m, bh = (y1 - y0 + 1) * m, area = n * m * m, fillr = n / ((x1 - x0 + 1) * (y1 - y0 + 1));
    if (area < 25 || area > 900 || fillr < 0.55 || Math.max(bw, bh) / Math.min(bw, bh) > 3.5 || osm > 0.1 * n) continue;
    const W = D.west + x0 * m, E = D.west + (x1 + 1) * m, Nn = D.north - y0 * m, Ss = D.north - (y1 + 1) * m;
    if (Math.hypot((W + E) / 2 - sx, (Nn + Ss) / 2 - sy) > 300) continue;
    out.push({ rings: [[toLL(W, Nn), toLL(E, Nn), toLL(E, Ss), toLL(W, Ss), toLL(W, Nn)]], area });
  }
  S.aiBld = out.slice(0, 200); showAiBld();
  if (S.result && S.result.D === D) renderResults(S.result);
}
function showAiBld() {
  const fc = { type: 'FeatureCollection', features: (S.aiBld || []).map((a) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: a.rings } })) };
  if (map.getSource('aibld')) map.getSource('aibld').setData(fc);
  else { map.addSource('aibld', { type: 'geojson', data: fc }); map.addLayer({ id: 'aibld', type: 'line', source: 'aibld', paint: { 'line-color': '#f1c21b', 'line-width': 2, 'line-dasharray': [2, 1.5] } }); }
}
function renderWater(M, F) {
  const N = M.D.N, z = M.z, sea = M.sea, G = floodCanvas.getContext('2d');
  if (!F) { G.clearRect(0, 0, RES, RES); const src = map.getSource('flood'); if (src) { src.play(); map.once('render', () => src.pause()); } return; }
  const h = F.h, u = F.u, v = F.v, ever = F.ever, C = N * N;
  // per-cell light from the water surface slope (sun from the north-west)
  const shade = new Float32Array(C);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, e = z[c] + h[c], eR = i < N - 1 ? z[c + 1] + h[c + 1] : e, eD = j < N - 1 ? z[c + N] + h[c + N] : e;
    shade[c] = Math.max(-0.2, Math.min(0.2, ((e - eR) + (e - eD)) * 0.6));
  }
  // water level, extended one cell past the wet edge, so the shoreline is drawn where the water plane meets the ground
  const eta = new Float32Array(C);
  for (let c = 0; c < C; c++) eta[c] = h[c] > 0.02 ? z[c] + h[c] : -1e9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i; if (eta[c] > -1e8) continue; let m = -1e9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const q = jj * N + ii; if (h[q] > 0.02 && z[q] + h[q] > m) m = z[q] + h[q]; }
    eta[c] = m > -1e8 ? Math.min(m, z[c] + 0.3) : z[c] - 0.5;
  }
  const img = G.createImageData(RES, RES), px = img.data, s = N / RES, ph = ripple, style = $('#wstyle').value;
  for (let py = 0; py < RES; py++) {
    const gy = (py + 0.5) * s - 0.5, j0 = Math.max(0, Math.min(N - 2, Math.floor(gy))), fy = Math.min(1, Math.max(0, gy - j0));
    for (let qx = 0; qx < RES; qx++) {
      const o = (py * RES + qx) * 4;
      if (HI && (HI[py * RES + qx] === 1 || (HI[py * RES + qx] === 2 && style === 'mud'))) continue; // roofs and tree crowns stay above the water
      const gx = (qx + 0.5) * s - 0.5, i0 = Math.max(0, Math.min(N - 2, Math.floor(gx))), fx = Math.min(1, Math.max(0, gx - i0));
      const c = j0 * N + i0;
      if (sea[c] && sea[c + 1] && sea[c + N]) continue;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const d = (eta[c] - z[c]) * w00 + (eta[c + 1] - z[c + 1]) * w10 + (eta[c + N] - z[c + N]) * w01 + (eta[c + N + 1] - z[c + N + 1]) * w11;
      if (d < 0.03) { // dry again: leave a dark wet mud mark where water was
        const m = ever ? (ever[c] * (1 - fx) + ever[c + 1] * fx) * (1 - fy) + (ever[c + N] * (1 - fx) + ever[c + N + 1] * fx) * fy : 0;
        if (m > 0.06 && style === 'mud') { px[o] = 74; px[o + 1] = 58; px[o + 2] = 36; px[o + 3] = Math.min(110, 40 + m * 160); }
        continue;
      }
      const cc = fy > 0.5 ? (fx > 0.5 ? c + N + 1 : c + N) : (fx > 0.5 ? c + 1 : c);
      const uu = u ? u[cc] : 0, vv = v ? v[cc] : 0, sp = Math.min(2, Math.hypot(uu, vv));
      // surface texture drifts with the flow: ripples move the way the model says the water moves
      const tx = ((qx * 1.3 - uu * ph * 9) | 0) & 255, ty = ((py * 1.3 - vv * ph * 9) | 0) & 255;
      const n1 = NOISE[ty * 256 + tx], n2 = NOISE[(((py * 3.1 - vv * ph * 22) | 0) & 255) * 256 + (((qx * 3.1 - uu * ph * 22) | 0) & 255)];
      const t = Math.min(1, d / 1.6), edge = Math.min(1, (d - 0.03) / 0.12);
      let r, g, b, a, L;
      if (style === 'mud') {
        // muddy brown, the colour of silt-laden flood water seen from above, darker when deep;
        // deeper and more solid than dusty ground so shallow street water still stands out on the satellite
        r = 172 - 58 * t; g = 128 - 48 * t; b = 74 - 30 * t;
        L = 1 + shade[cc] * 0.7 + (n1 - 0.5) * 0.12 + (sp > 0.2 ? (n2 - 0.5) * 0.32 * Math.min(1, sp) : 0);
        if (n2 > 0.8 && sp > 0.5) L += 0.18; // light streaks where the current is fast
        if (HI) { // roofs cast a shadow on the water to the south-east, and water darkens against walls
          const sx = qx - 4, sy = py - 4; if (sx >= 0 && sy >= 0 && HI[sy * RES + sx]) L *= 0.7;
          else if ((qx > 0 && HI[py * RES + qx - 1]) || (py > 0 && HI[(py - 1) * RES + qx])) L *= 0.85;
        }
        if (edge < 1) L += 0.35 * (1 - edge); // a light rim where the water meets dry ground
        a = Math.min(0.97, 0.78 + 0.8 * d) * (0.55 + 0.45 * edge);
      } else {
        const col = ramp(style === 'eng' ? ENG : BLUE, d); r = col[0]; g = col[1]; b = col[2];
        L = 1 + shade[cc] * 0.6 + (n1 - 0.5) * 0.08;
        if (sp > 0.3 && n2 > 0.72) L += 0.45 * Math.min(1, sp); // flow streaks show speed and direction
        a = (style === 'eng' ? 0.78 : 0.82) * (0.45 + 0.55 * edge);
      }
      px[o] = Math.min(255, r * L); px[o + 1] = Math.min(255, g * L); px[o + 2] = Math.min(255, b * L);
      px[o + 3] = 255 * a;
    }
  }
  G.putImageData(img, 0, 0);
  const src = map.getSource('flood'); if (src) { src.play(); map.once('render', () => src.pause()); }
}

/* ================= overlay drawing ================= */
const DEPTH_STOPS = [[0.03, [150, 215, 255, 0.0]], [0.06, [120, 200, 255, 0.45]], [0.3, [45, 145, 235, 0.65]], [1.0, [15, 85, 195, 0.8]], [2.5, [8, 38, 115, 0.9]]];
function depthColor(dv) {
  if (dv < DEPTH_STOPS[0][0]) return null;
  for (let s = 1; s < DEPTH_STOPS.length; s++) if (dv <= DEPTH_STOPS[s][0]) {
    const [d0, c0] = DEPTH_STOPS[s - 1], [d1, c1] = DEPTH_STOPS[s], f = (dv - d0) / (d1 - d0);
    return c0.map((v, k) => v + (c1[k] - v) * f);
  }
  return DEPTH_STOPS.at(-1)[1];
}
function paint(N, fn) {
  smallCanvas.width = smallCanvas.height = N;
  const g = smallCanvas.getContext('2d'), img = g.createImageData(N, N), px = img.data;
  for (let c = 0; c < N * N; c++) { const col = fn(c); if (!col) continue; const o = c * 4; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = col[3] * 255; }
  g.putImageData(img, 0, 0);
  const G = floodCanvas.getContext('2d'); G.clearRect(0, 0, RES, RES); G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'high';
  G.drawImage(smallCanvas, 0, 0, RES, RES);
  const src = map.getSource('flood'); // upload the new picture once, then stop re-uploading
  if (src) { src.play(); map.once('render', () => src.pause()); }
}
let currentF = null, ripple = 0;
function drawOverlay() {
  const M = S.model; if (!M || !map.getSource('flood')) return;
  const mode = $('#anal').value, N = M.D.N, z = M.z;
  $('#legend').style.display = mode === 'none' ? 'none' : 'block';
  if (mode === 'none') { paint(N, () => null); return; }
  if (mode === 'flood') {
    const st = $('#wstyle').value;
    if (st === 'mud') legend('Flood water depth', 'linear-gradient(90deg,rgba(201,166,110,.55),rgb(176,134,74),rgb(140,100,50),rgb(96,66,32))', ['5 cm', '30 cm', '1 m', '2 m+']);
    else if (st === 'eng') legend('Water depth · buildings: water around them', 'linear-gradient(90deg,#1e5aff,#00bee9,#28c85a,#fad700,#e61e1e)', ['0', '20 cm', '50 cm', '1 m', '2 m+']);
    else legend('Water depth', 'linear-gradient(90deg,#aaebff,#3caaf0,#145ac8,#0a2d96)', ['0', '30 cm', '1 m', '2 m+']);
    renderWater(M, currentF);
  } else if (mode === 'hand') {
    legend('Height above nearest stream', 'linear-gradient(90deg,#da1e28,#ff832b,#f1c21b,rgba(241,194,27,.2))', ['0 m', '1 m', '3 m', '6 m+']);
    paint(N, (c) => { const v = M.hy.hand[c]; if (M.sea[c] || v > 6) return null; return v < 1 ? [218, 30, 40, 0.6] : v < 3 ? [255, 131, 43, 0.5] : [241, 194, 27, 0.35 * (1 - (v - 3) / 3) + 0.1]; });
  } else if (mode === 'flow') {
    legend('Where rain water flows', 'linear-gradient(90deg,rgba(130,200,255,.4),#1192e8,#002d9c)', ['small', '', 'stream']);
    const lt = Math.log(M.hy.thr);
    paint(N, (c) => { const a = M.hy.acc[c]; if (a < 15 || M.sea[c]) return null; const f = Math.min(1, Math.log(a) / lt); return [17 * (1 - f) + 0, 146 * (1 - f) + 45 * f, 232 * (1 - f) + 156 * f, 0.25 + 0.7 * f]; });
  } else if (mode === 'ponds') {
    legend('Low spots where water stays', 'linear-gradient(90deg,rgba(165,110,255,.3),#6929c4)', ['10 cm', '', '1 m+']);
    paint(N, (c) => { const v = M.hy.dep[c]; if (v < 0.1 || M.sea[c]) return null; const f = Math.min(1, v); return [105, 41, 196, 0.3 + 0.6 * f]; });
  }
}
function legend(title, grad, labs) {
  $('#legend').innerHTML = `<b>${title}</b><div class="ramp" style="background:${grad}"></div><div class="lab">${labs.map((l) => `<span>${l}</span>`).join('')}</div>`;
}

/* ================= the assessment ================= */
const CN_TABLE = { // soil A B C D
  green: { A: 45, B: 66, C: 77, D: 83 }, built: { A: 77, B: 85, C: 90, D: 92 }, mixed: { A: 63, B: 77, C: 85, D: 88 }, wetland: { A: 90, B: 90, C: 92, D: 94 },
};
$('#runBtn').onclick = () => runAssessment().catch((e) => { console.error(e); setBusy(false); $('#results').hidden = false; $('#results').innerHTML = `<div class="sec"><div class="note err"><b>Could not finish.</b> ${esc(e.message)}. Check your internet and try again, or choose a smaller area.</div></div>`; });
function setBusy(b) { $('#runBtn').disabled = b; $('#runBtn').firstChild.textContent = b ? 'Working… ' : 'Check my land '; }

async function runAssessment() {
  if (!S.site) return;
  await mapReady; // map layers must exist before the run draws on them
  $('#stepper [data-step="4"]').disabled = false; goStep(4, true); maji('<b>Working on it.</b> I’m building the ground, the rain and the rivers, then letting the water flow. Watch the map: the flood appears as it happens.');
  setBusy(true); stopPlay(); S.frames = []; currentF = null;
  stepsInit(); $('#results').hidden = true; $('#simbar').hidden = false; $('#simbar').firstChild.style.width = '0';
  const [lon, lat] = S.site;
  let sizeKm = +$('#area').value;
  if (S.plot) { // make sure the plot sits well inside the model area
    const ring = S.plot.coordinates[0]; let r = 0; ring.forEach((p) => { r = Math.max(r, distM(S.site, p)); });
    sizeKm = Math.max(sizeKm, Math.ceil(r * 6 / 500) / 2);
  }
  const N = $('#storm').value === 'month' ? 64 : +$('#detail').value, D = makeDomain(lon, lat, Math.min(sizeKm, 6), N); // a month is long: a lighter grid keeps it to a minute or two
  map.getSource('domain').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...D.coords, D.coords[0]]] } });
  ['dem', 'osm', 'rain', 'river'].forEach((k) => step(k, 'run'));
  const T0 = performance.now();
  const stormV = $('#storm').value, wantRiver = $('#river').checked;
  const pDem = getDEM(D).then((r) => (step('dem', 'ok', `${D.demSrc || ''} · ${D.dx.toFixed(0)} m`), r));
  const pOsm = getVT(D).catch(() => getOSM(D)).then((r) => (step('osm', 'ok', `${r.length} features`), r)).catch(() => (step('osm', 'bad', 'not reachable'), []));
  const pRain = getRainClimate(lat, lon).then((r) => (step('rain', 'ok', `${r.years} years`), r)).catch(() => (step('rain', 'bad', 'using regional values'), { P24: { ...REGIONAL_P24 }, monthly: null, maxDay: null, source: 'Regional design values for coastal Tanzania' }));
  const pFc = stormV === 'fc' ? getForecast(lat, lon).catch(() => null) : stormV === 'past' ? getPastStorm(lat, lon, $('#pastDate').value).catch(() => null) : stormV === 'month' ? getMonthStorm(lat, lon, $('#pastMonth').value).catch(() => null) : Promise.resolve(null);
  const pRiver = wantRiver ? getRiver(lat, lon).then((r) => (step('river', 'ok', `${fmt(r.median, 0)} m³/s typical`), r)).catch(() => (step('river', 'bad', 'no data'), null)) : Promise.resolve((step('river', 'ok', 'off'), null));
  const pRep = loadReportsNear(D).catch(() => []);
  const pUp = getUpstreamDEM(D).catch(() => null);
  const [z0, els, clim, fc, river, reports, upstream] = await Promise.all([pDem, pOsm, pRain, pFc, pRiver, pRep, pUp]);
  S.reports = reports;
  const wetGround = (stormV === 'past' || stormV === 'month') && fc && fc.p5 > 53 && S.cfg.wet !== false; S.wetGround = wetGround ? fc.p5 : 0;

  /* grids */
  step('hydro', 'run');
  const L = osmLayers(els);
  if (S.extraBld?.length) L.bld.push(...S.extraBld);
  const C = N * N;
  const mWater = rasterize(D, L.water, 'fill'), mWet = rasterize(D, L.wetland, 'fill'), mGreen = rasterize(D, L.green, 'fill'), mBuilt = rasterize(D, L.built, 'fill');
  const mBld = rasterize(D, L.bld.map((b) => ({ rings: b.rings })), 'fill'), mRoad = rasterize(D, L.roads, 'line', 'w');
  const mTree = rasterize(D, L.trees, 'fill');
  const mBank = new Float32Array(N * N); for (const hgt of [0.5, 1.5]) { const m = rasterize(D, L.bank.filter((b) => b.h === hgt), 'line', 'w'); for (let k = 0; k < N * N; k++) if (m[k] > 0.5) mBank[k] = Math.max(mBank[k], hgt); }
  const burn = burnGrid(D, L.chan), chanMask = new Float32Array(C); for (let c = 0; c < C; c++) chanMask[c] = burn[c] > 0 ? 1 : 0;
  const soil = $('#soil').value, z = new Float32Array(C), sea = new Uint8Array(C), cn = new Float32Array(C), nM = new Float32Array(C), drn = new Uint8Array(C);
  const seaLevel = +$('#sea').value;
  for (let c = 0; c < C; c++) {
    let zc = z0[c] - burn[c] - (mWater[c] > 0.5 ? 0.5 : 0);
    if (z0[c] <= 0.0) { sea[c] = 1; zc = Math.max(z0[c], -1.0); }
    z[c] = zc;
    const imp = Math.min(1, mBld[c] + mRoad[c] * 0.9);
    const base = mWater[c] > 0.5 ? 99 : mWet[c] > 0.5 ? CN_TABLE.wetland[soil] : mGreen[c] > 0.5 ? CN_TABLE.green[soil] : mBuilt[c] > 0.3 ? CN_TABLE.built[soil] : CN_TABLE.mixed[soil];
    cn[c] = imp * 98 + (1 - imp) * base;
    if (wetGround) cn[c] = Math.min(98, 23 * cn[c] / (10 + 0.13 * cn[c])); // soaked by earlier rain (SCS AMC III)
    nM[c] = mWater[c] > 0.5 || chanMask[c] ? 0.035 : (mTree[c] > 0.5 ? 0.11 : mGreen[c] > 0.5 || mWet[c] > 0.5 ? 0.07 : 0.05) * (1 - mRoad[c] * 0.6) + mBld[c] * 0.12;
    drn[c] = (mBuilt[c] > 0.3 || imp > 0.2) && !sea[c] ? 1 : 0;
  }
  const hy = hydro(z, N, D.dx, sea, chanMask);
  // SRTM is full of false pits (trees, roofs, radar noise). Fill them so rain runs off along the real valleys
  // instead of pooling in noise. Real ponds and wetlands from OpenStreetMap keep their hollows.
  for (let c = 0; c < C; c++) if (!sea[c] && !chanMask[c] && mWater[c] < 0.5 && mWet[c] < 0.5) z[c] = hy.fill[c];
  // raised railway / road banks hold water back; where a stream or drain crosses, a culvert keeps it open
  let nBank = 0; for (let c = 0; c < C; c++) if (mBank[c] && !sea[c] && !chanMask[c]) { z[c] += mBank[c]; nBank++; }
  S.featureCount = { buildings: L.bld.length, roads: L.roads.length, banks: L.bank.length, streams: L.chan.length, ponds: L.water.length, wetlands: L.wetland.length, woods: L.trees.length, aiRoofs: (S.extraBld || []).length };
  // buildings are solid: mostly-roofed cells become 2.5 m blocks, so water is pushed into streets and gaps between houses
  const solid = new Uint8Array(C);
  for (let c = 0; c < C; c++) if (mBld[c] > 0.6 && !sea[c] && !chanMask[c]) { solid[c] = 1; z[c] += 2.5; }
  S.model = { D, z, sea, hy, cn };
  step('hydro', 'ok', `${L.chan.length} streams/drains · ${L.bank.length} road/rail banks`);

  /* 3D buildings */
  // keep the buildings nearest the plot when there are too many to draw
  const near = L.bld.length > 15000 ? L.bld.map((b) => { const q = b.rings[0][0]; return [(q[0] - S.site[0]) ** 2 + (q[1] - S.site[1]) ** 2, b]; }).sort((a, b) => a[0] - b[0]).slice(0, 15000).map((x) => x[1]) : L.bld;
  S.bld = near.map((b) => { const c = centroid(b.rings[0]); const [i, j] = cellOf(D, c[0], c[1]); return { b, cells: [j * N + i, j * N + i + 1, j * N + i - 1, (j + 1) * N + i, (j - 1) * N + i].filter((x) => x >= 0 && x < C) }; });
  map.getSource('bld').setData(bldData(null));

  /* plot mask */
  const plotMask = new Uint8Array(C);
  if (S.plot) { const m = rasterize(D, [{ rings: S.plot.coordinates }], 'fill'); for (let c = 0; c < C; c++) if (m[c] > 0.3) plotMask[c] = 1; }
  const [ci, cj] = cellOf(D, lon, lat);
  if (!plotMask.some((v) => v)) { const rc = Math.max(1, Math.round(15 / D.dx)); for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) if (i >= 0 && j >= 0 && i < N && j < N && (i - ci) ** 2 + (j - cj) ** 2 <= rc * rc + 0.5) plotMask[j * N + i] = 1; }
  for (let c = 0; c < C; c++) if (plotMask[c] && solid[c]) { z[c] -= 2.5; solid[c] = 0; }
  const plotIdx = []; for (let c = 0; c < C; c++) if (plotMask[c]) plotIdx.push(c);

  /* storms */
  const Dh = +$('#dur').value;
  const cal = calibFor(S.site); S.calibUsed = cal;
  const stormFor = (T) => hyetograph(clim.P24[T] * (S.cfg.rainMult ? 1 : cal ? cal.rainMult : 1), Dh); // P24 drives the depth-duration curve
  let mainRain, mainLabel, mainT = null, mainTotal;
  S.pastReplay = stormV === 'past' && !!fc;
  S.timeMap = stormV === 'month' && fc ? fc.times : null;
  if (stormV === 'month' && fc) { mainRain = fc.hourly.flatMap((v) => Array(6).fill(v / 6)); mainLabel = `real rain of ${new Date(fc.ym + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} (${fc.wetDays} rainy days, ${Math.round(fc.monthTotal)} mm recorded)`; mainTotal = fc.total; }
  else if ((stormV === 'fc' || stormV === 'past') && fc) { mainRain = fc.hourly.flatMap((v) => Array(6).fill(v / 6)); mainLabel = stormV === 'past' ? `real storm of ${$('#pastDate').value}${S.wetGround ? ` (ground already soaked by ${Math.round(S.wetGround)} mm in the 5 days before)` : ''} — rain records: ERA5 ${Math.round(fc.era)} mm${fc.nasa != null ? `, NASA POWER ${Math.round(fc.nasa)} mm` : ''}${fc.imerg != null ? `, NASA GPM satellites ${Math.round(fc.imerg)} mm` : ''}` : `Forecast from ${fc.start.replace('T', ' ')}`; mainTotal = fc.total; }
  else if (stormV === 'custom') { const mm = +$('#customMm').value || 100; const p24 = mm / Math.pow(Dh / 24, 0.33); mainRain = hyetograph(p24, Dh); mainLabel = `${mm} mm in ${Dh} h (your amount)`; mainTotal = mm; }
  else { mainT = +(['fc', 'past', 'month'].includes(stormV) ? 25 : stormV); mainRain = stormFor(mainT); mainLabel = `1-in-${mainT}-year storm`; mainTotal = mainRain.reduce((a, b) => a + b, 0); }
  const durH = mainRain.length / 6, simHours = S.timeMap ? Math.min(260, durH + 12) : Math.min(60, durH + Math.max(2, durH * 0.5));

  /* upstream water: catchments outside the model area that drain into it */
  const up = upstream ? upstreamEntries(upstream, D, z, sea) : [];
  const Cr = Math.min(0.9, { A: 0.3, B: 0.45, C: 0.55, D: 0.65 }[soil] + (S.wetGround ? 0.2 : 0));
  // a real past storm: the river flow GloFAS recorded on those days
  let riverPast = null; if (stormV === 'month' && river?.byDay && S.timeMap) { for (const t of S.timeMap) { const v = river.byDay[t.slice(0, 10)]; if (v != null) riverPast = Math.max(riverPast || 0, v); } }
  if (stormV === 'past' && river?.byDay) { const d0 = new Date($('#pastDate').value); for (let k = -1; k <= 2; k++) { const v = river.byDay[new Date(d0.getTime() + k * 864e5).toISOString().slice(0, 10)]; if (v != null) riverPast = Math.max(riverPast || 0, v); } }
  const inflowFor = (T, P24, rainArr, len, scale = 1) => {
    const out = [];
    const peakT = rainArr.indexOf(Math.max(...rainArr)) * 600;
    for (const e of up) {
      let Q;
      const tcx = Math.max(e.tc, 0.17), arf = e.A > 25 ? Math.max(0.6, 1 - 0.04 * Math.pow(e.A, 0.36) * 0.25) : 1; // areal reduction: storms don't cover big catchments evenly
      Q = 0.278 * Cr * (P24 * Math.pow(tcx / 24, 0.33) / tcx) * arf * e.A; // rational method
      if (e.A > 100 && river) Q = Math.max(Q, riverPast != null && T === mainT && (stormV === 'past' || stormV === 'month') ? riverPast : Math.max(river.median, T ? river.Q[T] : river.Q[25])); // big river: GloFAS if it reads more
      const rise = Math.max(0.3, e.tc * 0.6) * 3600, base = Math.max(1, 2.67 * e.tc) * 3600, t0 = Math.max(0, peakT - rise * 0.3);
      const q = []; for (let k = 0; k < len; k++) { const t = k * 600 - t0; q.push(t < 0 ? 0 : t < rise ? Q * t / rise : Math.max(0, Q * (1 - (t - rise) / (base - rise)))); }
      const idx = scale === 1 ? e.idx : [...new Set(e.idx.map((c) => { const i = c % N, j = (c / N) | 0; return (j >> 1) * (N >> 1) + (i >> 1); }))];
      out.push({ idx, q, peak: Q, A: e.A });
    }
    return out;
  };
  const nBlocks = Math.ceil(simHours * 6);
  const common = { N, dx: D.dx, z, n: nM, cn, sea, drain: drn, drainRate: (+$('#drains').value) / 3600000, drainFullInRain: !!S.wetGround && S.cfg.drainsFull !== false, pondLoss: S.cfg.pondLoss, seaLevel };
  const mainP24 = mainT ? clim.P24[mainT] : mainTotal / Math.pow(durH / 24, 0.33);
  const mainInflow = inflowFor(mainT, mainP24, mainRain, nBlocks);
  const coarse = coarsen(common);

  /* run main live sim + 5 storm scans (half resolution) in parallel */
  step('sim', 'run'); step('scan', 'run');
  ensureOverlay(D); $('#anal').value = 'flood';
  buildHiMasks(D, L); addCanopy(D).catch(() => {});
  if (map.getZoom() < 14.5) map.fitBounds([[D.bbox.w, D.bbox.s], [D.bbox.e, D.bbox.n]], { padding: 40, duration: 700 });
  $('#timeline').style.display = 'flex';
  const plotSeries = [];
  S.everWet = new Float32Array(C);
  const mainP = runSim({ ...common, rain: Float32Array.from(mainRain), hours: simHours, inflow: mainInflow, frameEvery: Math.max(300, Math.round(simHours * 3600 / 360)), quick: false },
    (m) => {
      for (let c = 0; c < C; c++) if (m.h[c] > S.everWet[c]) S.everWet[c] = m.h[c];
      S.frames.push({ t: m.t, h: m.h, u: m.u, v: m.v, ever: S.everWet.slice() }); currentF = S.frames.at(-1);
      const ds = plotIdx.map((c) => m.h[c]).sort((a, b) => a - b); plotSeries.push({ t: m.t, d: ds[Math.floor(0.9 * (ds.length - 1))] || 0 }); // same measure as the report
      $('#trange').max = S.frames.length - 1; $('#trange').value = S.frames.length - 1;
      showTime(S.frames.length - 1, mainRain, plotSeries); drawOverlay();
    },
    (m) => { $('#simbar').firstChild.style.width = (100 * m.t / m.T).toFixed(1) + '%'; step('sim', 'run', `${(m.t / 3600).toFixed(1)} of ${simHours.toFixed(0)} h`); });
  const scanH = Math.min(36, Dh * 1.5 + 2);
  const scanP = Promise.all(RP.map((T) => { const rr = stormFor(T); return runSim({ ...coarse, rain: Float32Array.from(rr), hours: scanH, inflow: inflowFor(T, clim.P24[T], rr, Math.ceil(scanH * 6), 2), frameEvery: 1e9, quick: true }).then((r) => ({ T, r })); }));
  const main = await mainP; step('sim', 'ok', `${main.steps.toLocaleString()} steps`);
  S.peakH = main.maxh.slice(); styleBuildings();
  const scans = await scanP; step('scan', 'ok');
  $('#simbar').hidden = true;
  const plotIdxC = [...new Set(plotIdx.map((c) => { const i = c % N, j = (c / N) | 0; return (j >> 1) * (N >> 1) + (i >> 1); }))];

  /* results */
  step('report', 'run');
  const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * (a.length - 1)))] : 0; };
  const plotStats = (maxh, wet, idx = plotIdx) => {
    const ds = idx.map((c) => maxh[c]), ws = idx.map((c) => wet[c]);
    const wetShare = ds.filter((v) => v > 0.15).length / (ds.length || 1);
    return { p90: pct(ds, 0.9), max: Math.max(0, ...ds), mean: ds.reduce((a, b) => a + b, 0) / (ds.length || 1), wetShare, hours: pct(ws, 0.9) / 3600 };
  };
  const mainStats = plotStats(main.maxh, main.wet);
  const scan = scans.map(({ T, r }) => ({ T, ...plotStats(r.maxh, r.wet, plotIdxC), P24: clim.P24[T] }));
  // the tested storm itself comes from the fine model
  if (mainT) { const k = scan.findIndex((x) => x.T === mainT); if (k >= 0) Object.assign(scan[k], { p90: mainStats.p90, hours: mainStats.hours, max: mainStats.max }); }
  // how long water stays after the rain stops
  const rainEnd = durH * 3600; let dryAt = null; for (const p of plotSeries) if (p.t > rainEnd && p.d < 0.05) { dryAt = p.t; break; }
  const peakD = Math.max(0, ...plotSeries.map((p) => p.d));
  const retain = peakD < 0.05 ? { kind: 'dry' } : dryAt == null ? { kind: 'stays', hours: simHours - durH } : { kind: 'drains', hours: Math.max(0, (dryAt - rainEnd) / 3600) };
  S.maxh = main.maxh;
  const freqT = (scan.find((s) => s.p90 > 0.15) || {}).T || null;
  const handPlot = pct(plotIdx.map((c) => hy.hand[c]), 0.5), depPlot = Math.max(...plotIdx.map((c) => hy.dep[c]));
  const elev = pct(plotIdx.map((c) => z0[c]), 0.5);
  let dStream = Infinity; for (let c = 0; c < C; c++) if (hy.drain[c] && !sea[c]) { const i = c % N, j = (c / N) | 0; dStream = Math.min(dStream, Math.hypot(i - ci, j - cj) * D.dx); }
  const nearRep = reports.filter((r) => distM([r.lon, r.lat], S.site) < 400);
  const res = scoreIt({ mainStats, scan, freqT, handPlot, depPlot, dStream, nearRep, elev, seaNear: plotIdx.some((c) => z0[c] < seaLevel + 1.5) });
  Object.assign(res, { timeMap: S.timeMap, retain, upCount: up.length, mainStats, scan, freqT, handPlot, depPlot, dStream, elev, nearRep, clim, river, mainInflow, mainLabel, mainTotal, mainT, durH, simHours, plotSeries, mainRain, osmCount: els.length, D, secs: (performance.now() - T0) / 1000, name: S.siteName });
  S.result = res; res.rainStart = fc?.start || null;
  S.mit = { common: { ...common, z: z.slice() }, rain: Float32Array.from(mainRain), hours: simHours, inflow: mainInflow, plotIdx, plotMask, rcv: hy.rcv, drain: hy.drain, N, D, solid, before: { p90: mainStats.p90, hours: mainStats.hours, maxh: main.maxh, frames: S.frames, series: plotSeries } };
  S.mitRes = null;
  renderResults(res);
  step('report', 'ok', `${res.secs.toFixed(0)} s total`);
  setBusy(false);
  if ($('#share').checked) saveAssessment(res).catch(() => {});
}

/* ================= scoring ================= */
const BODY = [[0.05, 'dry', 'kavu'], [0.15, 'ankle', 'kifundo cha mguu'], [0.55, 'knee', 'goti'], [1.0, 'thigh to waist', 'paja hadi kiuno'], [1.4, 'chest', 'kifua'], [1.8, 'shoulder', 'bega'], [99, 'above a person’s head', 'juu ya kichwa']];
const body = (d, sw) => { for (const b of BODY) if (d <= b[0]) return sw ? b[2] : b[1]; return ''; };
function scoreIt(x) {
  const d = x.mainStats.p90, s100 = x.scan.find((s) => s.T === 100)?.p90 ?? d;
  const curve = (v) => v < 0.05 ? 0 : v < 0.15 ? 15 : v < 0.3 ? 35 : v < 0.6 ? 55 : v < 1.0 ? 72 : 88;
  let score = Math.max(curve(d) * 0.8, curve(s100) * 0.6);
  const why = [];
  if (x.freqT) { const add = { 2: 30, 10: 18, 25: 10, 50: 5, 100: 2 }[x.freqT]; score += add; why.push(`Water over ankle height reaches the plot in a 1-in-${x.freqT}-year storm.`); }
  else why.push('Even the 1-in-100-year storm keeps the plot mostly dry in the model.');
  if (x.handPlot < 1) { score += 15; why.push(`The land is only ${fmt(x.handPlot)} m above the nearest stream or drain line — it sits in the flood plain.`); }
  else if (x.handPlot < 3) { score += 7; why.push(`The land is ${fmt(x.handPlot)} m above the nearest stream line — low ground.`); }
  else why.push(`The land is ${fmt(x.handPlot)} m above the nearest stream line.`);
  if (x.depPlot > 0.3) { score += 8; why.push(`There is a low spot on or next to the plot where water can stand (${fmt(x.depPlot)} m deep hollow).`); }
  if (x.dStream < 60) { score += 5; why.push(`A stream, drain or water line is about ${Math.round(x.dStream)} m away.`); }
  if (x.seaNear) { score += 6; why.push('The plot is near sea level: high tides and storm surge can block drainage.'); }
  const bad = x.nearRep.filter((r) => r.depth_level !== 'none');
  if (bad.length) { score += Math.min(20, bad.length * 7); why.push(`${bad.length} people reported flooding within 400 m.`); }
  if (x.nearRep.some((r) => r.depth_level === 'none') && !bad.length) { score -= 5; why.push('Neighbours reported it did not flood here.'); }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const level = score >= 70 ? 'very high' : score >= 45 ? 'high' : score >= 20 ? 'moderate' : 'low';
  return { score, level, why, designDepth: Math.max(s100, d) };
}
const LV = { low: ['low', 'Low flood risk', 'Hatari ndogo ya mafuriko'], moderate: ['moderate', 'Some flood risk', 'Kuna hatari ya mafuriko'], high: ['high', 'High flood risk', 'Hatari kubwa ya mafuriko'], 'very high': ['vhigh', 'Very high flood risk', 'Hatari kubwa sana ya mafuriko'] };

/* ================= design advice ================= */
function designAdvice(r, type) {
  const D = r.designDepth, free = r.handPlot < 1.5 ? 0.6 : 0.45, floor = Math.max(0.3, Math.ceil((D + free) * 10) / 10);
  const L = [];
  const head = r.level === 'very high' ? 'Think twice before buying. If you go ahead, build like this:' : r.level === 'high' ? 'You can build, but only with flood-proof design:' : r.level === 'moderate' ? 'Build with simple flood protection:' : 'Normal good building practice is enough:';
  L.push(['Floor height', [`Put the ground floor at least <b>${floor.toFixed(1)} m above the natural ground</b> (worst water ${fmt(D, 2)} m + ${free} m safety).`, floor > 1.2 ? 'That is high: use columns (pillars) and leave the ground level open for parking or storage, or choose another plot.' : floor > 0.6 ? 'Use a raised slab on well-compacted fill (murram/hardcore in 15 cm layers) inside a strong plinth wall.' : 'A raised strip foundation with hardcore fill and a damp-proof course is enough.']]);
  const types = {
    house: ['Family house', ['Use concrete blocks with cement mortar below the flood line — never mud or un-burnt bricks.', 'Ceramic tiles and cement plaster on the lower walls; keep wooden doors and cupboards above the flood line.', 'Put sockets, the meter and the DB board at least 0.6 m above the floor.']],
    storey: ['House with floors', ['Reinforced-concrete frame. Ground floor for parking, shop or storage with flood-resistant finishes; bedrooms upstairs.', 'Stairs inside so you can move belongings up quickly.', 'Water tank and pump on a raised stand.']],
    rental: ['Rental rooms', ['Tenants lose belongings first: raise every unit floor, not just the main house.', 'Shared toilets and septic tank on the highest part of the plot.', 'Give each room a high shelf and sockets above 0.6 m.']],
    shop: ['Shop or office', ['Raise the shop floor and step up from the road; add slots for removable flood boards at doors.', 'Stock on racks above the design water level.', 'Keep the server, safe and electrics upstairs or high.']],
    warehouse: ['Warehouse', ['Raised loading platform; floor slab on compacted fill.', `Racks start above ${fmt(D + 0.3, 1)} m; nothing stored on the floor in the rainy season.`, 'Strong perimeter drain with a sump and pump.']],
    school: ['School, clinic or place of worship', ['People gather here: the site must stay dry and reachable. If risk is high, choose another site.', 'Plan a safe dry route out and a raised assembly area.', 'Toilets and pits must never flood — they spread disease.']],
    farm: ['Farm or garden', ['Use raised beds and drainage ditches along the slope.', 'Animal sheds and feed stores on the highest ground.', 'Choose crops that handle wet feet in low parts (e.g. rice, sugar cane, yams).']],
    land: ['Buying the land', ['Visit in the rainy season (March–May, Oct–Dec) and after a heavy storm.', 'Ask at least 3 neighbours how high the water reached; look for water marks on walls.', 'Check the access road: a dry plot is not useful if the road floods.']],
  };
  const t = types[type] || types.house; L.push([t[0], t[1]]);
  L.push(['Around the plot', [
    'Shape the ground to slope away from the building (about 1 in 20) into a side drain or grass swale.',
    'Boundary wall: leave openings or grilles at the bottom so water can pass. A solid wall blocks the flow, pushes water to neighbours and can collapse.',
    r.handPlot < 1.5 ? 'Groundwater is likely shallow here: use a sealed septic tank, not a soak pit, and place it on high ground away from the water path.' : 'Put the septic tank and soak pit on the high side, away from where water flows.',
    'Collect roof water with gutters into a tank — less water on the ground, free water for the house.',
    'Do not fill the whole plot and block a natural water path — water will find another way, often into your house.',
  ]]);
  if (r.level !== 'low') L.push(['Before you pay', ['Ask the local government office (Serikali ya Mtaa) and the municipal planning office if the area is a flood zone or a river reserve (no building within 60 m of a river bank by law).', 'Check the title and survey plan match this plot.', 'Get a registered engineer to confirm floor level and foundation.']]);
  return { head, floor, list: L };
}


/* ================= mitigation: test measures in the same flood model ================= */
function mitigationHTML(r) {
  const m = S.mitRes;
  const opt = (id, label, opts) => `<div class="field"><label class="lbl" for="${id}">${label}</label><select class="inp" id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`;
  return `<div class="mit noprint" style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px">
    <div class="eyebrow">Protect the plot</div>
    <h3 class="h3">Test <b>flood measures</b> before you build</h3>
    <p class="helper">Pick measures. The same flood is run again with them, so you see what really changes on your plot and for your neighbours.</p>
    ${opt('mFill', 'Fill (raise) the ground of the plot', [[0, 'No fill'], [0.3, '30 cm of fill'], [0.6, '60 cm of fill'], [1, '1 m of fill']])}
    ${opt('mWall', 'Wall or earth bund around the plot', [[0, 'No wall'], [0.6, '60 cm wall'], [1.2, '1.2 m wall']])}
    <label class="chk"><input type="checkbox" id="mDrain"> Drain or culvert from the plot to the nearest stream</label>
    <label class="chk"><input type="checkbox" id="mPond"> Water-holding pond beside the plot</label>
    ${opt('mFloor', 'House floor (plinth) above the ground', [[0.3, '30 cm'], [0.6, '60 cm'], [0.9, '90 cm'], [1.2, '1.2 m'], [1.8, '1.8 m (on columns)']])}
    <div class="row" style="margin-top:12px"><button class="btn primary" id="mRun">Test these measures</button></div>
    <div id="mOut">${m ? mitOutHTML(r, m) : ''}</div>
  </div>`;
}
function mitOutHTML(r, m) {
  const b = S.mit.before, sw = S.lang === 'sw';
  const fl = m.floor, after = m.p90, water100 = r.designDepth * (b.p90 > 0.05 ? Math.min(1, after / b.p90) : after > 0.05 ? 1 : 0);
  const dryFloor = fl >= water100 + 0.3, ok = after < 0.15;
  const neigh = m.neigh, nTxt = Math.abs(neigh) < 0.02 ? 'Neighbours: no real change.' : neigh > 0 ? `<b>Neighbours get ${fmt(neigh * 100, 0)} cm more water.</b> Your measures push water onto them — add a drain or pond, or the local office may stop the work.` : `Neighbours get ${fmt(-neigh * 100, 0)} cm less water.`;
  const todo = [];
  if (m.fill) todo.push(`Fill the plot by ${fmt(m.fill, 1)} m with compacted murram in 15 cm layers; keep the slope away from the house.`);
  if (m.wall) todo.push(`Build the ${fmt(m.wall, 1)} m wall on a reinforced footing, with a flap valve at the drain outlet so water inside can leave.`);
  if (m.drain) todo.push('Dig a lined drain (at least 60 × 60 cm) or lay a 600 mm culvert from the low corner to the stream; ask the Mtaa office first, it crosses other land.');
  if (m.pond) todo.push('Dig the pond about 1.5 m deep on the low side; fence it for children and empty it after the rains.');
  todo.push(dryFloor ? `Floor at ${fmt(fl, 1)} m stays above the 1-in-100-year water (${fmt(water100, 2)} m) with 30 cm to spare.` : `Floor at ${fmt(fl, 1)} m is <b>not enough</b>: raise it to at least ${fmt(Math.ceil((water100 + 0.3) * 10) / 10, 1)} m.`);
  return `<table class="dt" style="margin-top:12px"><thead><tr><th></th><th class="n">Before</th><th class="n">With measures</th></tr></thead><tbody>
    <tr><td>Water on plot (tested storm)</td><td class="n">${fmt(b.p90, 2)} m</td><td class="n"><b>${fmt(after, 2)} m</b></td></tr>
    <tr><td>Hours above 15 cm</td><td class="n">${fmt(b.hours, 1)}</td><td class="n">${fmt(m.hours, 1)}</td></tr>
    <tr><td>Water around the plot (100 m)</td><td class="n">${fmt(m.ringBefore, 2)} m</td><td class="n">${fmt(m.ringBefore + neigh, 2)} m</td></tr>
    </tbody></table>
    <div class="note ${ok && dryFloor ? 'ok' : dryFloor ? 'warn' : 'err'}">${ok ? 'With these measures the plot stays almost dry in this storm.' : `Water still reaches ${body(after)} height on the plot.`} ${nTxt}</div>
    <div class="eyebrow" style="margin-top:12px">What to build here (${esc($('#btype').selectedOptions[0].text)})</div>
    <ul class="reasons">${todo.map((t) => `<li>${t}</li>`).join('')}</ul>
    <div class="row"><button class="btn tertiary sm" id="mShowB">Show flood before</button><button class="btn tertiary sm" id="mShowA">Show flood with measures</button></div>`;
}
function wireMitigation(r) {
  const run = $('#mRun'); if (!run || !S.mit) return;
  const show = (fr) => { S.frames = fr; $('#trange').max = fr.length - 1; $('#trange').value = fr.length - 1; currentF = fr.at(-1); showTime(fr.length - 1); drawOverlay(); };
  const wireShow = () => { $('#mShowB') && ($('#mShowB').onclick = () => show(S.mit.before.frames)); $('#mShowA') && ($('#mShowA').onclick = () => S.mitRes && show(S.mitRes.frames)); };
  wireShow();
  run.onclick = async () => {
    const M = S.mit, N = M.N, C = N * N, z = M.common.z.slice(), drn = M.common.drain.slice();
    const fill = +$('#mFill').value, wall = +$('#mWall').value, dr = $('#mDrain').checked, pond = $('#mPond').checked, floor = +$('#mFloor').value;
    const nb = (c) => { const i = c % N, j = (c / N) | 0; return [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a); };
    for (const c of M.plotIdx) z[c] += fill;
    if (wall) for (const c of M.plotIdx) if (nb(c).some((q) => !M.plotMask[q])) z[c] += wall;
    if (dr) { // follow the flow path from the plot's lowest cell to a stream and dig a channel 0.8 m below the ground
      let c = M.plotIdx.reduce((a, q) => z[q] < z[a] ? q : a, M.plotIdx[0]), prev = z[c] - 0.8, k = 0;
      if (wall) z[c] -= wall; // outlet through the wall (flap valve)
      while (c >= 0 && k++ < 120) { const t = Math.min(z[c] - 0.8, prev - 0.002 * M.D.dx); z[c] = t; prev = t; drn[c] = 1; if (M.drain[c] && !M.plotMask[c]) break; c = M.rcv[c]; }
    }
    if (pond) { // lowest cells in a 3-cell ring outside the plot, dug 1.5 m
      const ring = new Set(); for (const c of M.plotIdx) for (const q of nb(c)) if (!M.plotMask[q]) { ring.add(q); for (const w of nb(q)) if (!M.plotMask[w]) ring.add(w); }
      const arr = [...ring].sort((a, b) => z[a] - z[b]).slice(0, Math.max(2, Math.round(M.plotIdx.length * 0.6)));
      for (const c of arr) z[c] -= 1.5;
    }
    run.disabled = true; run.textContent = 'Running the flood again…';
    const frames = [], ever = new Float32Array(C);
    try {
      const out = await runSim({ ...M.common, z, drain: drn, rain: M.rain.slice(), hours: M.hours, inflow: M.inflow, frameEvery: 300, quick: false }, (m) => {
        for (let c = 0; c < C; c++) if (m.h[c] > ever[c]) ever[c] = m.h[c];
        frames.push({ t: m.t, h: m.h, u: m.u, v: m.v, ever: ever.slice() });
      }, (m) => { run.textContent = `Running the flood again… ${Math.round(100 * m.t / m.T)}%`; });
      const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))] || 0; };
      const p90 = pct(M.plotIdx.map((c) => out.maxh[c]), 0.9), hours = pct(M.plotIdx.map((c) => out.wet[c]), 0.9) / 3600;
      // neighbours: cells within 100 m of the plot, outside it, not solid
      const ci = M.plotIdx.map((c) => c % N), cj = M.plotIdx.map((c) => (c / N) | 0), mi = (Math.min(...ci) + Math.max(...ci)) / 2, mj = (Math.min(...cj) + Math.max(...cj)) / 2, rr = 100 / M.D.dx;
      let sB = 0, sA = 0, n = 0;
      for (let j = Math.max(0, Math.floor(mj - rr)); j <= Math.min(N - 1, Math.ceil(mj + rr)); j++) for (let i = Math.max(0, Math.floor(mi - rr)); i <= Math.min(N - 1, Math.ceil(mi + rr)); i++) {
        const c = j * N + i; if (M.plotMask[c] || M.solid[c] || (i - mi) ** 2 + (j - mj) ** 2 > rr * rr) continue; sB += M.before.maxh[c]; sA += out.maxh[c]; n++;
      }
      S.mitRes = { p90, hours, fill, wall, drain: dr, pond, floor, frames, ringBefore: n ? sB / n : 0, neigh: n ? (sA - sB) / n : 0 };
      $('#mOut').innerHTML = mitOutHTML(r, S.mitRes); wireShow(); show(frames);
    } catch (e) { $('#mOut').innerHTML = `<div class="note err">Could not run: ${esc(e.message)}</div>`; }
    run.disabled = false; run.textContent = 'Test these measures';
  };
}

/* ================= existing structures: what they do to the water ================= */
function structuresHTML(r) {
  if (!S.bld || !S.peakH || !S.mit) return '';
  const near = S.bld.filter(({ b }) => distM(centroid(b.rings[0]), S.site) < 150);
  const wet = near.filter(({ cells }) => cells.some((c) => S.peakH[c] > 0.15)).length;
  // where the water on the plot comes from: mean flow direction at peak
  const f = S.mit.before.frames.reduce((a, fr) => { let s = 0; for (const c of S.mit.plotIdx) s += fr.h[c]; return s > a.s ? { s, fr } : a; }, { s: -1, fr: null }).fr;
  let u = 0, v = 0; if (f) for (const c of S.mit.plotIdx) { u += f.u[c]; v += f.v[c]; }
  const dirs = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  const from = Math.hypot(u, v) > 1e-3 ? dirs[(Math.round(Math.atan2(v, -u) / (Math.PI / 4)) + 12) % 8] : null; // v is southward in grid rows
  const ai = S.aiBld?.length || 0;
  return `<div class="noprint" style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px">
    <div class="eyebrow">Buildings around you</div>
    <h3 class="h3">How <b>existing structures</b> affect the water</h3>
    <ul class="reasons">
      <li>${near.length} buildings within 150 m are in the model. They block water like solid walls, so it runs along streets and gaps between houses.</li>
      <li>${wet} of them get water above ankle height in this storm (red and yellow roofs in the engineering view).</li>
      ${from ? `<li>At the peak, water reaches the plot mainly from the <b>${from}</b>. Do not block that side with a solid wall; leave openings or lead the water around in a drain.</li>` : ''}
    </ul>
    ${ai ? `<div class="note warn"><b>The AI found ${ai} roofs on the satellite photo that are missing from the map</b> (dashed outlines). Check they are real buildings, then add them so the flood is run again with them.</div>
      <div class="row"><button class="btn tertiary sm" id="aiAdd">Yes, add them and run again</button><button class="btn ghost sm" id="aiNo">Not buildings</button></div>` : ''}
  </div>`;
}
/* ================= rendering results ================= */
function renderResults(r, opts = {}) {
  const sw = S.lang === 'sw', lv = LV[r.level];
  const freq = r.freqT ? (sw ? `kila miaka ${r.freqT}` : `about every ${r.freqT} years`) : (sw ? 'mara chache sana' : 'rarely (not in 100-yr storm)');
  const d = r.mainStats.p90;
  const sentence = sw
    ? (r.freqT ? `Kiwanja hiki kinaweza kujaa maji ${freq}. Katika mvua ya ${esc(r.mainLabel)}, maji yanaweza kufika ${body(d, true)} (${fmt(d, 2)} m) kwa takriban saa ${fmt(r.mainStats.hours, 1)}.` : `Kiwanja hiki kiko juu ya maeneo ya mafuriko kwa mvua tulizojaribu.`)
    : (r.freqT ? `This plot can flood ${freq}. In the ${esc(r.mainLabel)}, water could reach ${body(d)} height (${fmt(d, 2)} m) and stay above ankle level for about ${fmt(r.mainStats.hours, 1)} hours.` : d > 0.05 ? `In the ${esc(r.mainLabel)} only shallow water (${fmt(d, 2)} m, ${body(d)}) runs over the plot. It does not reach ankle-deep flooding even in a 1-in-100-year storm.` : `This plot stays above the flood water in every storm we tested, up to the 1-in-100-year storm.`);
  const adv = designAdvice(r, opts.btype || $('#btype').value);
  const series = r.scan.map((s) => ({ x: `1 in ${s.T}`, v: s.p90 }));
  const verdict = `
  <div class="sec">
    <div class="eyebrow">${opts.sample ? 'Sample report — example plot' : 'Free result'}</div>
    ${opts.sample ? `<h3 class="h3" style="margin-bottom:8px">${esc(r.name)}</h3>` : ''}
    <div class="verdict ${lv[0]}">
      <span class="tag ${lv[0]}">${sw ? 'Alama' : 'Score'} ${r.score}/100</span>
      <div class="big">${sw ? lv[2] : lv[1]}</div>
      <p>${sentence}</p>
    </div>
    ${monthlyFloodHTML(r)}
    ${!opts.sample ? mitigationHTML(r) + structuresHTML(r) + validateHTML(r) : ''}
  </div>`;
  const full = `
  <div class="sec">
    <div class="eyebrow">Full report</div>
    <div class="kpis">
      <div class="kpi"><div class="k">${sw ? 'Kina kikubwa (mvua iliyojaribiwa)' : 'Deepest water (tested storm)'}</div><div class="v">${fmt(d, 2)} <small>m</small></div><div class="s">${body(d, sw)}</div></div>
      <div class="kpi"><div class="k">${sw ? 'Hujaa maji' : 'Floods'}</div><div class="v">${r.freqT ? '1 in ' + r.freqT : '>100'} <small>${sw ? 'miaka' : 'yrs'}</small></div><div class="s">${sw ? 'maji juu ya kifundo' : 'water above ankle'}</div></div>
      <div class="kpi"><div class="k">${sw ? 'Muda wa maji' : 'Water stays'}</div><div class="v">${fmt(r.mainStats.hours, 1)} <small>h</small></div><div class="s">${sw ? 'juu ya sm 15' : 'above 15 cm'}</div></div>
      <div class="kpi"><div class="k">${sw ? 'Urefu juu ya mkondo' : 'Height above stream'}</div><div class="v">${fmt(r.handPlot, 1)} <small>m</small></div><div class="s">${sw ? 'mwinuko' : 'ground'} ${fmt(r.elev, 0)} m ${sw ? 'juu ya bahari' : 'above sea'}</div></div>
    </div>
    <div class="figure">${personSVG(r.designDepth)}<div><div class="eyebrow">Worst case tested</div><div>In a 1-in-100-year storm water on the plot could reach <b>${fmt(r.designDepth, 2)} m</b> — ${body(r.designDepth)}.</div></div></div>
    <div class="note ${r.retain.kind === 'stays' ? 'warn' : r.retain.kind === 'dry' ? 'ok' : ''}">${r.retain.kind === 'dry' ? 'The plot stays dry in this storm.' : r.retain.kind === 'stays' ? `<b>Water is held here.</b> Some water (over 5 cm) is still on the plot ${fmt(r.retain.hours, 0)} hours after the rain stopped — it drains slowly.` : `After the rain stops the water drains away in about <b>${fmt(r.retain.hours, 1)} hours</b>.`}${r.upCount ? ` Water from ${r.upCount} upstream catchment${r.upCount > 1 ? 's' : ''} outside the model area is included.` : ''}</div>
    <h4 class="h3" style="font-size:16px;margin-top:8px">Why</h4>
    <ul class="reasons">${r.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
  </div>
  <div class="sec">
    <div class="eyebrow">How often</div>
    <h3 class="h3">Water on the plot by <b>storm size</b></h3>
    ${barChart(series, 0.15)}
    <table class="dt" style="margin-top:8px"><thead><tr><th>Storm</th><th class="n">Rain 24 h</th><th class="n">Water</th><th class="n">Hours</th></tr></thead><tbody>
    ${r.scan.map((s) => `<tr><td>1 in ${s.T} yrs</td><td class="n">${fmt(s.P24, 0)} mm</td><td class="n">${fmt(s.p90, 2)} m</td><td class="n">${fmt(s.hours, 1)}</td></tr>`).join('')}
    </tbody></table>
    <div class="helper">Rain: ${esc(r.clim.source)}. ${r.clim.maxDay ? `Wettest day on record here: ${fmt(r.clim.maxDay.v, 0)} mm on ${esc(r.clim.maxDay.d)}.` : ''} ${r.mainInflow ? `River inflow from upstream up to ${fmt(r.mainInflow.peak, 0)} m³/s (GloFAS).` : ''}</div>
  </div>
  <div class="sec">
    <div class="eyebrow">Hour by hour</div>
    <h3 class="h3">${esc(r.mainLabel)} — <b>${fmt(r.mainTotal, 0)} mm</b></h3>
    ${hydroChart(r.mainRain, r.plotSeries, r.simHours)}
    ${r.clim.monthly ? `<div class="eyebrow" style="margin-top:16px">Rain by month here (average)</div>${monthChart(r.clim.monthly)}` : ''}
  </div>
  <div hidden>
  </div>
  <div class="sec advice">
    <div class="eyebrow">Design advice</div>
    <h3 class="h3">How to <b>build</b> here</h3>
    <p class="lead">${esc(adv.head)}</p>
    ${adv.list.map(([h, items]) => `<h4>${esc(h)}</h4><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`).join('')}
  </div>
  ${opts.sample ? '' : `<div class="sec noprint">
    <div class="eyebrow">AI engineer</div>
    <h3 class="h3">Ask about <b>this plot</b></h3>
    <p class="lead">The AI reads the model results above and answers in plain words${sw ? ' (Kiswahili)' : ''}.</p>
    <div class="field"><label class="lbl" for="aiQ">Your question</label><textarea class="inp" id="aiQ" maxlength="1000" placeholder="e.g. I want a 3-bedroom house with a fence. How high should the floor be and what will it cost more?"></textarea></div>
    <div class="row"><button class="btn primary" id="aiBtn">Ask the AI engineer</button></div>
    <div class="ai-box" id="aiOut"><span class="helper">Ask a question or press the button for a full assessment.</span></div>
  </div>
  <div class="sec noprint">
    <div class="row">
      <button class="btn tertiary sm" id="printBtn">Save report as PDF</button>
      <button class="btn ghost sm" id="shareBtn">Copy link to this place</button>
      <button class="btn ghost sm" id="vidBtn">Make 3D video</button>
    </div>
    <div class="helper" style="margin-top:12px">Model: ${r.D.N}×${r.D.N} cells of ${fmt(r.D.dx, 0)} m over ${fmt(r.D.dx * r.D.N / 1000, 1)} km, ${r.osmCount} OSM features, ${fmt(r.secs, 0)} s. Screening estimate only.</div>
  </div>`}`;
  if (opts.sample) { $('#sampleBody').innerHTML = verdict + full + '<div class="sec"><div class="note">This is an example report. Your own report is made for your plot and your building plan.</div></div>'; return; }
  $('#results').hidden = false;
  if (!opts.sample) $('#steps').hidden = true;
  if (!opts.sample) maji(`<b>${sw ? lv[2] : lv[1]}.</b> ${r.level === 'low' ? 'Good news: the water mostly stays away from this plot.' : r.level === 'moderate' ? 'It can get wet here. You can build, with care.' : 'This plot takes water in big storms. Think carefully before you buy.'} Press <b>Play</b> on the map to watch the storm hour by hour. Below I explain why, and how to protect it.`);
  $('#results').innerHTML = verdict + full;
  $('#vidBtn') && ($('#vidBtn').onclick = makeVideo);
  wireValidate(r); wireMitigation(r);
  $('#aiAdd') && ($('#aiAdd').onclick = () => { S.extraBld = [...(S.extraBld || []), ...S.aiBld.map((a) => ({ rings: a.rings, h: 4, ai: true }))]; S.aiBld = []; showAiBld(); runAssessment(); });
  $('#aiNo') && ($('#aiNo').onclick = () => { S.aiBld = []; showAiBld(); renderResults(S.result); });
  S.aiHist = [];
  $('#aiBtn').onclick = askAI;
  $('#printBtn').onclick = async () => { try { $('#printmap').src = (await grabMap()).toDataURL('image/jpeg', 0.85); } catch {} setTimeout(() => window.print(), 200); };
  $('#shareBtn').onclick = () => { const u = location.origin + location.pathname + `#@${S.site[1].toFixed(5)},${S.site[0].toFixed(5)}`; navigator.clipboard?.writeText(u); $('#shareBtn').textContent = 'Link copied'; };

}
function personSVG(d) {
  const H = 150, px = H / 2.0, wl = Math.min(H, d * px);
  return `<svg width="70" height="${H + 4}" viewBox="0 0 70 ${H + 4}" role="img" aria-label="Water level ${fmt(d, 2)} m against a 1.7 m person">
  <rect x="0" y="${H - wl}" width="70" height="${wl}" fill="#1192e8" opacity=".45"/>
  <g fill="#393939"><circle cx="35" cy="${H - 1.6 * px}" r="${0.11 * px}"/><rect x="${35 - 0.14 * px}" y="${H - 1.45 * px}" width="${0.28 * px}" height="${0.62 * px}"/><rect x="${35 - 0.13 * px}" y="${H - 0.85 * px}" width="${0.11 * px}" height="${0.85 * px}"/><rect x="${35 + 0.02 * px}" y="${H - 0.85 * px}" width="${0.11 * px}" height="${0.85 * px}"/></g>
  <line x1="0" x2="70" y1="${H - wl}" y2="${H - wl}" stroke="#002d9c" stroke-width="2"/><line x1="0" x2="70" y1="${H}" y2="${H}" stroke="#8d8d8d"/></svg>`;
}
function barChart(data, thr) {
  const W = 380, H = 160, pl = 40, pb = 24, max = Math.max(0.5, ...data.map((d) => d.v)) * 1.15, bw = (W - pl) / data.length;
  const y = (v) => H - pb - (v / max) * (H - pb - 8);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Water depth by storm size">
  ${[0, max / 2, max].map((v) => `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#e0e0e0"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)} m</text>`).join('')}
  ${data.map((d, i) => `<rect x="${pl + i * bw + 8}" y="${y(d.v)}" width="${bw - 16}" height="${H - pb - y(d.v)}" fill="#243C94"><title>${d.x} years: ${d.v.toFixed(2)} m</title></rect><text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${d.x}</text><text x="${pl + i * bw + bw / 2}" y="${y(d.v) - 4}" text-anchor="middle" style="fill:#161616">${d.v.toFixed(2)}</text>`).join('')}
  <line x1="${pl}" x2="${W}" y1="${y(thr)}" y2="${y(thr)}" stroke="#da1e28" stroke-dasharray="5 4"/><text x="${W - 2}" y="${y(thr) - 4}" text-anchor="end" style="fill:#da1e28">ankle 15 cm</text>
  <line x1="${pl}" x2="${W}" y1="${H - pb}" y2="${H - pb}" stroke="#8d8d8d"/></svg>`;
}
function hydroChart(rain, series, hours) {
  const W = 380, H = 170, pl = 40, pr = 40, pb = 22, iw = W - pl - pr, ih = H - pb - 10;
  const rmax = Math.max(1, ...rain) * 6, dmax = Math.max(0.2, ...series.map((s) => s.d)) * 1.15, T = hours * 3600;
  const xt = (t) => pl + (t / T) * iw;
  const bars = rain.map((v, k) => { const hh = (v * 6 / rmax) * ih * 0.6; return `<rect x="${xt(k * 600)}" y="10" width="${Math.max(1, iw / (T / 600) - 0.5)}" height="${hh}" fill="#1192e8" opacity=".55"><title>${(k / 6).toFixed(1)} h: ${(v * 6).toFixed(1)} mm/h</title></rect>`; }).join('');
  const line = series.map((s, i) => `${i ? 'L' : 'M'}${xt(s.t).toFixed(1)},${(10 + ih - (s.d / dmax) * ih).toFixed(1)}`).join('');
  const ticks = []; const step = hours > 18 ? 6 : hours > 8 ? 2 : 1; for (let h = 0; h <= hours; h += step) ticks.push(`<text x="${xt(h * 3600)}" y="${H - 6}" text-anchor="middle">${h} h</text>`);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rain and water depth over time">
  <line x1="${pl}" x2="${W - pr}" y1="${10 + ih}" y2="${10 + ih}" stroke="#8d8d8d"/>${bars}
  <path d="${line}" fill="none" stroke="#243C94" stroke-width="2"/>
  <text x="${pl - 6}" y="20" text-anchor="end">${(rmax).toFixed(0)}</text><text x="${pl - 6}" y="32" text-anchor="end">mm/h</text>
  <text x="${W - pr + 6}" y="20">${dmax.toFixed(2)} m</text><text x="${W - pr + 6}" y="${10 + ih}">0</text>${ticks.join('')}
  </svg><div class="helper"><span style="color:#1192e8">■</span> rain per hour &nbsp; <span style="color:#243C94">━</span> water depth on your plot</div>`;
}

/* month by month: in how many years did each month bring a storm big enough to flood this plot? */
function monthlyFlood(r) {
  const mm = r.clim?.monMax; if (!mm || !r.scan?.length) return null;
  const sc = [...r.scan].sort((a, b) => a.P24 - b.P24), lim = 0.15;
  let thr = null; // 24 h rain that puts 15 cm of water on the plot
  if (sc[0].p90 >= lim) thr = Math.max(15, sc[0].P24 * Math.sqrt(lim / sc[0].p90)); // even the smallest storm floods it: scale down (water depth grows faster than rain)
  else for (let k = 1; k < sc.length; k++) { const a = sc[k - 1], b = sc[k]; if (b.p90 >= lim) { thr = a.P24 + (b.P24 - a.P24) * (lim - a.p90) / Math.max(1e-6, b.p90 - a.p90); break; } }
  const chance = mm.map((ys) => thr == null || !ys.length ? 0 : ys.filter((v) => v >= thr).length / ys.length);
  return { thr, chance, years: Math.max(...mm.map((y) => y.length)) };
}
function monthlyFloodHTML(r) {
  const f = monthlyFlood(r); if (!f) return '';
  const names = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), mx = Math.max(0.05, ...f.chance);
  const top = f.chance.map((c, i) => [c, i]).filter(([c]) => c > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, i]) => names[i]);
  const bars = f.chance.map((c, i) => { const h = Math.round(c / mx * 70); const pc = Math.round(c * 100);
    return `<div class="mf"><span class="v">${pc ? pc + '%' : ''}</span><i style="height:${Math.max(2, h)}px;background:${c >= 0.2 ? 'var(--blue)' : c > 0 ? 'var(--water)' : '#D5DEE8'}" title="${names[i]}: floods in ${pc}% of years"></i><b>${names[i][0]}</b></div>`; }).join('');
  return `<div class="sec">
    <div class="eyebrow">Month by month</div>
    <h3 class="h3">When the plot <b>floods</b> in a year</h3>
    ${f.thr == null ? '<p class="note ok">None of the storms tested (up to 1 in 100 years) put more than ankle-deep water on the plot, in any month.</p>' : `
    <div class="mfc">${bars}</div>
    <p class="helper">Each bar: in how many of the last ${f.years} years that month brought a storm of ${Math.round(f.thr)} mm or more in a day, which is enough to put ankle-deep water (15 cm) on this plot.${top.length ? ` Riskiest months: <b>${top.join(', ')}</b>.` : ' No month reached that much rain in the records.'} To watch a real month play out, choose “A whole month” in step 2.</p>`}
  </div>`;
}
function monthChart(m) {
  const W = 380, H = 90, mx = Math.max(...m), bw = (W - 10) / 12, names = 'JFMAMJJASOND';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average monthly rain">${m.map((v, i) => { const h = (v / mx) * (H - 30); return `<rect x="${5 + i * bw + 3}" y="${H - 18 - h}" width="${bw - 6}" height="${h}" fill="${v > mx * 0.6 ? '#243C94' : '#a6c8ff'}"><title>${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i]}: ${v.toFixed(0)} mm</title></rect><text x="${5 + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${names[i]}</text>`; }).join('')}</svg>`;
}

/* ================= timeline playback ================= */
function showTime(k, rain, series) {
  const f = S.frames[k]; if (!f) return;
  const r = S.result, rr = rain || r?.mainRain, ser = series || r?.plotSeries || [];
  const blk = Math.floor(f.t / 600), rate = rr && blk < rr.length ? rr[blk] * 6 : 0;
  const pd = ser[k]?.d ?? 0;
  let wetA = 0; const M = S.model; if (M) { for (let c = 0; c < f.h.length; c++) if (f.h[c] > 0.15 && !M.sea[c]) wetA++; wetA *= M.D.dx * M.D.dx / 1e4; }
  const phase = rate > 0 ? 'raining' : pd > 0.05 ? 'water held' : 'draining / dry';
  const TM = S.result?.timeMap; let when;
  if (TM && TM.length) { const hi = Math.floor(f.t / 3600), base = new Date(TM[Math.min(hi, TM.length - 1)] + ':00Z'); if (hi >= TM.length) base.setTime(base.getTime() + (hi - TM.length + 1) * 3600e3);
    const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][base.getUTCMonth()]; when = `<b>${base.getUTCDate()} ${mo}</b> <span class="tlx">${String(base.getUTCHours()).padStart(2, '0')}:00</span>`; }
  $('#tlabel').innerHTML = `${when || `<span class="tlh">Hour </span><b>${(f.t / 3600).toFixed(1)}</b><span class="tlu">h</span>`}<span class="tlx"> · ${phase} · rain <b>${rate.toFixed(0)} mm/h</b></span> · plot <b>${pd.toFixed(2)} m</b><span class="tlx">${pd > 0.05 ? ' (' + body(pd) + ')' : ''} · flooded <b>${wetA.toFixed(1)} ha</b></span>`;
}
$('#tlMin').onclick = () => { const m = $('#timeline').classList.toggle('mini'); $('#tlMin').setAttribute('aria-label', m ? 'Show the full player' : 'Make the player smaller'); };
$('#legend').addEventListener('click', () => { if (innerWidth <= 900) $('#legend').classList.toggle('min'); });
if (innerWidth <= 900) $('#legend').classList.add('min');
$('#trange').onchange = () => styleBuildings(S.frames[+$('#trange').value]?.ever);
$('#trange').oninput = () => { stopPlay(); const k = +$('#trange').value; currentF = S.frames[k]; showTime(k); drawOverlay(); };
let playTimer = null;
function stopPlay() { if (playTimer) cancelAnimationFrame(playTimer); playTimer = null; $('#playBtn').textContent = 'Play'; $('#playBtn').setAttribute('aria-pressed', 'false'); }
$('#playBtn').onclick = () => {
  if (playTimer) return stopPlay();
  if (!S.frames.length) return;
  $('#playBtn').textContent = 'Pause'; $('#playBtn').setAttribute('aria-pressed', 'true');
  let k = +$('#trange').value; if (k >= S.frames.length - 1) k = 0; let last = 0;
  const tick = (ts) => {
    const every = 320 / +$('#speed').value;
    if (ts - last > every) { last = ts; $('#trange').value = k; currentF = S.frames[k]; showTime(k); k++; if (k >= S.frames.length) { drawOverlay(); return stopPlay(); } }
    drawOverlay(); playTimer = requestAnimationFrame(tick);
  };
  playTimer = requestAnimationFrame(tick);
};

/* ================= AI advisor ================= */
function siteSummary(r) {
  return {
    place: r.name, lat: +S.site[1].toFixed(5), lon: +S.site[0].toFixed(5), building_plan: $('#btype').selectedOptions[0].text,
    risk_level: r.level, risk_score: r.score, floods_every_years: r.freqT || '>100',
    tested_storm: r.mainLabel, tested_rain_mm: Math.round(r.mainTotal), water_on_plot_m: +r.mainStats.p90.toFixed(2), hours_above_15cm: +r.mainStats.hours.toFixed(1), share_of_plot_wet: +(r.mainStats.wetShare * 100).toFixed(0) + '%',
    water_by_storm: r.scan.map((s) => ({ storm: `1 in ${s.T} yrs`, rain_24h_mm: Math.round(s.P24), depth_m: +s.p90.toFixed(2) })),
    design_flood_depth_m: +r.designDepth.toFixed(2), height_above_nearest_stream_m: +r.handPlot.toFixed(1), ground_elevation_m: Math.round(r.elev), low_spot_depth_m: +r.depPlot.toFixed(2), distance_to_stream_m: isFinite(r.dStream) ? Math.round(r.dStream) : null,
    community_reports_within_400m: r.nearRep.map((x) => ({ depth: x.depth_level, year: x.year })), soil: $('#soil').selectedOptions[0].text, drains: $('#drains').selectedOptions[0].text,
    reasons: r.why, suggested_floor_height_m: designAdvice(r, $('#btype').value).floor,
  };
}
function md(t) {
  const e = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const out = []; let inList = false;
  for (const line of e.split('\n')) {
    const l = line.trim();
    if (/^[-*•]\s+/.test(l)) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + l.replace(/^[-*•]\s+/, '') + '</li>'); continue; }
    if (inList) { out.push('</ul>'); inList = false; }
    if (/^#{1,4}\s/.test(l)) out.push('<h3>' + l.replace(/^#+\s/, '') + '</h3>'); else if (l) out.push('<p>' + l + '</p>');
  }
  if (inList) out.push('</ul>');
  return out.join('');
}
async function askAI() {
  const r = S.result; if (!r) return;
  const q = $('#aiQ').value.trim() || 'Give me your full assessment of this plot and design advice for what I plan to build.';
  $('#aiBtn').disabled = true; $('#aiOut').innerHTML = '<span class="helper">The AI engineer is reading the model results…</span>';
  try {
    const res = await fetch(SB_URL + '/functions/v1/floodcheck-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ site: siteSummary(r), question: q, lang: S.lang, history: S.aiHist, plot: plotKey() }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || 'AI not available');
    S.aiHist.push({ role: 'user', content: q }, { role: 'assistant', content: j.answer });
    $('#aiOut').innerHTML = md(j.answer); $('#aiQ').value = '';
  } catch (e) {
    $('#aiOut').innerHTML = `<div class="note warn" style="margin:0">${esc(e.message)}. The built-in design advice above still applies.</div>`;
  } finally { $('#aiBtn').disabled = false; }
}



/* ================= validation: model vs what really happened ================= */
const OBS = { none: 0, ankle: 0.15, knee: 0.5, waist: 1.0, 'above head': 1.8 };
function modelAt(lon, lat) { // deepest water the model gave at a point (strongest storm run)
  const M = S.model, d = S.peakH; if (!M || !d) return null;
  const [i, j] = cellOf(M.D, lon, lat); if (i < 0 || j < 0 || i >= M.D.N || j >= M.D.N) return null;
  let m = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const c = (j + dj) * M.D.N + i + di; if (c >= 0 && c < d.length) m = Math.max(m, d[c]); } return m;
}
const cls = (d) => d < 0.05 ? 'none' : d < 0.3 ? 'ankle' : d < 0.75 ? 'knee' : d < 1.4 ? 'waist' : 'above head';
const ORD = ['none', 'ankle', 'knee', 'waist', 'above head'];

/* ================= Sentinel-1 radar flood map (Microsoft Planetary Computer, free, no key) ================= */
const PC = 'https://planetarycomputer.microsoft.com/api';
async function s1Search(bbox, from, to) {
  const r = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-1-rtc'], bbox, datetime: `${from}T00:00:00Z/${to}T23:59:59Z`, limit: 100 }) });
  if (!r.ok) throw new Error('Satellite archive not reachable right now.');
  return (await r.json()).features || [];
}
const dayStr = (d) => d.toISOString().slice(0, 10), addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return dayStr(d); };
// draw one radar pass (all its frames) onto a RES×RES canvas over the model area; value = VV backscatter, 0..0.25 linear
async function s1Raster(D, items) {
  const z = 15, n = 2 ** z, W = 2 * Math.PI * R;
  const gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const X0 = gx(D.west), X1 = gx(D.east), Y0 = gy(D.north), Y1 = gy(D.south), sx = RES / (X1 - X0), sy = RES / (Y1 - Y0);
  const cv = document.createElement('canvas'); cv.width = cv.height = RES; const g = cv.getContext('2d', { willReadFrequently: true });
  const jobs = [];
  for (const it of items) for (let x = Math.floor(X0 / 256); x <= Math.floor(X1 / 256); x++) for (let y = Math.floor(Y0 / 256); y <= Math.floor(Y1 / 256); y++)
    jobs.push(fetch(`${PC}/data/v1/collections/sentinel-1-rtc/items/${it.id}/tiles/WebMercatorQuad/${z}/${x}/${y}@1x.png?assets=vv&rescale=0,0.25&nodata=0`)
      .then((r) => r.ok ? r.blob() : null).then((b) => b && createImageBitmap(b)).then((bm) => { if (!bm) return; const t = document.createElement('canvas'); t.width = t.height = 256; const tg = t.getContext('2d'); tg.drawImage(bm, 0, 0);
        const d = tg.getImageData(0, 0, 256, 256); for (let q = 0; q < d.data.length; q += 4) if (d.data[q] === 0) d.data[q + 3] = 0; tg.putImageData(d, 0, 0); // keep only real pixels so frames mosaic
        g.drawImage(t, (x * 256 - X0) * sx, (y * 256 - Y0) * sy, 256 * sx + 1, 256 * sy + 1); }).catch(() => {}));
  await Promise.all(jobs);
  const px = g.getImageData(0, 0, RES, RES).data, v = new Float32Array(RES * RES).fill(NaN);
  for (let q = 0; q < RES * RES; q++) if (px[q * 4 + 3] > 128) v[q] = px[q * 4] / 255 * 0.25;
  // 5×5 mean to calm radar speckle
  const out = new Float32Array(RES * RES).fill(NaN);
  for (let y = 2; y < RES - 2; y++) for (let x = 2; x < RES - 2; x++) { let s = 0, k = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = v[(y + j) * RES + x + i]; if (w === w) { s += w; k++; } } if (k > 12) out[y * RES + x] = s / k; }
  return out;
}
const byPass = (items) => { const m = new Map(); for (const f of items) { const k = f.properties.datetime.slice(0, 10) + f.properties['sat:orbit_state'] + f.properties['sat:relative_orbit']; if (!m.has(k)) m.set(k, []); m.get(k).push(f); } return [...m.values()]; };
async function s1Flood(D, date, say) {
  if (!D) throw new Error('Run the flood check first.');
  const bb = [D.bbox.w, D.bbox.s, D.bbox.e, D.bbox.n];
  say?.('Finding satellite passes…');
  const ev = byPass(await s1Search(bb, addDays(date, -2), addDays(date, 10))).sort((a, b) => Math.abs(new Date(a[0].properties.datetime) - new Date(date)) - Math.abs(new Date(b[0].properties.datetime) - new Date(date)));
  if (!ev.length) throw new Error('No Sentinel-1 pass over this place within 10 days after that date. Try another date (passes are every 6–12 days, from 2015).');
  const pass = ev[0], p0 = pass[0].properties, orbit = p0['sat:relative_orbit'];
  // dry reference: the same orbit in the dry season (July–September) of the same or previous year
  const y = +date.slice(0, 4), m = +date.slice(5, 7), ry = m >= 10 ? y : y - 1;
  let dry = byPass((await s1Search(bb, `${ry}-07-01`, `${ry}-09-30`)).filter((f) => f.properties['sat:relative_orbit'] === orbit)).slice(0, 3);
  if (!dry.length) throw new Error('No dry-season radar picture for comparison here.');
  say?.(`Reading radar of ${p0.datetime.slice(0, 10)}…`);
  const [E, ...Dr] = await Promise.all([s1Raster(D, pass), ...dry.map((p) => s1Raster(D, p))]);
  const P = RES * RES, flood = new Uint8Array(P), ratio = new Float32Array(P).fill(NaN); // 1 = new flood water, 2 = water all year (river, pond, sea)
  let seen = 0, nf = 0;
  for (let q = 0; q < P; q++) {
    const e = E[q]; if (e !== e) continue; seen++;
    const ds = Dr.map((a) => a[q]).filter((w) => w === w).sort((a, b) => a - b); if (!ds.length) continue; const d0 = ds[ds.length >> 1]; ratio[q] = e / Math.max(d0, 1e-4);
    if (e < 0.022 && d0 < 0.022) flood[q] = 2;
    else if (e < 0.03 && e < 0.5 * d0) { flood[q] = 1; nf++; } // dark now, clearly darker than in the dry season
  }
  if (!seen) throw new Error('The satellite pass does not cover this place.');
  // draw: new flood in strong cyan, permanent water in navy
  const cv = document.createElement('canvas'); cv.width = cv.height = RES; const g = cv.getContext('2d'), img = g.createImageData(RES, RES);
  for (let q = 0; q < P; q++) if (flood[q]) { const c = flood[q] === 1 ? [0, 229, 255, 200] : [20, 40, 120, 150]; img.data.set(c, q * 4); }
  g.putImageData(img, 0, 0);
  const url = cv.toDataURL('image/png');
  if (map.getSource('s1')) { map.getSource('s1').updateImage({ url, coordinates: D.coords }); map.setLayoutProperty('s1', 'visibility', 'visible'); }
  else { map.addSource('s1', { type: 'image', url, coordinates: D.coords }); map.addLayer({ id: 's1', type: 'raster', source: 's1', paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0 } }); }
  // compare with the model: cells of the model grid
  const N = D.N, k = RES / N, M = S.mit?.before.maxh || S.maxh;
  let hit = 0, miss = 0, fa = 0, plotSat = 0, plotN = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i; if (S.model.sea[c] || (S.mit?.solid && S.mit.solid[c])) continue;
    let f = 0, w = 0, t = 0; for (let yy = Math.floor(j * k); yy < Math.floor((j + 1) * k); yy++) for (let xx = Math.floor(i * k); xx < Math.floor((i + 1) * k); xx++) { const q = yy * RES + xx; if (E[q] !== E[q]) continue; t++; if (flood[q] === 1) f++; if (flood[q] === 2) w++; }
    if (!t || w > t / 2) continue;
    const sat = f > t * 0.4, mod = M && M[c] > 0.1;
    if (sat && mod) hit++; else if (sat) miss++; else if (mod) fa++;
    if (S.mit?.plotMask[c]) { plotN++; if (sat) plotSat++; }
  }
  const csi = hit + miss + fa ? hit / (hit + miss + fa) : null, pod = hit + miss ? hit / (hit + miss) : null;
  const ha = nf * (D.cell * N / RES) ** 2 / 10000;
  const days = Math.round((new Date(p0.datetime) - new Date(date)) / 864e5);
  const html = `<div class="note ${nf ? 'warn' : 'ok'}">Satellite pass: <b>${p0.datetime.slice(0, 10)}</b> (${days === 0 ? 'same day' : days > 0 ? days + ' day' + (days > 1 ? 's' : '') + ' after' : -days + ' day' + (days < -1 ? 's' : '') + ' before'} the date you chose), compared with ${dry.length} dry-season pass${dry.length > 1 ? 'es' : ''}.
    ${nf ? `Radar saw about <b>${fmt(ha, 1)} ha</b> of new standing water in the area (bright blue).` : 'Radar saw no new standing water in the area on that pass.'}
    ${plotN ? (plotSat ? ' <b>Water was seen on your plot.</b>' : ' No water was seen on your plot on that pass.') : ''}</div>
    ${hit + miss > 5 ? `<p>Model vs satellite: of the places the satellite saw under water, the model floods <b>${Math.round(pod * 100)}%</b>.${fa > 3 * (hit + miss) ? ' The model floods a much bigger area than the radar saw — normal when the pass came days after the rain and the water had already drained.' : ''}</p>` : ''}
    <p class="helper">Limits: the satellite passes about every 12 days at 6:47 pm, so it may miss the peak — water often drains before. Radar cannot see water between tall buildings or under trees. Use it as a check, not the final word.</p>`;
  S.s1 = { date, html, mask: flood, ratio, E, D, pass: p0.datetime.slice(0, 10), passTime: p0.datetime, ha, pod, hit, miss, fa, plotSat, plotN, days };
}
function validateHTML(r) {
  const reps = (S.reports || []).map((x) => ({ ...x, m: modelAt(x.lon, x.lat) })).filter((x) => x.m != null);
  const agree = reps.filter((x) => Math.abs(ORD.indexOf(cls(x.m)) - ORD.indexOf(x.depth_level)) <= 1).length;
  return `<div class="noprint" style="margin-top:24px">
    <div class="eyebrow">Check it yourself</div>
    <h3 class="h3" style="font-size:20px">Model vs <b>real life</b></h3>
    ${S.pastReplay ? `<div class="note">You replayed a <b>real storm</b>. Ask people what happened that day and compare below.</div>` : `<p class="helper">Tip: choose “Replay a real past storm” in step 2 and enter a date you remember flooding (e.g. Dec 2011, Apr 2018, Apr 2024) to test the model against a real event. The wettest day on record here was ${r.clim?.maxDay ? esc(r.clim.maxDay.d) : '—'}.</p>`}
    ${reps.length ? `<p>Neighbours’ reports in this area: <b>${agree} of ${reps.length}</b> agree with the model (within one level).</p>` : '<p class="helper">No neighbour reports in this area yet.</p>'}
    <ol class="reasons">
      <li>Ask 3 neighbours: how high did water reach in the worst flood, and when?</li>
      <li>Look for water marks or mud lines on walls, fences and trees.</li>
      <li>Is the plot lower than the road or neighbours? Water runs to the lowest point.</li>
      <li>Visit right after heavy rain if you can.</li></ol>
    <div class="grid2" style="margin-top:8px">
      <div class="field"><label class="lbl" for="obsD">Worst water people saw on this plot</label><select class="inp" id="obsD"><option value="">Choose…</option><option value="none">Never floods</option><option value="ankle">Ankle (~10 cm)</option><option value="knee">Knee (~50 cm)</option><option value="waist">Waist (~1 m)</option><option value="above head">Above head</option></select></div>
      <div class="field"><label class="lbl" for="obsY">Year</label><input class="inp" id="obsY" type="number" min="1950" max="2100" placeholder="e.g. 2018"></div>
    </div>
    <div id="obsOut"></div>
    <div style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px">
      <div class="eyebrow">Seen from space</div>
      <h4 class="h3" style="font-size:18px">Real flood on <b>Sentinel-1 radar</b></h4>
      <p class="helper">Radar sees through clouds. Pick the day of a flood you remember; the tool finds the nearest satellite pass and compares it with a dry-season picture.</p>
      <div class="grid2">
        <div class="field"><label class="lbl" for="s1Date">Flood date</label><input class="inp" id="s1Date" type="date" min="2015-01-01" value="${S.s1?.date || '2024-04-25'}"></div>
        <div class="field"><label class="lbl" for="s1Pick">Known floods</label><select class="inp" id="s1Pick"><option value="">Choose…</option><option value="2024-05-04">May 2024 (cyclone Hidaya)</option><option value="2024-04-25">April 2024 rains</option><option value="2023-11-26">Nov 2023 (El Niño)</option><option value="2020-01-26">Jan 2020</option><option value="2019-10-20">Oct 2019</option><option value="2018-05-13">May 2018</option></select></div>
      </div>
      <div class="row" style="margin-top:8px"><button class="btn primary sm" id="cmpGo">Compare side by side</button><button class="btn tertiary sm" id="s1Go">Show the satellite flood</button><button class="btn ghost sm" id="s1Hide" ${S.s1 ? '' : 'hidden'}>Hide</button></div>
      <div id="s1Out">${S.s1?.html || ''}</div>
    </div>
    <div class="row" style="margin-top:8px"><button class="btn ghost sm" id="kmlBtn">Export KMZ (Google Earth)</button><button class="btn ghost sm" id="kmlBtn2">Export KML</button></div>
  </div>`;
}
function wireValidate(r) {
  $('#cmpGo') && ($('#cmpGo').onclick = () => compareEvent({ date: $('#s1Date').value, here: true }));
  $('#s1Pick') && ($('#s1Pick').onchange = () => { if ($('#s1Pick').value) $('#s1Date').value = $('#s1Pick').value; });
  $('#s1Hide') && ($('#s1Hide').onclick = () => { map.getLayer('s1') && map.setLayoutProperty('s1', 'visibility', 'none'); });
  $('#s1Go') && ($('#s1Go').onclick = async () => {
    const b = $('#s1Go'); b.disabled = true; b.textContent = 'Reading radar…';
    try { await s1Flood(S.model.D, $('#s1Date').value, (t) => b.textContent = t); $('#s1Out').innerHTML = S.s1.html; $('#s1Hide').hidden = false; }
    catch (e) { $('#s1Out').innerHTML = `<div class="note warn">${esc(e.message)}</div>`; }
    b.disabled = false; b.textContent = 'Show the satellite flood';
  });
  $('#kmlBtn') && ($('#kmlBtn').onclick = () => exportKML(true));
  $('#kmlBtn2') && ($('#kmlBtn2').onclick = () => exportKML(false));
  const o = $('#obsD'); if (!o) return;
  o.onchange = () => {
    const v = o.value; if (!v) return;
    const m = modelAt(S.site[0], S.site[1]) ?? r.mainStats.p90, mc = cls(m), diff = ORD.indexOf(v) - ORD.indexOf(mc);
    const msg = diff === 0 || Math.abs(diff) === 1 && v !== 'none' && mc !== 'none' ? `<div class="note ok"><b>The model agrees</b> with what people saw (model: ${fmt(m, 2)} m, ${body(m)}).</div>`
      : diff > 0 ? `<div class="note err"><b>Real floods were deeper than this storm in the model</b> (model ${fmt(m, 2)} m). Trust what people saw: treat this plot as one level riskier and raise the floor by at least ${fmt(OBS[v] - m + 0.3, 1)} m more. Blocked drains or a bigger past storm can explain the gap — try “Replay a real past storm”.</div>`
      : `<div class="note warn"><b>The model shows more water than people remember</b> (model ${fmt(m, 2)} m). The tested storm may be bigger than any they saw, or the elevation data is a little low here. Keep the advice for safety; it costs little extra.</div>`;
    $('#obsOut').innerHTML = msg + `<div class="row" style="margin-top:8px"><button class="btn tertiary sm" id="obsSend">Add this to the community map</button></div>`;
    S.obs = { v, m };
    $('#obsSend').onclick = async () => {
      const { error } = await sb.from('floodcheck_reports').insert({ lat: +S.site[1].toFixed(5), lon: +S.site[0].toFixed(5), depth_level: v, year: +$('#obsY').value || null, note: 'Quick check in FloodCheck' });
      $('#obsSend').textContent = error ? 'Could not send' : 'Thank you — added'; $('#obsSend').disabled = true; loadCommunity();
    };
  };
}

/* ================= KML / KMZ export ================= */
function exportKML(kmz) {
  const M = S.model, r = S.result; if (!M) return;
  const N = M.D.N, d = S.peakH || new Float32Array(N * N), cellLL = (i, j) => toLL(M.D.west + i * M.D.cell, M.D.north - j * M.D.cell);
  const classes = [['shallow', 0.15, 0.5, '80f0b45a'], ['knee', 0.5, 1.0, 'a0e0782a'], ['deep', 1.0, 99, 'c0c84614']];
  let pm = '';
  for (const [name, lo, hi] of classes) {
    const polys = [];
    for (let j = 0; j < N; j++) { let i = 0; while (i < N) { const c = j * N + i; if (!M.sea[c] && d[c] >= lo && d[c] < hi) { let k = i; while (k + 1 < N && !M.sea[j * N + k + 1] && d[j * N + k + 1] >= lo && d[j * N + k + 1] < hi) k++; const a = cellLL(i, j), b = cellLL(k + 1, j + 1); polys.push(`<Polygon><outerBoundaryIs><LinearRing><coordinates>${a[0]},${a[1]} ${b[0]},${a[1]} ${b[0]},${b[1]} ${a[0]},${b[1]} ${a[0]},${a[1]}</coordinates></LinearRing></outerBoundaryIs></Polygon>`); i = k + 1; } else i++; } }
    if (polys.length) pm += `<Placemark><name>Water ${lo}–${hi > 50 ? '+' : hi} m</name><styleUrl>#${name}</styleUrl><MultiGeometry>${polys.join('')}</MultiGeometry></Placemark>`;
  }
  const plot = S.plot ? `<Placemark><name>Plot</name><styleUrl>#plot</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${S.plot.coordinates[0].map((p) => p.join(',')).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`
    : `<Placemark><name>Plot</name><Point><coordinates>${S.site[0]},${S.site[1]}</coordinates></Point></Placemark>`;
  const desc = r ? `${LV[r.level][1]} (${r.score}/100). ${r.mainLabel}: ${fmt(r.mainStats.p90, 2)} m on the plot.` : '';
  const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>FloodCheck TZ ${esc(S.siteName || '')}</name><description>${esc(desc)} Screening estimate only.</description>
<Style id="shallow"><PolyStyle><color>${classes[0][3]}</color><outline>0</outline></PolyStyle></Style><Style id="knee"><PolyStyle><color>${classes[1][3]}</color><outline>0</outline></PolyStyle></Style><Style id="deep"><PolyStyle><color>${classes[2][3]}</color><outline>0</outline></PolyStyle></Style>
<Style id="plot"><LineStyle><color>ff41c78b</color><width>3</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style>
<Folder><name>Flood water (worst in run)</name>${pm}</Folder>${plot}</Document></kml>`;
  const name = `floodcheck-${plotKey().replace(',', '_')}`;
  const save = (blob, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + ext; a.click(); };
  if (!kmz) return save(new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' }), '.kml');
  const z = new JSZip(); z.file('doc.kml', kml); z.generateAsync({ type: 'blob', mimeType: 'application/vnd.google-earth.kmz' }).then((b) => save(b, '.kmz'));
}

/* ================= sample report ================= */
const SAMPLE = {"score":77,"level":"very high","why":["Water over ankle height reaches the plot in a 1-in-50-year storm.","The land is only 0.0 m above the nearest stream or drain line — it sits in the flood plain.","There is a low spot on or next to the plot where water can stand (2.5 m deep hollow).","A stream, drain or water line is about 12 m away."],"designDepth":0.59,"mainStats":{"p90":0.59,"hours":6.3,"wetShare":1},"scan":[{"T":2,"p90":0,"hours":0,"P24":85},{"T":10,"p90":0.01,"hours":0,"P24":140},{"T":25,"p90":0.07,"hours":0,"P24":170},{"T":50,"p90":0.26,"hours":6.6,"P24":195},{"T":100,"p90":0.59,"hours":6.3,"P24":220}],"freqT":50,"handPlot":0,"depPlot":2.53,"dStream":12,"elev":2,"nearRep":[],"clim":{"source":"ERA5 1991–2025 (Open-Meteo), Gumbel fit ×1.3, not below coastal Tanzania design values","maxDay":{"v":101.6,"d":"2008-11-05"},"monthly":[62,59,151,224,126,35,20,23,24,57,93,97]},"mainInflow":[{"peak":130,"A":22.2},{"peak":12,"A":0.5}],"mainLabel":"1-in-100-year storm","mainTotal":139,"mainT":100,"durH":6,"simHours":9,"mainRain":[1.49,1.57,1.65,1.75,1.86,1.99,2.15,2.35,2.59,2.92,3.36,4.02,5.15,7.68,42.67,10.97,6.11,4.5,3.65,3.12,2.74,2.46,2.25,2.07,1.92,1.8,1.7,1.61,1.53,1.46,1.43,1.4,1.37,1.34,1.31,1.29],"osmCount":3788,"D":{"N":128,"dx":11.7},"secs":114,"name":"Example: Jangwani valley, Dar es Salaam","retain":{"kind":"stays","hours":3},"upCount":2};
SAMPLE.plotSeries = Array.from({ length: 109 }, (_, k) => ({ t: k * 300, d: k < 29 ? 0 : k < 33 ? 0.02 * (k - 28) : Math.min(0.59, 0.18 + (k - 33) * 0.0095) }));
localStorage.removeItem('fc-unlocked'); localStorage.removeItem('fc-pay'); // the site is free now: no payments
const plotKey = () => S.site ? `${S.site[1].toFixed(3)},${S.site[0].toFixed(3)}` : '';
function openSample() { renderResults(SAMPLE, { sample: true, btype: 'house' }); openModal('sampleModal'); }

/* ================= 3D flood video ================= */
async function makeVideo() {
  if (!S.frames.length || !S.model) return alert('Run a flood check first.');
  if (!window.MediaRecorder) return alert('This browser cannot record video. Try Chrome on a computer or Android.');
  const btns = document.querySelectorAll('#vidBtn'); btns.forEach((b) => { b.disabled = true; b.textContent = 'Recording…'; });
  stopPlay(); const D = S.model.D, r = S.result;
  const comp = document.createElement('canvas'); comp.width = 1280; comp.height = 720; const g = comp.getContext('2d');
  const mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(comp.captureStream(30), { mimeType: mime, videoBitsPerSecond: 6e6 }), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  if (!is3D) set3D(true);
  const site = S.site; map.jumpTo({ center: site, zoom: 15.6 - Math.log2(D.dx * D.N / 1500), pitch: 62, bearing: -30 });
  await new Promise((res) => map.once('idle', res));
  let caption = '', running = true;
  const snap = () => { const mc = map.getCanvas(), sc = Math.max(1280 / mc.width, 720 / mc.height), w = mc.width * sc, h = mc.height * sc; g.drawImage(mc, (1280 - w) / 2, (720 - h) / 2, w, h);
    g.fillStyle = 'rgba(36,60,148,.92)'; g.fillRect(0, 0, 1280, 56); g.fillStyle = '#8BC741'; g.fillRect(0, 56, 1280, 4);
    g.fillStyle = '#fff'; g.font = '600 24px "IBM Plex Sans", sans-serif'; g.fillText('FloodCheck TZ', 24, 37);
    g.font = '400 20px "IBM Plex Sans", sans-serif'; g.fillText(caption, 230, 36); };
  map.on('render', snap); // copy each map frame (with the title bar) the moment it is drawn
  const draw = () => { if (!running) { map.off('render', snap); return; } map.triggerRepaint(); requestAnimationFrame(draw); };
  rec.start(); draw();
  const F = S.frames, n = F.length;
  for (let k = 0; k < n; k++) {
    currentF = F[k]; drawOverlay(); showTime(k);
    if (k % 6 === 0) styleBuildings(F[k].ever);
    caption = $('#tlabel').textContent;
    map.jumpTo({ bearing: -30 + 70 * k / n, pitch: 62 - 10 * Math.sin(Math.PI * k / n) });
    await new Promise((res) => setTimeout(res, 140));
  }
  caption = r ? `${(S.lang === 'sw' ? LV[r.level][2] : LV[r.level][1])} · ${r.mainLabel}` : '';
  await new Promise((res) => setTimeout(res, 2000));
  running = false; rec.stop(); await new Promise((res) => rec.onstop = res);
  const blob = new Blob(chunks, { type: mime.split(';')[0] }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `floodcheck-${plotKey().replace(',', '_')}.${mime.includes('mp4') ? 'mp4' : 'webm'}`; a.click();
  styleBuildings(); btns.forEach((b) => { b.disabled = false; b.textContent = 'Make 3D video'; });
}

/* ================= Supabase: community data ================= */
async function loadCommunity() {
  if (!sb) return;
  const [a, r] = await Promise.all([
    sb.from('floodcheck_assessments').select('lat,lon,risk_level,risk_score,max_depth_m,return_period').order('created_at', { ascending: false }).limit(1000),
    sb.from('floodcheck_reports').select('lat,lon,depth_level,year,note').order('created_at', { ascending: false }).limit(1000),
  ]);
  const f = [];
  (a.data || []).forEach((x) => f.push({ type: 'Feature', properties: { kind: 'assess', level: x.risk_level, score: x.risk_score, depth: fmt(x.max_depth_m, 2), rp: x.return_period }, geometry: { type: 'Point', coordinates: [x.lon, x.lat] } }));
  (r.data || []).forEach((x) => f.push({ type: 'Feature', properties: { kind: 'report', level: 'report', depth: x.depth_level, year: x.year, note: x.note }, geometry: { type: 'Point', coordinates: [x.lon, x.lat] } }));
  map.getSource('community')?.setData({ type: 'FeatureCollection', features: f });
}
async function loadReportsNear(D) {
  if (!sb) return [];
  const { data } = await sb.from('floodcheck_reports').select('lat,lon,depth_level,year').gte('lat', D.bbox.s).lte('lat', D.bbox.n).gte('lon', D.bbox.w).lte('lon', D.bbox.e).limit(300);
  return data || [];
}
/* anonymous visit counter: a random id per browser, one visit per session; no names, phones or IP addresses */
let VID = null;
try { VID = localStorage.getItem('fc-vid'); } catch (_) {}
(function countVisit() {
  if (!sb || location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hash === '#admin') return;
  let first = false;
  try { if (!VID || !/^[0-9a-f-]{36}$/.test(VID)) { VID = crypto.randomUUID(); localStorage.setItem('fc-vid', VID); first = true; }
    if (sessionStorage.getItem('fc-vsent')) return; sessionStorage.setItem('fc-vsent', '1'); } catch (_) { return; }
  let ref = ''; try { const h = document.referrer ? new URL(document.referrer).hostname : ''; ref = h && h !== location.hostname ? h : ''; } catch (_) {}
  if (/Instagram/i.test(navigator.userAgent)) ref = 'instagram (app)'; else if (/FBAN|FBAV/i.test(navigator.userAgent)) ref = 'facebook (app)';
  const w = Math.min(screen.width, innerWidth), device = /Mobi|Android|iPhone/i.test(navigator.userAgent) || w < 600 ? 'phone' : w < 1000 ? 'tablet' : 'desktop';
  sb.from('floodcheck_visits').insert({ vid: VID, page: (location.hash || '#').slice(0, 40), lang: localStorage.getItem('fc-lang') === 'sw' ? 'sw' : 'en', device, ref_host: ref.slice(0, 80), first_visit: first }).then(() => {});
})();
async function saveAssessment(r) {
  if (!sb) return;
  await sb.from('floodcheck_assessments').insert({
    lat: +S.site[1].toFixed(5), lon: +S.site[0].toFixed(5), place: (r.name || '').slice(0, 200), risk_level: r.level, risk_score: r.score,
    return_period: r.mainT || null, rain_mm: Math.round(r.mainTotal), max_depth_m: +r.mainStats.p90.toFixed(2), site_elev_m: Math.round(r.elev), hand_m: +r.handPlot.toFixed(2),
    building_type: $('#btype').value, vid: VID || null, summary: { freqT: r.freqT, scan: r.scan.map((s) => [s.T, +s.p90.toFixed(2)]), hours: +r.mainStats.hours.toFixed(1) },
  });
  loadCommunity();
}
$('#reportBtn').onclick = () => {
  $('#repYear').value = new Date().getFullYear(); $('#repMsg').innerHTML = '';
  if (S.site) { S.repPt = S.site; $('#repWhere').textContent = `Place: your chosen plot (${S.site[1].toFixed(5)}, ${S.site[0].toFixed(5)}). Close and tap the map to choose another place.`; $('#repSend').disabled = false; openModal('repModal'); }
  else setMode('report');
};
$('#repSend').onclick = async () => {
  if (!S.repPt || !sb) return;
  $('#repSend').disabled = true;
  let photo_path = null, error = null;
  const file = $('#repPhoto').files[0];
  if (file) try {
    $('#repMsg').innerHTML = '<div class="note">Sending…</div>';
    // redraw the picture small: this also strips EXIF (GPS, phone model) from the file
    const bm = await createImageBitmap(file), sc = Math.min(1, 1280 / Math.max(bm.width, bm.height)), cv = document.createElement('canvas');
    cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc); cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
    let q = 0.82, blob; do { blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q)); q -= 0.12; } while (blob.size > 1400000 && q > 0.3);
    const path = `reports/${crypto.randomUUID()}.jpg`, up = await sb.storage.from('floodcheck-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (up.error) throw up.error; photo_path = path;
  } catch (e) { error = { message: 'Photo could not be sent: ' + (e.message || e) }; }
  if (!error) ({ error } = await sb.from('floodcheck_reports').insert({ lat: +S.repPt[1].toFixed(5), lon: +S.repPt[0].toFixed(5), depth_level: $('#repDepth').value, year: +$('#repYear').value || null, note: $('#repNote').value.slice(0, 500) || null, photo_path }));
  $('#repMsg').innerHTML = error ? `<div class="note err">${esc(error.message)}</div>` : '<div class="note ok">Thank you. Your report is on the map.</div>';
  if (!error) { $('#repNote').value = ''; $('#repPhoto').value = ''; loadCommunity(); setTimeout(() => closeModal('repModal'), 1200); } else $('#repSend').disabled = false;
};



/* ================= real flood vs model, side by side ================= */
const EVENTS = [
  { name: 'Jangwani, Msimbazi valley', when: '15 April 2018 — radar passed 1 h after the rain', ll: [39.2694, -6.8128], date: '2018-04-15' },
  { name: 'Jangwani, Msimbazi valley', when: '19 April 2024 — radar passed 1 h after the rain', ll: [39.2694, -6.8128], date: '2024-04-19' },
  { name: 'Jangwani, Msimbazi valley', when: 'May 2024 — cyclone Hidaya rains', ll: [39.2694, -6.8128], date: '2024-05-04' },
  { name: 'Jangwani, Msimbazi valley', when: 'April 2024 — long rains', ll: [39.2694, -6.8128], date: '2024-04-25' },
  { name: 'Kilosa town, Mkondoa river', when: '29 November 2019 — radar passed 1 h after the rain', ll: [36.990, -6.835], date: '2019-11-29' },
  { name: 'Kigogo, upper Msimbazi', when: 'April 2024 — long rains', ll: [39.2560, -6.8215], date: '2024-04-25' },
  { name: 'Jangwani, Msimbazi valley', when: 'November 2023 — El Niño rains', ll: [39.2694, -6.8128], date: '2023-11-26' },
];

/* event finder: heavy-rain days (≥60 mm in 2 days) when Sentinel-1 passed within 36 h, so the radar actually sees the flood */
// newest day the archives are complete for (ERA5 arrives about 5 days late)
const UPTO = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
async function findTimedEvents(lat, lon) {
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=2015-01-01&end_date=${UPTO}&daily=precipitation_sum&timezone=Africa/Dar_es_Salaam`);
  const j = await r.json(), t = j.daily.time, p = j.daily.precipitation_sum, heavy = [];
  for (let i = 1; i < t.length; i++) { const two = (p[i] || 0) + (p[i - 1] || 0); if (two >= 60) heavy.push([t[i], Math.round(two)]); }
  let body = { collections: ['sentinel-1-rtc'], bbox: [lon - 0.01, lat - 0.01, lon + 0.01, lat + 0.01], datetime: `2015-01-01T00:00:00Z/${UPTO}T23:59:59Z`, limit: 1000, fields: { include: ['properties.datetime'], exclude: ['assets', 'links', 'geometry'] } };
  const q = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const passes = ((await q.json()).features || []).map((f) => new Date(f.properties.datetime));
  const out = [];
  for (const [d, mm] of heavy) { const t0 = new Date(d + 'T18:00:00+03:00'); const b = passes.filter((x) => x >= t0 - 6 * 3600e3 && x - t0 < 36 * 3600e3).sort((a, c) => a - c)[0];
    if (b && !out.some((o) => Math.abs(new Date(o.date) - new Date(d)) < 3 * 864e5)) out.push({ date: d, mm, h: Math.max(0, Math.round((b - t0) / 3600e3)) }); }
  return out.sort((a, b) => a.h - b.h || b.mm - a.mm);
}
// any XYZ tile source drawn onto a square canvas over the model area
async function tileCanvas(D, url, z, size = 640, keepAlpha = false) {
  const n = 2 ** z, W = 2 * Math.PI * R, gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const X0 = gx(D.west), X1 = gx(D.east), Y0 = gy(D.north), Y1 = gy(D.south), sx = size / (X1 - X0), sy = size / (Y1 - Y0);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d');
  const jobs = [];
  for (let x = Math.floor(X0 / 256); x <= Math.floor(X1 / 256); x++) for (let y = Math.floor(Y0 / 256); y <= Math.floor(Y1 / 256); y++)
    jobs.push(fetch(url(z, x, y)).then((r) => r.ok ? r.blob() : null).then((b) => b && createImageBitmap(b)).then((bm) => bm && g.drawImage(bm, (x * 256 - X0) * sx, (y * 256 - Y0) * sy, 256 * sx + 1, 256 * sy + 1)).catch(() => {}));
  await Promise.all(jobs); return cv;
}
const ESRI = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
function cmpOutline(g, D, size) { // plot outline, so both pictures show the same place
  if (!S.plot && !S.site) return;
  const P = (p) => { const [x, y] = toM(p[0], p[1]); return [(x - D.west) / (D.east - D.west) * size, (D.north - y) / (D.north - D.south) * size]; };
  g.lineWidth = 3; g.strokeStyle = '#fff'; g.setLineDash([8, 5]);
  if (S.plot) { g.beginPath(); S.plot.coordinates[0].forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); }
  else { const [x, y] = P(S.site); g.beginPath(); g.arc(x, y, 10, 0, 7); g.stroke(); }
  g.setLineDash([]);
}
async function s2Best(D, date) {
  const r = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-2-l2a'], bbox: [D.bbox.w, D.bbox.s, D.bbox.e, D.bbox.n], datetime: `${addDays(date, -1)}T00:00:00Z/${addDays(date, 16)}T23:59:59Z`, limit: 50 }) });
  const fs = r.ok ? (await r.json()).features || [] : [];
  const t0 = new Date(date);
  fs.sort((a, b) => (a.properties['eo:cloud_cover'] + 3 * (new Date(a.properties.datetime) - t0) / 864e5) - (b.properties['eo:cloud_cover'] + 3 * (new Date(b.properties.datetime) - t0) / 864e5));
  return fs.find((f) => f.properties['eo:cloud_cover'] < 70) || null;
}

/* auto-tune: the model learns from real floods at this place. It replays satellite-caught storms with
   different rain strengths, scores each against the radar, and keeps the setting that fits best (saved per area). */
const calKey = (ll) => ll ? `fcCal:${(Math.round(ll[0] * 20) / 20).toFixed(2)},${(Math.round(ll[1] * 20) / 20).toFixed(2)}` : null;
function calibFor(ll) { try { return JSON.parse(localStorage.getItem(calKey(ll)) || 'null'); } catch (e) { return null; } }
async function autoTune(evs, say) {
  const tries = [1, 1.6, 2.2], res = [];
  for (const ev of evs) for (const m of tries) {
    say(`<b>Learning from real floods…</b> storm of ${ev.date}, rain strength ×${m} (${res.length + 1} of ${evs.length * tries.length}). Each replay takes 1–2 minutes.`);
    S.cfg = { rainMult: m }; S.result = null; await compareEvent({ ...ev, here: true, quiet: true });
    if (S.lastCmp?.csi != null) res.push({ date: ev.date, m, csi: S.lastCmp.csi, match: S.lastCmp.match });
  }
  S.cfg = {};
  const by = tries.map((m) => { const r = res.filter((x) => x.m === m); return { m, n: r.length, csi: r.length ? r.reduce((a, b) => a + b.csi, 0) / r.length : -1, match: r.length ? r.reduce((a, b) => a + b.match, 0) / r.length : 0 }; });
  const best = by.reduce((a, b) => b.csi > a.csi ? b : a);
  if (best.n) localStorage.setItem(calKey(S.site), JSON.stringify({ rainMult: best.m, csi: Math.round(best.csi), match: Math.round(best.match), events: evs.map((e) => e.date), at: new Date().toISOString().slice(0, 10) }));
  return { by, best, res };
}
async function compareEvent(ev) {
  const body = $('#cmpBody'); openModal('cmpModal');
  if (!ev) { // gallery
    body.innerHTML = `<p class="lead">Pick a real flood. FloodCheck replays that day’s rain on the model (about 30 seconds), then puts it next to what satellites saw.</p>
      <div class="evs">${EVENTS.map((e, i) => { const z = 16, n = 2 ** z, x = Math.floor((e.ll[0] + 180) / 360 * n), la = e.ll[1] * Math.PI / 180, y = Math.floor((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n);
        return `<button class="evc" data-ev="${i}"><img alt="" loading="lazy" src="${ESRI(z, x, y)}"><span class="tg">${esc(e.date.slice(0, 7))}</span><b>${esc(e.name)}</b><span>${esc(e.when)}</span></button>`; }).join('')}</div>
      ${S.site ? `<h4 class="h3" style="font-size:18px;margin:20px 0 8px">Best-timed floods <b>at your place</b></h4><div id="evMine" class="helper">Searching 10 years of rain and radar passes…</div>` : '<p class="fine">Want your own place? Choose your land first, and FloodCheck will find the past storms here that a satellite caught.</p>'}`;
    body.querySelectorAll('[data-ev]').forEach((b) => b.onclick = () => compareEvent(EVENTS[+b.dataset.ev]));
    if (S.site) findTimedEvents(S.site[1], S.site[0]).then((list) => {
      const el = $('#evMine'); if (!el) return;
      if (!list.length) { el.textContent = 'No heavy storm here was caught by the radar within a day and a half. Use the events above.'; return; }
      const cal = calibFor(S.site);
      el.className = ''; el.innerHTML = `<div class="chips">${list.slice(0, 8).map((e, i) => `<button class="chip" data-mine="${i}"><b>${e.date}</b><span>${e.mm} mm · radar ${e.h} h after</span></button>`).join('')}</div>
        <div class="note ${cal ? 'ok' : ''}" style="margin-top:12px">${cal ? `<b>Tuned to this area</b> on ${esc(cal.at)}: rain strength ×${cal.rainMult}, fit ${cal.csi}% with the radar (${cal.match}% of flooded places caught). Every check here now uses it.` : '<b>Tune the model to this place.</b> FloodCheck replays the best-timed floods above with different rain strengths, scores each against the radar, and keeps what fits best. Takes about 10 minutes.'}</div>
        <div class="row"><button class="btn sm" id="tuneGo">${cal ? 'Tune again' : 'Tune to this place'}</button></div>`;
      $('#tuneGo').onclick = async () => { const evs = list.slice(0, 2); const out = await autoTune(evs, (t) => { $('#cmpBody').innerHTML = `<div class="say"><div class="av"><svg viewBox="0 0 32 32"><path d="M16 3C12 9.5 7 14 7 20a9 9 0 0 0 18 0c0-6-5-10.5-9-17z"/></svg></div><div class="bub">${t}</div></div>`; });
        $('#cmpBody').innerHTML = `<p class="lead">Tuning done.</p><table class="tbl"><tr><th>Rain strength</th><th>Fit with radar</th><th>Flooded places caught</th></tr>${out.by.map((b) => `<tr${b === out.best ? ' style="font-weight:600"' : ''}><td>×${b.m}</td><td>${b.n ? Math.round(b.csi) + '%' : '–'}</td><td>${b.n ? Math.round(b.match) + '%' : '–'}</td></tr>`).join('')}</table><p class="helper">Kept ×${out.best.m}. Run “Check my land” again to use it.</p>`; S.result = null; };
      el.querySelectorAll('[data-mine]').forEach((b) => b.onclick = () => { const e = list[+b.dataset.mine]; compareEvent({ date: e.date, here: true }); });
    }).catch(() => { const el = $('#evMine'); if (el) el.textContent = 'Could not search the archives right now.'; });
    return;
  }
  const say = (t) => body.innerHTML = `<div class="say"><div class="av"><svg viewBox="0 0 32 32"><path d="M16 3C12 9.5 7 14 7 20a9 9 0 0 0 18 0c0-6-5-10.5-9-17z"/></svg></div><div class="bub">${t}</div></div>`;
  try {
    if (!ev.here) { closeModal('cmpModal'); map.jumpTo({ center: ev.ll, zoom: 15 }); setSite(ev.ll, null, ev.name); }
    // the model must replay the real rain of that day
    if (!(S.pastReplay && S.result && $('#pastDate').value === ev.date)) {
      $('#storm').value = 'past'; $('#storm').dispatchEvent(new Event('change')); $('#pastDate').value = ev.date;
      closeModal('cmpModal'); await runAssessment(); openModal('cmpModal');
    }
    const D = S.model.D;
    say('<b>Fetching the satellite pictures…</b> radar (Sentinel-1) and photo (Sentinel-2) for that date.');
    const [s1ok, s2] = await Promise.all([s1Flood(D, ev.date).then(() => true).catch((e) => e.message), s2Best(D, ev.date)]);
    const size = 640, zz = D.dx * D.N > 2600 ? 14 : 15;
    const [base, photo] = await Promise.all([tileCanvas(D, ESRI, zz + 1, size),
      s2 ? tileCanvas(D, (z, x, y) => `${PC}/data/v1/collections/sentinel-2-l2a/items/${s2.id}/tiles/WebMercatorQuad/${z}/${x}/${y}@1x.png?assets=visual&asset_bidx=visual|1,2,3&nodata=0`, zz, size) : null]);
    // left: what really happened = satellite photo (or base map) + radar water
    const real = document.createElement('canvas'); real.width = real.height = size; const gr = real.getContext('2d');
    gr.drawImage(photo || base, 0, 0);
    if (s1ok === true && S.s1.mask) { const m = S.s1.mask, k = RES / size, img = gr.getImageData(0, 0, size, size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = m[Math.floor(y * k) * RES + Math.floor(x * k)]; if (v === 1) { const q = (y * size + x) * 4; img.data[q] = img.data[q] * 0.3; img.data[q + 1] = img.data[q + 1] * 0.3 + 160; img.data[q + 2] = img.data[q + 2] * 0.3 + 178; } }
      gr.putImageData(img, 0, 0); }
    cmpOutline(gr, D, size);
    // right: the model, peak water of the replayed storm on today's satellite map
    const mod = document.createElement('canvas'); mod.width = mod.height = size; const gm = mod.getContext('2d'); gm.drawImage(base, 0, 0);
    // the model at the moment the radar passed (or the water still standing at the end of the run, if the pass came later)
    const fr = S.mit.before.frames, t0 = S.result.rainStart ? new Date(S.result.rainStart + ':00+03:00') : null;
    const tPass = s1ok === true && t0 ? (new Date(S.s1.passTime) - t0) / 1000 : null;
    const fAt = tPass == null ? fr.at(-1) : fr.reduce((a, f) => Math.abs(f.t - tPass) < Math.abs(a.t - tPass) ? f : a, fr[0]);
    const late = tPass != null && tPass > fr.at(-1).t + 1800;
    const N = D.N, M = S.maxh, H = fAt.h, ov = gm.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = Math.floor(y / size * N) * N + Math.floor(x / size * N); if (S.model.sea[c]) continue; const d = M[c], hn = H[c];
      if (d > 0.1) { const q = (y * size + x) * 4, deep = hn > 0.1, a = deep ? Math.min(0.9, 0.55 + hn * 0.4) : 0.35, col = deep ? [0, 160, 178] : [150, 220, 230];
        ov.data[q] = ov.data[q] * (1 - a) + col[0] * a; ov.data[q + 1] = ov.data[q + 1] * (1 - a) + col[1] * a; ov.data[q + 2] = ov.data[q + 2] * (1 - a) + col[2] * a; } }
    gm.putImageData(ov, 0, 0); cmpOutline(gm, D, size);
    const s = S.s1 || {}, P = s2?.properties;
    // score: of the cells the radar saw wet, how many are wet in the model at pass time (or at its peak)
    let hit = 0, miss = 0, hitPk = 0, fa = 0;
    if (s1ok === true && s.mask) { const k = RES / N;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i; if (S.model.sea[c] || S.mit.solid[c]) continue;
        let f = 0, w = 0, t = 0; for (let yy = Math.floor(j * k); yy < Math.floor((j + 1) * k); yy++) for (let xx = Math.floor(i * k); xx < Math.floor((i + 1) * k); xx++) { const q = yy * RES + xx; if (s.E[q] !== s.E[q]) continue; t++; if (s.mask[q] === 1) f++; if (s.mask[q] === 2) w++; }
        if (!t || w > t / 2) continue; const sat = f > t * 0.4;
        if (sat) { if (H[c] > 0.05) hit++; else miss++; if (M[c] > 0.1) hitPk++; } else if (H[c] > 0.1) fa++; } }
    const match = s1ok !== true || hit + miss <= 19 ? null : Math.round(100 * hit / (hit + miss)), matchPk = hit + miss > 5 ? Math.round(100 * hitPk / (hit + miss)) : null;
    const csi = hit + miss > 19 ? Math.round(100 * hit / (hit + miss + fa * 0.25)) : null; // false alarms count a quarter: radar cannot see water between buildings or under trees
    S.lastCmp = { csi, match, matchPk, hit, miss, fa, satCells: hit + miss, rain: Math.round(S.result.mainTotal), wet: S.wetGround, pass: S.s1?.pass, s1ha: S.s1?.ha, dem: D.demSrc };
    const verdict = match == null ? (s1ok === true && !s.hit && !s.miss ? 'The radar saw almost no standing water on its pass, so there is too little to score. Most likely the water had drained by then.' : 'Not enough satellite data to score this event.')
      : (match >= 60 ? `<b>Good match.</b> ` : match >= 30 ? `<b>Partial match.</b> ` : `<b>Weak match.</b> `) + `When the radar passed, the model still has water on ${match}% of the places the satellite saw under water` + (matchPk != null ? `; at the storm’s peak it flooded ${matchPk}% of them.` : '.') + (match < 30 ? ' Trust local knowledge more here.' : '');
    body.innerHTML = `
      <div class="cmp">
        <figure><h4>What really happened</h4><img alt="Satellite view after the flood" src="${real.toDataURL('image/jpeg', 0.85)}">
          <figcaption>${P ? `Sentinel-2 photo, ${P.datetime.slice(0, 10)} (${Math.round(P['eo:cloud_cover'])}% cloud).` : 'No clear Sentinel-2 photo for these days: today’s satellite map shown.'} ${s1ok === true ? `Bright blue = water seen by Sentinel-1 radar on ${s.pass}.` : esc(String(s1ok))}</figcaption></figure>
        <figure><h4>What FloodCheck predicts</h4><img alt="Model flood for the same storm" src="${mod.toDataURL('image/jpeg', 0.85)}">
          <figcaption>The model replaying the real rain of ${esc(ev.date)} (${fmt(S.result.mainTotal, 0)} mm${S.wetGround ? ', on ground already soaked' : ''}). Deep blue = water still there ${late ? 'at the end of the run (the radar passed later)' : 'when the radar passed'}; light blue = flooded at the peak.</figcaption></figure>
      </div>
      <div class="note ${match == null ? '' : match >= 60 ? 'ok' : match >= 30 ? 'warn' : 'err'}" style="margin-top:16px">${verdict}</div>
      <p class="helper">Why they can differ: satellites pass only every few days (Sentinel-1 at about 6:47 pm, Sentinel-2 at about 10:30 am) and often after the water has gone; clouds hide the photo; radar cannot see water between buildings. The model shows the worst moment of the storm. The dashed white line marks the plot.</p>
      <div class="row"><button class="btn ghost sm" id="cmpMore">Other real floods</button></div>`;
    $('#cmpMore').onclick = () => compareEvent(null);
  } catch (e) { say('Could not compare: ' + esc(e.message)); }
}
$('#cmpOpen').onclick = () => compareEvent(null);
$('#pastDate').max = UPTO; $('#pastMonth').max = UPTO.slice(0, 7);
/* ================= guided flow ================= */
function goStep(n, force) {
  if (n === 4 && !force && !S.result && !$('#steps').children.length) return;
  document.querySelectorAll('#panel .step').forEach((el) => el.classList.toggle('on', +el.dataset.step === n));
  document.querySelectorAll('#stepper button').forEach((b) => { const k = +b.dataset.step; b.classList.toggle('on', k === n); b.classList.toggle('done', k < n); });
  document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.go === String(n)));
  S.step = n; $('#panel').scrollTop = 0;
  if (document.body.classList.contains('panel-hidden') && window.showPanel) showPanel();
}
document.querySelectorAll('#stepper button').forEach((b) => b.onclick = () => goStep(+b.dataset.step));
document.querySelectorAll('[data-back]').forEach((b) => b.onclick = () => goStep(+b.dataset.back));
$('#next1').onclick = () => goStep(2);
$('#next2').onclick = () => goStep(3);
// turn hidden selects into big tap cards; option text "Title|small line"
function chipify(sel) {
  const box = document.querySelector(`.chips[data-for="${sel.id}"]`); if (!box) return;
  for (const o of sel.options) { const [t, sub] = o.textContent.split('|'); o.dataset.t = t; o.dataset.sub = sub || ''; o.textContent = sub ? `${t} — ${sub}` : t; }
  const draw = () => { box.innerHTML = [...sel.options].map((o) => `<button type="button" class="chip${o.selected ? ' on' : ''}" data-v="${o.value}"><b>${o.dataset.t}</b>${o.dataset.sub ? `<span>${o.dataset.sub}</span>` : ''}</button>`).join('');
    box.querySelectorAll('.chip').forEach((c) => c.onclick = () => { sel.value = c.dataset.v; sel.dispatchEvent(new Event('change')); draw(); }); };
  sel.addEventListener('change', draw); draw();
}
['storm', 'dur', 'btype'].forEach((id) => chipify($('#' + id)));
function maji(html) { $('#resSay .bub').innerHTML = html; }
/* ================= modals, language, deep links ================= */
function openModal(id) { $('#' + id).classList.add('open'); }
function closeModal(id) { $('#' + id).classList.remove('open'); if (id === 'admModal' && location.hash === '#admin') history.replaceState(null, '', location.pathname); }
document.querySelectorAll('.modal').forEach((m) => { m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id); }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { document.querySelectorAll('.modal.open').forEach((m) => closeModal(m.id)); if (S.mode) { S.drawPts = []; setMode(null); } } });
$('#howBtn').onclick = () => openModal('howModal');
document.querySelectorAll('#tabbar button').forEach((b) => b.onclick = () => {
  if (b.dataset.go === 'map') { if (innerWidth <= 900) sheetTo('peek'); else document.body.classList.add('panel-hidden'); return; }
  if (document.body.classList.contains('panel-hidden')) showPanel(); else if (innerWidth <= 900) sheetTo('half');
  goStep(+b.dataset.go);
});
/* ===== drag / hide / bring back the panel ===== */
(function panelControls() {
  const P = $('#panel'), mob = () => innerWidth <= 900, app = document.querySelector('.app');
  const snaps = () => { const H = app.clientHeight; return [96, Math.round(H * 0.5), Math.round(H * 0.9)]; };
  const setSheet = (px, save = true) => { const H = app.clientHeight; px = Math.max(72, Math.min(H * 0.94, px)); P.style.setProperty('--sheet', px + 'px'); document.documentElement.style.setProperty('--sheetPx', px + 'px'); if (save) localStorage.setItem('fcSheet', String(Math.round(px / H * 100))); setTimeout(() => map.resize(), 250); };
  window.sheetTo = (which) => { if (!mob()) return; const s = snaps(); setSheet(which === 'peek' ? s[0] : which === 'full' ? s[2] : s[1]); };
  if (mob()) setSheet(app.clientHeight * (+(localStorage.getItem('fcSheet') || 55)) / 100, false);
  // drag the handle (phones: resize the sheet; flick down to see the map)
  let y0 = 0, h0 = 0, t0 = 0, moved = false;
  const bar = $('#gripBar');
  bar.addEventListener('pointerdown', (e) => { if (!mob()) return; bar.setPointerCapture(e.pointerId); y0 = e.clientY; h0 = P.getBoundingClientRect().height; t0 = performance.now(); moved = false; P.classList.add('dragging'); });
  bar.addEventListener('pointermove', (e) => { if (!P.classList.contains('dragging')) return; const dy = e.clientY - y0; if (Math.abs(dy) > 4) moved = true; setSheet(h0 - dy, false); });
  bar.addEventListener('pointerup', (e) => { if (!P.classList.contains('dragging')) return; P.classList.remove('dragging');
    const dy = e.clientY - y0, v = dy / Math.max(1, performance.now() - t0), s = snaps(), cur = h0 - dy;
    if (!moved) { const i = s.findIndex((x) => Math.abs(x - h0) < 40); setSheet(s[(i + 1) % 3]); return; } // tap: next size
    if (v > 0.6) setSheet(s[0]); else if (v < -0.6) setSheet(s[2]); else setSheet(s.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a)); });
  bar.addEventListener('keydown', (e) => { if (!mob()) return; const s = snaps(), h = P.getBoundingClientRect().height; if (e.key === 'ArrowUp') setSheet(s.find((x) => x > h + 10) || s[2]); if (e.key === 'ArrowDown') setSheet([...s].reverse().find((x) => x < h - 10) || s[0]); });
  $('#sheetMap').onclick = () => { if (mob()) sheetTo('peek'); else hide(); };
  // hide / open (all devices)
  const hide = () => { document.body.classList.add('panel-hidden'); localStorage.setItem('fcPanel', 'hidden'); setTimeout(() => map.resize(), 50); };
  const show = () => { document.body.classList.remove('panel-hidden'); localStorage.removeItem('fcPanel'); if (mob()) sheetTo('half'); setTimeout(() => map.resize(), 50); };
  $('#panelHide').onclick = hide; $('#panelOpen').onclick = show; window.showPanel = show;
  if (localStorage.getItem('fcPanel') === 'hidden') hide();
  // computers: drag the panel's right edge to make it wider or narrower
  const edge = $('#panelEdge'); const place = () => { const r = P.getBoundingClientRect(); edge.style.left = (r.right - 5) + 'px'; };
  const pw = +localStorage.getItem('fcPw'); if (pw) document.documentElement.style.setProperty('--pw', pw + 'px');
  place(); addEventListener('resize', place);
  edge.addEventListener('pointerdown', (e) => { edge.setPointerCapture(e.pointerId); edge.classList.add('drag'); });
  edge.addEventListener('pointermove', (e) => { if (!edge.classList.contains('drag')) return; const w = Math.max(320, Math.min(innerWidth * 0.6, e.clientX - 16)); document.documentElement.style.setProperty('--pw', w + 'px'); place(); });
  edge.addEventListener('pointerup', () => { edge.classList.remove('drag'); localStorage.setItem('fcPw', String(Math.round(P.getBoundingClientRect().width))); map.resize(); });
  // pop-ups: swipe the title bar down to close (tap outside and Esc already close them)
  document.querySelectorAll('.modal .box .hd').forEach((hd) => { let sy = null; const box = hd.closest('.box'), m = hd.closest('.modal');
    hd.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; sy = e.clientY; hd.setPointerCapture(e.pointerId); });
    hd.addEventListener('pointermove', (e) => { if (sy == null) return; const d = Math.max(0, e.clientY - sy); box.style.transform = `translateY(${d}px)`; });
    hd.addEventListener('pointerup', (e) => { if (sy == null) return; const d = e.clientY - sy; sy = null; box.style.transform = ''; if (d > 90) closeModal(m.id); }); });
})();

$('#sampleLink').onclick = (e) => { e.preventDefault(); openSample(); };
$('#lang').onchange = () => { S.lang = $('#lang').value; localStorage.setItem('fc-lang', S.lang); if (S.result) renderResults(S.result); window.FCSW && FCSW.setSw(S.lang === 'sw'); };
if (localStorage.getItem('fc-lang') === 'sw' || (!localStorage.getItem('fc-lang') && /^sw/i.test(navigator.language || ''))) { $('#lang').value = 'sw'; S.lang = 'sw'; window.FCSW && FCSW.setSw(true); }
function readHash() {
  const h = location.hash;
  if (h === '#admin') { openAdmin(); return; }
  const m = h.match(/^#@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) { const ll = [+m[2], +m[1]]; map.once('load', () => {}); map.jumpTo({ center: ll, zoom: 16 }); setSite(ll, null, 'Shared place'); }
}
window.addEventListener('hashchange', readHash);

/* ================= admin (hidden; open with #admin) ================= */
let sbAdm = null, admTimer = null;
function admClient() { if (!sbAdm && window.supabase) sbAdm = supabase.createClient(SB_URL, SB_KEY, { auth: { storage: window.sessionStorage, storageKey: 'fc-admin', persistSession: true, autoRefreshToken: true } }); return sbAdm; }
function admIdle() { clearTimeout(admTimer); admTimer = setTimeout(async () => { await admClient()?.auth.signOut(); if ($('#admModal').classList.contains('open')) admLogin('Signed out after 20 minutes without activity.'); }, 20 * 60 * 1000); }
async function openAdmin() {
  openModal('admModal'); const c = admClient(); if (!c) return;
  const { data } = await c.auth.getSession();
  if (data.session) admLoad(); else admLogin();
}
function admLogin(msg) {
  $('#admOut').hidden = true;
  $('#admBody').innerHTML = `${msg ? `<div class="note warn">${esc(msg)}</div>` : ''}
  <form id="admForm" autocomplete="on" style="max-width:360px">
    <div class="field"><label class="lbl" for="aEmail">Email</label><input class="inp" id="aEmail" type="email" autocomplete="username" required></div>
    <div class="field"><label class="lbl" for="aPass">Password</label><input class="inp" id="aPass" type="password" autocomplete="current-password" minlength="10" required></div>
    <div class="row"><button class="btn ghost" type="button" id="aSignup">Create admin account</button><button class="btn primary" type="submit">Sign in</button></div>
    <div id="aMsg"></div>
  </form>`;
  $('#admForm').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await admClient().auth.signInWithPassword({ email: $('#aEmail').value.trim(), password: $('#aPass').value });
    if (error) { $('#aMsg').innerHTML = `<div class="note err">${esc(error.message)}</div>`; return; }
    admLoad();
  };
  $('#aSignup').onclick = async () => {
    const email = $('#aEmail').value.trim(), pw = $('#aPass').value;
    if (!email || pw.length < 10) { $('#aMsg').innerHTML = '<div class="note warn">Enter your email and a password of at least 10 characters first.</div>'; return; }
    const { error } = await admClient().auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname + '#admin' } });
    $('#aMsg').innerHTML = error ? `<div class="note err">${esc(error.message)}</div>` : '<div class="note ok">Account created. Confirm the email we sent, then sign in. The site owner must then approve this account as admin.</div>';
  };
}
async function admCall(action, extra = {}) {
  const { data } = await admClient().auth.getSession();
  if (!data.session) throw new Error('Signed out');
  admIdle();
  const r = await fetch(SB_URL + '/functions/v1/floodcheck-admin', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token, apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) });
  const j = await r.json().catch(() => ({ error: 'Bad response' }));
  if (!r.ok) { const e = new Error(j.error || j.msg || 'Error ' + r.status); e.status = r.status; e.user_id = j.user_id; throw e; }
  return j;
}
async function admLoad() {
  $('#admOut').hidden = false;
  $('#admOut').onclick = async () => { await admClient().auth.signOut(); admLogin('Signed out.'); };
  $('#admBody').innerHTML = '<p class="helper">Loading…</p>';
  try { admRender(await admCall('list')); }
  catch (e) {
    if (e.status === 403 && e.user_id) $('#admBody').innerHTML = `<div class="note warn"><b>This account is not an admin yet.</b> Ask the site owner to approve user id <span class="mono">${esc(e.user_id)}</span>.</div>`;
    else if (e.status === 401 || e.message === 'Signed out') admLogin('Please sign in again.');
    else $('#admBody').innerHTML = `<div class="note err">${esc(e.message)}</div>`;
  }
}
const PROV_DEF = { nasa: ['https://gpm1.gesdisc.eosdis.nasa.gov', 'GPM_3IMERGHH.07'], nvidia: ['https://integrate.api.nvidia.com/v1', 'meta/llama-3.3-70b-instruct'], openrouter: ['https://openrouter.ai/api/v1', 'openrouter/auto'], anthropic: ['https://api.anthropic.com', 'claude-sonnet-5-5'], openai: ['https://api.openai.com/v1', 'gpt-4o-mini'] };
function admRender(d) {
  const rows = d.providers.map((p) => {
    const st = p.last_error ? `<span class="tag vhigh" title="${esc(p.last_error)}">Error</span>` : p.last_ok_at ? '<span class="tag low">Working</span>' : '<span class="tag info">Not tested</span>';
    const cool = p.cooldown_until && Date.parse(p.cooldown_until) > Date.now() ? ' <span class="tag moderate">Paused 5 min</span>' : '';
    return `<tr data-id="${esc(p.id)}">
      <td><b>${esc(p.label)}</b><div class="helper">${esc(p.provider)} · ${esc(p.model)}</div></td>
      <td class="mono">${esc(p.api_key)}</td>
      <td class="n">${esc(p.priority)}</td>
      <td>${p.enabled ? st + cool : '<span class="tag">Off</span>'}${p.last_error ? `<div class="helper">${esc(p.last_error).slice(0, 90)}</div>` : ''}</td>
      <td style="white-space:nowrap"><button class="btn ghost sm" data-a="test">Test</button><button class="btn ghost sm" data-a="rotate">Rotate key</button><button class="btn ghost sm" data-a="edit">Edit</button><button class="btn ghost sm" data-a="toggle">${p.enabled ? 'Turn off' : 'Turn on'}</button><button class="btn ghost sm" data-a="del" style="color:#da1e28">Delete</button></td></tr>`;
  }).join('');
  $('#admBody').innerHTML = `
  <div class="row" style="justify-content:space-between;align-items:center"><div>Signed in as <b>${esc(d.me)}</b></div><div class="helper">AI questions in the last 24 h: ${d.usage.day_total} (${d.usage.day_ok} answered)</div></div>
  ${admStatsHTML(d.stats)}
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">AI keys</h3>
  <div class="note">Keys are stored on the server only. This page never receives a full key back — only the first and last characters. The tool tries the providers in priority order (lowest first) and skips a failing one for 5 minutes.</div>
  <table class="dt"><thead><tr><th>Provider</th><th>Key</th><th class="n">Priority</th><th>Status</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="helper">No AI keys yet. Add one below.</td></tr>'}</tbody></table>
  <div id="admMsg"></div>
  <h3 class="h3" style="font-size:16px;margin:24px 0 8px">Add an AI key</h3>
  <form id="addForm" autocomplete="off">
    <div class="grid2">
      <div class="field"><label class="lbl" for="pProv">Provider</label><select class="inp" id="pProv"><option value="openrouter">OpenRouter</option><option value="anthropic">Anthropic (Claude)</option><option value="nvidia">NVIDIA (free, build.nvidia.com)</option><option value="nasa">NASA Earthdata token (GPM rain)</option><option value="openai">OpenAI-compatible</option></select></div>
      <div class="field"><label class="lbl" for="pLabel">Name</label><input class="inp" id="pLabel" maxlength="60" value="OpenRouter main"></div>
      <div class="field"><label class="lbl" for="pModel">Model</label><input class="inp" id="pModel" maxlength="120" value="openrouter/auto"></div>
      <div class="field"><label class="lbl" for="pPrio">Priority (1 = first)</label><input class="inp" id="pPrio" type="number" min="0" max="999" value="1"></div>
      <div class="field" style="grid-column:1/-1"><label class="lbl" for="pUrl">Base URL</label><input class="inp" id="pUrl" value="https://openrouter.ai/api/v1"></div>
      <div class="field" style="grid-column:1/-1"><label class="lbl" for="pKey">API key</label><input class="inp" id="pKey" type="password" autocomplete="new-password" spellcheck="false" required><div class="helper">Sent once over HTTPS to the server, then never shown again.</div></div>
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn primary" type="submit">Save key</button></div>
  </form>
  ${admPayHTML(d)}
  <h3 class="h3" style="font-size:16px;margin:24px 0 8px">Test the full AI advisor</h3>
  <div class="row"><button class="btn tertiary sm" id="e2e">Ask a test question as a visitor would</button></div><div id="e2eOut" class="ai-box" style="display:none"></div>`;
  wireAdmPay(d);
  $('#pProv').onchange = () => { const [u, m] = PROV_DEF[$('#pProv').value]; $('#pUrl').value = u; $('#pModel').value = m; $('#pLabel').value = $('#pProv').selectedOptions[0].text.split(' ')[0] + ' main'; };
  $('#addForm').onsubmit = async (e) => {
    e.preventDefault();
    const key = $('#pKey').value.trim(); $('#pKey').value = '';
    await admDo('add', { provider: { provider: $('#pProv').value === 'nvidia' ? 'openai' : $('#pProv').value, label: $('#pLabel').value, model: $('#pModel').value, base_url: $('#pUrl').value, priority: $('#pPrio').value, api_key: key } });
  };
  $('#admBody').querySelectorAll('tr[data-id] button').forEach((b) => b.onclick = async () => {
    const id = b.closest('tr').dataset.id, p = d.providers.find((x) => x.id === id), a = b.dataset.a;
    if (a === 'test') { b.textContent = 'Testing…'; try { const t = await admCall('test', { id }); $('#admMsg').innerHTML = t.ok ? `<div class="note ok">Working — answered in ${t.ms} ms (${esc(t.model)}): “${esc(t.reply)}”</div>` : `<div class="note err">Failed after ${t.ms} ms: ${esc(t.error)}</div>`; admRender(await admCall('list')); } catch (e) { $('#admMsg').innerHTML = `<div class="note err">${esc(e.message)}</div>`; } return; }
    if (a === 'rotate') { const k = prompt(`New API key for “${p.label}” (the old one is replaced):`); if (k) await admDo('update', { id, provider: { api_key: k.trim() } }); return; }
    if (a === 'edit') { const m = prompt('Model', p.model); if (m === null) return; const pr = prompt('Priority (lower runs first)', p.priority); if (pr === null) return; await admDo('update', { id, provider: { model: m, priority: pr } }); return; }
    if (a === 'toggle') return admDo('update', { id, provider: { enabled: !p.enabled } });
    if (a === 'del' && confirm(`Delete “${p.label}”? The key is removed from the server and cannot be recovered.`)) return admDo('delete', { id });
  });
  $('#e2e').onclick = async () => {
    const o = $('#e2eOut'); o.style.display = 'block'; o.textContent = 'Asking…';
    const t0 = performance.now();
    try {
      const ses = (await admClient().auth.getSession()).data.session;
      const r = await fetch(SB_URL + '/functions/v1/floodcheck-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + ses.access_token }, body: JSON.stringify({ site: { place: 'Test plot, Jangwani', risk_level: 'high', water_on_plot_m: 0.6, floods_every_years: 10, building_plan: 'Family house' }, question: 'One short sentence: is this plot safe?', lang: 'en' }) });
      const j = await r.json(); o.innerHTML = r.ok ? `<div class="helper">${Math.round(performance.now() - t0)} ms</div>` + md(j.answer) : `<div class="note err" style="margin:0">${esc(j.error)}</div>`;
    } catch (e) { o.textContent = e.message; }
  };
}

function admStatsHTML(st) {
  if (!st) return '';
  const n = (x) => Number(x || 0).toLocaleString();
  const tile = (lab, a, b) => `<div style="background:#fff;border:1px solid #e0e0e0;padding:16px"><div class="helper">${lab}</div><div style="font-size:28px;line-height:36px">${n(a)}</div><div class="helper">${b}</div></div>`;
  const daily = st.daily || [], mx = Math.max(1, ...daily.map((x) => x.visits));
  const bars = daily.map((x) => `<div title="${esc(x.day)}: ${x.visits} visits, ${x.visitors} people, ${x.checks} checks" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px">
    <div style="font-size:11px;color:#525252">${x.visits || ''}</div><div style="width:70%;background:#243C94;height:${Math.round(90 * x.visits / mx)}px"></div><div style="width:70%;background:#8BC741;height:${Math.round(90 * Math.min(x.checks, x.visits || x.checks) / mx)}px"></div>
    <div style="font-size:11px;color:#6f6f6f">${esc(String(x.day).slice(8, 10))}</div></div>`).join('');
  const kv = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="tag">${esc(k)}: ${n(v)}</span>`).join(' ') || '<span class="helper">None yet</span>';
  return `<h3 class="h3" style="font-size:16px;margin:24px 0 8px">Visitors and checks</h3>
  <div class="helper" style="margin-bottom:8px">Counted without names, phone numbers or IP addresses: each browser gets a random id. Days are Tanzania time.</div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">
    ${tile('People today', st.visitors.today, `${n(st.visits.today)} visits`)}${tile('People, last 7 days', st.visitors.d7, `${n(st.visits.d7)} visits`)}${tile('People, last 30 days', st.visitors.d30, `${n(st.visitors.new30)} new`)}
    ${tile('Flood checks today', st.checks.today, `${n(st.checks.d7)} in 7 days`)}${tile('Flood checks, 30 days', st.checks.d30, `by ${n(st.checks.people30)} people · ${n(st.checks.all)} ever`)}
  </div>
  <div style="background:#fff;border:1px solid #e0e0e0;padding:16px;margin-top:8px"><div class="helper">Last 14 days: <span style="color:#243C94">■ visits</span> <span style="color:#5e8f2a">■ flood checks</span></div><div style="display:flex;gap:2px;height:140px;margin-top:8px">${bars}</div></div>
  <div style="margin-top:8px;display:grid;gap:6px"><div><span class="helper">Came from (30 days):</span> ${(st.sources || []).map((x) => `<span class="tag">${esc(x.host)}: ${n(x.n)}</span>`).join(' ') || '<span class="helper">None yet</span>'}</div>
  <div><span class="helper">Device:</span> ${kv(st.devices)} <span class="helper" style="margin-left:12px">Language:</span> ${kv(st.langs)}</div></div>
  <table class="dt" style="margin-top:8px"><thead><tr><th>Latest checks</th><th>Place</th><th>Result</th></tr></thead><tbody>
  ${(st.recent_checks || []).map((c) => `<tr><td>${new Date(c.at).toLocaleString()}</td><td>${esc(c.place || '')}<div class="helper"><a href="https://www.openstreetmap.org/?mlat=${+c.lat}&mlon=${+c.lon}#map=16/${+c.lat}/${+c.lon}" target="_blank" rel="noopener">${(+c.lat).toFixed(4)}, ${(+c.lon).toFixed(4)}</a></div></td><td>${esc(c.level || '')}</td></tr>`).join('') || '<tr><td colspan="3" class="helper">No checks yet.</td></tr>'}
  </tbody></table>`;
}
function admPayHTML(d) {
  const tag = (s) => `<span class="tag ${s === 'approved' ? 'low' : s === 'pending' ? 'moderate' : 'vhigh'}">${esc(s)}</span>`;
  return `<h3 class="h3" style="font-size:16px;margin:32px 0 8px">Payments</h3>
  <table class="dt"><thead><tr><th>When</th><th>Ref</th><th>Name / phone</th><th class="n">TSh</th><th>Status</th><th></th></tr></thead><tbody>
  ${d.payments.map((p) => `<tr data-pid="${esc(p.id)}"><td>${new Date(p.created_at).toLocaleString()}</td><td class="mono">${esc(p.ref)}</td><td>${esc(p.payer_name)}<div class="helper">${esc(p.payer_phone)}</div></td><td class="n">${Number(p.amount_tzs).toLocaleString()}</td><td>${tag(p.status)}<div class="helper">${p.approved_by ? 'by ' + esc(p.approved_by) : ''}${p.reports_left != null ? ' · ' + p.reports_left + ' left' : ''}</div>${p.status === 'pending' && p.hold_reason ? `<div class="helper" style="color:#b28600"><b>Check by hand:</b> ${esc(p.hold_reason)}. Open your M-Pesa / Airtel app: approve only if the money is really there.</div>` : ''}</td>
    <td style="white-space:nowrap">${p.status === 'pending' ? '<button class="btn ghost sm" data-pa="ok">Approve</button><button class="btn ghost sm" data-pa="no" style="color:#da1e28">Reject</button>' : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="helper">No payments yet.</td></tr>'}
  </tbody></table>
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">Payment SMS received by your phone</h3>
  <table class="dt"><thead><tr><th>When</th><th>From</th><th>Read as</th><th>Result</th></tr></thead><tbody>
  ${d.sms.map((m) => `<tr data-sid="${+m.id}"><td>${new Date(m.created_at).toLocaleString()}</td><td>${esc(m.sender)}</td><td>${m.amount_tzs ? 'TSh ' + Number(m.amount_tzs).toLocaleString() : '—'} · ${esc(m.payer_name || '?')} · ${esc(m.payer_phone || '?')}</td><td>${m.balance_tzs != null ? `<div class="helper">Balance TSh ${Number(m.balance_tzs).toLocaleString()} · ${m.trusted ? 'verified' : 'not verified'}</div>` : ''}${esc(m.result || '')}${m.balance_tzs != null && !m.trusted ? ' <button class="btn ghost sm" data-st>This is real</button>' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="helper">None yet.</td></tr>'}
  </tbody></table>
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">Phones that approve payments</h3>
  ${d.new_device_key ? `<div class="note ok">Pairing key — type it into the FloodCheck Pay app now. It is shown only once:<div class="mono" style="font-size:20px;margin-top:8px;user-select:all">${esc(d.new_device_key)}</div></div>` : ''}
  <table class="dt"><thead><tr><th>Phone</th><th>Last seen</th><th></th></tr></thead><tbody>
  ${d.devices.map((v) => `<tr data-did="${esc(v.id)}"><td>${esc(v.label)} ${v.revoked ? '<span class="tag">Revoked</span>' : ''}</td><td>${v.last_seen_at ? new Date(v.last_seen_at).toLocaleString() : 'never'}</td><td>${v.revoked ? '' : '<button class="btn ghost sm" data-dr style="color:#da1e28">Revoke</button>'}</td></tr>`).join('') || '<tr><td colspan="3" class="helper">No phone paired yet.</td></tr>'}
  </tbody></table>
  <div class="row" style="margin-top:8px"><button class="btn tertiary sm" id="pairBtn">Pair a phone</button></div>
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">Flood reports from the public</h3>
  <p class="helper">Photos are private: only you see them here (links work for 1 hour). Hide anything wrong or rude; it leaves the public map at once.</p>
  <table class="dt"><thead><tr><th>When / where</th><th>Water</th><th>Photo</th><th></th></tr></thead><tbody>
  ${(d.reports || []).map((r) => `<tr data-rid="${esc(r.id)}"${r.hidden ? ' style="opacity:.5"' : ''}><td>${new Date(r.created_at).toLocaleString()}<div class="helper"><a href="https://www.openstreetmap.org/?mlat=${+r.lat}&mlon=${+r.lon}#map=17/${+r.lat}/${+r.lon}" target="_blank" rel="noopener">${(+r.lat).toFixed(5)}, ${(+r.lon).toFixed(5)}</a>${r.note ? ' · ' + esc(r.note) : ''}</div></td>
    <td>${esc(r.depth_level)}${r.year ? ' · ' + (+r.year) : ''}</td>
    <td>${r.photo_url && r.photo_url.startsWith(SB_URL) ? `<a href="${esc(r.photo_url)}" target="_blank" rel="noopener"><img src="${esc(r.photo_url)}" alt="Flood photo" style="width:96px;height:72px;object-fit:cover;border-radius:6px"></a>` : '—'}</td>
    <td style="white-space:nowrap"><button class="btn ghost sm" data-rh="${r.hidden ? '0' : '1'}">${r.hidden ? 'Show' : 'Hide'}</button><button class="btn ghost sm" data-rd style="color:#da1e28">Delete</button></td></tr>`).join('') || '<tr><td colspan="4" class="helper">No reports yet.</td></tr>'}
  </tbody></table>`;
}
function wireAdmPay(d) {
  document.querySelectorAll('tr[data-pid] button').forEach((b) => b.onclick = () => {
    const id = b.closest('tr').dataset.pid, ok = b.dataset.pa === 'ok';
    if (confirm(ok ? 'Approve this payment by hand? Only do this if you SEE the money in your M-Pesa / Airtel app (not just an SMS: SMS can be faked).' : 'Reject this payment request?')) admDo(ok ? 'pay_approve' : 'pay_reject', { id });
  });
  document.querySelectorAll('tr[data-sid] button[data-st]').forEach((b) => b.onclick = () => { if (confirm('Mark this SMS as real? Only do this if your M-Pesa / Airtel app shows exactly this balance. Its balance becomes the starting point for checking the next payments.')) admDo('sms_trust', { id: +b.closest('tr').dataset.sid }); });
  document.querySelectorAll('tr[data-did] button').forEach((b) => b.onclick = () => { if (confirm('Revoke this phone? It will stop approving payments.')) admDo('device_revoke', { id: b.closest('tr').dataset.did }); });
  document.querySelectorAll('tr[data-rid] button[data-rh]').forEach((b) => b.onclick = () => admDo('report_hide', { id: b.closest('tr').dataset.rid, hidden: b.dataset.rh === '1' }));
  document.querySelectorAll('tr[data-rid] button[data-rd]').forEach((b) => b.onclick = () => { if (confirm('Delete this report and its photo for good?')) admDo('report_delete', { id: b.closest('tr').dataset.rid }); });
  $('#pairBtn').onclick = () => { const l = prompt('Name for this phone', 'My Android'); if (l) admDo('device_pair', { label: l }); };
}
async function admDo(action, extra) {
  try { admRender(await admCall(action, extra)); $('#admMsg').innerHTML = '<div class="note ok">Saved.</div>'; }
  catch (e) { const m = $('#admMsg'); if (m) m.innerHTML = `<div class="note err">${esc(e.message)}</div>`; else alert(e.message); }
}

readHash();
})();
=======
(() => {
'use strict';
/* ================= config ================= */
const SB_URL = 'https://jiswpvhvxtngcwfzccwp.supabase.co';
const SB_KEY = 'sb_publishable_yXy-mVbmsBH6f7C-TT4Ajw_C8J8li-i'; // publishable: safe in the browser, RLS protects data
const sb = window.supabase ? supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const RP = [2, 10, 25, 50, 100];
const REGIONAL_P24 = { 2: 85, 10: 140, 25: 170, 50: 195, 100: 220 }; // fallback, coastal Tanzania mm/24h

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 1) => (v == null || isNaN(v) ? '–' : Number(v).toFixed(d));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = { cfg: {}, site: null, plot: null, mode: null, drawPts: [], result: null, frames: [], playing: false, lang: 'en', reports: [], repPt: null };

/* ================= geo helpers ================= */
const R = 6378137;
const toM = (lon, lat) => [R * lon * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))];
const toLL = (x, y) => [x / R * 180 / Math.PI, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI];
function ringArea(ring, lat) { // m2
  let a = 0; const k = Math.cos(lat * Math.PI / 180) ** 2;
  for (let i = 0; i < ring.length - 1; i++) { const p = toM(...ring[i]), q = toM(...ring[i + 1]); a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a / 2) * k;
}
function centroid(ring) { let x = 0, y = 0, n = ring.length - 1 || 1; for (let i = 0; i < n; i++) { x += ring[i][0]; y += ring[i][1]; } return [x / n, y / n]; }
function distM(a, b) { const k = Math.PI / 180, dLa = (b[1] - a[1]) * k, dLo = (b[0] - a[0]) * k; const s = Math.sin(dLa / 2) ** 2 + Math.cos(a[1] * k) * Math.cos(b[1] * k) * Math.sin(dLo / 2) ** 2; return 2 * 6371000 * Math.asin(Math.sqrt(s)); }
function makeDomain(lon, lat, sizeKm, N) {
  const [cx, cy] = toM(lon, lat), k = 1 / Math.cos(lat * Math.PI / 180), half = sizeKm * 500 * k;
  const D = { N, lon, lat, west: cx - half, east: cx + half, north: cy + half, south: cy - half, cell: 2 * half / N, dx: sizeKm * 1000 / N };
  const [w, n] = toLL(D.west, D.north), [e, s] = toLL(D.east, D.south);
  D.bbox = { w, s, e, n }; D.coords = [[w, n], [e, n], [e, s], [w, s]];
  return D;
}
const cellOf = (D, lon, lat) => { const [x, y] = toM(lon, lat); return [Math.floor((x - D.west) / D.cell), Math.floor((D.north - y) / D.cell)]; };

/* ================= map ================= */
const PHONE = innerWidth < 900 || matchMedia('(pointer:coarse)').matches;
const map = new maplibregl.Map({
  container: 'map', center: [39.25, -6.81], zoom: 11.5, maxPitch: PHONE ? 70 : 80, attributionControl: { compact: true },
  pixelRatio: Math.min(devicePixelRatio || 1, PHONE ? 1.75 : 2), fadeDuration: PHONE ? 0 : 300, maxTileCacheSize: PHONE ? 120 : null, // lighter on phones
  style: {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar' },
      osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© OpenStreetMap contributors' },
      dem: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 15, attribution: 'Terrain: Mapzen/AWS (SRTM)' },
      dem2: { type: 'raster-dem', tiles: [DEM_URL], encoding: 'terrarium', tileSize: 256, maxzoom: 15 },
      ofm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © OpenStreetMap' },
    },
    layers: [
      { id: 'osm', type: 'raster', source: 'osm', layout: { visibility: 'none' } },
      { id: 'sat', type: 'raster', source: 'sat' },
      { id: 'hs', type: 'hillshade', source: 'dem2', paint: { 'hillshade-exaggeration': 0.2, 'hillshade-shadow-color': '#000' } },
    ],
  },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

const empty = { type: 'FeatureCollection', features: [] };
const floodCanvas = document.createElement('canvas'); floodCanvas.width = floodCanvas.height = innerWidth < 900 ? 640 : 768;
const smallCanvas = document.createElement('canvas');
const mapReady = new Promise((res) => { const chk = () => (map.getSource('plot') && map.getSource('domain') ? res() : setTimeout(chk, 150)); chk(); }); // the layers below exist
map.on('load', () => {
  map.addSource('community', { type: 'geojson', data: empty });
  map.addSource('domain', { type: 'geojson', data: empty });
  map.addSource('plot', { type: 'geojson', data: empty });
  map.addSource('draw', { type: 'geojson', data: empty });
  map.addSource('bld', { type: 'geojson', data: empty });
  map.addLayer({ id: 'domain', type: 'line', source: 'domain', paint: { 'line-color': '#ffffff', 'line-width': 1, 'line-dasharray': [4, 3], 'line-opacity': .7 } });
  const BCOL = ['step', ['coalesce', ['get', 'd'], 0], '#d6d3cc', 0.05, '#f1c21b', 0.15, '#ff832b', 0.5, '#da1e28'];
  map.addLayer({ id: 'bld3d', type: 'fill-extrusion', source: 'bld', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': BCOL, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': .9 } });
  map.addLayer({ id: 'bld2d', type: 'fill', source: 'bld', layout: { visibility: 'none' }, filter: ['>', ['coalesce', ['get', 'd'], 0], 0.05], paint: { 'fill-color': BCOL, 'fill-opacity': .85, 'fill-outline-color': '#161616' } });
  map.addLayer({ id: 'plot-fill', type: 'fill', source: 'plot', paint: { 'fill-color': '#8BC741', 'fill-opacity': .12 } });
  map.addLayer({ id: 'plot-line', type: 'line', source: 'plot', paint: { 'line-color': '#8BC741', 'line-width': 3 } });
  map.addLayer({ id: 'plot-pt', type: 'circle', source: 'plot', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 8, 'circle-color': '#8BC741', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'draw-line', type: 'line', source: 'draw', paint: { 'line-color': '#f1c21b', 'line-width': 2, 'line-dasharray': [2, 1] } });
  map.addLayer({ id: 'draw-pt', type: 'circle', source: 'draw', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#f1c21b', 'circle-stroke-color': '#161616', 'circle-stroke-width': 1 } });
  map.addLayer({ id: 'community', type: 'circle', source: 'community', paint: {
    'circle-radius': ['case', ['==', ['get', 'kind'], 'report'], 6, 4],
    'circle-color': ['match', ['get', 'level'], 'low', '#24a148', 'moderate', '#f1c21b', 'high', '#ff832b', 'very high', '#da1e28', 'report', '#0043ce', '#8d8d8d'],
    'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });
  addNameLayers();
  loadCommunity();
  map.on('click', 'community', (e) => {
    const p = e.features[0].properties;
    const html = p.kind === 'report'
      ? `<b>Flood report</b><br>Water: ${esc(p.depth)}${p.year ? ' (' + esc(p.year) + ')' : ''}<br>${esc(p.note || '')}`
      : `<b>Checked plot</b><br>Risk: ${esc(p.level)} (${esc(p.score)}/100)<br>Max water ${esc(p.depth)} m in 1-in-${esc(p.rp)} storm`;
    new maplibregl.Popup({ closeButton: true }).setLngLat(e.lngLat).setHTML(html).addTo(map);
  });
});

function ensureOverlay(D) {
  const src = map.getSource('flood');
  if (src) { src.setCoordinates(D.coords); return; }
  map.addSource('flood', { type: 'canvas', canvas: floodCanvas, coordinates: D.coords, animate: false });
  map.addLayer({ id: 'flood', type: 'raster', source: 'flood', paint: { 'raster-opacity': 0.92, 'raster-fade-duration': 0, 'raster-resampling': 'linear' } }, 'domain');
}


/* hybrid satellite: roads, place names, street names, rivers and landmarks on top of the photo (OpenStreetMap data) */
const NAME_LAYERS = ['nm-road', 'nm-water', 'nm-street', 'nm-poi', 'nm-place-small', 'nm-place'];
function addNameLayers() {
  const halo = { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,.85)', 'text-halo-width': 1.4, 'text-halo-blur': 0.3 };
  const NM = ['coalesce', ['get', 'name'], ['get', 'name:latin'], ['get', 'name:en']];
  map.addLayer({ id: 'nm-road', type: 'line', source: 'ofm', 'source-layer': 'transportation', minzoom: 12, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false],
    paint: { 'line-color': 'rgba(255,255,255,.55)', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 1.2, 0.4], 18, ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], 5, ['secondary', 'tertiary'], 3.5, 2]] } });
  map.addLayer({ id: 'nm-water', type: 'symbol', source: 'ofm', 'source-layer': 'waterway', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': NM, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.1 },
    paint: { ...halo, 'text-color': '#bfe3ff' } });
  map.addLayer({ id: 'nm-street', type: 'symbol', source: 'ofm', 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': NM, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11, 18, 14], 'text-max-angle': 30 }, paint: halo });
  map.addLayer({ id: 'nm-poi', type: 'symbol', source: 'ofm', 'source-layer': 'poi', minzoom: 16, filter: ['has', 'name'], layout: { 'text-field': NM, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8, 'text-anchor': 'top', 'text-offset': [0, 0.3] },
    paint: { ...halo, 'text-color': '#ffe9a8' } });
  map.addLayer({ id: 'nm-place-small', type: 'symbol', source: 'ofm', 'source-layer': 'place', minzoom: 11, filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood', 'village', 'hamlet', 'isolated_dwelling', 'locality'], true, false],
    layout: { 'text-field': NM, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 15], 'text-transform': 'uppercase', 'text-letter-spacing': 0.06, 'text-max-width': 9 }, paint: halo });
  map.addLayer({ id: 'nm-place', type: 'symbol', source: 'ofm', 'source-layer': 'place', filter: ['match', ['get', 'class'], ['city', 'town'], true, false],
    layout: { 'text-field': NM, 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 14, 20], 'text-max-width': 9 }, paint: halo });
  setNames(localStorage.getItem('fc-names') !== '0');
}
function setNames(on) {
  const sat = map.getLayoutProperty('sat', 'visibility') !== 'none';
  for (const id of NAME_LAYERS) map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on && sat ? 'visible' : 'none');
  $('#namesBtn').classList.toggle('on', on); $('#namesBtn').setAttribute('aria-pressed', String(on)); $('#namesBtn').hidden = !sat;
}
let namesOn = localStorage.getItem('fc-names') !== '0';
$('#namesBtn').onclick = () => { namesOn = !namesOn; localStorage.setItem('fc-names', namesOn ? '1' : '0'); setNames(namesOn); };
/* base, 3D, layer */
$('#baseBtn').onclick = () => {
  const sat = map.getLayoutProperty('sat', 'visibility') !== 'none';
  map.setLayoutProperty('sat', 'visibility', sat ? 'none' : 'visible');
  map.setLayoutProperty('osm', 'visibility', sat ? 'visible' : 'none');
  $('#baseBtn').textContent = sat ? 'Satellite' : 'Street map';
  setNames(namesOn);
};
let is3D = false;
function set3D(on) {
  is3D = on; $('#d3Btn').classList.toggle('on', on);
  if (on) { map.setTerrain({ source: 'dem', exaggeration: 1.6 }); map.setLayoutProperty('hs', 'visibility', 'none'); map.setLayoutProperty('bld3d', 'visibility', 'visible'); map.easeTo({ pitch: PHONE ? 55 : 62, bearing: -20, duration: 900 }); }
  else { map.setTerrain(null); map.setLayoutProperty('hs', 'visibility', 'visible'); map.setLayoutProperty('bld3d', 'visibility', 'none'); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); }
}
// keep 3D alive: if the phone drops the 3D drawing (low memory) or the terrain is switched off by a style change, put it back
map.on('webglcontextlost', () => { S.glLost = true; });
map.on('webglcontextrestored', () => { S.glLost = false; if (is3D) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); if (typeof drawOverlay === 'function' && S.model) drawOverlay(); map.triggerRepaint(); });
map.on('zoomend', () => { if (is3D && !map.getTerrain()) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && is3D) { if (!map.getTerrain()) map.setTerrain({ source: 'dem', exaggeration: 1.6 }); map.triggerRepaint(); } });
/* grab the map picture right after a frame is drawn (no need to keep every frame in memory) */
const grabMap = () => new Promise((res) => { map.once('render', () => res(map.getCanvas())); map.triggerRepaint(); });
$('#d3Btn').onclick = () => set3D(!is3D);
$('#anal').onchange = () => drawOverlay();
$('#wstyle').onchange = () => { drawOverlay(); styleBuildings(); };

/* ================= search ================= */
let qTimer;
$('#q').addEventListener('input', () => {
  clearTimeout(qTimer);
  const v = $('#q').value.trim();
  if (v.length < 3) { $('#searchres').style.display = 'none'; return; }
  qTimer = setTimeout(async () => {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=tz&q=${encodeURIComponent(v)}`);
      const j = await r.json();
      $('#searchres').innerHTML = j.length ? j.map((p, i) => `<button data-i="${i}">${esc(p.display_name)}</button>`).join('') : '<div style="padding:12px 16px;color:#6f6f6f">No place found</div>';
      $('#searchres').style.display = 'block';
      $('#searchres').querySelectorAll('button').forEach((b) => b.onclick = () => {
        const p = j[+b.dataset.i]; $('#searchres').style.display = 'none';
        map.flyTo({ center: [+p.lon, +p.lat], zoom: 16 });
        setSite([+p.lon, +p.lat], null, p.display_name.split(',').slice(0, 2).join(','));
      });
    } catch { /* offline */ }
  }, 450);
});

/* ================= choosing the site ================= */
function hint(t) { const h = $('#hint'); h.textContent = t || ''; h.style.display = t ? 'block' : 'none'; }
function setMode(m) {
  if (S.mode === 'walk' && m !== 'walk') stopWalk();
  S.mode = m; $('#pickBtn').classList.toggle('on', m === 'pick'); $('#drawBtn').classList.toggle('on', m === 'draw'); $('#walkBtn').classList.toggle('on', m === 'walk');
  map.getCanvas().style.cursor = m && m !== 'walk' ? 'crosshair' : '';
  $('#drawBar').hidden = !(m === 'draw' || m === 'walk'); $('#dbCorner').style.display = m === 'walk' ? '' : 'none';
  if (m === 'pick') hint('Tap the plot on the map');
  else if (m === 'draw') { S.drawPts = []; S.hover = null; updDraw(); hint('Tap each corner of the plot. Drag a number to move it.'); }
  else if (m === 'walk') { S.drawPts = []; updDraw(); hint('Stand at a corner and press “Add corner here”. Walk to the next corner and repeat.'); startWalk(); }
  else if (m === 'report') hint('Tap where the flood happened');
  else { hint(''); S.hover = null; updDraw(); }
}
$('#pickBtn').onclick = () => setMode(S.mode === 'pick' ? null : 'pick');
$('#drawBtn').onclick = () => setMode(S.mode === 'draw' ? null : 'draw');
$('#walkBtn').onclick = () => setMode(S.mode === 'walk' ? null : 'walk');
$('#dbUndo').onclick = () => { S.drawPts.pop(); updDraw(); };
$('#dbCancel').onclick = () => { S.drawPts = []; setMode(null); };
$('#dbFinish').onclick = () => finishDraw();

/* plot geometry: side lengths and area on the ground */
const segLen = (a, b) => distM(a, b);
function ringArea(pts) {
  if (pts.length < 3) return 0;
  const k = Math.PI / 180, lat0 = pts.reduce((s, p) => s + p[1], 0) / pts.length, mx = 6371000 * Math.cos(lat0 * k) * k, my = 6371000 * k;
  let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * mx * q[1] * my - q[0] * mx * p[1] * my; }
  return Math.abs(a) / 2;
}
const areaTxt = (a) => `${a < 10000 ? Math.round(a).toLocaleString() + ' m²' : (a / 10000).toFixed(2) + ' ha'} · ${(a / 4046.86).toFixed(2)} acres`;
let vMarks = [], sMarks = [];
function updDraw() {
  const P = S.drawPts, live = S.mode === 'draw' && S.hover ? [...P, S.hover] : P;
  const f = [];
  if (live.length > 1) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: live } });
  if (live.length > 2) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [live.at(-1), live[0]] } });
  if (S.walkTrail?.length > 1) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: S.walkTrail } });
  map.getSource('draw')?.setData({ type: 'FeatureCollection', features: f });
  // numbered, draggable corners
  vMarks.forEach((m) => m.remove()); sMarks.forEach((m) => m.remove()); vMarks = []; sMarks = [];
  P.forEach((p, i) => {
    const el = document.createElement('div'); el.className = 'vx' + (i === 0 ? ' first' : ''); el.textContent = i + 1;
    el.title = i === 0 && P.length > 2 ? 'Tap to close the plot' : 'Drag to move';
    el.addEventListener('click', (e) => { e.stopPropagation(); if (i === 0 && P.length > 2 && S.mode === 'draw') finishDraw(); });
    const m = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(p).addTo(map);
    m.on('drag', () => { const l = m.getLngLat(); S.drawPts[i] = [l.lng, l.lat]; updSides(); });
    m.on('dragend', () => updDraw());
    vMarks.push(m);
  });
  updSides();
}
function updSides() {
  const P = S.drawPts, live = S.mode === 'draw' && S.hover ? [...P, S.hover] : P;
  sMarks.forEach((m) => m.remove()); sMarks = [];
  const n = live.length, closed = n > 2;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = live[i], b = live[(i + 1) % n], L = segLen(a, b); if (L < 1) continue;
    const el = document.createElement('div'); el.className = 'seg'; el.textContent = L < 1000 ? `${L.toFixed(1)} m` : `${(L / 1000).toFixed(2)} km`;
    sMarks.push(new maplibregl.Marker({ element: el }).setLngLat([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).addTo(map));
  }
  if (!$('#drawBar').hidden) {
    const per = live.reduce((s, p, i) => i ? s + segLen(live[i - 1], p) : s, 0) + (closed ? segLen(live.at(-1), live[0]) : 0);
    $('#dbInfo').innerHTML = `${P.length} corner${P.length === 1 ? '' : 's'}` + (n > 1 ? ` · boundary ${Math.round(per)} m` : '') + (closed ? ` · area <b>${areaTxt(ringArea(live))}</b>` : '') + (S.mode === 'walk' ? `<br>${S.gpsTxt || 'Waiting for GPS…'}` : '');
    $('#dbFinish').disabled = P.length < 3;
  }
}
map.on('mousemove', (e) => { if (S.mode === 'draw' && S.drawPts.length) { S.hover = [e.lngLat.lng, e.lngLat.lat]; const f = []; const live = [...S.drawPts, S.hover]; f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: live } }); if (live.length > 2) f.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [S.hover, S.drawPts[0]] } }); map.getSource('draw')?.setData({ type: 'FeatureCollection', features: f }); updSides(); } });

/* walk the boundary with the phone GPS */
let gpsMark = null;
function startWalk() {
  if (!navigator.geolocation) { hint('This device has no GPS.'); return; }
  S.walkTrail = []; S.gpsFix = null;
  S.walkId = navigator.geolocation.watchPosition((p) => {
    const ll = [p.coords.longitude, p.coords.latitude], acc = p.coords.accuracy;
    S.gpsFix = { ll, acc }; S.walkTrail.push(ll); if (S.walkTrail.length > 2000) S.walkTrail.shift();
    S.gpsTxt = `GPS accurate to about ${Math.round(acc)} m` + (acc > 15 ? ' — wait a moment or step into the open for better accuracy' : '');
    if (!gpsMark) { const el = document.createElement('div'); el.className = 'me'; gpsMark = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map); map.flyTo({ center: ll, zoom: 18 }); } else gpsMark.setLngLat(ll);
    $('#dbCorner').disabled = false; updDraw();
  }, (e) => { S.gpsTxt = 'GPS not available: ' + e.message; updSides(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  $('#dbCorner').disabled = true;
}
function stopWalk() { if (S.walkId != null) navigator.geolocation.clearWatch(S.walkId); S.walkId = null; S.walkTrail = []; gpsMark?.remove(); gpsMark = null; }
$('#dbCorner').onclick = () => { if (S.gpsFix) { S.drawPts.push(S.gpsFix.ll); updDraw(); } };

function finishDraw() {
  if (S.drawPts.length < 3) return;
  const ring = [...S.drawPts, S.drawPts[0]], area = ringArea(S.drawPts);
  S.drawPts = []; S.hover = null; setMode(null); updDraw();
  setSite(centroid(ring), { type: 'Polygon', coordinates: [ring] }, `Drawn plot (${areaTxt(area)})`);
}
map.on('click', (e) => {
  const ll = [e.lngLat.lng, e.lngLat.lat];
  if (S.mode === 'pick') { setMode(null); setSite(ll, null, 'Chosen point'); }
  else if (S.mode === 'draw') {
    if (S.drawPts.length > 2) { const p0 = map.project(S.drawPts[0]); if (Math.hypot(p0.x - e.point.x, p0.y - e.point.y) < 14) return finishDraw(); }
    S.drawPts.push(ll); updDraw();
  } else if (S.mode === 'report') {
    S.repPt = ll; setMode(null);
    $('#repWhere').textContent = `Place: ${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}`;
    $('#repSend').disabled = false; openModal('repModal');
  }
});
map.on('dblclick', (e) => { if (S.mode === 'draw') { e.preventDefault(); finishDraw(); } });

/* on site: live "you are here" with accuracy, coordinates, and where you are against the plot and the flood */
const HERE = { id: null, fix: null, mark: null, place: null, first: true };
function inRing(pt, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
function distM(a, b) { const k = Math.PI / 180, x = (b[0] - a[0]) * k * Math.cos((a[1] + b[1]) / 2 * k), y = (b[1] - a[1]) * k; return Math.hypot(x, y) * 6371000; }
function compass(a, b) { const k = Math.PI / 180, ang = Math.atan2((b[0] - a[0]) * Math.cos(a[1] * k), b[1] - a[1]) / k; return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(((ang + 360) % 360) / 45) % 8]; }
function circleGeo(ll, r) { const pts = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI, dx = r * Math.cos(a), dy = r * Math.sin(a); pts.push([ll[0] + dx / (111320 * Math.cos(ll[1] * Math.PI / 180)), ll[1] + dy / 110540]); } return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } }; }
function hereModel(ll) { // ground height and flood water from the last check at this exact spot
  const M = S.model; if (!M || !S.maxh) return null; const D = M.D, [x, y] = toM(ll[0], ll[1]);
  const i = Math.floor((x - D.west) / D.cell), j = Math.floor((D.north - y) / D.cell); if (i < 0 || j < 0 || i >= D.N || j >= D.N) return null;
  const c = j * D.N + i; return { z: M.z[c], h: S.maxh[c], label: S.result?.mainLabel };
}
function hereRender() {
  const f = HERE.fix, card = $('#hereCard'); if (!f) { card.innerHTML = '<h4>Finding you…<button class="x" id="hereX" aria-label="Stop">×</button></h4><div class="helper">Allow location when asked. Outdoors, away from walls, is most accurate.</div>'; $('#hereX').onclick = hereStop; return; }
  const [lon, lat] = f.ll, plot = S.plot?.type === 'Polygon' ? S.plot.coordinates[0] : null;
  let rel = '';
  if (plot) { const inside = inRing(f.ll, plot); const c = centroid(plot); rel = inside ? '<span class="tag in">You are inside the plot</span>' : `<span class="tag out">Outside the plot: ${Math.round(distM(f.ll, c))} m from its centre, which is to your ${compass(f.ll, c)}</span>`; }
  else if (S.site) { const d = distM(f.ll, S.site); rel = d < Math.max(15, f.acc) ? '<span class="tag in">You are at the chosen spot</span>' : `<span class="tag out">${Math.round(d)} m from the chosen spot, to your ${compass(f.ll, S.site)}</span>`; }
  const m = hereModel(f.ll);
  const water = m ? (m.h > 0.05 ? `In the ${esc(m.label || 'storm tested')}: <b>${m.h.toFixed(2)} m of water</b> right where you stand.` : `In the ${esc(m.label || 'storm tested')}: <b>dry</b> right where you stand.`) : '';
  card.innerHTML = `<h4>You are here<button class="x" id="hereX" aria-label="Stop">×</button></h4>
    <div class="co">${lat.toFixed(6)}, ${lon.toFixed(6)}</div>
    <div class="helper">Accurate to about ${Math.round(f.acc)} m${f.alt != null ? ` · GPS height ${Math.round(f.alt)} m` : ''}${m ? ` · ground ${m.z.toFixed(1)} m (model)` : ''}${HERE.place ? ` · ${esc(HERE.place)}` : ''}${f.acc > 20 ? '. Wait a few seconds or step into the open.' : ''}</div>
    ${rel ? `<div style="margin-top:6px">${rel}</div>` : ''}${water ? `<div style="margin-top:6px">${water}</div>` : ''}
    <div class="row"><button class="btn sm" id="hereUse">Check this spot</button><button class="btn ghost sm" id="hereCopy">Copy</button><button class="btn ghost sm" id="hereShare">Share</button></div>`;
  $('#hereX').onclick = hereStop;
  $('#hereUse').onclick = () => { hereStop(); setSite(f.ll, null, `My GPS spot (±${Math.round(f.acc)} m)`); goStep(1); };
  const txt = `${lat.toFixed(6)}, ${lon.toFixed(6)} (±${Math.round(f.acc)} m) https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
  $('#hereCopy').onclick = async () => { try { await navigator.clipboard.writeText(txt); $('#hereCopy').textContent = 'Copied'; } catch (e) { prompt('Copy:', txt); } };
  $('#hereShare').onclick = () => navigator.share ? navigator.share({ title: 'My location', text: txt }).catch(() => {}) : window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}
function hereStart() {
  if (!navigator.geolocation) { maji('This device cannot share its location.'); return; }
  if (HERE.id != null) { hereStop(); return; }
  HERE.first = true; HERE.fix = null; $('#hereBtn').classList.add('on'); $('#hereCard').classList.add('on'); hereRender();
  HERE.id = navigator.geolocation.watchPosition((p) => {
    const ll = [p.coords.longitude, p.coords.latitude]; HERE.fix = { ll, acc: p.coords.accuracy, alt: p.coords.altitude };
    if (!HERE.mark) { const el = document.createElement('div'); el.className = 'me live'; HERE.mark = new maplibregl.Marker({ element: el }).setLngLat(ll).addTo(map); } else HERE.mark.setLngLat(ll);
    const src = map.getSource('hereAcc'), fc = { type: 'FeatureCollection', features: [circleGeo(ll, p.coords.accuracy)] };
    if (src) src.setData(fc); else { map.addSource('hereAcc', { type: 'geojson', data: fc }); map.addLayer({ id: 'hereAcc', type: 'fill', source: 'hereAcc', paint: { 'fill-color': '#1A5FB4', 'fill-opacity': 0.15, 'fill-outline-color': '#1A5FB4' } }); }
    if (HERE.first) { HERE.first = false; map.flyTo({ center: ll, zoom: Math.max(map.getZoom(), 17) });
      fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=16&lat=${ll[1].toFixed(5)}&lon=${ll[0].toFixed(5)}`).then((r) => r.json()).then((j) => { const a = j.address || {}; HERE.place = [a.suburb || a.neighbourhood || a.village || a.quarter, a.city_district || a.county, a.city || a.town || a.state].filter(Boolean).slice(0, 2).join(', ') || null; hereRender(); }).catch(() => {}); }
    hereRender();
  }, (e) => { $('#hereCard').innerHTML = `<h4>Location not available<button class="x" id="hereX" aria-label="Close">×</button></h4><div class="helper">${e.code === 1 ? 'Location is blocked. Allow it for this site in the browser settings, then try again.' : esc(e.message)}</div>`; $('#hereX').onclick = hereStop; navigator.geolocation.clearWatch(HERE.id); HERE.id = null; $('#hereBtn').classList.remove('on'); },
  { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function hereStop() { if (HERE.id != null) navigator.geolocation.clearWatch(HERE.id); HERE.id = null; HERE.fix = null; HERE.mark?.remove(); HERE.mark = null; if (map.getLayer('hereAcc')) { map.removeLayer('hereAcc'); map.removeSource('hereAcc'); } $('#hereBtn').classList.remove('on'); $('#hereCard').classList.remove('on'); }
$('#hereBtn').onclick = hereStart;
$('#gpsBtn').onclick = () => { if (innerWidth <= 900 && window.sheetTo) sheetTo('peek'); if (HERE.id == null) hereStart(); };

$('#fileBtn').onclick = () => $('#fileIn').click();
$('#fileIn').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { const gj = await readGeoFile(f); useGeo(gj, f.name); }
  catch (err) { alert('Could not read this file: ' + err.message); }
};
async function readGeoFile(file) {
  const n = file.name.toLowerCase();
  if (n.endsWith('.kmz')) {
    const zip = await JSZip.loadAsync(file);
    const k = Object.keys(zip.files).find((x) => x.toLowerCase().endsWith('.kml'));
    if (!k) throw new Error('No KML inside the KMZ');
    return toGeoJSON.kml(new DOMParser().parseFromString(await zip.file(k).async('string'), 'text/xml'));
  }
  if (n.endsWith('.kml')) return toGeoJSON.kml(new DOMParser().parseFromString(await file.text(), 'text/xml'));
  return JSON.parse(await file.text());
}
function useGeo(gj, name) {
  const feats = gj.type === 'FeatureCollection' ? gj.features : gj.type === 'Feature' ? [gj] : [{ type: 'Feature', geometry: gj }];
  const flat = [];
  for (const f of feats) {
    const g = f?.geometry; if (!g) continue;
    if (g.type === 'GeometryCollection') g.geometries.forEach((x) => flat.push(x)); else flat.push(g);
  }
  let poly = flat.find((g) => g.type === 'Polygon') || flat.find((g) => g.type === 'MultiPolygon');
  if (poly?.type === 'MultiPolygon') poly = { type: 'Polygon', coordinates: poly.coordinates.sort((a, b) => b[0].length - a[0].length)[0] };
  if (!poly) {
    const ln = flat.find((g) => g.type === 'LineString' && g.coordinates.length > 3);
    if (ln) { const c = ln.coordinates.map((p) => p.slice(0, 2)); if (c[0][0] !== c.at(-1)[0]) c.push(c[0]); poly = { type: 'Polygon', coordinates: [c] }; }
  }
  if (poly) {
    poly.coordinates = [poly.coordinates[0].map((p) => [p[0], p[1]])];
    const ring = poly.coordinates[0], c = centroid(ring);
    let w = 180, s = 90, e = -180, n = -90; ring.forEach(([x, y]) => { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); });
    map.fitBounds([[w, s], [e, n]], { padding: 120, maxZoom: 18 });
    return setSite(c, poly, name);
  }
  const pt = flat.find((g) => g.type === 'Point');
  if (pt) { map.flyTo({ center: pt.coordinates.slice(0, 2), zoom: 16 }); return setSite(pt.coordinates.slice(0, 2), null, name); }
  throw new Error('No plot shape or point found');
}
function setSite(ll, poly, name) {
  S.site = ll; S.plot = poly; S.siteName = name || '';
  const feat = poly ? { type: 'Feature', geometry: poly } : { type: 'Feature', geometry: { type: 'Point', coordinates: ll } };
  map.getSource('plot')?.setData({ type: 'FeatureCollection', features: [feat] });
  const area = poly ? ringArea(poly.coordinates[0], ll[1]) : null;
  $('#siteInfo').innerHTML = `<span class="tag info">${esc(name || 'Site')}</span> ${ll[1].toFixed(5)}, ${ll[0].toFixed(5)}${area ? ` · plot ${area > 10000 ? (area / 10000).toFixed(2) + ' ha' : Math.round(area) + ' m²'}` : ' · a 30 m plot around the point is checked'}`;
  $('#runBtn').disabled = false; $('#next1').disabled = false;
}

/* ================= storm UI ================= */
$('#storm').onchange = () => {
  const v = $('#storm').value;
  $('#customWrap').style.display = v === 'custom' ? '' : 'none';
  $('#pastWrap').style.display = v === 'past' ? '' : 'none';
  $('#monthWrap').style.display = v === 'month' ? '' : 'none';
  $('#dur').disabled = v === 'fc' || v === 'past' || v === 'month';
  $('#stormHelp').textContent = v === 'month' ? 'Replays every rainy day of a real month (ERA5 hourly rain), with the ground getting wetter from one storm to the next.' : v === 'past' ? 'Replays the real hourly rain recorded for that day (ERA5). Compare the result with what people saw.' : v === 'fc' ? 'Uses the hourly rain forecast (Open-Meteo) for the wettest 24 hours of the coming week.'
    : v === 'custom' ? 'Type the rain total you want to test, e.g. 100 mm is a very heavy Dar storm.'
    : 'Rain amounts come from 35 years of rainfall records for this exact place.';
};

/* ================= progress ================= */
const STEP_NAMES = [['dem', 'Ground shape (3D elevation)'], ['osm', 'Buildings, roads, streams (OpenStreetMap)'], ['rain', 'Rain history and storm size'], ['river', 'River flows upstream (GloFAS)'], ['hydro', 'Flow paths and low spots'], ['sim', 'Live flood simulation'], ['scan', 'Testing 5 storm sizes'], ['report', 'Writing your report']];
function stepsInit() {
  const ul = $('#steps'); ul.hidden = false;
  ul.innerHTML = STEP_NAMES.map(([k, t]) => `<li id="st-${k}"><span class="dot"></span>${t}<small></small></li>`).join('');
}
function step(k, cls, note) { const li = $('#st-' + k); if (!li) return; li.className = cls; if (note != null) li.querySelector('small').textContent = note; }

/* ================= data: elevation ================= */
async function loadTile(z, x, y) {
  const r = await fetch(DEM_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y));
  if (!r.ok) throw new Error('DEM tile ' + r.status);
  const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return g.getImageData(0, 0, 256, 256).data;
}
/* Copernicus GLO-30 (TanDEM-X, 2011–2015): newer and sharper than SRTM (2000), fewer artefacts in towns.
   Read as raw float heights from Microsoft Planetary Computer; SRTM Terrarium tiles are the fallback. */
function parseNpy(buf) {
  const u = new Uint8Array(buf), v = u[6], hl = v === 1 ? (u[8] | u[9] << 8) : new DataView(buf).getUint32(8, true), off = (v === 1 ? 10 : 12) + hl;
  return new Float32Array(buf.slice(off)); // shape (2,256,256): heights, then mask (255 = valid)
}
async function copTiles(D, z, x0, x1, y0, y1) {
  const r = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['cop-dem-glo-30'], bbox: [D.bbox.w, D.bbox.s, D.bbox.e, D.bbox.n], limit: 10 }) });
  if (!r.ok) throw new Error('cop search');
  const items = (await r.json()).features || []; if (!items.length) throw new Error('no cop');
  const tiles = {}, jobs = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const out = new Float32Array(65536).fill(NaN); tiles[x + ',' + y] = out;
    for (const it of items) jobs.push(fetch(`${PC}/data/v1/collections/cop-dem-glo-30/items/${it.id}/tiles/WebMercatorQuad/${z}/${x}/${y}@1x.npy?assets=data`).then((q) => q.ok ? q.arrayBuffer() : null).then((b) => {
      if (!b) return; const f = parseNpy(b); for (let k = 0; k < 65536; k++) if (f[65536 + k] > 0) out[k] = f[k]; }));
  }
  await Promise.all(jobs);
  for (const k in tiles) { const t = tiles[k]; let bad = 0; for (let i = 0; i < 65536; i++) if (t[i] !== t[i]) bad++; if (bad > 6000) throw new Error('cop gaps'); }
  return tiles;
}
async function getDEM(D) {
  const z = Math.max(9, Math.min(15, Math.ceil(Math.log2(156543 * Math.cos(D.lat * Math.PI / 180) / D.dx)))), n = 2 ** z, W = 2 * Math.PI * R;
  const gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const x0 = Math.floor(gx(D.west) / 256), x1 = Math.floor(gx(D.east) / 256), y0 = Math.floor(gy(D.north) / 256), y1 = Math.floor(gy(D.south) / 256);
  let tiles = null, fl = null;
  try { if (S.cfg.dem === 'srtm') throw new Error('srtm chosen'); fl = await copTiles(D, z, x0, x1, y0, y1); D.demSrc = 'Copernicus GLO-30'; }
  catch (e) {
    tiles = {}; const jobs = [];
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push(loadTile(z, x, y).then((d) => { tiles[x + ',' + y] = d; }));
    await Promise.all(jobs); D.demSrc = 'SRTM';
  }
  const px = (X, Y) => {
    const tx = Math.floor(X / 256), ty = Math.floor(Y / 256), ix = Math.min(255, Math.max(0, Math.floor(X - tx * 256))), iy = Math.min(255, Math.max(0, Math.floor(Y - ty * 256)));
    if (fl) { const t = fl[tx + ',' + ty]; const v = t ? t[iy * 256 + ix] : NaN; return v === v ? v : 0; }
    const t = tiles[tx + ',' + ty]; if (!t) return 0;
    const o = (iy * 256 + ix) * 4; return t[o] * 256 + t[o + 1] + t[o + 2] / 256 - 32768;
  };
  const N = D.N, zz = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const X = gx(D.west + (i + 0.5) * D.cell) - 0.5, Y = gy(D.north - (j + 0.5) * D.cell) - 0.5;
    const fx = Math.floor(X), fy = Math.floor(Y), a = X - fx, b = Y - fy;
    zz[j * N + i] = (px(fx, fy) * (1 - a) + px(fx + 1, fy) * a) * (1 - b) + (px(fx, fy + 1) * (1 - a) + px(fx + 1, fy + 1) * a) * b;
  }
  if (D.dx > 40 || fl) return zz; // Copernicus is clean enough; smooth only SRTM
  // light smoothing of SRTM speckle (3x3 mean, one pass)
  const out = new Float32Array(zz);
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    let s = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) s += zz[(j + dj) * N + i + di];
    out[j * N + i] = s / 9;
  }
  return out;
}

/* ================= data: OpenStreetMap ================= */
async function getOSM(D) {
  const b = `${D.bbox.s},${D.bbox.w},${D.bbox.n},${D.bbox.e}`;
  const q = `[out:json][timeout:30];(way["railway"="rail"](${b});way["man_made"~"^(embankment|dyke)$"](${b});way["waterway"](${b});way["natural"~"^(water|wetland)$"](${b});relation["natural"~"^(water|wetland)$"](${b});way["landuse"](${b});way["leisure"~"^(park|pitch|garden|golf_course)$"](${b});way["natural"~"^(wood|scrub|grassland|sand|beach)$"](${b});way["building"](${b});way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|living_street)$"](${b}););out geom qt;`;
  // ask all mirrors at once, keep the first good answer
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
  try {
    return await Promise.any(OVERPASS.map(async (url) => {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      if (!r.ok) throw new Error('Overpass ' + r.status);
      const j = await r.json();
      if (!Array.isArray(j.elements) || (!j.elements.length && /error|timeout/i.test(j.remark || ''))) throw new Error('Overpass busy');
      return j.elements;
    }));
  } finally { clearTimeout(t); ctl.abort(); }
}

/* OpenStreetMap via OpenFreeMap vector tiles (fast CDN, no key); Overpass is the fallback */
let VTLIB = null, VTURL = null;
async function getVT(D) {
  if (!VTLIB) {
    const [a, b, tj] = await Promise.all([import('https://esm.sh/@mapbox/vector-tile@2.0.3'), import('https://esm.sh/pbf@4.0.1'), fetch('https://tiles.openfreemap.org/planet').then((r) => r.json())]);
    VTLIB = { VectorTile: a.VectorTile, Pbf: b.default }; VTURL = tj.tiles[0];
  }
  const z = 14, n = 2 ** z, tx = (lon) => Math.floor((lon + 180) / 360 * n), ty = (lat) => Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n);
  const jobs = [];
  for (let x = tx(D.bbox.w); x <= tx(D.bbox.e); x++) for (let y = ty(D.bbox.n); y <= ty(D.bbox.s); y++)
    jobs.push(fetch(VTURL.replace('{z}', z).replace('{x}', x).replace('{y}', y)).then((r) => r.arrayBuffer()).then((buf) => ({ x, y, vt: new VTLIB.VectorTile(new VTLIB.Pbf(buf)) })));
  const tiles = await Promise.all(jobs), els = [];
  const rings = (g) => g.type === 'Polygon' || g.type === 'MultiLineString' ? g.coordinates : g.type === 'MultiPolygon' ? g.coordinates.flat() : g.type === 'LineString' ? [g.coordinates] : [];
  const take = (t, layer, fn) => { const l = t.vt.layers[layer]; if (!l) return; for (let i = 0; i < l.length; i++) { const f = l.feature(i), gj = f.toGeoJSON(t.x, t.y, z), tags = fn(f.properties, gj.geometry.type); if (!tags) continue;
    // a multi-part building is many separate buildings: keep each one apart (merged, the 3D layer draws long smears)
    const parts = tags.building && gj.geometry.type === 'MultiPolygon' ? gj.geometry.coordinates.map((c) => ({ type: 'Polygon', coordinates: c })) : [gj.geometry];
    for (const g of parts) els.push({ type: 'vt', tags, rs: rings(g), poly: /Polygon/.test(g.type) }); } };
  const ROAD = { motorway: 'motorway', trunk: 'trunk', primary: 'primary', secondary: 'secondary', tertiary: 'tertiary', minor: 'residential', service: 'service' };
  for (const t of tiles) {
    take(t, 'water', (p) => ({ natural: 'water' }));
    take(t, 'waterway', (p) => ({ waterway: p.class }));
    take(t, 'landcover', (p) => p.class === 'wetland' ? { natural: 'wetland' } : p.class === 'wood' ? { natural: 'wood' } : ['grass', 'farmland', 'scrub'].includes(p.class) ? { landuse: 'grass' } : null);
    take(t, 'landuse', (p) => ['residential', 'commercial', 'industrial', 'retail', 'railway', 'military'].includes(p.class) ? { landuse: p.class } : ['cemetery', 'pitch', 'park', 'playground', 'stadium'].includes(p.class) ? { landuse: 'grass' } : null);
    take(t, 'park', () => ({ landuse: 'grass' }));
    take(t, 'building', (p) => ({ building: 'yes', height: String(p.render_height || 4) }));
    take(t, 'transportation', (p, type) => /Polygon/.test(type) ? null : p.class === 'rail' ? { railway: 'rail', bridge: p.brunnel === 'bridge' ? 'yes' : '' } : ROAD[p.class] ? { highway: ROAD[p.class], bridge: p.brunnel === 'bridge' ? 'yes' : '' } : null);
  }
  return els;
}
function osmLayers(els) {
  const L = { water: [], wetland: [], green: [], built: [], bld: [], roads: [], chan: [], bank: [], trees: [] };
  const roadW = { motorway: 14, trunk: 12, primary: 10, secondary: 8, tertiary: 7, residential: 5, unclassified: 5, living_street: 4, service: 3.5 };
  const chanW = { river: [14, 2.0], stream: [4, 1.0], canal: [6, 1.2], drain: [2.5, 0.7], ditch: [2, 0.6] };
  const ringsOf = (el) => {
    if (el.type === 'vt') return el.rs;
    if (el.type === 'way' && el.geometry) return [el.geometry.map((p) => [p.lon, p.lat])];
    if (el.type === 'relation' && el.members) return el.members.filter((m) => m.geometry && m.role !== 'inner').map((m) => m.geometry.map((p) => [p.lon, p.lat]));
    return [];
  };
  for (const el of els) {
    const t = el.tags || {}; const rs = ringsOf(el); if (!rs.length) continue;
    const closed = el.type === 'vt' ? el.poly : rs[0].length > 3 && rs[0][0][0] === rs[0].at(-1)[0] && rs[0][0][1] === rs[0].at(-1)[1];
    if (t.building) { const h = Math.min(120, el.type === 'vt' ? Math.max(3, +t.height || 4) : (+t['building:levels'] || (+t.height ? +t.height / 3 : 1)) * 3.2);
      if (el.type === 'relation') rs.forEach((r) => L.bld.push({ rings: [r], h })); else L.bld.push({ rings: rs, h }); continue; }
    if (t.waterway) {
      if (t.waterway === 'riverbank' || (closed && (el.type === 'relation' || el.type === 'vt'))) { L.water.push({ rings: rs }); continue; }
      const c = chanW[t.waterway]; if (c) L.chan.push({ rings: rs, w: c[0], burn: c[1], kind: t.waterway });
      continue;
    }
    if (t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin') { L.water.push({ rings: rs }); continue; }
    if (t.natural === 'wetland') { L.wetland.push({ rings: rs }); continue; }
    // railways and main roads usually sit on raised banks that hold water back (not on bridges)
    if (t.railway === 'rail' && t.bridge !== 'yes' && t.tunnel !== 'yes') { L.bank.push({ rings: rs, w: 10, h: 1.5 }); continue; }
    if (t.highway && roadW[t.highway]) { L.roads.push({ rings: rs, w: roadW[t.highway] }); if (['motorway', 'trunk', 'primary'].includes(t.highway) && t.bridge !== 'yes') L.bank.push({ rings: rs, w: roadW[t.highway], h: 0.5 }); continue; }
    if (t.natural === 'wood' || t.landuse === 'forest') { L.trees.push({ rings: rs }); L.green.push({ rings: rs }); continue; }
    if ((t.man_made === 'embankment' || t.man_made === 'dyke') && !closed) { L.bank.push({ rings: rs, w: 8, h: 1.5 }); continue; }
    if (['grass', 'forest', 'meadow', 'farmland', 'orchard', 'recreation_ground', 'cemetery', 'village_green', 'allotments', 'plant_nursery'].includes(t.landuse) || t.leisure || ['wood', 'scrub', 'grassland'].includes(t.natural)) { if (closed || el.type === 'relation') L.green.push({ rings: rs }); continue; }
    if (['residential', 'commercial', 'industrial', 'retail', 'construction', 'railway', 'military'].includes(t.landuse)) { if (closed || el.type === 'relation') L.built.push({ rings: rs }); continue; }
  }
  return L;
}
function rasterize(D, items, mode, widthKey) {
  const N = D.N, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const P = (lon, lat) => { const [x, y] = toM(lon, lat); return [(x - D.west) / D.cell, (D.north - y) / D.cell]; };
  for (const it of items) {
    g.beginPath();
    for (const r of it.rings) r.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    if (mode === 'fill') g.fill('evenodd'); else { g.lineWidth = Math.max(1, (widthKey ? it[widthKey] : 4) / D.dx); g.stroke(); }
  }
  const d = g.getImageData(0, 0, N, N).data, out = new Float32Array(N * N);
  for (let k = 0; k < N * N; k++) out[k] = d[k * 4 + 3] / 255;
  return out;
}
function burnGrid(D, chan) { // deepest burn per cell
  const out = new Float32Array(D.N * D.N);
  for (const depth of [0.6, 0.7, 1.0, 1.2, 2.0]) {
    const items = chan.filter((c) => c.burn === depth); if (!items.length) continue;
    const m = rasterize(D, items, 'line', 'w');
    for (let k = 0; k < m.length; k++) if (m[k] > 0.35) out[k] = Math.max(out[k], depth * Math.min(1, m[k] * 1.4));
  }
  return out;
}

/* ================= data: rain and rivers ================= */
function gumbel(maxima, T) {
  const n = maxima.length, mu = maxima.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(maxima.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1));
  const K = -Math.sqrt(6) / Math.PI * (0.5772 + Math.log(Math.log(T / (T - 1))));
  return mu + K * sd;
}
async function getRainClimate(lat, lon) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=1991-01-01&end_date=${UPTO}&daily=precipitation_sum&timezone=auto`;
  const r = await fetch(url); if (!r.ok) throw new Error('rain ' + r.status);
  const j = await r.json(); const t = j.daily.time, p = j.daily.precipitation_sum;
  const ann = {}, mon = new Array(12).fill(0), mm = Array.from({ length: 12 }, () => ({})); let maxDay = { v: 0, d: '' };
  for (let i = 0; i < t.length; i++) {
    const v = p[i] ?? 0, y = t[i].slice(0, 4), m = +t[i].slice(5, 7) - 1;
    ann[y] = Math.max(ann[y] || 0, v); mon[m] += v;
    const two = v + (i ? p[i - 1] ?? 0 : 0); mm[m][y] = Math.max(mm[m][y] || 0, v, two / Math.pow(2, 0.33)); // wettest day (or 2-day spell, as a 24 h equivalent) of each month and year
    if (v > maxDay.v) maxDay = { v, d: t[i] };
  }
  const years = Object.keys(ann).length, maxima = Object.values(ann);
  const P24 = {}; const coastal = lon > 38.4 && lon < 40.6 && lat > -11 && lat < -4.5; // ERA5 smooths out coastal convective storms
  for (const T of RP) P24[T] = Math.max(gumbel(maxima, T) * 1.3, coastal ? REGIONAL_P24[T] : 25); // 1.3: grid-to-point correction
  return { P24, monthly: mon.map((v) => v / years), monMax: mm.map((o) => Object.values(o).map((v) => v * 1.3)), maxDay, years, source: `ERA5 1991–${UPTO.slice(0, 4)} (Open-Meteo), Gumbel fit ×1.3` + (coastal ? ', not below coastal Tanzania design values' : '') };
}
async function getForecast(lat, lon) {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=precipitation&forecast_days=7&timezone=auto`);
  const j = await r.json(); const p = j.hourly.precipitation.map((v) => v || 0), t = j.hourly.time;
  let best = 0, bi = 0; for (let i = 0; i + 24 <= p.length; i++) { const s = p.slice(i, i + 24).reduce((a, b) => a + b, 0); if (s > best) { best = s; bi = i; } }
  return { hourly: p.slice(bi, bi + 24), start: t[bi], total: best };
}
async function getPastStorm(lat, lon, date) {
  // real floods in Dar follow several wet days: take the wettest 48 h around the date, plus the 5 days of rain before it
  const ds = (n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=${ds(-7)}&end_date=${ds(1)}&hourly=precipitation&timezone=auto`);
  const cal = calibFor([lon, lat]), mult = S.cfg.rainMult || (cal ? cal.rainMult : 1);
  const j = await r.json(); const p = (j.hourly?.precipitation || []).map((v) => (v || 0) * 1.3 * mult); // grid-to-point factor (+ test multiplier)
  const from = 6 * 24; // window must start on or after the day before the date
  let best = 0, bi = from; for (let i = from; i + 48 <= p.length; i++) { const s = p.slice(i, i + 48).reduce((a, b) => a + b, 0); if (s > best) { best = s; bi = i; } }
  let h = p.slice(bi, bi + 48); let lead = 0; while (h.length > 1 && h.at(-1) < 0.2) h.pop(); while (h.length > 1 && h[0] < 0.2) { h.shift(); lead++; }
  const p5 = p.slice(Math.max(0, bi - 120), bi).reduce((a, b) => a + b, 0) / 1.3 / mult; // antecedent 5-day rain (as recorded)
  // second opinion: NASA POWER (MERRA-2, bias-corrected), open, no login. Use whichever records more over the same 48 h.
  const era = h.reduce((a, b) => a + b, 0) / 1.3 / mult; let nasa = null;
  if (S.cfg.nasa !== false) try {
    const st = new Date(j.hourly.time[bi + lead] + ':00+03:00'), en = new Date(st.getTime() + h.length * 3600e3), f = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
    const q = await fetch(`https://power.larc.nasa.gov/api/temporal/hourly/point?parameters=PRECTOTCORR&community=AG&longitude=${lon.toFixed(3)}&latitude=${lat.toFixed(3)}&start=${f(st)}&end=${f(en)}&format=JSON&time-standard=UTC`);
    const v = (await q.json()).properties.parameter.PRECTOTCORR; let sum = 0;
    for (const [k, x] of Object.entries(v)) { const t = Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10)); if (t >= st.getTime() && t < en.getTime() && x > 0) sum += x; }
    nasa = sum;
  } catch (e) { /* NASA unreachable: ERA5 alone */ }
  // third opinion: NASA GPM IMERG satellite rain (half-hourly, through our server, which holds the NASA login)
  let imerg = null, imergSrc = null;
  if (S.cfg.imerg !== false) try {
    const st = new Date(j.hourly.time[bi + lead] + ':00+03:00'), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 30000);
    const q = await fetch(SB_URL + '/functions/v1/floodcheck-rain', { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ lat, lon, start: st.toISOString(), hours: h.length }) });
    clearTimeout(to); const g = await q.json(); if (q.ok && g.halfHourMm) { imerg = g.total; imergSrc = g.source; }
  } catch (e) { /* NASA IMERG not set up or unreachable */ }
  // use the record that saw the most rain (gauges show all three under-read big tropical downpours)
  const most = Math.max(era, nasa ?? 0, imerg ?? 0);
  if (most > era) h = h.map((x) => x * most / Math.max(era, 1));
  return { hourly: h, start: j.hourly.time[bi + lead], total: h.reduce((a, b) => a + b, 0), p5, era, nasa, imerg, imergSrc };
}
/* a whole real month: hourly rain, with long dry spells cut out so it runs fast */
async function getMonthStorm(lat, lon, ym) {
  const [y, m] = ym.split('-').map(Number), first = new Date(Date.UTC(y, m - 1, 1)), last = new Date(Date.UTC(y, m, 0));
  const pre = new Date(first.getTime() - 5 * 864e5), endD = new Date(Math.min(last.getTime(), new Date(UPTO).getTime())), iso = (d) => d.toISOString().slice(0, 10);
  if (endD < first) throw new Error('That month is not in the records yet.');
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=${iso(pre)}&end_date=${iso(endD)}&hourly=precipitation&timezone=auto`);
  if (!r.ok) throw new Error('rain archive ' + r.status);
  const j = await r.json(), cal = calibFor([lon, lat]), mult = S.cfg.rainMult || (cal ? cal.rainMult : 1);
  const p = (j.hourly?.precipitation || []).map((v) => (v || 0) * 1.3 * mult), tm = j.hourly.time, s0 = 5 * 24;
  const p5 = p.slice(0, s0).reduce((a, b) => a + b, 0) / 1.3 / mult;
  // keep an hour if it rained in it or in the 36 h before (water is still moving); tighten if the month is very wet
  let keep = [];
  for (const win of [24, 12, 6, 3]) {
    keep = []; for (let i = s0; i < p.length; i++) { let w = 0; for (let k = Math.max(0, i - win); k <= i; k++) w += p[k]; if (w >= 2) keep.push(i); }
    if (keep.length <= 240) break;
  }
  if (!keep.length) keep = [s0];
  const days = new Set(); for (let i = s0; i < p.length; i++) if (p[i] > 0.5) days.add(tm[i].slice(0, 10));
  return { hourly: keep.map((i) => p[i]), times: keep.map((i) => tm[i]), total: keep.reduce((a, i) => a + p[i], 0), monthTotal: p.slice(s0).reduce((a, b) => a + b, 0) / 1.3 / mult, p5, wetDays: days.size, ym };
}
async function getRiver(lat, lon) {
  const r = await fetch(`https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&daily=river_discharge&start_date=1984-01-01&end_date=${UPTO}`);
  if (!r.ok) throw new Error('river ' + r.status);
  const j = await r.json(); const t = j.daily.time, q = j.daily.river_discharge;
  const ann = {}, all = [];
  for (let i = 0; i < t.length; i++) if (q[i] != null) { const y = t[i].slice(0, 4); ann[y] = Math.max(ann[y] || 0, q[i]); all.push(q[i]); }
  all.sort((a, b) => a - b);
  const Q = {}; for (const T of RP) Q[T] = Math.max(0, gumbel(Object.values(ann), T));
  const byDay = {}; for (let i = 0; i < t.length; i++) if (q[i] != null) byDay[t[i]] = q[i];
  return { Q, median: all[Math.floor(all.length / 2)] || 0, byDay };
}
function hyetograph(P24, Dh) { // 10-min blocks, alternating block, peak at 40%
  const m = Dh * 6, cum = [0];
  for (let k = 1; k <= m; k++) cum.push(P24 * Math.pow((k / 6) / 24, 0.33));
  const inc = []; for (let k = 1; k <= m; k++) inc.push(cum[k] - cum[k - 1]);
  inc.sort((a, b) => b - a);
  const out = new Array(m).fill(0), pk = Math.floor(0.4 * m); let L = pk - 1, Rr = pk + 1; out[pk] = inc[0];
  for (let k = 1; k < m; k++) { if ((k % 2 === 1 && Rr < m) || L < 0) out[Rr++] = inc[k]; else out[L--] = inc[k]; }
  return out;
}

/* ================= hydrology: terrain analysis ================= */
class Heap {
  constructor(n) { this.k = new Float64Array(n); this.v = new Int32Array(n); this.n = 0; }
  push(k, v) { let i = this.n++; const K = this.k, V = this.v; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() {
    const K = this.k, V = this.v, top = V[0], k = K[--this.n], v = V[this.n]; let i = 0;
    for (;;) { let l = 2 * i + 1; if (l >= this.n) break; const r = l + 1; if (r < this.n && K[r] < K[l]) l = r; if (K[l] >= k) break; K[i] = K[l]; V[i] = V[l]; i = l; }
    K[i] = k; V[i] = v; return top;
  }
}
function hydro(z, N, dx, sea, chanMask) {
  const C = N * N, fill = new Float32Array(z), closed = new Uint8Array(C), order = new Int32Array(C), H = new Heap(C);
  let k = 0;
  for (let c = 0; c < C; c++) { const i = c % N, j = (c / N) | 0; if (i === 0 || j === 0 || i === N - 1 || j === N - 1 || sea[c]) { closed[c] = 1; H.push(fill[c], c); } }
  const DI = [-1, 0, 1, -1, 1, -1, 0, 1], DJ = [-1, -1, -1, 0, 0, 1, 1, 1], DD = [Math.SQRT2, 1, Math.SQRT2, 1, 1, Math.SQRT2, 1, Math.SQRT2];
  while (H.n) {
    const c = H.pop(); order[k++] = c; const i = c % N, j = (c / N) | 0;
    for (let d = 0; d < 8; d++) { const ii = i + DI[d], jj = j + DJ[d]; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const nb = jj * N + ii; if (closed[nb]) continue; closed[nb] = 1; fill[nb] = Math.max(z[nb], fill[c] + 1e-3); H.push(fill[nb], nb); }
  }
  const rcv = new Int32Array(C).fill(-1);
  for (let c = 0; c < C; c++) {
    const i = c % N, j = (c / N) | 0; if (i === 0 || j === 0 || i === N - 1 || j === N - 1 || sea[c]) continue;
    let best = 0, bi = -1;
    for (let d = 0; d < 8; d++) { const nb = (j + DJ[d]) * N + i + DI[d]; const s = (fill[c] - fill[nb]) / DD[d]; if (s > best) { best = s; bi = nb; } }
    rcv[c] = bi;
  }
  const acc = new Float32Array(C).fill(1);
  for (let q = C - 1; q >= 0; q--) { const c = order[q]; if (rcv[c] >= 0) acc[rcv[c]] += acc[c]; }
  const thr = 50000 / (dx * dx); // 5 ha catchment = a stream
  const drain = new Uint8Array(C), dElev = new Float32Array(C), hand = new Float32Array(C);
  for (let q = 0; q < C; q++) {
    const c = order[q];
    drain[c] = acc[c] >= thr || chanMask[c] > 0 || sea[c] ? 1 : 0;
    dElev[c] = drain[c] || rcv[c] < 0 ? z[c] : dElev[rcv[c]];
    hand[c] = Math.max(0, z[c] - dElev[c]);
  }
  const dep = new Float32Array(C); for (let c = 0; c < C; c++) dep[c] = Math.max(0, fill[c] - z[c] - 0.02);
  return { fill, rcv, acc, drain, hand, dep, thr };
}

/* ================= hydraulics: 2D flood model (web worker) ================= */
function simWorkerSrc() {
  self.onmessage = function (e) {
    const d = e.data, N = d.N, dx = d.dx, z = d.z, nn = d.n, cn = d.cn, sea = d.sea, drain = d.drain, rain = d.rain, g = 9.81;
    const C = N * N, h = new Float32Array(C), qx = new Float32Array((N + 1) * N), qy = new Float32Array(N * (N + 1));
    const S = new Float32Array(C), fcap = new Float32Array(C), cq = new Float32Array(C), maxh = new Float32Array(C), wet = new Float32Array(C);
    let seaMax = 0.05;
    for (let c = 0; c < C; c++) {
      S[c] = 25400 / Math.max(30, Math.min(99.5, cn[c])) - 254;
      fcap[c] = sea[c] ? 0 : Math.min(8, Math.max(0, (95 - cn[c]) * 0.25)) / 3600000; // m/s: CN 75 ≈ 5 mm/h, CN 90 ≈ 1 mm/h
      if (sea[c]) { h[c] = Math.max(0, d.seaLevel - z[c]); seaMax = Math.max(seaMax, h[c]); }
    }
    const T = d.hours * 3600, inf = d.inflow || [], OUT = 0.07; // sqrt(0.005) boundary slope
    let t = 0, cumP = 0, nextF = 0, hmax = seaMax, step = 0;
    function frame() { // depth + flow velocity (m/s) at cell centres
      const u = new Float32Array(C), v = new Float32Array(C);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i, hh = Math.max(h[c], 0.05), fx = j * (N + 1) + i; u[c] = 0.5 * (qx[fx] + qx[fx + 1]) / hh; v[c] = 0.5 * (qy[c] + qy[c + N]) / hh; }
      self.postMessage({ type: 'frame', t, h: h.slice(), u, v }, [u.buffer, v.buffer]);
    }
    while (t < T) {
      const dt = Math.min(0.7 * dx / Math.sqrt(g * Math.max(hmax, 0.05)), 20);
      if (!d.quick && t >= nextF) { frame(); nextF += d.frameEvery; }
      const blk = Math.floor(t / 600), rate = blk < rain.length ? rain[blk] / 600 : 0, P = cumP + rate * dt;
      if (rate > 0) for (let c = 0; c < C; c++) {
        if (sea[c]) continue; const s = S[c], ia = 0.2 * s;
        const q = P > ia ? (P - ia) * (P - ia) / (P + 0.8 * s) : 0; h[c] += (q - cq[c]) / 1000; cq[c] = q;
      }
      cumP = P;
      // drains: full while it rains hard on soaked ground, then they empty again
      const dRate = rate > 0.5 / 600 && d.drainFullInRain ? 0 : d.drainRate;
      if (dRate > 0) { const loss = dRate * dt; for (let c = 0; c < C; c++) if (drain[c] && h[c] > 0) h[c] = h[c] > loss ? h[c] - loss : 0; }
      // standing water keeps soaking into open ground at the soil's final rate (run-on infiltration)
      if (d.pondLoss !== false) for (let c = 0; c < C; c++) if (h[c] > 0 && fcap[c] > 0) { const l = fcap[c] * dt; h[c] = h[c] > l ? h[c] - l : 0; }
      for (let s = 0; s < inf.length; s++) { const I = inf[s], kq = Math.min(I.q.length - 1, blk), v = I.q[kq] * dt / (dx * dx) / I.idx.length; for (let m = 0; m < I.idx.length; m++) h[I.idx[m]] += v; }
      for (let j = 0; j < N; j++) {
        const r = j * N, fr = j * (N + 1);
        for (let i = 1; i < N; i++) {
          const a = r + i - 1, b = a + 1, f = fr + i, za = z[a], zb = z[b], ea = za + h[a], eb = zb + h[b];
          const hf = (ea > eb ? ea : eb) - (za > zb ? za : zb);
          if (hf <= 0.002) { qx[f] = 0; continue; }
          const n2 = 0.5 * (nn[a] + nn[b]), q0 = qx[f];
          let q = (q0 - g * hf * dt * (eb - ea) / dx) / (1 + g * dt * n2 * n2 * Math.abs(q0) / (hf * hf * Math.cbrt(hf)));
          const lim = hf * Math.sqrt(g * hf); if (q > lim) q = lim; else if (q < -lim) q = -lim; qx[f] = q;
        }
        const a0 = r, aN = r + N - 1;
        qx[fr] = h[a0] > 0.005 && !sea[a0] ? -Math.pow(h[a0], 5 / 3) * OUT / nn[a0] : 0;
        qx[fr + N] = h[aN] > 0.005 && !sea[aN] ? Math.pow(h[aN], 5 / 3) * OUT / nn[aN] : 0;
      }
      for (let j = 1; j < N; j++) for (let i = 0; i < N; i++) {
        const a = (j - 1) * N + i, b = a + N, f = j * N + i, za = z[a], zb = z[b], ea = za + h[a], eb = zb + h[b];
        const hf = (ea > eb ? ea : eb) - (za > zb ? za : zb);
        if (hf <= 0.002) { qy[f] = 0; continue; }
        const n2 = 0.5 * (nn[a] + nn[b]), q0 = qy[f];
        let q = (q0 - g * hf * dt * (eb - ea) / dx) / (1 + g * dt * n2 * n2 * Math.abs(q0) / (hf * hf * Math.cbrt(hf)));
        const lim = hf * Math.sqrt(g * hf); if (q > lim) q = lim; else if (q < -lim) q = -lim; qy[f] = q;
      }
      for (let i = 0; i < N; i++) {
        const a0 = i, aN = (N - 1) * N + i;
        qy[i] = h[a0] > 0.005 && !sea[a0] ? -Math.pow(h[a0], 5 / 3) * OUT / nn[a0] : 0;
        qy[N * N + i] = h[aN] > 0.005 && !sea[aN] ? Math.pow(h[aN], 5 / 3) * OUT / nn[aN] : 0;
      }
      hmax = seaMax;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const c = j * N + i;
        if (sea[c]) { h[c] = Math.max(0, d.seaLevel - z[c]); continue; }
        const fx = j * (N + 1) + i; let v = h[c] + dt * (qx[fx] - qx[fx + 1] + qy[c] - qy[c + N]) / dx;
        if (v < 0) v = 0; h[c] = v;
        if (v > maxh[c]) maxh[c] = v; if (v > 0.15) wet[c] += dt; if (v > hmax) hmax = v;
      }
      t += dt; step++;
      if (step % 150 === 0) self.postMessage({ type: 'progress', t, T });
    }
    if (!d.quick) frame();
    self.postMessage({ type: 'done', maxh, wet, steps: step }, [maxh.buffer, wet.buffer]);
  };
}
const WORKER_URL = URL.createObjectURL(new Blob(['(' + simWorkerSrc.toString() + ')()'], { type: 'text/javascript' }));
function runSim(job, onFrame, onProgress) {
  return new Promise((resolve, reject) => {
    const w = new Worker(WORKER_URL);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'frame') onFrame?.(m); else if (m.type === 'progress') onProgress?.(m);
      else if (m.type === 'done') { w.terminate(); resolve(m); }
    };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message)); };
    w.postMessage(job);
  });
}


/* ================= upstream catchments (regional 16 km terrain) ================= */
async function getUpstreamDEM(D) {
  const RN = 224, Rg = makeDomain(D.lon, D.lat, 64, RN); // 64 km box (~290 m cells): whole catchments of town rivers like the Msimbazi
  const zr = await getDEM(Rg); return { Rg, zr };
}
function upstreamEntries({ Rg, zr }, D, z, sea) {
  const RN = Rg.N, C = RN * RN, seaR = new Uint8Array(C); for (let c = 0; c < C; c++) seaR[c] = zr[c] <= 0 ? 1 : 0;
  const hy = hydro(zr, RN, Rg.dx, seaR, new Float32Array(C));
  // highest ground upstream of each cell, for the slope
  const top = new Float32Array(zr); const order = [...Array(C).keys()].sort((a, b) => hy.fill[b] - hy.fill[a]);
  for (const c of order) if (hy.rcv[c] >= 0) top[hy.rcv[c]] = Math.max(top[hy.rcv[c]], top[c]);
  const inside = (c) => { const x = Rg.west + ((c % RN) + 0.5) * Rg.cell, y = Rg.north - (((c / RN) | 0) + 0.5) * Rg.cell; return x > D.west && x < D.east && y > D.south && y < D.north; };
  const A1 = (Rg.dx * Rg.dx) / 1e6, raw = [];
  for (let c = 0; c < C; c++) {
    const r = hy.rcv[c]; if (r < 0 || inside(c) || !inside(r)) continue;
    const A = hy.acc[c] * A1; if (A < 0.3) continue;
    const Lkm = 1.4 * Math.pow(A, 0.6), Sl = Math.max(0.002, (top[c] - zr[c]) / (Lkm * 1000));
    const tc = 0.0195 * Math.pow(Lkm * 1000, 0.77) * Math.pow(Sl, -0.385) / 60; // Kirpich, hours
    const x = Rg.west + ((r % RN) + 0.5) * Rg.cell, y = Rg.north - (((r / RN) | 0) + 0.5) * Rg.cell;
    const i = Math.min(D.N - 3, Math.max(2, Math.floor((x - D.west) / D.cell))), j = Math.min(D.N - 3, Math.max(2, Math.floor((D.north - y) / D.cell)));
    raw.push({ A, tc, i, j });
  }
  raw.sort((a, b) => b.A - a.A);
  const keep = [];
  for (const e of raw) if (!keep.some((k) => Math.hypot(k.i - e.i, k.j - e.j) < 6)) keep.push(e);
  return keep.slice(0, 8).map((e) => {
    // put the water in the lowest cells near the entry
    const cand = []; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const c = (e.j + dj) * D.N + e.i + di; if (!sea[c]) cand.push(c); }
    cand.sort((a, b) => z[a] - z[b]);
    return { ...e, idx: cand.slice(0, 3) };
  });
}
function coarsen(c) {
  const N = c.N, M = N >> 1, C = M * M, o = { N: M, dx: c.dx * 2, seaLevel: c.seaLevel, drainRate: c.drainRate, drainFullInRain: c.drainFullInRain, pondLoss: c.pondLoss, z: new Float32Array(C), n: new Float32Array(C), cn: new Float32Array(C), sea: new Uint8Array(C), drain: new Uint8Array(C) };
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = j * M + i, a = [2 * j * N + 2 * i, 2 * j * N + 2 * i + 1, (2 * j + 1) * N + 2 * i, (2 * j + 1) * N + 2 * i + 1];
    let zs = 0, zmin = 1e9, ns = 0, cs = 0, ss = 0, ds = 0;
    for (const q of a) { zs += c.z[q]; zmin = Math.min(zmin, c.z[q]); ns += c.n[q]; cs += c.cn[q]; ss += c.sea[q]; ds += c.drain[q]; }
    o.z[k] = 0.5 * (zs / 4) + 0.5 * zmin; // keep channels and hollows
    o.n[k] = ns / 4; o.cn[k] = cs / 4; o.sea[k] = ss >= 2 ? 1 : 0; o.drain[k] = ds >= 2 ? 1 : 0;
  }
  return o;
}



/* buildings coloured by how deep the water gets around them */
function bldData(depth) {
  return { type: 'FeatureCollection', features: (S.bld || []).map(({ b, cells }) => { let d = 0; if (depth) for (const c of cells) d = Math.max(d, depth[c]); return { type: 'Feature', properties: { h: b.h, d: +d.toFixed(2) }, geometry: { type: 'Polygon', coordinates: b.rings } }; }) };
}
function styleBuildings(depth) {
  if (!S.bld || !map.getSource('bld')) return;
  map.getSource('bld').setData(bldData(depth || S.peakH));
  map.setLayoutProperty('bld2d', 'visibility', $('#wstyle').value === 'mud' ? 'none' : 'visible');
}
/* ================= realistic water renderer ================= */
const RES = innerWidth < 900 ? 640 : 768; // lighter on phones
const ENG = [[0.03, [30, 90, 255]], [0.2, [0, 190, 235]], [0.5, [40, 200, 90]], [1.0, [250, 215, 0]], [2.0, [230, 30, 30]]];
const BLUE = [[0.03, [170, 235, 255]], [0.3, [60, 170, 240]], [1.0, [20, 90, 200]], [2.0, [10, 45, 150]]];
function ramp(R, d) { if (d <= R[0][0]) return R[0][1]; for (let k = 1; k < R.length; k++) if (d <= R[k][0]) { const [d0, c0] = R[k - 1], [d1, c1] = R[k], f = (d - d0) / (d1 - d0); return [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f]; } return R.at(-1)[1]; }
const NOISE = (() => { // tileable 256² value noise, 3 octaves: the water surface texture
  const S0 = 256, out = new Float32Array(S0 * S0), rnd = (n) => { const r = new Float32Array(n * n); for (let k = 0; k < n * n; k++) r[k] = Math.random(); return r; };
  for (const [n, w] of [[16, 0.5], [32, 0.3], [64, 0.2]]) {
    const g = rnd(n), f = S0 / n;
    for (let y = 0; y < S0; y++) for (let x = 0; x < S0; x++) {
      const gx = x / f, gy = y / f, x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % n) * n + x0 % n], b = g[(y0 % n) * n + (x0 + 1) % n], c = g[((y0 + 1) % n) * n + x0 % n], d = g[((y0 + 1) % n) * n + (x0 + 1) % n];
      out[y * S0 + x] += w * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
    }
  }
  return out;
})();
let HI = null; // building footprints at render resolution: water goes around roofs
function buildHiMasks(D, L) {
  const c = document.createElement('canvas'); c.width = c.height = RES;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff';
  const k = RES / D.N, P = (lon, lat) => { const [x, y] = toM(lon, lat); return [(x - D.west) / D.cell * k, (D.north - y) / D.cell * k]; };
  for (const b of L.bld) { g.beginPath(); for (const r of b.rings) r.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.fill(); }
  const d = g.getImageData(0, 0, RES, RES).data; HI = new Uint8Array(RES * RES); for (let q = 0; q < RES * RES; q++) HI[q] = d[q * 4 + 3] > 140 ? 1 : 0;
}

/* tree canopy from the satellite photo: tree tops stay above the flood, like in real aerial pictures */
async function addCanopy(D) {
  const z = D.dx * D.N > 2600 ? 16 : 17, n = 2 ** z, W = 2 * Math.PI * R;
  const gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const X0 = gx(D.west), X1 = gx(D.east), Y0 = gy(D.north), Y1 = gy(D.south);
  const tx0 = Math.floor(X0 / 256), tx1 = Math.floor(X1 / 256), ty0 = Math.floor(Y0 / 256), ty1 = Math.floor(Y1 / 256);
  const cv = document.createElement('canvas'); cv.width = RES; cv.height = RES;
  const g = cv.getContext('2d', { willReadFrequently: true }); const sx = RES / (X1 - X0), sy = RES / (Y1 - Y0);
  const jobs = [];
  for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) jobs.push(fetch(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`).then((r) => r.blob()).then(createImageBitmap).then((bm) => g.drawImage(bm, (x * 256 - X0) * sx, (y * 256 - Y0) * sy, 256 * sx + 1, 256 * sy + 1)));
  await Promise.all(jobs);
  if (S.model?.D !== D || !HI) return;
  const px = g.getImageData(0, 0, RES, RES).data;
  // tree crowns are dark green AND rough (light and shadow inside the crown); grass is smooth and lighter
  const lum = new Float32Array(RES * RES); for (let q = 0; q < RES * RES; q++) lum[q] = (px[q * 4] + px[q * 4 + 1] + px[q * 4 + 2]) / 3;
  for (let y = 2; y < RES - 2; y++) for (let x = 2; x < RES - 2; x++) {
    const q = y * RES + x, r = px[q * 4], gg = px[q * 4 + 1], b = px[q * 4 + 2], v = lum[q];
    if (HI[q] || !(gg > r + 8 && gg >= b && v < 90 && v > 15)) continue;
    let rough = 0; for (const o of [-2, 2, -2 * RES, 2 * RES, -2 * RES - 2, 2 * RES + 2]) rough += Math.abs(lum[q + o] - v);
    if (rough > 55) HI[q] = 2;
  }
  // remove single speckles, keep crowns
  const out = HI.slice();
  for (let y = 1; y < RES - 1; y++) for (let x = 1; x < RES - 1; x++) { const q = y * RES + x; if (HI[q] !== 2) continue; let k = 0; for (const o of [-1, 1, -RES, RES]) if (HI[q + o]) k++; if (k < 2) out[q] = 0; }
  // close small gaps inside crowns
  const grown = out.slice();
  for (let y = 1; y < RES - 1; y++) for (let x = 1; x < RES - 1; x++) { const q = y * RES + x; if (out[q]) continue; let k = 0; for (const o of [-1, 1, -RES, RES]) if (out[q + o] === 2) k++; if (k >= 3) grown[q] = 2; }
  HI = grown; drawOverlay();
  findRoofs(D, px, lum);
}

/* AI roof finder: metal and tile roofs on the photo that OpenStreetMap does not have yet (user must confirm) */
function findRoofs(D, px, lum) {
  const P = RES * RES, roof = new Uint8Array(P), m = D.cell * D.N / RES;
  for (let y = 1; y < RES - 1; y++) for (let x = 1; x < RES - 1; x++) {
    const q = y * RES + x; if (HI[q]) continue;
    const r = px[q * 4], g = px[q * 4 + 1], b = px[q * 4 + 2], v = lum[q];
    const smooth = Math.abs(lum[q - 1] - v) + Math.abs(lum[q + 1] - v) + Math.abs(lum[q - RES] - v) + Math.abs(lum[q + RES] - v) < 36;
    const red = r > g + 25 && r > b + 30 && r > 100, blue = b > r + 20 && b > g, teal = g > r + 20 && b > r + 20 && Math.abs(g - b) < 30, metal = Math.abs(r - g) < 12 && Math.abs(g - b) < 14 && v > 150;
    if (smooth && (red || blue || teal || metal)) roof[q] = 1;
  }
  const seen = new Uint8Array(P), out = [], [sx, sy] = toM(S.site[0], S.site[1]);
  for (let q0 = 0; q0 < P; q0++) {
    if (!roof[q0] || seen[q0]) continue;
    const st = [q0]; seen[q0] = 1; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, osm = 0;
    while (st.length) { const q = st.pop(), x = q % RES, y = (q / RES) | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const o of [-1, 1, -RES, RES]) { const w = q + o; if (w >= 0 && w < P && roof[w] && !seen[w]) { seen[w] = 1; st.push(w); } } }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (HI[y * RES + x] === 1) osm++;
    const bw = (x1 - x0 + 1) * m, bh = (y1 - y0 + 1) * m, area = n * m * m, fillr = n / ((x1 - x0 + 1) * (y1 - y0 + 1));
    if (area < 25 || area > 900 || fillr < 0.55 || Math.max(bw, bh) / Math.min(bw, bh) > 3.5 || osm > 0.1 * n) continue;
    const W = D.west + x0 * m, E = D.west + (x1 + 1) * m, Nn = D.north - y0 * m, Ss = D.north - (y1 + 1) * m;
    if (Math.hypot((W + E) / 2 - sx, (Nn + Ss) / 2 - sy) > 300) continue;
    out.push({ rings: [[toLL(W, Nn), toLL(E, Nn), toLL(E, Ss), toLL(W, Ss), toLL(W, Nn)]], area });
  }
  S.aiBld = out.slice(0, 200); showAiBld();
  if (S.result && S.result.D === D) renderResults(S.result);
}
function showAiBld() {
  const fc = { type: 'FeatureCollection', features: (S.aiBld || []).map((a) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: a.rings } })) };
  if (map.getSource('aibld')) map.getSource('aibld').setData(fc);
  else { map.addSource('aibld', { type: 'geojson', data: fc }); map.addLayer({ id: 'aibld', type: 'line', source: 'aibld', paint: { 'line-color': '#f1c21b', 'line-width': 2, 'line-dasharray': [2, 1.5] } }); }
}
function renderWater(M, F) {
  const N = M.D.N, z = M.z, sea = M.sea, G = floodCanvas.getContext('2d');
  if (!F) { G.clearRect(0, 0, RES, RES); const src = map.getSource('flood'); if (src) { src.play(); map.once('render', () => src.pause()); } return; }
  const h = F.h, u = F.u, v = F.v, ever = F.ever, C = N * N;
  // per-cell light from the water surface slope (sun from the north-west)
  const shade = new Float32Array(C);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i, e = z[c] + h[c], eR = i < N - 1 ? z[c + 1] + h[c + 1] : e, eD = j < N - 1 ? z[c + N] + h[c + N] : e;
    shade[c] = Math.max(-0.2, Math.min(0.2, ((e - eR) + (e - eD)) * 0.6));
  }
  // water level, extended one cell past the wet edge, so the shoreline is drawn where the water plane meets the ground
  const eta = new Float32Array(C);
  for (let c = 0; c < C; c++) eta[c] = h[c] > 0.02 ? z[c] + h[c] : -1e9;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i; if (eta[c] > -1e8) continue; let m = -1e9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const q = jj * N + ii; if (h[q] > 0.02 && z[q] + h[q] > m) m = z[q] + h[q]; }
    eta[c] = m > -1e8 ? Math.min(m, z[c] + 0.3) : z[c] - 0.5;
  }
  const img = G.createImageData(RES, RES), px = img.data, s = N / RES, ph = ripple, style = $('#wstyle').value;
  for (let py = 0; py < RES; py++) {
    const gy = (py + 0.5) * s - 0.5, j0 = Math.max(0, Math.min(N - 2, Math.floor(gy))), fy = Math.min(1, Math.max(0, gy - j0));
    for (let qx = 0; qx < RES; qx++) {
      const o = (py * RES + qx) * 4;
      if (HI && (HI[py * RES + qx] === 1 || (HI[py * RES + qx] === 2 && style === 'mud'))) continue; // roofs and tree crowns stay above the water
      const gx = (qx + 0.5) * s - 0.5, i0 = Math.max(0, Math.min(N - 2, Math.floor(gx))), fx = Math.min(1, Math.max(0, gx - i0));
      const c = j0 * N + i0;
      if (sea[c] && sea[c + 1] && sea[c + N]) continue;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const d = (eta[c] - z[c]) * w00 + (eta[c + 1] - z[c + 1]) * w10 + (eta[c + N] - z[c + N]) * w01 + (eta[c + N + 1] - z[c + N + 1]) * w11;
      if (d < 0.03) { // dry again: leave a dark wet mud mark where water was
        const m = ever ? (ever[c] * (1 - fx) + ever[c + 1] * fx) * (1 - fy) + (ever[c + N] * (1 - fx) + ever[c + N + 1] * fx) * fy : 0;
        if (m > 0.06 && style === 'mud') { px[o] = 74; px[o + 1] = 58; px[o + 2] = 36; px[o + 3] = Math.min(110, 40 + m * 160); }
        continue;
      }
      const cc = fy > 0.5 ? (fx > 0.5 ? c + N + 1 : c + N) : (fx > 0.5 ? c + 1 : c);
      const uu = u ? u[cc] : 0, vv = v ? v[cc] : 0, sp = Math.min(2, Math.hypot(uu, vv));
      // surface texture drifts with the flow: ripples move the way the model says the water moves
      const tx = ((qx * 1.3 - uu * ph * 9) | 0) & 255, ty = ((py * 1.3 - vv * ph * 9) | 0) & 255;
      const n1 = NOISE[ty * 256 + tx], n2 = NOISE[(((py * 3.1 - vv * ph * 22) | 0) & 255) * 256 + (((qx * 3.1 - uu * ph * 22) | 0) & 255)];
      const t = Math.min(1, d / 1.6), edge = Math.min(1, (d - 0.03) / 0.12);
      let r, g, b, a, L;
      if (style === 'mud') {
        // muddy brown, the colour of silt-laden flood water seen from above, darker when deep;
        // deeper and more solid than dusty ground so shallow street water still stands out on the satellite
        r = 172 - 58 * t; g = 128 - 48 * t; b = 74 - 30 * t;
        L = 1 + shade[cc] * 0.7 + (n1 - 0.5) * 0.12 + (sp > 0.2 ? (n2 - 0.5) * 0.32 * Math.min(1, sp) : 0);
        if (n2 > 0.8 && sp > 0.5) L += 0.18; // light streaks where the current is fast
        if (HI) { // roofs cast a shadow on the water to the south-east, and water darkens against walls
          const sx = qx - 4, sy = py - 4; if (sx >= 0 && sy >= 0 && HI[sy * RES + sx]) L *= 0.7;
          else if ((qx > 0 && HI[py * RES + qx - 1]) || (py > 0 && HI[(py - 1) * RES + qx])) L *= 0.85;
        }
        if (edge < 1) L += 0.35 * (1 - edge); // a light rim where the water meets dry ground
        a = Math.min(0.97, 0.78 + 0.8 * d) * (0.55 + 0.45 * edge);
      } else {
        const col = ramp(style === 'eng' ? ENG : BLUE, d); r = col[0]; g = col[1]; b = col[2];
        L = 1 + shade[cc] * 0.6 + (n1 - 0.5) * 0.08;
        if (sp > 0.3 && n2 > 0.72) L += 0.45 * Math.min(1, sp); // flow streaks show speed and direction
        a = (style === 'eng' ? 0.78 : 0.82) * (0.45 + 0.55 * edge);
      }
      px[o] = Math.min(255, r * L); px[o + 1] = Math.min(255, g * L); px[o + 2] = Math.min(255, b * L);
      px[o + 3] = 255 * a;
    }
  }
  G.putImageData(img, 0, 0);
  const src = map.getSource('flood'); if (src) { src.play(); map.once('render', () => src.pause()); }
}

/* ================= overlay drawing ================= */
const DEPTH_STOPS = [[0.03, [150, 215, 255, 0.0]], [0.06, [120, 200, 255, 0.45]], [0.3, [45, 145, 235, 0.65]], [1.0, [15, 85, 195, 0.8]], [2.5, [8, 38, 115, 0.9]]];
function depthColor(dv) {
  if (dv < DEPTH_STOPS[0][0]) return null;
  for (let s = 1; s < DEPTH_STOPS.length; s++) if (dv <= DEPTH_STOPS[s][0]) {
    const [d0, c0] = DEPTH_STOPS[s - 1], [d1, c1] = DEPTH_STOPS[s], f = (dv - d0) / (d1 - d0);
    return c0.map((v, k) => v + (c1[k] - v) * f);
  }
  return DEPTH_STOPS.at(-1)[1];
}
function paint(N, fn) {
  smallCanvas.width = smallCanvas.height = N;
  const g = smallCanvas.getContext('2d'), img = g.createImageData(N, N), px = img.data;
  for (let c = 0; c < N * N; c++) { const col = fn(c); if (!col) continue; const o = c * 4; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = col[3] * 255; }
  g.putImageData(img, 0, 0);
  const G = floodCanvas.getContext('2d'); G.clearRect(0, 0, RES, RES); G.imageSmoothingEnabled = true; G.imageSmoothingQuality = 'high';
  G.drawImage(smallCanvas, 0, 0, RES, RES);
  const src = map.getSource('flood'); // upload the new picture once, then stop re-uploading
  if (src) { src.play(); map.once('render', () => src.pause()); }
}
let currentF = null, ripple = 0;
function drawOverlay() {
  const M = S.model; if (!M || !map.getSource('flood')) return;
  const mode = $('#anal').value, N = M.D.N, z = M.z;
  $('#legend').style.display = mode === 'none' ? 'none' : 'block';
  if (mode === 'none') { paint(N, () => null); return; }
  if (mode === 'flood') {
    const st = $('#wstyle').value;
    if (st === 'mud') legend('Flood water depth', 'linear-gradient(90deg,rgba(201,166,110,.55),rgb(176,134,74),rgb(140,100,50),rgb(96,66,32))', ['5 cm', '30 cm', '1 m', '2 m+']);
    else if (st === 'eng') legend('Water depth · buildings: water around them', 'linear-gradient(90deg,#1e5aff,#00bee9,#28c85a,#fad700,#e61e1e)', ['0', '20 cm', '50 cm', '1 m', '2 m+']);
    else legend('Water depth', 'linear-gradient(90deg,#aaebff,#3caaf0,#145ac8,#0a2d96)', ['0', '30 cm', '1 m', '2 m+']);
    renderWater(M, currentF);
  } else if (mode === 'hand') {
    legend('Height above nearest stream', 'linear-gradient(90deg,#da1e28,#ff832b,#f1c21b,rgba(241,194,27,.2))', ['0 m', '1 m', '3 m', '6 m+']);
    paint(N, (c) => { const v = M.hy.hand[c]; if (M.sea[c] || v > 6) return null; return v < 1 ? [218, 30, 40, 0.6] : v < 3 ? [255, 131, 43, 0.5] : [241, 194, 27, 0.35 * (1 - (v - 3) / 3) + 0.1]; });
  } else if (mode === 'flow') {
    legend('Where rain water flows', 'linear-gradient(90deg,rgba(130,200,255,.4),#1192e8,#002d9c)', ['small', '', 'stream']);
    const lt = Math.log(M.hy.thr);
    paint(N, (c) => { const a = M.hy.acc[c]; if (a < 15 || M.sea[c]) return null; const f = Math.min(1, Math.log(a) / lt); return [17 * (1 - f) + 0, 146 * (1 - f) + 45 * f, 232 * (1 - f) + 156 * f, 0.25 + 0.7 * f]; });
  } else if (mode === 'ponds') {
    legend('Low spots where water stays', 'linear-gradient(90deg,rgba(165,110,255,.3),#6929c4)', ['10 cm', '', '1 m+']);
    paint(N, (c) => { const v = M.hy.dep[c]; if (v < 0.1 || M.sea[c]) return null; const f = Math.min(1, v); return [105, 41, 196, 0.3 + 0.6 * f]; });
  }
}
function legend(title, grad, labs) {
  $('#legend').innerHTML = `<b>${title}</b><div class="ramp" style="background:${grad}"></div><div class="lab">${labs.map((l) => `<span>${l}</span>`).join('')}</div>`;
}

/* ================= the assessment ================= */
const CN_TABLE = { // soil A B C D
  green: { A: 45, B: 66, C: 77, D: 83 }, built: { A: 77, B: 85, C: 90, D: 92 }, mixed: { A: 63, B: 77, C: 85, D: 88 }, wetland: { A: 90, B: 90, C: 92, D: 94 },
};
$('#runBtn').onclick = () => runAssessment().catch((e) => { console.error(e); setBusy(false); $('#results').hidden = false; $('#results').innerHTML = `<div class="sec"><div class="note err"><b>Could not finish.</b> ${esc(e.message)}. Check your internet and try again, or choose a smaller area.</div></div>`; });
function setBusy(b) { $('#runBtn').disabled = b; $('#runBtn').firstChild.textContent = b ? 'Working… ' : 'Check my land '; }

async function runAssessment() {
  if (!S.site) return;
  await mapReady; // map layers must exist before the run draws on them
  $('#stepper [data-step="4"]').disabled = false; goStep(4, true); maji('<b>Working on it.</b> I’m building the ground, the rain and the rivers, then letting the water flow. Watch the map: the flood appears as it happens.');
  setBusy(true); stopPlay(); S.frames = []; currentF = null;
  stepsInit(); $('#results').hidden = true; $('#simbar').hidden = false; $('#simbar').firstChild.style.width = '0';
  const [lon, lat] = S.site;
  let sizeKm = +$('#area').value;
  if (S.plot) { // make sure the plot sits well inside the model area
    const ring = S.plot.coordinates[0]; let r = 0; ring.forEach((p) => { r = Math.max(r, distM(S.site, p)); });
    sizeKm = Math.max(sizeKm, Math.ceil(r * 6 / 500) / 2);
  }
  const N = $('#storm').value === 'month' ? 64 : +$('#detail').value, D = makeDomain(lon, lat, Math.min(sizeKm, 6), N); // a month is long: a lighter grid keeps it to a minute or two
  map.getSource('domain').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...D.coords, D.coords[0]]] } });
  ['dem', 'osm', 'rain', 'river'].forEach((k) => step(k, 'run'));
  const T0 = performance.now();
  const stormV = $('#storm').value, wantRiver = $('#river').checked;
  const pDem = getDEM(D).then((r) => (step('dem', 'ok', `${D.demSrc || ''} · ${D.dx.toFixed(0)} m`), r));
  const pOsm = getVT(D).catch(() => getOSM(D)).then((r) => (step('osm', 'ok', `${r.length} features`), r)).catch(() => (step('osm', 'bad', 'not reachable'), []));
  const pRain = getRainClimate(lat, lon).then((r) => (step('rain', 'ok', `${r.years} years`), r)).catch(() => (step('rain', 'bad', 'using regional values'), { P24: { ...REGIONAL_P24 }, monthly: null, maxDay: null, source: 'Regional design values for coastal Tanzania' }));
  const pFc = stormV === 'fc' ? getForecast(lat, lon).catch(() => null) : stormV === 'past' ? getPastStorm(lat, lon, $('#pastDate').value).catch(() => null) : stormV === 'month' ? getMonthStorm(lat, lon, $('#pastMonth').value).catch(() => null) : Promise.resolve(null);
  const pRiver = wantRiver ? getRiver(lat, lon).then((r) => (step('river', 'ok', `${fmt(r.median, 0)} m³/s typical`), r)).catch(() => (step('river', 'bad', 'no data'), null)) : Promise.resolve((step('river', 'ok', 'off'), null));
  const pRep = loadReportsNear(D).catch(() => []);
  const pUp = getUpstreamDEM(D).catch(() => null);
  const [z0, els, clim, fc, river, reports, upstream] = await Promise.all([pDem, pOsm, pRain, pFc, pRiver, pRep, pUp]);
  S.reports = reports;
  const wetGround = (stormV === 'past' || stormV === 'month') && fc && fc.p5 > 53 && S.cfg.wet !== false; S.wetGround = wetGround ? fc.p5 : 0;

  /* grids */
  step('hydro', 'run');
  const L = osmLayers(els);
  if (S.extraBld?.length) L.bld.push(...S.extraBld);
  const C = N * N;
  const mWater = rasterize(D, L.water, 'fill'), mWet = rasterize(D, L.wetland, 'fill'), mGreen = rasterize(D, L.green, 'fill'), mBuilt = rasterize(D, L.built, 'fill');
  const mBld = rasterize(D, L.bld.map((b) => ({ rings: b.rings })), 'fill'), mRoad = rasterize(D, L.roads, 'line', 'w');
  const mTree = rasterize(D, L.trees, 'fill');
  const mBank = new Float32Array(N * N); for (const hgt of [0.5, 1.5]) { const m = rasterize(D, L.bank.filter((b) => b.h === hgt), 'line', 'w'); for (let k = 0; k < N * N; k++) if (m[k] > 0.5) mBank[k] = Math.max(mBank[k], hgt); }
  const burn = burnGrid(D, L.chan), chanMask = new Float32Array(C); for (let c = 0; c < C; c++) chanMask[c] = burn[c] > 0 ? 1 : 0;
  const soil = $('#soil').value, z = new Float32Array(C), sea = new Uint8Array(C), cn = new Float32Array(C), nM = new Float32Array(C), drn = new Uint8Array(C);
  const seaLevel = +$('#sea').value;
  for (let c = 0; c < C; c++) {
    let zc = z0[c] - burn[c] - (mWater[c] > 0.5 ? 0.5 : 0);
    if (z0[c] <= 0.0) { sea[c] = 1; zc = Math.max(z0[c], -1.0); }
    z[c] = zc;
    const imp = Math.min(1, mBld[c] + mRoad[c] * 0.9);
    const base = mWater[c] > 0.5 ? 99 : mWet[c] > 0.5 ? CN_TABLE.wetland[soil] : mGreen[c] > 0.5 ? CN_TABLE.green[soil] : mBuilt[c] > 0.3 ? CN_TABLE.built[soil] : CN_TABLE.mixed[soil];
    cn[c] = imp * 98 + (1 - imp) * base;
    if (wetGround) cn[c] = Math.min(98, 23 * cn[c] / (10 + 0.13 * cn[c])); // soaked by earlier rain (SCS AMC III)
    nM[c] = mWater[c] > 0.5 || chanMask[c] ? 0.035 : (mTree[c] > 0.5 ? 0.11 : mGreen[c] > 0.5 || mWet[c] > 0.5 ? 0.07 : 0.05) * (1 - mRoad[c] * 0.6) + mBld[c] * 0.12;
    drn[c] = (mBuilt[c] > 0.3 || imp > 0.2) && !sea[c] ? 1 : 0;
  }
  const hy = hydro(z, N, D.dx, sea, chanMask);
  // SRTM is full of false pits (trees, roofs, radar noise). Fill them so rain runs off along the real valleys
  // instead of pooling in noise. Real ponds and wetlands from OpenStreetMap keep their hollows.
  for (let c = 0; c < C; c++) if (!sea[c] && !chanMask[c] && mWater[c] < 0.5 && mWet[c] < 0.5) z[c] = hy.fill[c];
  // raised railway / road banks hold water back; where a stream or drain crosses, a culvert keeps it open
  let nBank = 0; for (let c = 0; c < C; c++) if (mBank[c] && !sea[c] && !chanMask[c]) { z[c] += mBank[c]; nBank++; }
  S.featureCount = { buildings: L.bld.length, roads: L.roads.length, banks: L.bank.length, streams: L.chan.length, ponds: L.water.length, wetlands: L.wetland.length, woods: L.trees.length, aiRoofs: (S.extraBld || []).length };
  // buildings are solid: mostly-roofed cells become 2.5 m blocks, so water is pushed into streets and gaps between houses
  const solid = new Uint8Array(C);
  for (let c = 0; c < C; c++) if (mBld[c] > 0.6 && !sea[c] && !chanMask[c]) { solid[c] = 1; z[c] += 2.5; }
  S.model = { D, z, sea, hy, cn };
  step('hydro', 'ok', `${L.chan.length} streams/drains · ${L.bank.length} road/rail banks`);

  /* 3D buildings */
  // keep the buildings nearest the plot when there are too many to draw
  const near = L.bld.length > 15000 ? L.bld.map((b) => { const q = b.rings[0][0]; return [(q[0] - S.site[0]) ** 2 + (q[1] - S.site[1]) ** 2, b]; }).sort((a, b) => a[0] - b[0]).slice(0, 15000).map((x) => x[1]) : L.bld;
  S.bld = near.map((b) => { const c = centroid(b.rings[0]); const [i, j] = cellOf(D, c[0], c[1]); return { b, cells: [j * N + i, j * N + i + 1, j * N + i - 1, (j + 1) * N + i, (j - 1) * N + i].filter((x) => x >= 0 && x < C) }; });
  map.getSource('bld').setData(bldData(null));

  /* plot mask */
  const plotMask = new Uint8Array(C);
  if (S.plot) { const m = rasterize(D, [{ rings: S.plot.coordinates }], 'fill'); for (let c = 0; c < C; c++) if (m[c] > 0.3) plotMask[c] = 1; }
  const [ci, cj] = cellOf(D, lon, lat);
  if (!plotMask.some((v) => v)) { const rc = Math.max(1, Math.round(15 / D.dx)); for (let j = cj - rc; j <= cj + rc; j++) for (let i = ci - rc; i <= ci + rc; i++) if (i >= 0 && j >= 0 && i < N && j < N && (i - ci) ** 2 + (j - cj) ** 2 <= rc * rc + 0.5) plotMask[j * N + i] = 1; }
  for (let c = 0; c < C; c++) if (plotMask[c] && solid[c]) { z[c] -= 2.5; solid[c] = 0; }
  const plotIdx = []; for (let c = 0; c < C; c++) if (plotMask[c]) plotIdx.push(c);

  /* storms */
  const Dh = +$('#dur').value;
  const cal = calibFor(S.site); S.calibUsed = cal;
  const stormFor = (T) => hyetograph(clim.P24[T] * (S.cfg.rainMult ? 1 : cal ? cal.rainMult : 1), Dh); // P24 drives the depth-duration curve
  let mainRain, mainLabel, mainT = null, mainTotal;
  S.pastReplay = stormV === 'past' && !!fc;
  S.timeMap = stormV === 'month' && fc ? fc.times : null;
  if (stormV === 'month' && fc) { mainRain = fc.hourly.flatMap((v) => Array(6).fill(v / 6)); mainLabel = `real rain of ${new Date(fc.ym + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })} (${fc.wetDays} rainy days, ${Math.round(fc.monthTotal)} mm recorded)`; mainTotal = fc.total; }
  else if ((stormV === 'fc' || stormV === 'past') && fc) { mainRain = fc.hourly.flatMap((v) => Array(6).fill(v / 6)); mainLabel = stormV === 'past' ? `real storm of ${$('#pastDate').value}${S.wetGround ? ` (ground already soaked by ${Math.round(S.wetGround)} mm in the 5 days before)` : ''} — rain records: ERA5 ${Math.round(fc.era)} mm${fc.nasa != null ? `, NASA POWER ${Math.round(fc.nasa)} mm` : ''}${fc.imerg != null ? `, NASA GPM satellites ${Math.round(fc.imerg)} mm` : ''}` : `Forecast from ${fc.start.replace('T', ' ')}`; mainTotal = fc.total; }
  else if (stormV === 'custom') { const mm = +$('#customMm').value || 100; const p24 = mm / Math.pow(Dh / 24, 0.33); mainRain = hyetograph(p24, Dh); mainLabel = `${mm} mm in ${Dh} h (your amount)`; mainTotal = mm; }
  else { mainT = +(['fc', 'past', 'month'].includes(stormV) ? 25 : stormV); mainRain = stormFor(mainT); mainLabel = `1-in-${mainT}-year storm`; mainTotal = mainRain.reduce((a, b) => a + b, 0); }
  const durH = mainRain.length / 6, simHours = S.timeMap ? Math.min(260, durH + 12) : Math.min(60, durH + Math.max(2, durH * 0.5));

  /* upstream water: catchments outside the model area that drain into it */
  const up = upstream ? upstreamEntries(upstream, D, z, sea) : [];
  const Cr = Math.min(0.9, { A: 0.3, B: 0.45, C: 0.55, D: 0.65 }[soil] + (S.wetGround ? 0.2 : 0));
  // a real past storm: the river flow GloFAS recorded on those days
  let riverPast = null; if (stormV === 'month' && river?.byDay && S.timeMap) { for (const t of S.timeMap) { const v = river.byDay[t.slice(0, 10)]; if (v != null) riverPast = Math.max(riverPast || 0, v); } }
  if (stormV === 'past' && river?.byDay) { const d0 = new Date($('#pastDate').value); for (let k = -1; k <= 2; k++) { const v = river.byDay[new Date(d0.getTime() + k * 864e5).toISOString().slice(0, 10)]; if (v != null) riverPast = Math.max(riverPast || 0, v); } }
  const inflowFor = (T, P24, rainArr, len, scale = 1) => {
    const out = [];
    const peakT = rainArr.indexOf(Math.max(...rainArr)) * 600;
    for (const e of up) {
      let Q;
      const tcx = Math.max(e.tc, 0.17), arf = e.A > 25 ? Math.max(0.6, 1 - 0.04 * Math.pow(e.A, 0.36) * 0.25) : 1; // areal reduction: storms don't cover big catchments evenly
      Q = 0.278 * Cr * (P24 * Math.pow(tcx / 24, 0.33) / tcx) * arf * e.A; // rational method
      if (e.A > 100 && river) Q = Math.max(Q, riverPast != null && T === mainT && (stormV === 'past' || stormV === 'month') ? riverPast : Math.max(river.median, T ? river.Q[T] : river.Q[25])); // big river: GloFAS if it reads more
      const rise = Math.max(0.3, e.tc * 0.6) * 3600, base = Math.max(1, 2.67 * e.tc) * 3600, t0 = Math.max(0, peakT - rise * 0.3);
      const q = []; for (let k = 0; k < len; k++) { const t = k * 600 - t0; q.push(t < 0 ? 0 : t < rise ? Q * t / rise : Math.max(0, Q * (1 - (t - rise) / (base - rise)))); }
      const idx = scale === 1 ? e.idx : [...new Set(e.idx.map((c) => { const i = c % N, j = (c / N) | 0; return (j >> 1) * (N >> 1) + (i >> 1); }))];
      out.push({ idx, q, peak: Q, A: e.A });
    }
    return out;
  };
  const nBlocks = Math.ceil(simHours * 6);
  const common = { N, dx: D.dx, z, n: nM, cn, sea, drain: drn, drainRate: (+$('#drains').value) / 3600000, drainFullInRain: !!S.wetGround && S.cfg.drainsFull !== false, pondLoss: S.cfg.pondLoss, seaLevel };
  const mainP24 = mainT ? clim.P24[mainT] : mainTotal / Math.pow(durH / 24, 0.33);
  const mainInflow = inflowFor(mainT, mainP24, mainRain, nBlocks);

  /* run main live sim + 5 storm scans in parallel, all on the same grid: a coarser grid blurs buildings and drains, so its depths cannot be compared with the main run */
  step('sim', 'run'); step('scan', 'run');
  ensureOverlay(D); $('#anal').value = 'flood';
  buildHiMasks(D, L); addCanopy(D).catch(() => {});
  if (map.getZoom() < 14.5) map.fitBounds([[D.bbox.w, D.bbox.s], [D.bbox.e, D.bbox.n]], { padding: 40, duration: 700 });
  $('#timeline').style.display = 'flex';
  const plotSeries = [];
  S.everWet = new Float32Array(C);
  const mainP = runSim({ ...common, rain: Float32Array.from(mainRain), hours: simHours, inflow: mainInflow, frameEvery: Math.max(300, Math.round(simHours * 3600 / 360)), quick: false },
    (m) => {
      for (let c = 0; c < C; c++) if (m.h[c] > S.everWet[c]) S.everWet[c] = m.h[c];
      S.frames.push({ t: m.t, h: m.h, u: m.u, v: m.v, ever: S.everWet.slice() }); currentF = S.frames.at(-1);
      const ds = plotIdx.map((c) => m.h[c]).sort((a, b) => a - b); plotSeries.push({ t: m.t, d: ds[Math.floor(0.9 * (ds.length - 1))] || 0 }); // same measure as the report
      $('#trange').max = S.frames.length - 1; $('#trange').value = S.frames.length - 1;
      showTime(S.frames.length - 1, mainRain, plotSeries); drawOverlay();
    },
    (m) => { $('#simbar').firstChild.style.width = (100 * m.t / m.T).toFixed(1) + '%'; step('sim', 'run', `${(m.t / 3600).toFixed(1)} of ${simHours.toFixed(0)} h`); });
  const scanH = Math.min(36, Dh * 1.5 + 2);
  const scanP = Promise.all(RP.map((T) => { const rr = stormFor(T); return runSim({ ...common, rain: Float32Array.from(rr), hours: scanH, inflow: inflowFor(T, clim.P24[T], rr, Math.ceil(scanH * 6)), frameEvery: 1e9, quick: true }).then((r) => ({ T, r })); }));
  const main = await mainP; step('sim', 'ok', `${main.steps.toLocaleString()} steps`);
  S.peakH = main.maxh.slice(); styleBuildings();
  const scans = await scanP; step('scan', 'ok');
  $('#simbar').hidden = true;

  /* results */
  step('report', 'run');
  const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * (a.length - 1)))] : 0; };
  const plotStats = (maxh, wet, idx = plotIdx) => {
    const ds = idx.map((c) => maxh[c]), ws = idx.map((c) => wet[c]);
    const wetShare = ds.filter((v) => v > 0.15).length / (ds.length || 1);
    return { p90: pct(ds, 0.9), max: Math.max(0, ...ds), mean: ds.reduce((a, b) => a + b, 0) / (ds.length || 1), wetShare, hours: pct(ws, 0.9) / 3600 };
  };
  const mainStats = plotStats(main.maxh, main.wet);
  const scan = scans.map(({ T, r }) => ({ T, ...plotStats(r.maxh, r.wet), P24: clim.P24[T] }));
  // the tested storm itself comes from the live run
  if (mainT) { const k = scan.findIndex((x) => x.T === mainT); if (k >= 0) Object.assign(scan[k], { p90: mainStats.p90, hours: mainStats.hours, max: mainStats.max }); }
  // how long water stays after the rain stops
  const rainEnd = durH * 3600; let dryAt = null; for (const p of plotSeries) if (p.t > rainEnd && p.d < 0.05) { dryAt = p.t; break; }
  const peakD = Math.max(0, ...plotSeries.map((p) => p.d));
  const retain = peakD < 0.05 ? { kind: 'dry' } : dryAt == null ? { kind: 'stays', hours: simHours - durH } : { kind: 'drains', hours: Math.max(0, (dryAt - rainEnd) / 3600) };
  S.maxh = main.maxh;
  const freqT = (scan.find((s) => s.p90 > 0.15) || {}).T || null;
  const handPlot = pct(plotIdx.map((c) => hy.hand[c]), 0.5), depPlot = Math.max(...plotIdx.map((c) => hy.dep[c]));
  const elev = pct(plotIdx.map((c) => z0[c]), 0.5);
  let dStream = Infinity; for (let c = 0; c < C; c++) if (hy.drain[c] && !sea[c]) { const i = c % N, j = (c / N) | 0; dStream = Math.min(dStream, Math.hypot(i - ci, j - cj) * D.dx); }
  const nearRep = reports.filter((r) => distM([r.lon, r.lat], S.site) < 400);
  const res = scoreIt({ mainStats, scan, freqT, handPlot, depPlot, dStream, nearRep, elev, seaNear: plotIdx.some((c) => z0[c] < seaLevel + 1.5) });
  Object.assign(res, { timeMap: S.timeMap, retain, upCount: up.length, mainStats, scan, freqT, handPlot, depPlot, dStream, elev, nearRep, clim, river, mainInflow, mainLabel, mainTotal, mainT, durH, simHours, plotSeries, mainRain, osmCount: els.length, D, secs: (performance.now() - T0) / 1000, name: S.siteName });
  S.result = res; res.rainStart = fc?.start || null;
  S.mit = { common: { ...common, z: z.slice() }, rain: Float32Array.from(mainRain), hours: simHours, inflow: mainInflow, plotIdx, plotMask, rcv: hy.rcv, drain: hy.drain, N, D, solid, before: { p90: mainStats.p90, hours: mainStats.hours, maxh: main.maxh, frames: S.frames, series: plotSeries } };
  S.mitRes = null;
  renderResults(res);
  step('report', 'ok', `${res.secs.toFixed(0)} s total`);
  setBusy(false);
  if ($('#share').checked) saveAssessment(res).catch(() => {});
}

/* ================= scoring ================= */
const BODY = [[0.05, 'dry', 'kavu'], [0.15, 'ankle', 'kifundo cha mguu'], [0.55, 'knee', 'goti'], [1.0, 'thigh to waist', 'paja hadi kiuno'], [1.4, 'chest', 'kifua'], [1.8, 'shoulder', 'bega'], [99, 'above a person’s head', 'juu ya kichwa']];
const body = (d, sw) => { for (const b of BODY) if (d <= b[0]) return sw ? b[2] : b[1]; return ''; };
function scoreIt(x) {
  const d = x.mainStats.p90, s100 = x.scan.find((s) => s.T === 100)?.p90 ?? d;
  const curve = (v) => v < 0.05 ? 0 : v < 0.15 ? 15 : v < 0.3 ? 35 : v < 0.6 ? 55 : v < 1.0 ? 72 : 88;
  let score = Math.max(curve(d) * 0.8, curve(s100) * 0.6);
  const why = [];
  if (x.freqT) { const add = { 2: 30, 10: 18, 25: 10, 50: 5, 100: 2 }[x.freqT]; score += add; why.push(`Water over ankle height reaches the plot in a 1-in-${x.freqT}-year storm.`); }
  else why.push('Even the 1-in-100-year storm keeps the plot mostly dry in the model.');
  if (x.handPlot < 1) { score += 15; why.push(`The land is only ${fmt(x.handPlot)} m above the nearest stream or drain line — it sits in the flood plain.`); }
  else if (x.handPlot < 3) { score += 7; why.push(`The land is ${fmt(x.handPlot)} m above the nearest stream line — low ground.`); }
  else why.push(`The land is ${fmt(x.handPlot)} m above the nearest stream line.`);
  if (x.depPlot > 0.3) { score += 8; why.push(`There is a low spot on or next to the plot where water can stand (${fmt(x.depPlot)} m deep hollow).`); }
  if (x.dStream < 60) { score += 5; why.push(`A stream, drain or water line is about ${Math.round(x.dStream)} m away.`); }
  if (x.seaNear) { score += 6; why.push('The plot is near sea level: high tides and storm surge can block drainage.'); }
  const bad = x.nearRep.filter((r) => r.depth_level !== 'none');
  if (bad.length) { score += Math.min(20, bad.length * 7); why.push(`${bad.length} people reported flooding within 400 m.`); }
  if (x.nearRep.some((r) => r.depth_level === 'none') && !bad.length) { score -= 5; why.push('Neighbours reported it did not flood here.'); }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const level = score >= 70 ? 'very high' : score >= 45 ? 'high' : score >= 20 ? 'moderate' : 'low';
  return { score, level, why, designDepth: Math.max(s100, d) };
}
const LV = { low: ['low', 'Low flood risk', 'Hatari ndogo ya mafuriko'], moderate: ['moderate', 'Some flood risk', 'Kuna hatari ya mafuriko'], high: ['high', 'High flood risk', 'Hatari kubwa ya mafuriko'], 'very high': ['vhigh', 'Very high flood risk', 'Hatari kubwa sana ya mafuriko'] };

/* ================= design advice ================= */
function designAdvice(r, type) {
  const D = r.designDepth, free = r.handPlot < 1.5 ? 0.6 : 0.45, floor = Math.max(0.3, Math.ceil((D + free) * 10) / 10);
  const L = [];
  const head = r.level === 'very high' ? 'Think twice before buying. If you go ahead, build like this:' : r.level === 'high' ? 'You can build, but only with flood-proof design:' : r.level === 'moderate' ? 'Build with simple flood protection:' : 'Normal good building practice is enough:';
  L.push(['Floor height', [`Put the ground floor at least <b>${floor.toFixed(1)} m above the natural ground</b> (worst water ${fmt(D, 2)} m + ${free} m safety).`, floor > 1.2 ? 'That is high: use columns (pillars) and leave the ground level open for parking or storage, or choose another plot.' : floor > 0.6 ? 'Use a raised slab on well-compacted fill (murram/hardcore in 15 cm layers) inside a strong plinth wall.' : 'A raised strip foundation with hardcore fill and a damp-proof course is enough.']]);
  const types = {
    house: ['Family house', ['Use concrete blocks with cement mortar below the flood line — never mud or un-burnt bricks.', 'Ceramic tiles and cement plaster on the lower walls; keep wooden doors and cupboards above the flood line.', 'Put sockets, the meter and the DB board at least 0.6 m above the floor.']],
    storey: ['House with floors', ['Reinforced-concrete frame. Ground floor for parking, shop or storage with flood-resistant finishes; bedrooms upstairs.', 'Stairs inside so you can move belongings up quickly.', 'Water tank and pump on a raised stand.']],
    rental: ['Rental rooms', ['Tenants lose belongings first: raise every unit floor, not just the main house.', 'Shared toilets and septic tank on the highest part of the plot.', 'Give each room a high shelf and sockets above 0.6 m.']],
    shop: ['Shop or office', ['Raise the shop floor and step up from the road; add slots for removable flood boards at doors.', 'Stock on racks above the design water level.', 'Keep the server, safe and electrics upstairs or high.']],
    warehouse: ['Warehouse', ['Raised loading platform; floor slab on compacted fill.', `Racks start above ${fmt(D + 0.3, 1)} m; nothing stored on the floor in the rainy season.`, 'Strong perimeter drain with a sump and pump.']],
    school: ['School, clinic or place of worship', ['People gather here: the site must stay dry and reachable. If risk is high, choose another site.', 'Plan a safe dry route out and a raised assembly area.', 'Toilets and pits must never flood — they spread disease.']],
    farm: ['Farm or garden', ['Use raised beds and drainage ditches along the slope.', 'Animal sheds and feed stores on the highest ground.', 'Choose crops that handle wet feet in low parts (e.g. rice, sugar cane, yams).']],
    land: ['Buying the land', ['Visit in the rainy season (March–May, Oct–Dec) and after a heavy storm.', 'Ask at least 3 neighbours how high the water reached; look for water marks on walls.', 'Check the access road: a dry plot is not useful if the road floods.']],
  };
  const t = types[type] || types.house; L.push([t[0], t[1]]);
  L.push(['Around the plot', [
    'Shape the ground to slope away from the building (about 1 in 20) into a side drain or grass swale.',
    'Boundary wall: leave openings or grilles at the bottom so water can pass. A solid wall blocks the flow, pushes water to neighbours and can collapse.',
    r.handPlot < 1.5 ? 'Groundwater is likely shallow here: use a sealed septic tank, not a soak pit, and place it on high ground away from the water path.' : 'Put the septic tank and soak pit on the high side, away from where water flows.',
    'Collect roof water with gutters into a tank — less water on the ground, free water for the house.',
    'Do not fill the whole plot and block a natural water path — water will find another way, often into your house.',
  ]]);
  if (r.level !== 'low') L.push(['Before you pay', ['Ask the local government office (Serikali ya Mtaa) and the municipal planning office if the area is a flood zone or a river reserve (no building within 60 m of a river bank by law).', 'Check the title and survey plan match this plot.', 'Get a registered engineer to confirm floor level and foundation.']]);
  return { head, floor, list: L };
}


/* ================= mitigation: test measures in the same flood model ================= */
function mitigationHTML(r) {
  const m = S.mitRes;
  const opt = (id, label, opts) => `<div class="field"><label class="lbl" for="${id}">${label}</label><select class="inp" id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`;
  return `<div class="mit noprint" style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px">
    <div class="eyebrow">Protect the plot</div>
    <h3 class="h3">Test <b>flood measures</b> before you build</h3>
    <p class="helper">Pick measures. The same flood is run again with them, so you see what really changes on your plot and for your neighbours.</p>
    ${opt('mFill', 'Fill (raise) the ground of the plot', [[0, 'No fill'], [0.3, '30 cm of fill'], [0.6, '60 cm of fill'], [1, '1 m of fill']])}
    ${opt('mWall', 'Wall or earth bund around the plot', [[0, 'No wall'], [0.6, '60 cm wall'], [1.2, '1.2 m wall']])}
    <label class="chk"><input type="checkbox" id="mDrain"> Drain or culvert from the plot to the nearest stream</label>
    <label class="chk"><input type="checkbox" id="mPond"> Water-holding pond beside the plot</label>
    ${opt('mFloor', 'House floor (plinth) above the ground', [[0.3, '30 cm'], [0.6, '60 cm'], [0.9, '90 cm'], [1.2, '1.2 m'], [1.8, '1.8 m (on columns)']])}
    <div class="row" style="margin-top:12px"><button class="btn primary" id="mRun">Test these measures</button></div>
    <div id="mOut">${m ? mitOutHTML(r, m) : ''}</div>
  </div>`;
}
function mitOutHTML(r, m) {
  const b = S.mit.before, sw = S.lang === 'sw';
  const fl = m.floor, after = m.p90, water100 = r.designDepth * (b.p90 > 0.05 ? Math.min(1, after / b.p90) : after > 0.05 ? 1 : 0);
  const dryFloor = fl >= water100 + 0.3, ok = after < 0.15;
  const neigh = m.neigh, nTxt = Math.abs(neigh) < 0.02 ? 'Neighbours: no real change.' : neigh > 0 ? `<b>Neighbours get ${fmt(neigh * 100, 0)} cm more water.</b> Your measures push water onto them — add a drain or pond, or the local office may stop the work.` : `Neighbours get ${fmt(-neigh * 100, 0)} cm less water.`;
  const todo = [];
  if (m.fill) todo.push(`Fill the plot by ${fmt(m.fill, 1)} m with compacted murram in 15 cm layers; keep the slope away from the house.`);
  if (m.wall) todo.push(`Build the ${fmt(m.wall, 1)} m wall on a reinforced footing, with a flap valve at the drain outlet so water inside can leave.`);
  if (m.drain) todo.push('Dig a lined drain (at least 60 × 60 cm) or lay a 600 mm culvert from the low corner to the stream; ask the Mtaa office first, it crosses other land.');
  if (m.pond) todo.push('Dig the pond about 1.5 m deep on the low side; fence it for children and empty it after the rains.');
  todo.push(dryFloor ? `Floor at ${fmt(fl, 1)} m stays above the 1-in-100-year water (${fmt(water100, 2)} m) with 30 cm to spare.` : `Floor at ${fmt(fl, 1)} m is <b>not enough</b>: raise it to at least ${fmt(Math.ceil((water100 + 0.3) * 10) / 10, 1)} m.`);
  return `<table class="dt" style="margin-top:12px"><thead><tr><th></th><th class="n">Before</th><th class="n">With measures</th></tr></thead><tbody>
    <tr><td>Water on plot (tested storm)</td><td class="n">${fmt(b.p90, 2)} m</td><td class="n"><b>${fmt(after, 2)} m</b></td></tr>
    <tr><td>Hours above 15 cm</td><td class="n">${fmt(b.hours, 1)}</td><td class="n">${fmt(m.hours, 1)}</td></tr>
    <tr><td>Water around the plot (100 m)</td><td class="n">${fmt(m.ringBefore, 2)} m</td><td class="n">${fmt(m.ringBefore + neigh, 2)} m</td></tr>
    </tbody></table>
    <div class="note ${ok && dryFloor ? 'ok' : dryFloor ? 'warn' : 'err'}">${ok ? 'With these measures the plot stays almost dry in this storm.' : `Water still reaches ${body(after)} height on the plot.`} ${nTxt}</div>
    <div class="eyebrow" style="margin-top:12px">What to build here (${esc($('#btype').selectedOptions[0].text)})</div>
    <ul class="reasons">${todo.map((t) => `<li>${t}</li>`).join('')}</ul>
    <div class="row"><button class="btn tertiary sm" id="mShowB">Show flood before</button><button class="btn tertiary sm" id="mShowA">Show flood with measures</button></div>`;
}
function wireMitigation(r) {
  const run = $('#mRun'); if (!run || !S.mit) return;
  const show = (fr) => { S.frames = fr; $('#trange').max = fr.length - 1; $('#trange').value = fr.length - 1; currentF = fr.at(-1); showTime(fr.length - 1); drawOverlay(); };
  const wireShow = () => { $('#mShowB') && ($('#mShowB').onclick = () => show(S.mit.before.frames)); $('#mShowA') && ($('#mShowA').onclick = () => S.mitRes && show(S.mitRes.frames)); };
  wireShow();
  run.onclick = async () => {
    const M = S.mit, N = M.N, C = N * N, z = M.common.z.slice(), drn = M.common.drain.slice();
    const fill = +$('#mFill').value, wall = +$('#mWall').value, dr = $('#mDrain').checked, pond = $('#mPond').checked, floor = +$('#mFloor').value;
    const nb = (c) => { const i = c % N, j = (c / N) | 0; return [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a); };
    for (const c of M.plotIdx) z[c] += fill;
    if (wall) for (const c of M.plotIdx) if (nb(c).some((q) => !M.plotMask[q])) z[c] += wall;
    if (dr) { // follow the flow path from the plot's lowest cell to a stream and dig a channel 0.8 m below the ground
      let c = M.plotIdx.reduce((a, q) => z[q] < z[a] ? q : a, M.plotIdx[0]), prev = z[c] - 0.8, k = 0;
      if (wall) z[c] -= wall; // outlet through the wall (flap valve)
      while (c >= 0 && k++ < 120) { const t = Math.min(z[c] - 0.8, prev - 0.002 * M.D.dx); z[c] = t; prev = t; drn[c] = 1; if (M.drain[c] && !M.plotMask[c]) break; c = M.rcv[c]; }
    }
    if (pond) { // lowest cells in a 3-cell ring outside the plot, dug 1.5 m
      const ring = new Set(); for (const c of M.plotIdx) for (const q of nb(c)) if (!M.plotMask[q]) { ring.add(q); for (const w of nb(q)) if (!M.plotMask[w]) ring.add(w); }
      const arr = [...ring].sort((a, b) => z[a] - z[b]).slice(0, Math.max(2, Math.round(M.plotIdx.length * 0.6)));
      for (const c of arr) z[c] -= 1.5;
    }
    run.disabled = true; run.textContent = 'Running the flood again…';
    const frames = [], ever = new Float32Array(C);
    try {
      const out = await runSim({ ...M.common, z, drain: drn, rain: M.rain.slice(), hours: M.hours, inflow: M.inflow, frameEvery: 300, quick: false }, (m) => {
        for (let c = 0; c < C; c++) if (m.h[c] > ever[c]) ever[c] = m.h[c];
        frames.push({ t: m.t, h: m.h, u: m.u, v: m.v, ever: ever.slice() });
      }, (m) => { run.textContent = `Running the flood again… ${Math.round(100 * m.t / m.T)}%`; });
      const pct = (a, q) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))] || 0; };
      const p90 = pct(M.plotIdx.map((c) => out.maxh[c]), 0.9), hours = pct(M.plotIdx.map((c) => out.wet[c]), 0.9) / 3600;
      // neighbours: cells within 100 m of the plot, outside it, not solid
      const ci = M.plotIdx.map((c) => c % N), cj = M.plotIdx.map((c) => (c / N) | 0), mi = (Math.min(...ci) + Math.max(...ci)) / 2, mj = (Math.min(...cj) + Math.max(...cj)) / 2, rr = 100 / M.D.dx;
      let sB = 0, sA = 0, n = 0;
      for (let j = Math.max(0, Math.floor(mj - rr)); j <= Math.min(N - 1, Math.ceil(mj + rr)); j++) for (let i = Math.max(0, Math.floor(mi - rr)); i <= Math.min(N - 1, Math.ceil(mi + rr)); i++) {
        const c = j * N + i; if (M.plotMask[c] || M.solid[c] || (i - mi) ** 2 + (j - mj) ** 2 > rr * rr) continue; sB += M.before.maxh[c]; sA += out.maxh[c]; n++;
      }
      S.mitRes = { p90, hours, fill, wall, drain: dr, pond, floor, frames, ringBefore: n ? sB / n : 0, neigh: n ? (sA - sB) / n : 0 };
      $('#mOut').innerHTML = mitOutHTML(r, S.mitRes); wireShow(); show(frames);
    } catch (e) { $('#mOut').innerHTML = `<div class="note err">Could not run: ${esc(e.message)}</div>`; }
    run.disabled = false; run.textContent = 'Test these measures';
  };
}

/* ================= existing structures: what they do to the water ================= */
function structuresHTML(r) {
  if (!S.bld || !S.peakH || !S.mit) return '';
  const near = S.bld.filter(({ b }) => distM(centroid(b.rings[0]), S.site) < 150);
  const wet = near.filter(({ cells }) => cells.some((c) => S.peakH[c] > 0.15)).length;
  // where the water on the plot comes from: mean flow direction at peak
  const f = S.mit.before.frames.reduce((a, fr) => { let s = 0; for (const c of S.mit.plotIdx) s += fr.h[c]; return s > a.s ? { s, fr } : a; }, { s: -1, fr: null }).fr;
  let u = 0, v = 0; if (f) for (const c of S.mit.plotIdx) { u += f.u[c]; v += f.v[c]; }
  const dirs = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  const from = Math.hypot(u, v) > 1e-3 ? dirs[(Math.round(Math.atan2(v, -u) / (Math.PI / 4)) + 12) % 8] : null; // v is southward in grid rows
  const ai = S.aiBld?.length || 0;
  return `<div class="noprint" style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px">
    <div class="eyebrow">Buildings around you</div>
    <h3 class="h3">How <b>existing structures</b> affect the water</h3>
    <ul class="reasons">
      <li>${near.length} buildings within 150 m are in the model. They block water like solid walls, so it runs along streets and gaps between houses.</li>
      <li>${wet} of them get water above ankle height in this storm (red and yellow roofs in the engineering view).</li>
      ${from ? `<li>At the peak, water reaches the plot mainly from the <b>${from}</b>. Do not block that side with a solid wall; leave openings or lead the water around in a drain.</li>` : ''}
    </ul>
    ${ai ? `<div class="note warn"><b>The AI found ${ai} roofs on the satellite photo that are missing from the map</b> (dashed outlines). Check they are real buildings, then add them so the flood is run again with them.</div>
      <div class="row"><button class="btn tertiary sm" id="aiAdd">Yes, add them and run again</button><button class="btn ghost sm" id="aiNo">Not buildings</button></div>` : ''}
  </div>`;
}
/* ================= rendering results ================= */
function renderResults(r, opts = {}) {
  const sw = S.lang === 'sw', lv = LV[r.level];
  const freq = r.freqT ? (sw ? `kila miaka ${r.freqT}` : `about every ${r.freqT} years`) : (sw ? 'mara chache sana' : 'rarely (not in 100-yr storm)');
  const d = r.mainStats.p90;
  const sentence = sw
    ? (r.freqT ? `Kiwanja hiki kinaweza kujaa maji ${freq}. ` + (d > 0.05 ? `Katika mvua ya ${esc(r.mainLabel)}, maji yanaweza kufika ${body(d, true)} (${fmt(d, 2)} m) kwa takriban saa ${fmt(r.mainStats.hours, 1)}.` : `Katika mvua ya ${esc(r.mainLabel)}, kiwanja kinabaki karibu kikavu.`) : d > 0.05 ? `Katika mvua ya ${esc(r.mainLabel)}, maji ya kina kifupi tu (${fmt(d, 2)} m) yanapita kwenye kiwanja. Hayavuki kifundo cha mguu hata katika dhoruba ya mara 1 kila miaka 100.` : `Kiwanja hiki kinabaki juu ya maji katika mvua zote tulizojaribu, hadi dhoruba ya mara 1 kila miaka 100.`)
    : (r.freqT ? `This plot can flood ${freq}. ` + (d > 0.05 ? `In the ${esc(r.mainLabel)}, water could reach ${body(d)} height (${fmt(d, 2)} m) and stay above ankle level for about ${fmt(r.mainStats.hours, 1)} hours.` : `In the ${esc(r.mainLabel)}, the plot stays almost dry.`) : d > 0.05 ? `In the ${esc(r.mainLabel)} only shallow water (${fmt(d, 2)} m, ${body(d)}) runs over the plot. It does not reach ankle-deep flooding even in a 1-in-100-year storm.` : `This plot stays above the flood water in every storm we tested, up to the 1-in-100-year storm.`);
  const adv = designAdvice(r, opts.btype || $('#btype').value);
  const series = r.scan.map((s) => ({ x: `1 in ${s.T}`, v: s.p90 }));
  const verdict = `
  <div class="sec">
    <div class="eyebrow">${opts.sample ? 'Sample report — example plot' : 'Free result'}</div>
    ${opts.sample ? `<h3 class="h3" style="margin-bottom:8px">${esc(r.name)}</h3>` : ''}
    <div class="verdict ${lv[0]}">
      <span class="tag ${lv[0]}">${sw ? 'Alama' : 'Score'} ${r.score}/100</span>
      <div class="big">${sw ? lv[2] : lv[1]}</div>
      <p>${sentence}</p>
    </div>
    ${monthlyFloodHTML(r)}
    ${!opts.sample ? mitigationHTML(r) + structuresHTML(r) + validateHTML(r) : ''}
  </div>`;
  const full = `
  <div class="sec">
    <div class="eyebrow">Full report</div>
    <div class="kpis">
      <div class="kpi"><div class="k">${sw ? 'Kina kikubwa (mvua iliyojaribiwa)' : 'Deepest water (tested storm)'}</div><div class="v">${fmt(d, 2)} <small>m</small></div><div class="s">${body(d, sw)}</div></div>
      <div class="kpi"><div class="k">${sw ? 'Hujaa maji' : 'Floods'}</div><div class="v">${r.freqT ? '1 in ' + r.freqT : '>100'} <small>${sw ? 'miaka' : 'yrs'}</small></div><div class="s">${sw ? 'maji juu ya kifundo' : 'water above ankle'}</div></div>
      <div class="kpi"><div class="k">${sw ? 'Muda wa maji' : 'Water stays'}</div><div class="v">${fmt(r.mainStats.hours, 1)} <small>h</small></div><div class="s">${sw ? 'juu ya sm 15' : 'above 15 cm'}</div></div>
      <div class="kpi"><div class="k">${sw ? 'Urefu juu ya mkondo' : 'Height above stream'}</div><div class="v">${fmt(r.handPlot, 1)} <small>m</small></div><div class="s">${sw ? 'mwinuko' : 'ground'} ${fmt(r.elev, 0)} m ${sw ? 'juu ya bahari' : 'above sea'}</div></div>
    </div>
    <div class="figure">${personSVG(r.designDepth)}<div><div class="eyebrow">Worst case tested</div><div>In a 1-in-100-year storm water on the plot could reach <b>${fmt(r.designDepth, 2)} m</b> — ${body(r.designDepth)}.</div></div></div>
    <div class="note ${r.retain.kind === 'stays' ? 'warn' : r.retain.kind === 'dry' ? 'ok' : ''}">${r.retain.kind === 'dry' ? 'The plot stays dry in this storm.' : r.retain.kind === 'stays' ? `<b>Water is held here.</b> Some water (over 5 cm) is still on the plot ${fmt(r.retain.hours, 0)} hours after the rain stopped — it drains slowly.` : `After the rain stops the water drains away in about <b>${fmt(r.retain.hours, 1)} hours</b>.`}${r.upCount ? ` Water from ${r.upCount} upstream catchment${r.upCount > 1 ? 's' : ''} outside the model area is included.` : ''}</div>
    <h4 class="h3" style="font-size:16px;margin-top:8px">Why</h4>
    <ul class="reasons">${r.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>
  </div>
  <div class="sec">
    <div class="eyebrow">How often</div>
    <h3 class="h3">Water on the plot by <b>storm size</b></h3>
    ${barChart(series, 0.15)}
    <table class="dt" style="margin-top:8px"><thead><tr><th>Storm</th><th class="n">Rain 24 h</th><th class="n">Water</th><th class="n">Hours</th></tr></thead><tbody>
    ${r.scan.map((s) => `<tr><td>1 in ${s.T} yrs</td><td class="n">${fmt(s.P24, 0)} mm</td><td class="n">${fmt(s.p90, 2)} m</td><td class="n">${fmt(s.hours, 1)}</td></tr>`).join('')}
    </tbody></table>
    <div class="helper">Rain: ${esc(r.clim.source)}. ${r.clim.maxDay ? `Wettest day on record here: ${fmt(r.clim.maxDay.v, 0)} mm on ${esc(r.clim.maxDay.d)}.` : ''} ${r.mainInflow ? `River inflow from upstream up to ${fmt(r.mainInflow.peak, 0)} m³/s (GloFAS).` : ''}</div>
  </div>
  <div class="sec">
    <div class="eyebrow">Hour by hour</div>
    <h3 class="h3">${esc(r.mainLabel)} — <b>${fmt(r.mainTotal, 0)} mm</b></h3>
    ${hydroChart(r.mainRain, r.plotSeries, r.simHours)}
    ${r.clim.monthly ? `<div class="eyebrow" style="margin-top:16px">Rain by month here (average)</div>${monthChart(r.clim.monthly)}` : ''}
  </div>
  <div hidden>
  </div>
  <div class="sec advice">
    <div class="eyebrow">Design advice</div>
    <h3 class="h3">How to <b>build</b> here</h3>
    <p class="lead">${esc(adv.head)}</p>
    ${adv.list.map(([h, items]) => `<h4>${esc(h)}</h4><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`).join('')}
  </div>
  ${opts.sample ? '' : `<div class="sec noprint">
    <div class="eyebrow">AI engineer</div>
    <h3 class="h3">Ask about <b>this plot</b></h3>
    <p class="lead">The AI reads the model results above and answers in plain words${sw ? ' (Kiswahili)' : ''}.</p>
    <div class="field"><label class="lbl" for="aiQ">Your question</label><textarea class="inp" id="aiQ" maxlength="1000" placeholder="e.g. I want a 3-bedroom house with a fence. How high should the floor be and what will it cost more?"></textarea></div>
    <div class="row"><button class="btn primary" id="aiBtn">Ask the AI engineer</button></div>
    <div class="ai-box" id="aiOut"><span class="helper">Ask a question or press the button for a full assessment.</span></div>
  </div>
  <div class="sec noprint">
    <div class="row">
      <button class="btn tertiary sm" id="printBtn">Save report as PDF</button>
      <button class="btn ghost sm" id="shareBtn">Copy link to this place</button>
      <button class="btn ghost sm" id="vidBtn">Make 3D video</button>
    </div>
    <div id="proSlot"></div>
    <div class="helper" style="margin-top:12px">Model: ${r.D.N}×${r.D.N} cells of ${fmt(r.D.dx, 0)} m over ${fmt(r.D.dx * r.D.N / 1000, 1)} km, ${r.osmCount} OSM features, ${fmt(r.secs, 0)} s. Screening estimate only.</div>
  </div>`}`;
  if (opts.sample) { $('#sampleBody').innerHTML = verdict + full + '<div class="sec"><div class="note">This is an example report. Your own report is made for your plot and your building plan.</div></div>'; return; }
  $('#results').hidden = false;
  if (!opts.sample) $('#steps').hidden = true;
  if (!opts.sample) maji(`<b>${sw ? lv[2] : lv[1]}.</b> ${r.level === 'low' ? 'Good news: the water mostly stays away from this plot.' : r.level === 'moderate' ? 'It can get wet here. You can build, with care.' : 'This plot takes water in big storms. Think carefully before you buy.'} Press <b>Play</b> on the map to watch the storm hour by hour. Below I explain why, and how to protect it.`);
  $('#results').innerHTML = verdict + full;
  $('#vidBtn') && ($('#vidBtn').onclick = makeVideo);
  wireValidate(r); wireMitigation(r);
  $('#aiAdd') && ($('#aiAdd').onclick = () => { S.extraBld = [...(S.extraBld || []), ...S.aiBld.map((a) => ({ rings: a.rings, h: 4, ai: true }))]; S.aiBld = []; showAiBld(); runAssessment(); });
  $('#aiNo') && ($('#aiNo').onclick = () => { S.aiBld = []; showAiBld(); renderResults(S.result); });
  S.aiHist = [];
  $('#aiBtn').onclick = askAI;
  $('#printBtn').onclick = async () => { try { $('#printmap').src = (await grabMap()).toDataURL('image/jpeg', 0.85); } catch {} setTimeout(() => window.print(), 200); };
  $('#shareBtn').onclick = () => { const u = location.origin + location.pathname + `#@${S.site[1].toFixed(5)},${S.site[0].toFixed(5)}`; navigator.clipboard?.writeText(u); $('#shareBtn').textContent = 'Link copied'; };
  proAfterRender(r);

}
function personSVG(d) {
  const H = 150, px = H / 2.0, wl = Math.min(H, d * px);
  return `<svg width="70" height="${H + 4}" viewBox="0 0 70 ${H + 4}" role="img" aria-label="Water level ${fmt(d, 2)} m against a 1.7 m person">
  <rect x="0" y="${H - wl}" width="70" height="${wl}" fill="#1192e8" opacity=".45"/>
  <g fill="#393939"><circle cx="35" cy="${H - 1.6 * px}" r="${0.11 * px}"/><rect x="${35 - 0.14 * px}" y="${H - 1.45 * px}" width="${0.28 * px}" height="${0.62 * px}"/><rect x="${35 - 0.13 * px}" y="${H - 0.85 * px}" width="${0.11 * px}" height="${0.85 * px}"/><rect x="${35 + 0.02 * px}" y="${H - 0.85 * px}" width="${0.11 * px}" height="${0.85 * px}"/></g>
  <line x1="0" x2="70" y1="${H - wl}" y2="${H - wl}" stroke="#002d9c" stroke-width="2"/><line x1="0" x2="70" y1="${H}" y2="${H}" stroke="#8d8d8d"/></svg>`;
}
function barChart(data, thr) {
  const W = 380, H = 160, pl = 40, pb = 24, max = Math.max(0.5, ...data.map((d) => d.v)) * 1.15, bw = (W - pl) / data.length;
  const y = (v) => H - pb - (v / max) * (H - pb - 8);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Water depth by storm size">
  ${[0, max / 2, max].map((v) => `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#e0e0e0"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)} m</text>`).join('')}
  ${data.map((d, i) => `<rect x="${pl + i * bw + 8}" y="${y(d.v)}" width="${bw - 16}" height="${H - pb - y(d.v)}" fill="#243C94"><title>${d.x} years: ${d.v.toFixed(2)} m</title></rect><text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${d.x}</text><text x="${pl + i * bw + bw / 2}" y="${y(d.v) - 4}" text-anchor="middle" style="fill:#161616">${d.v.toFixed(2)}</text>`).join('')}
  <line x1="${pl}" x2="${W}" y1="${y(thr)}" y2="${y(thr)}" stroke="#da1e28" stroke-dasharray="5 4"/><text x="${W - 2}" y="${y(thr) - 4}" text-anchor="end" style="fill:#da1e28">ankle 15 cm</text>
  <line x1="${pl}" x2="${W}" y1="${H - pb}" y2="${H - pb}" stroke="#8d8d8d"/></svg>`;
}
function hydroChart(rain, series, hours) {
  const W = 380, H = 170, pl = 40, pr = 40, pb = 22, iw = W - pl - pr, ih = H - pb - 10;
  const rmax = Math.max(1, ...rain) * 6, dmax = Math.max(0.2, ...series.map((s) => s.d)) * 1.15, T = hours * 3600;
  const xt = (t) => pl + (t / T) * iw;
  const bars = rain.map((v, k) => { const hh = (v * 6 / rmax) * ih * 0.6; return `<rect x="${xt(k * 600)}" y="10" width="${Math.max(1, iw / (T / 600) - 0.5)}" height="${hh}" fill="#1192e8" opacity=".55"><title>${(k / 6).toFixed(1)} h: ${(v * 6).toFixed(1)} mm/h</title></rect>`; }).join('');
  const line = series.map((s, i) => `${i ? 'L' : 'M'}${xt(s.t).toFixed(1)},${(10 + ih - (s.d / dmax) * ih).toFixed(1)}`).join('');
  const ticks = []; const step = hours > 18 ? 6 : hours > 8 ? 2 : 1; for (let h = 0; h <= hours; h += step) ticks.push(`<text x="${xt(h * 3600)}" y="${H - 6}" text-anchor="middle">${h} h</text>`);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Rain and water depth over time">
  <line x1="${pl}" x2="${W - pr}" y1="${10 + ih}" y2="${10 + ih}" stroke="#8d8d8d"/>${bars}
  <path d="${line}" fill="none" stroke="#243C94" stroke-width="2"/>
  <text x="${pl - 6}" y="20" text-anchor="end">${(rmax).toFixed(0)}</text><text x="${pl - 6}" y="32" text-anchor="end">mm/h</text>
  <text x="${W - pr + 6}" y="20">${dmax.toFixed(2)} m</text><text x="${W - pr + 6}" y="${10 + ih}">0</text>${ticks.join('')}
  </svg><div class="helper"><span style="color:#1192e8">■</span> rain per hour &nbsp; <span style="color:#243C94">━</span> water depth on your plot</div>`;
}

/* month by month: in how many years did each month bring a storm big enough to flood this plot? */
function monthlyFlood(r) {
  const mm = r.clim?.monMax; if (!mm || !r.scan?.length) return null;
  const sc = [...r.scan].sort((a, b) => a.P24 - b.P24), lim = 0.15;
  let thr = null; // 24 h rain that puts 15 cm of water on the plot
  if (sc[0].p90 >= lim) thr = Math.max(15, sc[0].P24 * Math.sqrt(lim / sc[0].p90)); // even the smallest storm floods it: scale down (water depth grows faster than rain)
  else for (let k = 1; k < sc.length; k++) { const a = sc[k - 1], b = sc[k]; if (b.p90 >= lim) { thr = a.P24 + (b.P24 - a.P24) * (lim - a.p90) / Math.max(1e-6, b.p90 - a.p90); break; } }
  const chance = mm.map((ys) => thr == null || !ys.length ? 0 : ys.filter((v) => v >= thr).length / ys.length);
  return { thr, chance, years: Math.max(...mm.map((y) => y.length)) };
}
function monthlyFloodHTML(r) {
  const f = monthlyFlood(r); if (!f) return '';
  const names = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), mx = Math.max(0.05, ...f.chance);
  const top = f.chance.map((c, i) => [c, i]).filter(([c]) => c > 0).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, i]) => names[i]);
  const bars = f.chance.map((c, i) => { const h = Math.round(c / mx * 70); const pc = Math.round(c * 100);
    return `<div class="mf"><span class="v">${pc ? pc + '%' : ''}</span><i style="height:${Math.max(2, h)}px;background:${c >= 0.2 ? 'var(--blue)' : c > 0 ? 'var(--water)' : '#D5DEE8'}" title="${names[i]}: floods in ${pc}% of years"></i><b>${names[i][0]}</b></div>`; }).join('');
  return `<div class="sec">
    <div class="eyebrow">Month by month</div>
    <h3 class="h3">When the plot <b>floods</b> in a year</h3>
    ${f.thr == null ? '<p class="note ok">None of the storms tested (up to 1 in 100 years) put more than ankle-deep water on the plot, in any month.</p>' : `
    <div class="mfc">${bars}</div>
    <p class="helper">Each bar: in how many of the last ${f.years} years that month brought a storm of ${Math.round(f.thr)} mm or more in a day, which is enough to put ankle-deep water (15 cm) on this plot.${top.length ? ` Riskiest months: <b>${top.join(', ')}</b>.` : ' No month reached that much rain in the records.'} To watch a real month play out, choose “A whole month” in step 2.</p>`}
  </div>`;
}
function monthChart(m) {
  const W = 380, H = 90, mx = Math.max(...m), bw = (W - 10) / 12, names = 'JFMAMJJASOND';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average monthly rain">${m.map((v, i) => { const h = (v / mx) * (H - 30); return `<rect x="${5 + i * bw + 3}" y="${H - 18 - h}" width="${bw - 6}" height="${h}" fill="${v > mx * 0.6 ? '#243C94' : '#a6c8ff'}"><title>${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i]}: ${v.toFixed(0)} mm</title></rect><text x="${5 + i * bw + bw / 2}" y="${H - 4}" text-anchor="middle">${names[i]}</text>`; }).join('')}</svg>`;
}

/* ================= timeline playback ================= */
function showTime(k, rain, series) {
  const f = S.frames[k]; if (!f) return;
  const r = S.result, rr = rain || r?.mainRain, ser = series || r?.plotSeries || [];
  const blk = Math.floor(f.t / 600), rate = rr && blk < rr.length ? rr[blk] * 6 : 0;
  const pd = ser[k]?.d ?? 0;
  let wetA = 0; const M = S.model; if (M) { for (let c = 0; c < f.h.length; c++) if (f.h[c] > 0.15 && !M.sea[c]) wetA++; wetA *= M.D.dx * M.D.dx / 1e4; }
  const phase = rate > 0 ? 'raining' : pd > 0.05 ? 'water held' : 'draining / dry';
  const TM = S.result?.timeMap; let when;
  if (TM && TM.length) { const hi = Math.floor(f.t / 3600), base = new Date(TM[Math.min(hi, TM.length - 1)] + ':00Z'); if (hi >= TM.length) base.setTime(base.getTime() + (hi - TM.length + 1) * 3600e3);
    const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][base.getUTCMonth()]; when = `<b>${base.getUTCDate()} ${mo}</b> <span class="tlx">${String(base.getUTCHours()).padStart(2, '0')}:00</span>`; }
  $('#tlabel').innerHTML = `${when || `<span class="tlh">Hour </span><b>${(f.t / 3600).toFixed(1)}</b><span class="tlu">h</span>`}<span class="tlx"> · ${phase} · rain <b>${rate.toFixed(0)} mm/h</b></span> · plot <b>${pd.toFixed(2)} m</b><span class="tlx">${pd > 0.05 ? ' (' + body(pd) + ')' : ''} · flooded <b>${wetA.toFixed(1)} ha</b></span>`;
}
$('#tlMin').onclick = () => { const m = $('#timeline').classList.toggle('mini'); $('#tlMin').setAttribute('aria-label', m ? 'Show the full player' : 'Make the player smaller'); };
$('#legend').addEventListener('click', () => { if (innerWidth <= 900) $('#legend').classList.toggle('min'); });
if (innerWidth <= 900) $('#legend').classList.add('min');
$('#trange').onchange = () => styleBuildings(S.frames[+$('#trange').value]?.ever);
$('#trange').oninput = () => { stopPlay(); const k = +$('#trange').value; currentF = S.frames[k]; showTime(k); drawOverlay(); };
let playTimer = null;
function stopPlay() { if (playTimer) cancelAnimationFrame(playTimer); playTimer = null; $('#playBtn').textContent = 'Play'; $('#playBtn').setAttribute('aria-pressed', 'false'); }
$('#playBtn').onclick = () => {
  if (playTimer) return stopPlay();
  if (!S.frames.length) return;
  $('#playBtn').textContent = 'Pause'; $('#playBtn').setAttribute('aria-pressed', 'true');
  let k = +$('#trange').value; if (k >= S.frames.length - 1) k = 0; let last = 0;
  const tick = (ts) => {
    const every = 320 / +$('#speed').value;
    if (ts - last > every) { last = ts; $('#trange').value = k; currentF = S.frames[k]; showTime(k); k++; if (k >= S.frames.length) { drawOverlay(); return stopPlay(); } }
    drawOverlay(); playTimer = requestAnimationFrame(tick);
  };
  playTimer = requestAnimationFrame(tick);
};

/* ================= AI advisor ================= */
function siteSummary(r) {
  return {
    place: r.name, lat: +S.site[1].toFixed(5), lon: +S.site[0].toFixed(5), building_plan: $('#btype').selectedOptions[0].text,
    risk_level: r.level, risk_score: r.score, floods_every_years: r.freqT || '>100',
    tested_storm: r.mainLabel, tested_rain_mm: Math.round(r.mainTotal), water_on_plot_m: +r.mainStats.p90.toFixed(2), hours_above_15cm: +r.mainStats.hours.toFixed(1), share_of_plot_wet: +(r.mainStats.wetShare * 100).toFixed(0) + '%',
    water_by_storm: r.scan.map((s) => ({ storm: `1 in ${s.T} yrs`, rain_24h_mm: Math.round(s.P24), depth_m: +s.p90.toFixed(2) })),
    design_flood_depth_m: +r.designDepth.toFixed(2), height_above_nearest_stream_m: +r.handPlot.toFixed(1), ground_elevation_m: Math.round(r.elev), low_spot_depth_m: +r.depPlot.toFixed(2), distance_to_stream_m: isFinite(r.dStream) ? Math.round(r.dStream) : null,
    community_reports_within_400m: r.nearRep.map((x) => ({ depth: x.depth_level, year: x.year })), soil: $('#soil').selectedOptions[0].text, drains: $('#drains').selectedOptions[0].text,
    reasons: r.why, suggested_floor_height_m: designAdvice(r, $('#btype').value).floor,
  };
}
function md(t) {
  const e = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const out = []; let inList = false;
  for (const line of e.split('\n')) {
    const l = line.trim();
    if (/^[-*•]\s+/.test(l)) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + l.replace(/^[-*•]\s+/, '') + '</li>'); continue; }
    if (inList) { out.push('</ul>'); inList = false; }
    if (/^#{1,4}\s/.test(l)) out.push('<h3>' + l.replace(/^#+\s/, '') + '</h3>'); else if (l) out.push('<p>' + l + '</p>');
  }
  if (inList) out.push('</ul>');
  return out.join('');
}
async function askAI() {
  const r = S.result; if (!r) return;
  const q = $('#aiQ').value.trim() || 'Give me your full assessment of this plot and design advice for what I plan to build.';
  $('#aiBtn').disabled = true; $('#aiOut').innerHTML = '<span class="helper">The AI engineer is reading the model results…</span>';
  try {
    const res = await fetch(SB_URL + '/functions/v1/floodcheck-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ site: siteSummary(r), question: q, lang: S.lang, history: S.aiHist, plot: plotKey() }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || 'AI not available');
    S.aiHist.push({ role: 'user', content: q }, { role: 'assistant', content: j.answer });
    $('#aiOut').innerHTML = md(j.answer); $('#aiQ').value = '';
  } catch (e) {
    $('#aiOut').innerHTML = `<div class="note warn" style="margin:0">${esc(e.message)}. The built-in design advice above still applies.</div>`;
  } finally { $('#aiBtn').disabled = false; }
}



/* ================= validation: model vs what really happened ================= */
const OBS = { none: 0, ankle: 0.15, knee: 0.5, waist: 1.0, 'above head': 1.8 };
function modelAt(lon, lat) { // deepest water the model gave at a point (strongest storm run)
  const M = S.model, d = S.peakH; if (!M || !d) return null;
  const [i, j] = cellOf(M.D, lon, lat); if (i < 0 || j < 0 || i >= M.D.N || j >= M.D.N) return null;
  let m = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const c = (j + dj) * M.D.N + i + di; if (c >= 0 && c < d.length) m = Math.max(m, d[c]); } return m;
}
const cls = (d) => d < 0.05 ? 'none' : d < 0.3 ? 'ankle' : d < 0.75 ? 'knee' : d < 1.4 ? 'waist' : 'above head';
const ORD = ['none', 'ankle', 'knee', 'waist', 'above head'];

/* ================= Sentinel-1 radar flood map (Microsoft Planetary Computer, free, no key) ================= */
const PC = 'https://planetarycomputer.microsoft.com/api';
async function s1Search(bbox, from, to) {
  const r = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-1-rtc'], bbox, datetime: `${from}T00:00:00Z/${to}T23:59:59Z`, limit: 100 }) });
  if (!r.ok) throw new Error('Satellite archive not reachable right now.');
  return (await r.json()).features || [];
}
const dayStr = (d) => d.toISOString().slice(0, 10), addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return dayStr(d); };
// draw one radar pass (all its frames) onto a RES×RES canvas over the model area; value = VV backscatter, 0..0.25 linear
async function s1Raster(D, items) {
  const z = 15, n = 2 ** z, W = 2 * Math.PI * R;
  const gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const X0 = gx(D.west), X1 = gx(D.east), Y0 = gy(D.north), Y1 = gy(D.south), sx = RES / (X1 - X0), sy = RES / (Y1 - Y0);
  const cv = document.createElement('canvas'); cv.width = cv.height = RES; const g = cv.getContext('2d', { willReadFrequently: true });
  const jobs = [];
  for (const it of items) for (let x = Math.floor(X0 / 256); x <= Math.floor(X1 / 256); x++) for (let y = Math.floor(Y0 / 256); y <= Math.floor(Y1 / 256); y++)
    jobs.push(fetch(`${PC}/data/v1/collections/sentinel-1-rtc/items/${it.id}/tiles/WebMercatorQuad/${z}/${x}/${y}@1x.png?assets=vv&rescale=0,0.25&nodata=0`)
      .then((r) => r.ok ? r.blob() : null).then((b) => b && createImageBitmap(b)).then((bm) => { if (!bm) return; const t = document.createElement('canvas'); t.width = t.height = 256; const tg = t.getContext('2d'); tg.drawImage(bm, 0, 0);
        const d = tg.getImageData(0, 0, 256, 256); for (let q = 0; q < d.data.length; q += 4) if (d.data[q] === 0) d.data[q + 3] = 0; tg.putImageData(d, 0, 0); // keep only real pixels so frames mosaic
        g.drawImage(t, (x * 256 - X0) * sx, (y * 256 - Y0) * sy, 256 * sx + 1, 256 * sy + 1); }).catch(() => {}));
  await Promise.all(jobs);
  const px = g.getImageData(0, 0, RES, RES).data, v = new Float32Array(RES * RES).fill(NaN);
  for (let q = 0; q < RES * RES; q++) if (px[q * 4 + 3] > 128) v[q] = px[q * 4] / 255 * 0.25;
  // 5×5 mean to calm radar speckle
  const out = new Float32Array(RES * RES).fill(NaN);
  for (let y = 2; y < RES - 2; y++) for (let x = 2; x < RES - 2; x++) { let s = 0, k = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = v[(y + j) * RES + x + i]; if (w === w) { s += w; k++; } } if (k > 12) out[y * RES + x] = s / k; }
  return out;
}
const byPass = (items) => { const m = new Map(); for (const f of items) { const k = f.properties.datetime.slice(0, 10) + f.properties['sat:orbit_state'] + f.properties['sat:relative_orbit']; if (!m.has(k)) m.set(k, []); m.get(k).push(f); } return [...m.values()]; };
async function s1Flood(D, date, say) {
  if (!D) throw new Error('Run the flood check first.');
  const bb = [D.bbox.w, D.bbox.s, D.bbox.e, D.bbox.n];
  say?.('Finding satellite passes…');
  const ev = byPass(await s1Search(bb, addDays(date, -2), addDays(date, 10))).sort((a, b) => Math.abs(new Date(a[0].properties.datetime) - new Date(date)) - Math.abs(new Date(b[0].properties.datetime) - new Date(date)));
  if (!ev.length) throw new Error('No Sentinel-1 pass over this place within 10 days after that date. Try another date (passes are every 6–12 days, from 2015).');
  const pass = ev[0], p0 = pass[0].properties, orbit = p0['sat:relative_orbit'];
  // dry reference: the same orbit in the dry season (July–September) of the same or previous year
  const y = +date.slice(0, 4), m = +date.slice(5, 7), ry = m >= 10 ? y : y - 1;
  let dry = byPass((await s1Search(bb, `${ry}-07-01`, `${ry}-09-30`)).filter((f) => f.properties['sat:relative_orbit'] === orbit)).slice(0, 3);
  if (!dry.length) throw new Error('No dry-season radar picture for comparison here.');
  say?.(`Reading radar of ${p0.datetime.slice(0, 10)}…`);
  const [E, ...Dr] = await Promise.all([s1Raster(D, pass), ...dry.map((p) => s1Raster(D, p))]);
  const P = RES * RES, flood = new Uint8Array(P), ratio = new Float32Array(P).fill(NaN); // 1 = new flood water, 2 = water all year (river, pond, sea)
  let seen = 0, nf = 0;
  for (let q = 0; q < P; q++) {
    const e = E[q]; if (e !== e) continue; seen++;
    const ds = Dr.map((a) => a[q]).filter((w) => w === w).sort((a, b) => a - b); if (!ds.length) continue; const d0 = ds[ds.length >> 1]; ratio[q] = e / Math.max(d0, 1e-4);
    if (e < 0.022 && d0 < 0.022) flood[q] = 2;
    else if (e < 0.03 && e < 0.5 * d0) { flood[q] = 1; nf++; } // dark now, clearly darker than in the dry season
  }
  if (!seen) throw new Error('The satellite pass does not cover this place.');
  // draw: new flood in strong cyan, permanent water in navy
  const cv = document.createElement('canvas'); cv.width = cv.height = RES; const g = cv.getContext('2d'), img = g.createImageData(RES, RES);
  for (let q = 0; q < P; q++) if (flood[q]) { const c = flood[q] === 1 ? [0, 229, 255, 200] : [20, 40, 120, 150]; img.data.set(c, q * 4); }
  g.putImageData(img, 0, 0);
  const url = cv.toDataURL('image/png');
  if (map.getSource('s1')) { map.getSource('s1').updateImage({ url, coordinates: D.coords }); map.setLayoutProperty('s1', 'visibility', 'visible'); }
  else { map.addSource('s1', { type: 'image', url, coordinates: D.coords }); map.addLayer({ id: 's1', type: 'raster', source: 's1', paint: { 'raster-opacity': 0.85, 'raster-fade-duration': 0 } }); }
  // compare with the model: cells of the model grid
  const N = D.N, k = RES / N, M = S.mit?.before.maxh || S.maxh;
  let hit = 0, miss = 0, fa = 0, plotSat = 0, plotN = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = j * N + i; if (S.model.sea[c] || (S.mit?.solid && S.mit.solid[c])) continue;
    let f = 0, w = 0, t = 0; for (let yy = Math.floor(j * k); yy < Math.floor((j + 1) * k); yy++) for (let xx = Math.floor(i * k); xx < Math.floor((i + 1) * k); xx++) { const q = yy * RES + xx; if (E[q] !== E[q]) continue; t++; if (flood[q] === 1) f++; if (flood[q] === 2) w++; }
    if (!t || w > t / 2) continue;
    const sat = f > t * 0.4, mod = M && M[c] > 0.1;
    if (sat && mod) hit++; else if (sat) miss++; else if (mod) fa++;
    if (S.mit?.plotMask[c]) { plotN++; if (sat) plotSat++; }
  }
  const csi = hit + miss + fa ? hit / (hit + miss + fa) : null, pod = hit + miss ? hit / (hit + miss) : null;
  const ha = nf * (D.cell * N / RES) ** 2 / 10000;
  const days = Math.round((new Date(p0.datetime) - new Date(date)) / 864e5);
  const html = `<div class="note ${nf ? 'warn' : 'ok'}">Satellite pass: <b>${p0.datetime.slice(0, 10)}</b> (${days === 0 ? 'same day' : days > 0 ? days + ' day' + (days > 1 ? 's' : '') + ' after' : -days + ' day' + (days < -1 ? 's' : '') + ' before'} the date you chose), compared with ${dry.length} dry-season pass${dry.length > 1 ? 'es' : ''}.
    ${nf ? `Radar saw about <b>${fmt(ha, 1)} ha</b> of new standing water in the area (bright blue).` : 'Radar saw no new standing water in the area on that pass.'}
    ${plotN ? (plotSat ? ' <b>Water was seen on your plot.</b>' : ' No water was seen on your plot on that pass.') : ''}</div>
    ${hit + miss > 5 ? `<p>Model vs satellite: of the places the satellite saw under water, the model floods <b>${Math.round(pod * 100)}%</b>.${fa > 3 * (hit + miss) ? ' The model floods a much bigger area than the radar saw — normal when the pass came days after the rain and the water had already drained.' : ''}</p>` : ''}
    <p class="helper">Limits: the satellite passes about every 12 days at 6:47 pm, so it may miss the peak — water often drains before. Radar cannot see water between tall buildings or under trees. Use it as a check, not the final word.</p>`;
  S.s1 = { date, html, mask: flood, ratio, E, D, pass: p0.datetime.slice(0, 10), passTime: p0.datetime, ha, pod, hit, miss, fa, plotSat, plotN, days };
}
function validateHTML(r) {
  const reps = (S.reports || []).map((x) => ({ ...x, m: modelAt(x.lon, x.lat) })).filter((x) => x.m != null);
  const agree = reps.filter((x) => Math.abs(ORD.indexOf(cls(x.m)) - ORD.indexOf(x.depth_level)) <= 1).length;
  return `<div class="noprint" style="margin-top:24px">
    <div class="eyebrow">Check it yourself</div>
    <h3 class="h3" style="font-size:20px">Model vs <b>real life</b></h3>
    ${S.pastReplay ? `<div class="note">You replayed a <b>real storm</b>. Ask people what happened that day and compare below.</div>` : `<p class="helper">Tip: choose “Replay a real past storm” in step 2 and enter a date you remember flooding (e.g. Dec 2011, Apr 2018, Apr 2024) to test the model against a real event. The wettest day on record here was ${r.clim?.maxDay ? esc(r.clim.maxDay.d) : '—'}.</p>`}
    ${reps.length ? `<p>Neighbours’ reports in this area: <b>${agree} of ${reps.length}</b> agree with the model (within one level).</p>` : '<p class="helper">No neighbour reports in this area yet.</p>'}
    <ol class="reasons">
      <li>Ask 3 neighbours: how high did water reach in the worst flood, and when?</li>
      <li>Look for water marks or mud lines on walls, fences and trees.</li>
      <li>Is the plot lower than the road or neighbours? Water runs to the lowest point.</li>
      <li>Visit right after heavy rain if you can.</li></ol>
    <div class="grid2" style="margin-top:8px">
      <div class="field"><label class="lbl" for="obsD">Worst water people saw on this plot</label><select class="inp" id="obsD"><option value="">Choose…</option><option value="none">Never floods</option><option value="ankle">Ankle (~10 cm)</option><option value="knee">Knee (~50 cm)</option><option value="waist">Waist (~1 m)</option><option value="above head">Above head</option></select></div>
      <div class="field"><label class="lbl" for="obsY">Year</label><input class="inp" id="obsY" type="number" min="1950" max="2100" placeholder="e.g. 2018"></div>
    </div>
    <div id="obsOut"></div>
    <div style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px">
      <div class="eyebrow">Seen from space</div>
      <h4 class="h3" style="font-size:18px">Real flood on <b>Sentinel-1 radar</b></h4>
      <p class="helper">Radar sees through clouds. Pick the day of a flood you remember; the tool finds the nearest satellite pass and compares it with a dry-season picture.</p>
      <div class="grid2">
        <div class="field"><label class="lbl" for="s1Date">Flood date</label><input class="inp" id="s1Date" type="date" min="2015-01-01" value="${S.s1?.date || '2024-04-25'}"></div>
        <div class="field"><label class="lbl" for="s1Pick">Known floods</label><select class="inp" id="s1Pick"><option value="">Choose…</option><option value="2024-05-04">May 2024 (cyclone Hidaya)</option><option value="2024-04-25">April 2024 rains</option><option value="2023-11-26">Nov 2023 (El Niño)</option><option value="2020-01-26">Jan 2020</option><option value="2019-10-20">Oct 2019</option><option value="2018-05-13">May 2018</option></select></div>
      </div>
      <div class="row" style="margin-top:8px"><button class="btn primary sm" id="cmpGo">Compare side by side</button><button class="btn tertiary sm" id="s1Go">Show the satellite flood</button><button class="btn ghost sm" id="s1Hide" ${S.s1 ? '' : 'hidden'}>Hide</button></div>
      <div id="s1Out">${S.s1?.html || ''}</div>
    </div>
    <div class="row" style="margin-top:8px"><button class="btn ghost sm" id="kmlBtn">Export KMZ (Google Earth)</button><button class="btn ghost sm" id="kmlBtn2">Export KML</button></div>
  </div>`;
}
function wireValidate(r) {
  $('#cmpGo') && ($('#cmpGo').onclick = () => compareEvent({ date: $('#s1Date').value, here: true }));
  $('#s1Pick') && ($('#s1Pick').onchange = () => { if ($('#s1Pick').value) $('#s1Date').value = $('#s1Pick').value; });
  $('#s1Hide') && ($('#s1Hide').onclick = () => { map.getLayer('s1') && map.setLayoutProperty('s1', 'visibility', 'none'); });
  $('#s1Go') && ($('#s1Go').onclick = async () => {
    const b = $('#s1Go'); b.disabled = true; b.textContent = 'Reading radar…';
    try { await s1Flood(S.model.D, $('#s1Date').value, (t) => b.textContent = t); $('#s1Out').innerHTML = S.s1.html; $('#s1Hide').hidden = false; }
    catch (e) { $('#s1Out').innerHTML = `<div class="note warn">${esc(e.message)}</div>`; }
    b.disabled = false; b.textContent = 'Show the satellite flood';
  });
  $('#kmlBtn') && ($('#kmlBtn').onclick = () => exportKML(true));
  $('#kmlBtn2') && ($('#kmlBtn2').onclick = () => exportKML(false));
  const o = $('#obsD'); if (!o) return;
  o.onchange = () => {
    const v = o.value; if (!v) return;
    const m = modelAt(S.site[0], S.site[1]) ?? r.mainStats.p90, mc = cls(m), diff = ORD.indexOf(v) - ORD.indexOf(mc);
    const msg = diff === 0 || Math.abs(diff) === 1 && v !== 'none' && mc !== 'none' ? `<div class="note ok"><b>The model agrees</b> with what people saw (model: ${fmt(m, 2)} m, ${body(m)}).</div>`
      : diff > 0 ? `<div class="note err"><b>Real floods were deeper than this storm in the model</b> (model ${fmt(m, 2)} m). Trust what people saw: treat this plot as one level riskier and raise the floor by at least ${fmt(OBS[v] - m + 0.3, 1)} m more. Blocked drains or a bigger past storm can explain the gap — try “Replay a real past storm”.</div>`
      : `<div class="note warn"><b>The model shows more water than people remember</b> (model ${fmt(m, 2)} m). The tested storm may be bigger than any they saw, or the elevation data is a little low here. Keep the advice for safety; it costs little extra.</div>`;
    $('#obsOut').innerHTML = msg + `<div class="row" style="margin-top:8px"><button class="btn tertiary sm" id="obsSend">Add this to the community map</button></div>`;
    S.obs = { v, m };
    $('#obsSend').onclick = async () => {
      const { error } = await sb.from('floodcheck_reports').insert({ lat: +S.site[1].toFixed(5), lon: +S.site[0].toFixed(5), depth_level: v, year: +$('#obsY').value || null, note: 'Quick check in FloodCheck' });
      $('#obsSend').textContent = error ? 'Could not send' : 'Thank you — added'; $('#obsSend').disabled = true; loadCommunity();
    };
  };
}

/* ================= KML / KMZ export ================= */
function exportKML(kmz) {
  const M = S.model, r = S.result; if (!M) return;
  const N = M.D.N, d = S.peakH || new Float32Array(N * N), cellLL = (i, j) => toLL(M.D.west + i * M.D.cell, M.D.north - j * M.D.cell);
  const classes = [['shallow', 0.15, 0.5, '80f0b45a'], ['knee', 0.5, 1.0, 'a0e0782a'], ['deep', 1.0, 99, 'c0c84614']];
  let pm = '';
  for (const [name, lo, hi] of classes) {
    const polys = [];
    for (let j = 0; j < N; j++) { let i = 0; while (i < N) { const c = j * N + i; if (!M.sea[c] && d[c] >= lo && d[c] < hi) { let k = i; while (k + 1 < N && !M.sea[j * N + k + 1] && d[j * N + k + 1] >= lo && d[j * N + k + 1] < hi) k++; const a = cellLL(i, j), b = cellLL(k + 1, j + 1); polys.push(`<Polygon><outerBoundaryIs><LinearRing><coordinates>${a[0]},${a[1]} ${b[0]},${a[1]} ${b[0]},${b[1]} ${a[0]},${b[1]} ${a[0]},${a[1]}</coordinates></LinearRing></outerBoundaryIs></Polygon>`); i = k + 1; } else i++; } }
    if (polys.length) pm += `<Placemark><name>Water ${lo}–${hi > 50 ? '+' : hi} m</name><styleUrl>#${name}</styleUrl><MultiGeometry>${polys.join('')}</MultiGeometry></Placemark>`;
  }
  const plot = S.plot ? `<Placemark><name>Plot</name><styleUrl>#plot</styleUrl><Polygon><outerBoundaryIs><LinearRing><coordinates>${S.plot.coordinates[0].map((p) => p.join(',')).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`
    : `<Placemark><name>Plot</name><Point><coordinates>${S.site[0]},${S.site[1]}</coordinates></Point></Placemark>`;
  const desc = r ? `${LV[r.level][1]} (${r.score}/100). ${r.mainLabel}: ${fmt(r.mainStats.p90, 2)} m on the plot.` : '';
  const kml = `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>FloodCheck TZ ${esc(S.siteName || '')}</name><description>${esc(desc)} Screening estimate only.</description>
<Style id="shallow"><PolyStyle><color>${classes[0][3]}</color><outline>0</outline></PolyStyle></Style><Style id="knee"><PolyStyle><color>${classes[1][3]}</color><outline>0</outline></PolyStyle></Style><Style id="deep"><PolyStyle><color>${classes[2][3]}</color><outline>0</outline></PolyStyle></Style>
<Style id="plot"><LineStyle><color>ff41c78b</color><width>3</width></LineStyle><PolyStyle><fill>0</fill></PolyStyle></Style>
<Folder><name>Flood water (worst in run)</name>${pm}</Folder>${plot}</Document></kml>`;
  const name = `floodcheck-${plotKey().replace(',', '_')}`;
  const save = (blob, ext) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name + ext; a.click(); };
  if (!kmz) return save(new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' }), '.kml');
  const z = new JSZip(); z.file('doc.kml', kml); z.generateAsync({ type: 'blob', mimeType: 'application/vnd.google-earth.kmz' }).then((b) => save(b, '.kmz'));
}

/* ================= sample report ================= */
const SAMPLE = {"score":77,"level":"very high","why":["Water over ankle height reaches the plot in a 1-in-50-year storm.","The land is only 0.0 m above the nearest stream or drain line — it sits in the flood plain.","There is a low spot on or next to the plot where water can stand (2.5 m deep hollow).","A stream, drain or water line is about 12 m away."],"designDepth":0.59,"mainStats":{"p90":0.59,"hours":6.3,"wetShare":1},"scan":[{"T":2,"p90":0,"hours":0,"P24":85},{"T":10,"p90":0.01,"hours":0,"P24":140},{"T":25,"p90":0.07,"hours":0,"P24":170},{"T":50,"p90":0.26,"hours":6.6,"P24":195},{"T":100,"p90":0.59,"hours":6.3,"P24":220}],"freqT":50,"handPlot":0,"depPlot":2.53,"dStream":12,"elev":2,"nearRep":[],"clim":{"source":"ERA5 1991–2025 (Open-Meteo), Gumbel fit ×1.3, not below coastal Tanzania design values","maxDay":{"v":101.6,"d":"2008-11-05"},"monthly":[62,59,151,224,126,35,20,23,24,57,93,97]},"mainInflow":[{"peak":130,"A":22.2},{"peak":12,"A":0.5}],"mainLabel":"1-in-100-year storm","mainTotal":139,"mainT":100,"durH":6,"simHours":9,"mainRain":[1.49,1.57,1.65,1.75,1.86,1.99,2.15,2.35,2.59,2.92,3.36,4.02,5.15,7.68,42.67,10.97,6.11,4.5,3.65,3.12,2.74,2.46,2.25,2.07,1.92,1.8,1.7,1.61,1.53,1.46,1.43,1.4,1.37,1.34,1.31,1.29],"osmCount":3788,"D":{"N":128,"dx":11.7},"secs":114,"name":"Example: Jangwani valley, Dar es Salaam","retain":{"kind":"stays","hours":3},"upCount":2};
SAMPLE.plotSeries = Array.from({ length: 109 }, (_, k) => ({ t: k * 300, d: k < 29 ? 0 : k < 33 ? 0.02 * (k - 28) : Math.min(0.59, 0.18 + (k - 33) * 0.0095) }));
localStorage.removeItem('fc-unlocked'); localStorage.removeItem('fc-pay'); // the site is free now: no payments
const plotKey = () => S.site ? `${S.site[1].toFixed(3)},${S.site[0].toFixed(3)}` : '';
function openSample() { renderResults(SAMPLE, { sample: true, btype: 'house' }); openModal('sampleModal'); }

/* ================= FloodCheck Pro (paid): branded reports with an ID anyone can check, data download, my plots ================= */
// Flood checks stay free. Pro is for estate agents, surveyors, engineers, developers, banks and insurers.
// The server decides who is Pro (floodcheck-pay); the browser only keeps the private access code.
const PAY_PHONE = '0695738861';
const tzs = (n) => 'TSh ' + Number(n).toLocaleString('en-US');
S.proPlans = [{ code: 'pro30', name: 'Pro – 1 month', amount_tzs: 50000, days: 30 }, { code: 'pro90', name: 'Pro – 3 months', amount_tzs: 120000, days: 90 }, { code: 'pro365', name: 'Pro – 1 year', amount_tzs: 400000, days: 365 }];
sb?.from('floodcheck_plans').select('code,name,amount_tzs,days').eq('kind', 'pro').eq('active', true).order('sort').then(({ data }) => { if (data?.length) S.proPlans = data; });
S.proKey = JSON.parse(localStorage.getItem('fc-pro') || 'null'); // { token, ref, plan, amount }
S.pro = null; // the server's view of the plan
const isPro = () => !!S.pro?.pro;
let proPoll = null;
async function payApi(action, extra = {}) {
  const r = await fetch(SB_URL + '/functions/v1/floodcheck-pay', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY }, body: JSON.stringify({ action, ...extra }) });
  const j = await r.json().catch(() => ({ error: 'Bad response' })); if (!r.ok) throw new Error(j.error || 'Error ' + r.status); return j;
}
async function proRefresh() {
  if (!S.proKey) { S.pro = null; return null; }
  const was = isPro();
  try { S.pro = await payApi('status', { token: S.proKey.token }); }
  catch (e) { if (/Unknown token/.test(e.message)) { S.proKey = null; S.pro = null; localStorage.removeItem('fc-pro'); } }
  // a renewed plan starts without branding: put the saved company details back
  const br = JSON.parse(localStorage.getItem('fc-pro-brand') || 'null');
  if (isPro() && br && !S.pro.brand_name && !S.pro.brand_logo) { try { S.pro = await payApi('brand', { token: S.proKey.token, ...br }); } catch {} }
  if (was !== isPro()) { proSlot(); if (isPro() && S.result) proSavePlot(S.result); }
  return S.pro;
}
function proSaveKey(k) { S.proKey = k; localStorage.setItem('fc-pro', JSON.stringify(k)); }

/* --- on the result page --- */
function proAfterRender(r) { proSlot(); if (isPro()) proSavePlot(r); }
function proSlot() {
  const el = $('#proSlot'); if (!el) return;
  el.innerHTML = isPro()
    ? `<div class="pro-box"><div class="eyebrow">FloodCheck Pro${S.pro.brand_name ? ' · ' + esc(S.pro.brand_name) : ''}</div>
        <div class="row"><button class="btn primary sm" id="proPrint">Branded report with ID (PDF)</button><button class="btn tertiary sm" id="proCsv">Download data (CSV)</button><button class="btn ghost sm" id="proOpen">My plots and settings</button></div>
        <div class="helper" id="proMsg">Each branded report gets an ID that banks and buyers can check on this site.</div></div>`
    : `<div style="margin-top:12px"><button class="link" id="proOpen">FloodCheck Pro: your logo on the report, a report ID banks can check, data download →</button></div>`;
  $('#proOpen').onclick = openPro;
  $('#proPrint') && ($('#proPrint').onclick = proPrint);
  $('#proCsv') && ($('#proCsv').onclick = proCsv);
}
function proSummary(r) {
  return { level: r.level.replace(' ', ''), score: r.score, depth_m: r.mainStats.p90, floods_every_years: r.freqT || 0, design_depth_m: r.designDepth, water_hours: r.mainStats.hours,
    height_above_stream_m: r.handPlot, elevation_m: r.elev, storm: r.mainLabel, building: $('#btype').selectedOptions[0]?.text || '',
    storms: r.scan.map((s) => ({ T: s.T, depth_m: s.p90, hours: s.hours, rain_mm: s.P24 })) };
}
function proPlots() { try { return JSON.parse(localStorage.getItem('fc-pro-plots') || '[]'); } catch { return []; } }
function proSavePlot(r, id) {
  const k = plotKey(); if (!k || !S.site) return;
  const all = proPlots(), old = all.find((p) => p.k === k);
  const list = [{ k, name: r.name || k, lat: S.site[1], lon: S.site[0], level: r.level, depth: r.mainStats.p90, freq: r.freqT || 0, at: Date.now(), id: id || old?.id || '' }, ...all.filter((p) => p.k !== k)];
  localStorage.setItem('fc-pro-plots', JSON.stringify(list.slice(0, 200)));
}
async function proPrint() {
  const r = S.result, b = $('#proPrint'); if (!r || !isPro()) return;
  b.disabled = true; b.textContent = 'Issuing report ID…';
  try {
    const j = await payApi('certify', { token: S.proKey.token, plot: plotKey(), place: r.name || '', lat: S.site[1], lon: S.site[0], summary: proSummary(r) });
    proSavePlot(r, j.id);
    const url = location.origin + location.pathname + '#verify=' + j.id;
    $('#printBrand').innerHTML = `${S.pro.brand_logo ? `<img src="${esc(S.pro.brand_logo)}" alt="">` : ''}
      <div class="pb-main"><b>${esc(S.pro.brand_name || 'FloodCheck Pro')}</b>${S.pro.brand_contact ? `<span>${esc(S.pro.brand_contact)}</span>` : ''}<span>Flood risk report · ${esc(r.name || plotKey())} · ${new Date().toLocaleDateString('en-GB')}</span></div>
      <div class="pb-id"><span>Report ID</span><b>${esc(j.id)}</b><span>Check it at ${esc(url)}</span></div>`;
    document.body.classList.add('branded');
    try { $('#printmap').src = (await grabMap()).toDataURL('image/jpeg', 0.85); } catch {}
    $('#proMsg').innerHTML = `Report ID <b>${esc(j.id)}</b> issued. Anyone can check it at <a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>`;
    setTimeout(() => window.print(), 250);
  } catch (e) { $('#proMsg').innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; }
  b.disabled = false; b.textContent = 'Branded report with ID (PDF)';
}
window.addEventListener('afterprint', () => document.body.classList.remove('branded'));
function proCsv() {
  const r = S.result; if (!r) return;
  const q = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [['FloodCheck TZ flood risk data'], ['Place', r.name || ''], ['Latitude', S.site[1].toFixed(6)], ['Longitude', S.site[0].toFixed(6)], ['Date', new Date().toISOString().slice(0, 10)],
    ['Risk level', r.level], ['Score (0-100)', r.score], ['Floods about every (years)', r.freqT || '>100'], ['Tested storm', r.mainLabel], ['Tested storm rain (mm)', fmt(r.mainTotal, 0)],
    ['Water on plot in tested storm (m)', fmt(r.mainStats.p90, 3)], ['Hours above 15 cm', fmt(r.mainStats.hours, 1)], ['Worst case 1 in 100 years (m)', fmt(r.designDepth, 3)],
    ['Height above nearest stream (m)', fmt(r.handPlot, 1)], ['Ground elevation (m)', fmt(r.elev, 1)], ['Model grid', `${r.D.N} x ${r.D.N} cells of ${fmt(r.D.dx, 1)} m`], [],
    ['Storm (1 in N years)', 'Rain in 24 h (mm)', 'Water on plot (m)', 'Hours above 15 cm'], ...r.scan.map((s) => [s.T, fmt(s.P24, 0), fmt(s.p90, 3), fmt(s.hours, 1)]), [],
    ['Hours since rain started', 'Rain rate (mm/h)', 'Water on plot (m)'], ...(r.plotSeries || []).map((p) => [fmt(p.t / 3600, 2), fmt((r.mainRain?.[Math.floor(p.t / 600)] ?? 0) * 6, 1), fmt(p.d, 3)]),
    [], ['Screening estimate from a hydrological model. Confirm with a registered engineer and the local authority.']];
  const blob = new Blob(['\ufeff' + rows.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `floodcheck-${plotKey().replace(',', '_')}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* --- the Pro window: plans, payment, settings --- */
function openPro() { clearInterval(proPoll); openModal('proModal'); drawPro(); const was = S.pro?.status; if (S.proKey) proRefresh().then(() => { if (S.pro?.status !== was && $('#proModal').classList.contains('open') && !$('#payName')) drawPro(); }); } // redraw only on a change, so typing is not lost
function drawPro() {
  if (isPro()) return drawProSettings();
  if (S.proKey && S.pro?.status === 'pending') return proWait();
  const st = S.pro;
  $('#proBody').innerHTML = `
    <p class="lead">For estate agents, surveyors, engineers, developers, banks and insurers. Flood checks stay free for everyone. Pro adds what professionals need.</p>
    <ul class="reasons">
      <li><b>Your logo and company name</b> on every PDF report</li>
      <li><b>A report ID</b> on every report. Banks, buyers and lawyers check it on this site to see if the numbers were changed after the report was made.</li>
      <li><b>Download the data</b> (CSV) for your own reports and drawings</li>
      <li><b>My plots</b>: every plot you check is kept in one list</li></ul>
    ${st?.status === 'expired' ? '<div class="note warn">Your Pro plan has ended. Choose a plan to renew.</div>' : ''}
    <div class="kpis" style="grid-template-columns:1fr">${S.proPlans.map((p, i) => `<button class="kpi plan" data-plan="${esc(p.code)}" style="text-align:left;border:0;cursor:pointer">
      <div class="k">${esc(p.name)}${i === S.proPlans.length - 1 ? ' <span class="tag info">Best value</span>' : ''}</div><div class="v">${tzs(p.amount_tzs)}</div><div class="s">Unlimited plots for ${p.days} days</div></button>`).join('')}</div>
    <div class="helper">Pay by M-Pesa, Airtel Money, Mixx by Yas or HaloPesa to <b>${PAY_PHONE}</b>. Pro starts by itself when your payment arrives.</div>
    <details style="margin-top:16px"><summary>I already have Pro (use it on this phone or computer)</summary>
      <div class="field" style="margin-top:8px"><label class="lbl" for="proCode">Pro access code</label><input class="inp" id="proCode" autocomplete="off" spellcheck="false" maxlength="64"></div>
      <button class="btn secondary sm" id="proUse">Use this code</button></details>
    <div id="proMsg2"></div>`;
  document.querySelectorAll('#proBody .plan').forEach((b) => b.onclick = () => proPayForm(b.dataset.plan));
  $('#proUse').onclick = async () => {
    const t = $('#proCode').value.trim();
    try { const v = await payApi('status', { token: t }); proSaveKey({ token: t, ref: v.ref, plan: v.plan, amount: v.amount_tzs }); S.pro = v; proSlot(); drawPro(); }
    catch (e) { $('#proMsg2').innerHTML = `<div class="note err">${esc(/Unknown token|No access token/.test(e.message) ? 'This code is not valid.' : e.message)}</div>`; }
  };
}
function proPayForm(code) {
  const p = S.proPlans.find((x) => x.code === code); if (!p) return;
  $('#proBody').innerHTML = `
    <div class="verdict" style="margin-bottom:16px"><div class="eyebrow">${esc(p.name)}</div><div class="big">${tzs(p.amount_tzs)}</div></div>
    <ol style="padding-left:20px;margin:0 0 16px">
      <li>Fill in the name and number you will pay from, then press <b>Continue</b>.</li>
      <li>Send <b>${tzs(p.amount_tzs)}</b> to <b>${PAY_PHONE}</b> by M-Pesa, Airtel Money, Mixx by Yas or HaloPesa.</li>
      <li>Pro starts by itself when the payment arrives, usually within 2 minutes.</li></ol>
    <div class="field"><label class="lbl" for="payName">Full name on your mobile money account</label><input class="inp" id="payName" autocomplete="name" maxlength="80" placeholder="e.g. Asha Juma Mwinyi"></div>
    <div class="field"><label class="lbl" for="payPhone">Phone number you pay from</label><input class="inp" id="payPhone" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="07xx xxx xxx"><div class="helper">We match your payment by this name and number.</div></div>
    <div class="row"><button class="btn secondary" id="payBack">Back</button><button class="btn primary" id="payGo">Continue</button></div>
    <div id="payMsg"></div>`;
  $('#payBack').onclick = drawPro;
  $('#payGo').onclick = async () => {
    $('#payGo').disabled = true;
    try {
      const j = await payApi('request', { plan: p.code, name: $('#payName').value, phone: $('#payPhone').value });
      proSaveKey({ token: j.token, ref: j.ref, plan: j.plan, amount: j.amount_tzs }); S.pro = { status: 'pending', ref: j.ref }; proWait();
    } catch (e) { $('#payMsg').innerHTML = `<div class="note err">${esc(e.message)}</div>`; $('#payGo').disabled = false; }
  };
}
function proWait() {
  const draw = () => {
    const st = S.pro || {};
    $('#proBody').innerHTML = `<div class="verdict"><div class="eyebrow">Reference ${esc(S.proKey.ref)}</div><div class="big">Send ${tzs(S.proKey.amount || 0)} to ${PAY_PHONE}</div>
      <p>${st.checking ? 'Your payment message arrived and is being checked by hand. This usually takes a few hours.' : 'Waiting for the payment message… this page checks every few seconds. You can close it: Pro starts by itself when the payment arrives.'}</p></div>
      <div class="bar" style="margin-top:16px"><i style="width:100%;animation:pulse 1.6s ease-in-out infinite"></i></div>
      <div class="helper" style="margin-top:12px">Not started after 30 minutes? Call or WhatsApp ${PAY_PHONE} and give reference <b>${esc(S.proKey.ref)}</b>.</div>`;
  };
  draw(); clearInterval(proPoll);
  const tick = async () => {
    if (!$('#proModal').classList.contains('open')) { clearInterval(proPoll); return; }
    await proRefresh();
    if (isPro()) { clearInterval(proPoll); drawPro(); } else if (S.pro?.status === 'pending') draw(); else { clearInterval(proPoll); drawPro(); }
  };
  proPoll = setInterval(tick, 5000); tick();
  setTimeout(() => clearInterval(proPoll), 30 * 60e3);
}
async function shrinkLogo(f) {
  const img = await createImageBitmap(f), s = Math.min(1, 320 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
  let u = c.toDataURL('image/png');
  if (u.length > 140000) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); u = c.toDataURL('image/jpeg', 0.85); }
  if (u.length > 145000) throw new Error('too big');
  return u;
}
function drawProSettings() {
  const st = S.pro, plots = proPlots();
  let logo = st.brand_logo || '';
  $('#proBody').innerHTML = `
    <div class="note ok"><b>FloodCheck Pro is active</b>${st.expires_at ? ` until ${new Date(st.expires_at).toLocaleDateString('en-GB')}` : ''}.</div>
    <div class="eyebrow" style="margin-top:16px">Your company on reports</div>
    <div class="field"><label class="lbl" for="brName">Company or your name</label><input class="inp" id="brName" maxlength="80" value="${esc(st.brand_name)}" placeholder="e.g. Asha Real Estate Ltd"></div>
    <div class="field"><label class="lbl" for="brContact">Phone, email or website</label><input class="inp" id="brContact" maxlength="120" value="${esc(st.brand_contact)}" placeholder="e.g. 0712 345 678"></div>
    <div class="field"><label class="lbl" for="brLogo">Logo (PNG or JPG)</label>
      <div class="row" style="align-items:center"><img id="brPrev" alt="" style="height:48px;max-width:160px;${logo ? '' : 'display:none'}" src="${esc(logo)}"><input type="file" id="brLogo" accept="image/png,image/jpeg,image/webp"><button class="btn ghost sm" id="brNoLogo" ${logo ? '' : 'hidden'}>Remove logo</button></div></div>
    <div class="row"><button class="btn primary sm" id="brSave">Save</button></div><div id="brMsg"></div>
    <div class="eyebrow" style="margin-top:20px">My plots (${plots.length})</div>
    ${plots.length ? `<table class="dt"><thead><tr><th>Plot</th><th>Risk</th><th class="n">Water</th><th>Report ID</th></tr></thead><tbody>${plots.map((p) => `<tr>
      <td><a href="#@${(+p.lat).toFixed(5)},${(+p.lon).toFixed(5)}" data-close>${esc(p.name)}</a><br><small>${new Date(p.at).toLocaleDateString('en-GB')}</small></td>
      <td>${esc((LV[p.level] || ['', p.level])[1])}</td><td class="n">${fmt(p.depth, 2)} m</td><td>${p.id ? `<a href="#verify=${esc(p.id)}">${esc(p.id)}</a>` : '–'}</td></tr>`).join('')}</tbody></table>`
      : '<p class="helper">Plots you check while Pro is active appear here.</p>'}
    <div class="eyebrow" style="margin-top:20px">Use Pro on another phone or computer</div>
    <p class="helper">Open FloodCheck there, press “FloodCheck Pro”, then “I already have Pro”, and enter this code. Keep it private: anyone with it can make reports in your name.</p>
    <div class="row" style="align-items:center"><code style="user-select:all;word-break:break-all">${esc(S.proKey.token)}</code><button class="btn ghost sm" id="proCopy">Copy</button></div>`;
  $('#brLogo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { logo = await shrinkLogo(f); $('#brPrev').src = logo; $('#brPrev').style.display = ''; $('#brNoLogo').hidden = false; }
    catch { $('#brMsg').innerHTML = '<div class="note err">Could not use this picture. Try a smaller PNG or JPG.</div>'; }
  };
  $('#brNoLogo').onclick = () => { logo = ''; $('#brPrev').style.display = 'none'; $('#brNoLogo').hidden = true; };
  $('#brSave').onclick = async () => {
    $('#brSave').disabled = true;
    try { S.pro = await payApi('brand', { token: S.proKey.token, name: $('#brName').value, contact: $('#brContact').value, logo }); localStorage.setItem('fc-pro-brand', JSON.stringify({ name: S.pro.brand_name, contact: S.pro.brand_contact, logo })); $('#brMsg').innerHTML = '<div class="note ok">Saved. Your next branded reports use these details.</div>'; proSlot(); }
    catch (e) { $('#brMsg').innerHTML = `<div class="note err">${esc(e.message)}</div>`; }
    $('#brSave').disabled = false;
  };
  $('#proCopy').onclick = () => { navigator.clipboard?.writeText(S.proKey.token); $('#proCopy').textContent = 'Copied'; };
}

/* --- anyone can check a report ID (#verify=FCR-ABCD-1234) --- */
function openVerify(id) {
  openModal('verifyModal');
  $('#verifyBody').innerHTML = `<p class="lead">Every FloodCheck Pro report has an ID like <b>FCR-ABCD-1234</b>. Enter it to see the original results, so you know the report was not changed.</p>
    <div class="field"><label class="lbl" for="vfId">Report ID</label><input class="inp" id="vfId" maxlength="20" autocomplete="off" placeholder="FCR-ABCD-1234" value="${esc(id || '')}"></div>
    <div class="row"><button class="btn primary" id="vfGo">Check report</button></div><div id="vfOut" style="margin-top:12px"></div>`;
  $('#vfGo').onclick = verifyGo; $('#vfId').onkeydown = (e) => { if (e.key === 'Enter') verifyGo(); };
  if (id) verifyGo();
}
async function verifyGo() {
  const out = $('#vfOut'); out.innerHTML = '<p class="helper">Checking…</p>';
  try {
    const c = await payApi('verify', { id: $('#vfId').value }), s = c.summary || {}, lv = LV[s.level === 'veryhigh' ? 'very high' : s.level] || ['', s.level];
    const ll = `${(+c.lat).toFixed(5)},${(+c.lon).toFixed(5)}`;
    out.innerHTML = `<div class="note ok"><b>This report ID exists.</b> Issued on ${new Date(c.created_at).toLocaleDateString('en-GB')}${c.brand_name ? ` for <b>${esc(c.brand_name)}</b>` : ''}${c.brand_contact ? ` (${esc(c.brand_contact)})` : ''}.</div>
      <div class="verdict ${esc(lv[0])}" style="margin-top:12px"><div class="eyebrow">${esc(c.place || 'Plot')} · ${ll}</div><div class="big">${esc(lv[1])}</div><p>Score ${s.score ?? '–'}/100</p></div>
      <table class="dt" style="margin-top:8px"><tbody>
        <tr><td>Water on the plot (tested storm)</td><td class="n">${fmt(s.depth_m, 2)} m</td></tr>
        <tr><td>Floods about every</td><td class="n">${s.floods_every_years ? `${s.floods_every_years} years` : 'less than once in 100 years'}</td></tr>
        <tr><td>Worst case, 1-in-100-year storm</td><td class="n">${fmt(s.design_depth_m, 2)} m</td></tr>
        <tr><td>Water stays above 15 cm</td><td class="n">${fmt(s.water_hours, 1)} h</td></tr>
        ${s.storm ? `<tr><td>Tested storm</td><td class="n">${esc(s.storm)}</td></tr>` : ''}
        ${s.building ? `<tr><td>Building plan</td><td class="n">${esc(s.building)}</td></tr>` : ''}
      </tbody></table>
      <p class="helper">Compare these numbers with the printed report. If they are different, the report was changed. <a href="#@${ll}" data-close>Show this plot on the map</a></p>`;
  } catch (e) { out.innerHTML = `<div class="note err"><b>Not found.</b> ${esc(e.message)}</div>`; }
}
proRefresh();

/* ================= 3D flood video ================= */
async function makeVideo() {
  if (!S.frames.length || !S.model) return alert('Run a flood check first.');
  if (!window.MediaRecorder) return alert('This browser cannot record video. Try Chrome on a computer or Android.');
  const btns = document.querySelectorAll('#vidBtn'); btns.forEach((b) => { b.disabled = true; b.textContent = 'Recording…'; });
  stopPlay(); const D = S.model.D, r = S.result;
  const comp = document.createElement('canvas'); comp.width = 1280; comp.height = 720; const g = comp.getContext('2d');
  const mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(comp.captureStream(30), { mimeType: mime, videoBitsPerSecond: 6e6 }), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  if (!is3D) set3D(true);
  const site = S.site; map.jumpTo({ center: site, zoom: 15.6 - Math.log2(D.dx * D.N / 1500), pitch: 62, bearing: -30 });
  await new Promise((res) => map.once('idle', res));
  let caption = '', running = true;
  const snap = () => { const mc = map.getCanvas(), sc = Math.max(1280 / mc.width, 720 / mc.height), w = mc.width * sc, h = mc.height * sc; g.drawImage(mc, (1280 - w) / 2, (720 - h) / 2, w, h);
    g.fillStyle = 'rgba(36,60,148,.92)'; g.fillRect(0, 0, 1280, 56); g.fillStyle = '#8BC741'; g.fillRect(0, 56, 1280, 4);
    g.fillStyle = '#fff'; g.font = '600 24px "IBM Plex Sans", sans-serif'; g.fillText('FloodCheck TZ', 24, 37);
    g.font = '400 20px "IBM Plex Sans", sans-serif'; g.fillText(caption, 230, 36); };
  map.on('render', snap); // copy each map frame (with the title bar) the moment it is drawn
  const draw = () => { if (!running) { map.off('render', snap); return; } map.triggerRepaint(); requestAnimationFrame(draw); };
  rec.start(); draw();
  const F = S.frames, n = F.length;
  for (let k = 0; k < n; k++) {
    currentF = F[k]; drawOverlay(); showTime(k);
    if (k % 6 === 0) styleBuildings(F[k].ever);
    caption = $('#tlabel').textContent;
    map.jumpTo({ bearing: -30 + 70 * k / n, pitch: 62 - 10 * Math.sin(Math.PI * k / n) });
    await new Promise((res) => setTimeout(res, 140));
  }
  caption = r ? `${(S.lang === 'sw' ? LV[r.level][2] : LV[r.level][1])} · ${r.mainLabel}` : '';
  await new Promise((res) => setTimeout(res, 2000));
  running = false; rec.stop(); await new Promise((res) => rec.onstop = res);
  const blob = new Blob(chunks, { type: mime.split(';')[0] }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `floodcheck-${plotKey().replace(',', '_')}.${mime.includes('mp4') ? 'mp4' : 'webm'}`; a.click();
  styleBuildings(); btns.forEach((b) => { b.disabled = false; b.textContent = 'Make 3D video'; });
}

/* ================= Supabase: community data ================= */
async function loadCommunity() {
  if (!sb) return;
  const [a, r] = await Promise.all([
    sb.from('floodcheck_assessments').select('lat,lon,risk_level,risk_score,max_depth_m,return_period').order('created_at', { ascending: false }).limit(1000),
    sb.from('floodcheck_reports').select('lat,lon,depth_level,year,note').order('created_at', { ascending: false }).limit(1000),
  ]);
  const f = [];
  (a.data || []).forEach((x) => f.push({ type: 'Feature', properties: { kind: 'assess', level: x.risk_level, score: x.risk_score, depth: fmt(x.max_depth_m, 2), rp: x.return_period }, geometry: { type: 'Point', coordinates: [x.lon, x.lat] } }));
  (r.data || []).forEach((x) => f.push({ type: 'Feature', properties: { kind: 'report', level: 'report', depth: x.depth_level, year: x.year, note: x.note }, geometry: { type: 'Point', coordinates: [x.lon, x.lat] } }));
  map.getSource('community')?.setData({ type: 'FeatureCollection', features: f });
}
async function loadReportsNear(D) {
  if (!sb) return [];
  const { data } = await sb.from('floodcheck_reports').select('lat,lon,depth_level,year').gte('lat', D.bbox.s).lte('lat', D.bbox.n).gte('lon', D.bbox.w).lte('lon', D.bbox.e).limit(300);
  return data || [];
}
/* anonymous visit counter: a random id per browser, one visit per session; no names, phones or IP addresses */
let VID = null;
try { VID = localStorage.getItem('fc-vid'); } catch (_) {}
(function countVisit() {
  if (!sb || location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hash === '#admin') return;
  let first = false;
  try { if (!VID || !/^[0-9a-f-]{36}$/.test(VID)) { VID = crypto.randomUUID(); localStorage.setItem('fc-vid', VID); first = true; }
    if (sessionStorage.getItem('fc-vsent')) return; sessionStorage.setItem('fc-vsent', '1'); } catch (_) { return; }
  let ref = ''; try { const h = document.referrer ? new URL(document.referrer).hostname : ''; ref = h && h !== location.hostname ? h : ''; } catch (_) {}
  if (/Instagram/i.test(navigator.userAgent)) ref = 'instagram (app)'; else if (/FBAN|FBAV/i.test(navigator.userAgent)) ref = 'facebook (app)';
  const w = Math.min(screen.width, innerWidth), device = /Mobi|Android|iPhone/i.test(navigator.userAgent) || w < 600 ? 'phone' : w < 1000 ? 'tablet' : 'desktop';
  sb.from('floodcheck_visits').insert({ vid: VID, page: (location.hash || '#').slice(0, 40), lang: localStorage.getItem('fc-lang') === 'sw' ? 'sw' : 'en', device, ref_host: ref.slice(0, 80), first_visit: first }).then(() => {});
})();
async function saveAssessment(r) {
  if (!sb) return;
  await sb.from('floodcheck_assessments').insert({
    lat: +S.site[1].toFixed(5), lon: +S.site[0].toFixed(5), place: (r.name || '').slice(0, 200), risk_level: r.level, risk_score: r.score,
    return_period: r.mainT || null, rain_mm: Math.round(r.mainTotal), max_depth_m: +r.mainStats.p90.toFixed(2), site_elev_m: Math.round(r.elev), hand_m: +r.handPlot.toFixed(2),
    building_type: $('#btype').value, vid: VID || null, summary: { freqT: r.freqT, scan: r.scan.map((s) => [s.T, +s.p90.toFixed(2)]), hours: +r.mainStats.hours.toFixed(1) },
  });
  loadCommunity();
}
$('#reportBtn').onclick = () => {
  $('#repYear').value = new Date().getFullYear(); $('#repMsg').innerHTML = '';
  if (S.site) { S.repPt = S.site; $('#repWhere').textContent = `Place: your chosen plot (${S.site[1].toFixed(5)}, ${S.site[0].toFixed(5)}). Close and tap the map to choose another place.`; $('#repSend').disabled = false; openModal('repModal'); }
  else setMode('report');
};
$('#repSend').onclick = async () => {
  if (!S.repPt || !sb) return;
  $('#repSend').disabled = true;
  let photo_path = null, error = null;
  const file = $('#repPhoto').files[0];
  if (file) try {
    $('#repMsg').innerHTML = '<div class="note">Sending…</div>';
    // redraw the picture small: this also strips EXIF (GPS, phone model) from the file
    const bm = await createImageBitmap(file), sc = Math.min(1, 1280 / Math.max(bm.width, bm.height)), cv = document.createElement('canvas');
    cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc); cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
    let q = 0.82, blob; do { blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', q)); q -= 0.12; } while (blob.size > 1400000 && q > 0.3);
    const path = `reports/${crypto.randomUUID()}.jpg`, up = await sb.storage.from('floodcheck-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (up.error) throw up.error; photo_path = path;
  } catch (e) { error = { message: 'Photo could not be sent: ' + (e.message || e) }; }
  if (!error) ({ error } = await sb.from('floodcheck_reports').insert({ lat: +S.repPt[1].toFixed(5), lon: +S.repPt[0].toFixed(5), depth_level: $('#repDepth').value, year: +$('#repYear').value || null, note: $('#repNote').value.slice(0, 500) || null, photo_path }));
  $('#repMsg').innerHTML = error ? `<div class="note err">${esc(error.message)}</div>` : '<div class="note ok">Thank you. Your report is on the map.</div>';
  if (!error) { $('#repNote').value = ''; $('#repPhoto').value = ''; loadCommunity(); setTimeout(() => closeModal('repModal'), 1200); } else $('#repSend').disabled = false;
};



/* ================= real flood vs model, side by side ================= */
const EVENTS = [
  { name: 'Jangwani, Msimbazi valley', when: '15 April 2018 — radar passed 1 h after the rain', ll: [39.2694, -6.8128], date: '2018-04-15' },
  { name: 'Jangwani, Msimbazi valley', when: '19 April 2024 — radar passed 1 h after the rain', ll: [39.2694, -6.8128], date: '2024-04-19' },
  { name: 'Jangwani, Msimbazi valley', when: 'May 2024 — cyclone Hidaya rains', ll: [39.2694, -6.8128], date: '2024-05-04' },
  { name: 'Jangwani, Msimbazi valley', when: 'April 2024 — long rains', ll: [39.2694, -6.8128], date: '2024-04-25' },
  { name: 'Kilosa town, Mkondoa river', when: '29 November 2019 — radar passed 1 h after the rain', ll: [36.990, -6.835], date: '2019-11-29' },
  { name: 'Kigogo, upper Msimbazi', when: 'April 2024 — long rains', ll: [39.2560, -6.8215], date: '2024-04-25' },
  { name: 'Jangwani, Msimbazi valley', when: 'November 2023 — El Niño rains', ll: [39.2694, -6.8128], date: '2023-11-26' },
];

/* event finder: heavy-rain days (≥60 mm in 2 days) when Sentinel-1 passed within 36 h, so the radar actually sees the flood */
// newest day the archives are complete for (ERA5 arrives about 5 days late)
const UPTO = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
async function findTimedEvents(lat, lon) {
  const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=2015-01-01&end_date=${UPTO}&daily=precipitation_sum&timezone=Africa/Dar_es_Salaam`);
  const j = await r.json(), t = j.daily.time, p = j.daily.precipitation_sum, heavy = [];
  for (let i = 1; i < t.length; i++) { const two = (p[i] || 0) + (p[i - 1] || 0); if (two >= 60) heavy.push([t[i], Math.round(two)]); }
  let body = { collections: ['sentinel-1-rtc'], bbox: [lon - 0.01, lat - 0.01, lon + 0.01, lat + 0.01], datetime: `2015-01-01T00:00:00Z/${UPTO}T23:59:59Z`, limit: 1000, fields: { include: ['properties.datetime'], exclude: ['assets', 'links', 'geometry'] } };
  const q = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const passes = ((await q.json()).features || []).map((f) => new Date(f.properties.datetime));
  const out = [];
  for (const [d, mm] of heavy) { const t0 = new Date(d + 'T18:00:00+03:00'); const b = passes.filter((x) => x >= t0 - 6 * 3600e3 && x - t0 < 36 * 3600e3).sort((a, c) => a - c)[0];
    if (b && !out.some((o) => Math.abs(new Date(o.date) - new Date(d)) < 3 * 864e5)) out.push({ date: d, mm, h: Math.max(0, Math.round((b - t0) / 3600e3)) }); }
  return out.sort((a, b) => a.h - b.h || b.mm - a.mm);
}
// any XYZ tile source drawn onto a square canvas over the model area
async function tileCanvas(D, url, z, size = 640, keepAlpha = false) {
  const n = 2 ** z, W = 2 * Math.PI * R, gx = (mx) => (mx + Math.PI * R) / W * 256 * n, gy = (my) => (Math.PI * R - my) / W * 256 * n;
  const X0 = gx(D.west), X1 = gx(D.east), Y0 = gy(D.north), Y1 = gy(D.south), sx = size / (X1 - X0), sy = size / (Y1 - Y0);
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d');
  const jobs = [];
  for (let x = Math.floor(X0 / 256); x <= Math.floor(X1 / 256); x++) for (let y = Math.floor(Y0 / 256); y <= Math.floor(Y1 / 256); y++)
    jobs.push(fetch(url(z, x, y)).then((r) => r.ok ? r.blob() : null).then((b) => b && createImageBitmap(b)).then((bm) => bm && g.drawImage(bm, (x * 256 - X0) * sx, (y * 256 - Y0) * sy, 256 * sx + 1, 256 * sy + 1)).catch(() => {}));
  await Promise.all(jobs); return cv;
}
const ESRI = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
function cmpOutline(g, D, size) { // plot outline, so both pictures show the same place
  if (!S.plot && !S.site) return;
  const P = (p) => { const [x, y] = toM(p[0], p[1]); return [(x - D.west) / (D.east - D.west) * size, (D.north - y) / (D.north - D.south) * size]; };
  g.lineWidth = 3; g.strokeStyle = '#fff'; g.setLineDash([8, 5]);
  if (S.plot) { g.beginPath(); S.plot.coordinates[0].forEach((p, i) => { const [x, y] = P(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); }
  else { const [x, y] = P(S.site); g.beginPath(); g.arc(x, y, 10, 0, 7); g.stroke(); }
  g.setLineDash([]);
}
async function s2Best(D, date) {
  const r = await fetch(`${PC}/stac/v1/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collections: ['sentinel-2-l2a'], bbox: [D.bbox.w, D.bbox.s, D.bbox.e, D.bbox.n], datetime: `${addDays(date, -1)}T00:00:00Z/${addDays(date, 16)}T23:59:59Z`, limit: 50 }) });
  const fs = r.ok ? (await r.json()).features || [] : [];
  const t0 = new Date(date);
  fs.sort((a, b) => (a.properties['eo:cloud_cover'] + 3 * (new Date(a.properties.datetime) - t0) / 864e5) - (b.properties['eo:cloud_cover'] + 3 * (new Date(b.properties.datetime) - t0) / 864e5));
  return fs.find((f) => f.properties['eo:cloud_cover'] < 70) || null;
}

/* auto-tune: the model learns from real floods at this place. It replays satellite-caught storms with
   different rain strengths, scores each against the radar, and keeps the setting that fits best (saved per area). */
const calKey = (ll) => ll ? `fcCal:${(Math.round(ll[0] * 20) / 20).toFixed(2)},${(Math.round(ll[1] * 20) / 20).toFixed(2)}` : null;
function calibFor(ll) { try { return JSON.parse(localStorage.getItem(calKey(ll)) || 'null'); } catch (e) { return null; } }
async function autoTune(evs, say) {
  const tries = [1, 1.6, 2.2], res = [];
  for (const ev of evs) for (const m of tries) {
    say(`<b>Learning from real floods…</b> storm of ${ev.date}, rain strength ×${m} (${res.length + 1} of ${evs.length * tries.length}). Each replay takes 1–2 minutes.`);
    S.cfg = { rainMult: m }; S.result = null; await compareEvent({ ...ev, here: true, quiet: true });
    if (S.lastCmp?.csi != null) res.push({ date: ev.date, m, csi: S.lastCmp.csi, match: S.lastCmp.match });
  }
  S.cfg = {};
  const by = tries.map((m) => { const r = res.filter((x) => x.m === m); return { m, n: r.length, csi: r.length ? r.reduce((a, b) => a + b.csi, 0) / r.length : -1, match: r.length ? r.reduce((a, b) => a + b.match, 0) / r.length : 0 }; });
  const best = by.reduce((a, b) => b.csi > a.csi ? b : a);
  if (best.n) localStorage.setItem(calKey(S.site), JSON.stringify({ rainMult: best.m, csi: Math.round(best.csi), match: Math.round(best.match), events: evs.map((e) => e.date), at: new Date().toISOString().slice(0, 10) }));
  return { by, best, res };
}
async function compareEvent(ev) {
  const body = $('#cmpBody'); openModal('cmpModal');
  if (!ev) { // gallery
    body.innerHTML = `<p class="lead">Pick a real flood. FloodCheck replays that day’s rain on the model (about 30 seconds), then puts it next to what satellites saw.</p>
      <div class="evs">${EVENTS.map((e, i) => { const z = 16, n = 2 ** z, x = Math.floor((e.ll[0] + 180) / 360 * n), la = e.ll[1] * Math.PI / 180, y = Math.floor((1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2 * n);
        return `<button class="evc" data-ev="${i}"><img alt="" loading="lazy" src="${ESRI(z, x, y)}"><span class="tg">${esc(e.date.slice(0, 7))}</span><b>${esc(e.name)}</b><span>${esc(e.when)}</span></button>`; }).join('')}</div>
      ${S.site ? `<h4 class="h3" style="font-size:18px;margin:20px 0 8px">Best-timed floods <b>at your place</b></h4><div id="evMine" class="helper">Searching 10 years of rain and radar passes…</div>` : '<p class="fine">Want your own place? Choose your land first, and FloodCheck will find the past storms here that a satellite caught.</p>'}`;
    body.querySelectorAll('[data-ev]').forEach((b) => b.onclick = () => compareEvent(EVENTS[+b.dataset.ev]));
    if (S.site) findTimedEvents(S.site[1], S.site[0]).then((list) => {
      const el = $('#evMine'); if (!el) return;
      if (!list.length) { el.textContent = 'No heavy storm here was caught by the radar within a day and a half. Use the events above.'; return; }
      const cal = calibFor(S.site);
      el.className = ''; el.innerHTML = `<div class="chips">${list.slice(0, 8).map((e, i) => `<button class="chip" data-mine="${i}"><b>${e.date}</b><span>${e.mm} mm · radar ${e.h} h after</span></button>`).join('')}</div>
        <div class="note ${cal ? 'ok' : ''}" style="margin-top:12px">${cal ? `<b>Tuned to this area</b> on ${esc(cal.at)}: rain strength ×${cal.rainMult}, fit ${cal.csi}% with the radar (${cal.match}% of flooded places caught). Every check here now uses it.` : '<b>Tune the model to this place.</b> FloodCheck replays the best-timed floods above with different rain strengths, scores each against the radar, and keeps what fits best. Takes about 10 minutes.'}</div>
        <div class="row"><button class="btn sm" id="tuneGo">${cal ? 'Tune again' : 'Tune to this place'}</button></div>`;
      $('#tuneGo').onclick = async () => { const evs = list.slice(0, 2); const out = await autoTune(evs, (t) => { $('#cmpBody').innerHTML = `<div class="say"><div class="av"><svg viewBox="0 0 32 32"><path d="M16 3C12 9.5 7 14 7 20a9 9 0 0 0 18 0c0-6-5-10.5-9-17z"/></svg></div><div class="bub">${t}</div></div>`; });
        $('#cmpBody').innerHTML = `<p class="lead">Tuning done.</p><table class="tbl"><tr><th>Rain strength</th><th>Fit with radar</th><th>Flooded places caught</th></tr>${out.by.map((b) => `<tr${b === out.best ? ' style="font-weight:600"' : ''}><td>×${b.m}</td><td>${b.n ? Math.round(b.csi) + '%' : '–'}</td><td>${b.n ? Math.round(b.match) + '%' : '–'}</td></tr>`).join('')}</table><p class="helper">Kept ×${out.best.m}. Run “Check my land” again to use it.</p>`; S.result = null; };
      el.querySelectorAll('[data-mine]').forEach((b) => b.onclick = () => { const e = list[+b.dataset.mine]; compareEvent({ date: e.date, here: true }); });
    }).catch(() => { const el = $('#evMine'); if (el) el.textContent = 'Could not search the archives right now.'; });
    return;
  }
  const say = (t) => body.innerHTML = `<div class="say"><div class="av"><svg viewBox="0 0 32 32"><path d="M16 3C12 9.5 7 14 7 20a9 9 0 0 0 18 0c0-6-5-10.5-9-17z"/></svg></div><div class="bub">${t}</div></div>`;
  try {
    if (!ev.here) { closeModal('cmpModal'); map.jumpTo({ center: ev.ll, zoom: 15 }); setSite(ev.ll, null, ev.name); }
    // the model must replay the real rain of that day
    if (!(S.pastReplay && S.result && $('#pastDate').value === ev.date)) {
      $('#storm').value = 'past'; $('#storm').dispatchEvent(new Event('change')); $('#pastDate').value = ev.date;
      closeModal('cmpModal'); await runAssessment(); openModal('cmpModal');
    }
    const D = S.model.D;
    say('<b>Fetching the satellite pictures…</b> radar (Sentinel-1) and photo (Sentinel-2) for that date.');
    const [s1ok, s2] = await Promise.all([s1Flood(D, ev.date).then(() => true).catch((e) => e.message), s2Best(D, ev.date)]);
    const size = 640, zz = D.dx * D.N > 2600 ? 14 : 15;
    const [base, photo] = await Promise.all([tileCanvas(D, ESRI, zz + 1, size),
      s2 ? tileCanvas(D, (z, x, y) => `${PC}/data/v1/collections/sentinel-2-l2a/items/${s2.id}/tiles/WebMercatorQuad/${z}/${x}/${y}@1x.png?assets=visual&asset_bidx=visual|1,2,3&nodata=0`, zz, size) : null]);
    // left: what really happened = satellite photo (or base map) + radar water
    const real = document.createElement('canvas'); real.width = real.height = size; const gr = real.getContext('2d');
    gr.drawImage(photo || base, 0, 0);
    if (s1ok === true && S.s1.mask) { const m = S.s1.mask, k = RES / size, img = gr.getImageData(0, 0, size, size);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = m[Math.floor(y * k) * RES + Math.floor(x * k)]; if (v === 1) { const q = (y * size + x) * 4; img.data[q] = img.data[q] * 0.3; img.data[q + 1] = img.data[q + 1] * 0.3 + 160; img.data[q + 2] = img.data[q + 2] * 0.3 + 178; } }
      gr.putImageData(img, 0, 0); }
    cmpOutline(gr, D, size);
    // right: the model, peak water of the replayed storm on today's satellite map
    const mod = document.createElement('canvas'); mod.width = mod.height = size; const gm = mod.getContext('2d'); gm.drawImage(base, 0, 0);
    // the model at the moment the radar passed (or the water still standing at the end of the run, if the pass came later)
    const fr = S.mit.before.frames, t0 = S.result.rainStart ? new Date(S.result.rainStart + ':00+03:00') : null;
    const tPass = s1ok === true && t0 ? (new Date(S.s1.passTime) - t0) / 1000 : null;
    const fAt = tPass == null ? fr.at(-1) : fr.reduce((a, f) => Math.abs(f.t - tPass) < Math.abs(a.t - tPass) ? f : a, fr[0]);
    const late = tPass != null && tPass > fr.at(-1).t + 1800;
    const N = D.N, M = S.maxh, H = fAt.h, ov = gm.getImageData(0, 0, size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = Math.floor(y / size * N) * N + Math.floor(x / size * N); if (S.model.sea[c]) continue; const d = M[c], hn = H[c];
      if (d > 0.1) { const q = (y * size + x) * 4, deep = hn > 0.1, a = deep ? Math.min(0.9, 0.55 + hn * 0.4) : 0.35, col = deep ? [0, 160, 178] : [150, 220, 230];
        ov.data[q] = ov.data[q] * (1 - a) + col[0] * a; ov.data[q + 1] = ov.data[q + 1] * (1 - a) + col[1] * a; ov.data[q + 2] = ov.data[q + 2] * (1 - a) + col[2] * a; } }
    gm.putImageData(ov, 0, 0); cmpOutline(gm, D, size);
    const s = S.s1 || {}, P = s2?.properties;
    // score: of the cells the radar saw wet, how many are wet in the model at pass time (or at its peak)
    let hit = 0, miss = 0, hitPk = 0, fa = 0;
    if (s1ok === true && s.mask) { const k = RES / N;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = j * N + i; if (S.model.sea[c] || S.mit.solid[c]) continue;
        let f = 0, w = 0, t = 0; for (let yy = Math.floor(j * k); yy < Math.floor((j + 1) * k); yy++) for (let xx = Math.floor(i * k); xx < Math.floor((i + 1) * k); xx++) { const q = yy * RES + xx; if (s.E[q] !== s.E[q]) continue; t++; if (s.mask[q] === 1) f++; if (s.mask[q] === 2) w++; }
        if (!t || w > t / 2) continue; const sat = f > t * 0.4;
        if (sat) { if (H[c] > 0.05) hit++; else miss++; if (M[c] > 0.1) hitPk++; } else if (H[c] > 0.1) fa++; } }
    const match = s1ok !== true || hit + miss <= 19 ? null : Math.round(100 * hit / (hit + miss)), matchPk = hit + miss > 5 ? Math.round(100 * hitPk / (hit + miss)) : null;
    const csi = hit + miss > 19 ? Math.round(100 * hit / (hit + miss + fa * 0.25)) : null; // false alarms count a quarter: radar cannot see water between buildings or under trees
    S.lastCmp = { csi, match, matchPk, hit, miss, fa, satCells: hit + miss, rain: Math.round(S.result.mainTotal), wet: S.wetGround, pass: S.s1?.pass, s1ha: S.s1?.ha, dem: D.demSrc };
    const verdict = match == null ? (s1ok === true && !s.hit && !s.miss ? 'The radar saw almost no standing water on its pass, so there is too little to score. Most likely the water had drained by then.' : 'Not enough satellite data to score this event.')
      : (match >= 60 ? `<b>Good match.</b> ` : match >= 30 ? `<b>Partial match.</b> ` : `<b>Weak match.</b> `) + `When the radar passed, the model still has water on ${match}% of the places the satellite saw under water` + (matchPk != null ? `; at the storm’s peak it flooded ${matchPk}% of them.` : '.') + (match < 30 ? ' Trust local knowledge more here.' : '');
    body.innerHTML = `
      <div class="cmp">
        <figure><h4>What really happened</h4><img alt="Satellite view after the flood" src="${real.toDataURL('image/jpeg', 0.85)}">
          <figcaption>${P ? `Sentinel-2 photo, ${P.datetime.slice(0, 10)} (${Math.round(P['eo:cloud_cover'])}% cloud).` : 'No clear Sentinel-2 photo for these days: today’s satellite map shown.'} ${s1ok === true ? `Bright blue = water seen by Sentinel-1 radar on ${s.pass}.` : esc(String(s1ok))}</figcaption></figure>
        <figure><h4>What FloodCheck predicts</h4><img alt="Model flood for the same storm" src="${mod.toDataURL('image/jpeg', 0.85)}">
          <figcaption>The model replaying the real rain of ${esc(ev.date)} (${fmt(S.result.mainTotal, 0)} mm${S.wetGround ? ', on ground already soaked' : ''}). Deep blue = water still there ${late ? 'at the end of the run (the radar passed later)' : 'when the radar passed'}; light blue = flooded at the peak.</figcaption></figure>
      </div>
      <div class="note ${match == null ? '' : match >= 60 ? 'ok' : match >= 30 ? 'warn' : 'err'}" style="margin-top:16px">${verdict}</div>
      <p class="helper">Why they can differ: satellites pass only every few days (Sentinel-1 at about 6:47 pm, Sentinel-2 at about 10:30 am) and often after the water has gone; clouds hide the photo; radar cannot see water between buildings. The model shows the worst moment of the storm. The dashed white line marks the plot.</p>
      <div class="row"><button class="btn ghost sm" id="cmpMore">Other real floods</button></div>`;
    $('#cmpMore').onclick = () => compareEvent(null);
  } catch (e) { say('Could not compare: ' + esc(e.message)); }
}
$('#cmpOpen').onclick = () => compareEvent(null);
$('#pastDate').max = UPTO; $('#pastMonth').max = UPTO.slice(0, 7);
/* ================= guided flow ================= */
function goStep(n, force) {
  if (n === 4 && !force && !S.result && !$('#steps').children.length) return;
  document.querySelectorAll('#panel .step').forEach((el) => el.classList.toggle('on', +el.dataset.step === n));
  document.querySelectorAll('#stepper button').forEach((b) => { const k = +b.dataset.step; b.classList.toggle('on', k === n); b.classList.toggle('done', k < n); });
  document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.go === String(n)));
  S.step = n; $('#panel').scrollTop = 0;
  if (document.body.classList.contains('panel-hidden') && window.showPanel) showPanel();
}
document.querySelectorAll('#stepper button').forEach((b) => b.onclick = () => goStep(+b.dataset.step));
document.querySelectorAll('[data-back]').forEach((b) => b.onclick = () => goStep(+b.dataset.back));
$('#next1').onclick = () => goStep(2);
$('#next2').onclick = () => goStep(3);
// turn hidden selects into big tap cards; option text "Title|small line"
function chipify(sel) {
  const box = document.querySelector(`.chips[data-for="${sel.id}"]`); if (!box) return;
  for (const o of sel.options) { const [t, sub] = o.textContent.split('|'); o.dataset.t = t; o.dataset.sub = sub || ''; o.textContent = sub ? `${t} — ${sub}` : t; }
  const draw = () => { box.innerHTML = [...sel.options].map((o) => `<button type="button" class="chip${o.selected ? ' on' : ''}" data-v="${o.value}"><b>${o.dataset.t}</b>${o.dataset.sub ? `<span>${o.dataset.sub}</span>` : ''}</button>`).join('');
    box.querySelectorAll('.chip').forEach((c) => c.onclick = () => { sel.value = c.dataset.v; sel.dispatchEvent(new Event('change')); draw(); }); };
  sel.addEventListener('change', draw); draw();
}
['storm', 'dur', 'btype'].forEach((id) => chipify($('#' + id)));
function maji(html) { $('#resSay .bub').innerHTML = html; }
/* ================= modals, language, deep links ================= */
function openModal(id) { $('#' + id).classList.add('open'); }
function closeModal(id) { $('#' + id).classList.remove('open'); if (id === 'admModal' && location.hash === '#admin') history.replaceState(null, '', location.pathname); }
document.querySelectorAll('.modal').forEach((m) => { m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id); }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { document.querySelectorAll('.modal.open').forEach((m) => closeModal(m.id)); if (S.mode) { S.drawPts = []; setMode(null); } } });
$('#howBtn').onclick = () => openModal('howModal');
document.querySelectorAll('#tabbar button').forEach((b) => b.onclick = () => {
  if (b.dataset.go === 'map') { if (innerWidth <= 900) sheetTo('peek'); else document.body.classList.add('panel-hidden'); return; }
  if (document.body.classList.contains('panel-hidden')) showPanel(); else if (innerWidth <= 900) sheetTo('half');
  goStep(+b.dataset.go);
});
/* ===== drag / hide / bring back the panel ===== */
(function panelControls() {
  const P = $('#panel'), mob = () => innerWidth <= 900, app = document.querySelector('.app');
  const snaps = () => { const H = app.clientHeight; return [96, Math.round(H * 0.5), Math.round(H * 0.9)]; };
  const setSheet = (px, save = true) => { const H = app.clientHeight; px = Math.max(72, Math.min(H * 0.94, px)); P.style.setProperty('--sheet', px + 'px'); document.documentElement.style.setProperty('--sheetPx', px + 'px'); if (save) localStorage.setItem('fcSheet', String(Math.round(px / H * 100))); setTimeout(() => map.resize(), 250); };
  window.sheetTo = (which) => { if (!mob()) return; const s = snaps(); setSheet(which === 'peek' ? s[0] : which === 'full' ? s[2] : s[1]); };
  if (mob()) setSheet(app.clientHeight * (+(localStorage.getItem('fcSheet') || 55)) / 100, false);
  // drag the handle (phones: resize the sheet; flick down to see the map)
  let y0 = 0, h0 = 0, t0 = 0, moved = false;
  const bar = $('#gripBar');
  bar.addEventListener('pointerdown', (e) => { if (!mob()) return; bar.setPointerCapture(e.pointerId); y0 = e.clientY; h0 = P.getBoundingClientRect().height; t0 = performance.now(); moved = false; P.classList.add('dragging'); });
  bar.addEventListener('pointermove', (e) => { if (!P.classList.contains('dragging')) return; const dy = e.clientY - y0; if (Math.abs(dy) > 4) moved = true; setSheet(h0 - dy, false); });
  bar.addEventListener('pointerup', (e) => { if (!P.classList.contains('dragging')) return; P.classList.remove('dragging');
    const dy = e.clientY - y0, v = dy / Math.max(1, performance.now() - t0), s = snaps(), cur = h0 - dy;
    if (!moved) { const i = s.findIndex((x) => Math.abs(x - h0) < 40); setSheet(s[(i + 1) % 3]); return; } // tap: next size
    if (v > 0.6) setSheet(s[0]); else if (v < -0.6) setSheet(s[2]); else setSheet(s.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a)); });
  bar.addEventListener('keydown', (e) => { if (!mob()) return; const s = snaps(), h = P.getBoundingClientRect().height; if (e.key === 'ArrowUp') setSheet(s.find((x) => x > h + 10) || s[2]); if (e.key === 'ArrowDown') setSheet([...s].reverse().find((x) => x < h - 10) || s[0]); });
  $('#sheetMap').onclick = () => { if (mob()) sheetTo('peek'); else hide(); };
  // hide / open (all devices)
  const hide = () => { document.body.classList.add('panel-hidden'); localStorage.setItem('fcPanel', 'hidden'); setTimeout(() => map.resize(), 50); };
  const show = () => { document.body.classList.remove('panel-hidden'); localStorage.removeItem('fcPanel'); if (mob()) sheetTo('half'); setTimeout(() => map.resize(), 50); };
  $('#panelHide').onclick = hide; $('#panelOpen').onclick = show; window.showPanel = show;
  if (localStorage.getItem('fcPanel') === 'hidden') hide();
  // computers: drag the panel's right edge to make it wider or narrower
  const edge = $('#panelEdge'); const place = () => { const r = P.getBoundingClientRect(); edge.style.left = (r.right - 5) + 'px'; };
  const pw = +localStorage.getItem('fcPw'); if (pw) document.documentElement.style.setProperty('--pw', pw + 'px');
  place(); addEventListener('resize', place);
  edge.addEventListener('pointerdown', (e) => { edge.setPointerCapture(e.pointerId); edge.classList.add('drag'); });
  edge.addEventListener('pointermove', (e) => { if (!edge.classList.contains('drag')) return; const w = Math.max(320, Math.min(innerWidth * 0.6, e.clientX - 16)); document.documentElement.style.setProperty('--pw', w + 'px'); place(); });
  edge.addEventListener('pointerup', () => { edge.classList.remove('drag'); localStorage.setItem('fcPw', String(Math.round(P.getBoundingClientRect().width))); map.resize(); });
  // pop-ups: swipe the title bar down to close (tap outside and Esc already close them)
  document.querySelectorAll('.modal .box .hd').forEach((hd) => { let sy = null; const box = hd.closest('.box'), m = hd.closest('.modal');
    hd.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; sy = e.clientY; hd.setPointerCapture(e.pointerId); });
    hd.addEventListener('pointermove', (e) => { if (sy == null) return; const d = Math.max(0, e.clientY - sy); box.style.transform = `translateY(${d}px)`; });
    hd.addEventListener('pointerup', (e) => { if (sy == null) return; const d = e.clientY - sy; sy = null; box.style.transform = ''; if (d > 90) closeModal(m.id); }); });
})();

$('#sampleLink').onclick = (e) => { e.preventDefault(); openSample(); };
$('#proLink').onclick = (e) => { e.preventDefault(); openPro(); };
$('#verifyLink').onclick = (e) => { e.preventDefault(); openVerify(''); };
$('#lang').onchange = () => { S.lang = $('#lang').value; localStorage.setItem('fc-lang', S.lang); if (S.result) renderResults(S.result); window.FCSW && FCSW.setSw(S.lang === 'sw'); };
if (localStorage.getItem('fc-lang') === 'sw' || (!localStorage.getItem('fc-lang') && /^sw/i.test(navigator.language || ''))) { $('#lang').value = 'sw'; S.lang = 'sw'; window.FCSW && FCSW.setSw(true); }
function readHash() {
  const h = location.hash;
  if (h === '#admin') { openAdmin(); return; }
  const vf = h.match(/^#verify=?([A-Za-z0-9-]*)/i); if (vf) { openVerify(decodeURIComponent(vf[1])); return; }
  const m = h.match(/^#@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (m) { const ll = [+m[2], +m[1]]; map.once('load', () => {}); map.jumpTo({ center: ll, zoom: 16 }); setSite(ll, null, 'Shared place'); }
}
window.addEventListener('hashchange', readHash);

/* ================= admin (hidden; open with #admin) ================= */
let sbAdm = null, admTimer = null;
function admClient() { if (!sbAdm && window.supabase) sbAdm = supabase.createClient(SB_URL, SB_KEY, { auth: { storage: window.sessionStorage, storageKey: 'fc-admin', persistSession: true, autoRefreshToken: true } }); return sbAdm; }
function admIdle() { clearTimeout(admTimer); admTimer = setTimeout(async () => { await admClient()?.auth.signOut(); if ($('#admModal').classList.contains('open')) admLogin('Signed out after 20 minutes without activity.'); }, 20 * 60 * 1000); }
async function openAdmin() {
  openModal('admModal'); const c = admClient(); if (!c) return;
  const { data } = await c.auth.getSession();
  if (data.session) admLoad(); else admLogin();
}
function admLogin(msg) {
  $('#admOut').hidden = true;
  $('#admBody').innerHTML = `${msg ? `<div class="note warn">${esc(msg)}</div>` : ''}
  <form id="admForm" autocomplete="on" style="max-width:360px">
    <div class="field"><label class="lbl" for="aEmail">Email</label><input class="inp" id="aEmail" type="email" autocomplete="username" required></div>
    <div class="field"><label class="lbl" for="aPass">Password</label><input class="inp" id="aPass" type="password" autocomplete="current-password" minlength="10" required></div>
    <div class="row"><button class="btn ghost" type="button" id="aSignup">Create admin account</button><button class="btn primary" type="submit">Sign in</button></div>
    <div id="aMsg"></div>
  </form>`;
  $('#admForm').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await admClient().auth.signInWithPassword({ email: $('#aEmail').value.trim(), password: $('#aPass').value });
    if (error) { $('#aMsg').innerHTML = `<div class="note err">${esc(error.message)}</div>`; return; }
    admLoad();
  };
  $('#aSignup').onclick = async () => {
    const email = $('#aEmail').value.trim(), pw = $('#aPass').value;
    if (!email || pw.length < 10) { $('#aMsg').innerHTML = '<div class="note warn">Enter your email and a password of at least 10 characters first.</div>'; return; }
    const { error } = await admClient().auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin + location.pathname + '#admin' } });
    $('#aMsg').innerHTML = error ? `<div class="note err">${esc(error.message)}</div>` : '<div class="note ok">Account created. Confirm the email we sent, then sign in. The site owner must then approve this account as admin.</div>';
  };
}
async function admCall(action, extra = {}) {
  const { data } = await admClient().auth.getSession();
  if (!data.session) throw new Error('Signed out');
  admIdle();
  const r = await fetch(SB_URL + '/functions/v1/floodcheck-admin', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token, apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...extra }) });
  const j = await r.json().catch(() => ({ error: 'Bad response' }));
  if (!r.ok) { const e = new Error(j.error || j.msg || 'Error ' + r.status); e.status = r.status; e.user_id = j.user_id; throw e; }
  return j;
}
async function admLoad() {
  $('#admOut').hidden = false;
  $('#admOut').onclick = async () => { await admClient().auth.signOut(); admLogin('Signed out.'); };
  $('#admBody').innerHTML = '<p class="helper">Loading…</p>';
  try { admRender(await admCall('list')); }
  catch (e) {
    if (e.status === 403 && e.user_id) $('#admBody').innerHTML = `<div class="note warn"><b>This account is not an admin yet.</b> Ask the site owner to approve user id <span class="mono">${esc(e.user_id)}</span>.</div>`;
    else if (e.status === 401 || e.message === 'Signed out') admLogin('Please sign in again.');
    else $('#admBody').innerHTML = `<div class="note err">${esc(e.message)}</div>`;
  }
}
const PROV_DEF = { nasa: ['https://gpm1.gesdisc.eosdis.nasa.gov', 'GPM_3IMERGHH.07'], nvidia: ['https://integrate.api.nvidia.com/v1', 'meta/llama-3.3-70b-instruct'], openrouter: ['https://openrouter.ai/api/v1', 'openrouter/auto'], anthropic: ['https://api.anthropic.com', 'claude-sonnet-5-5'], openai: ['https://api.openai.com/v1', 'gpt-4o-mini'] };
function admRender(d) {
  const rows = d.providers.map((p) => {
    const st = p.last_error ? `<span class="tag vhigh" title="${esc(p.last_error)}">Error</span>` : p.last_ok_at ? '<span class="tag low">Working</span>' : '<span class="tag info">Not tested</span>';
    const cool = p.cooldown_until && Date.parse(p.cooldown_until) > Date.now() ? ' <span class="tag moderate">Paused 5 min</span>' : '';
    return `<tr data-id="${esc(p.id)}">
      <td><b>${esc(p.label)}</b><div class="helper">${esc(p.provider)} · ${esc(p.model)}</div></td>
      <td class="mono">${esc(p.api_key)}</td>
      <td class="n">${esc(p.priority)}</td>
      <td>${p.enabled ? st + cool : '<span class="tag">Off</span>'}${p.last_error ? `<div class="helper">${esc(p.last_error).slice(0, 90)}</div>` : ''}</td>
      <td style="white-space:nowrap"><button class="btn ghost sm" data-a="test">Test</button><button class="btn ghost sm" data-a="rotate">Rotate key</button><button class="btn ghost sm" data-a="edit">Edit</button><button class="btn ghost sm" data-a="toggle">${p.enabled ? 'Turn off' : 'Turn on'}</button><button class="btn ghost sm" data-a="del" style="color:#da1e28">Delete</button></td></tr>`;
  }).join('');
  $('#admBody').innerHTML = `
  <div class="row" style="justify-content:space-between;align-items:center"><div>Signed in as <b>${esc(d.me)}</b></div><div class="helper">AI questions in the last 24 h: ${d.usage.day_total} (${d.usage.day_ok} answered)</div></div>
  ${admStatsHTML(d.stats)}
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">AI keys</h3>
  <div class="note">Keys are stored on the server only. This page never receives a full key back — only the first and last characters. The tool tries the providers in priority order (lowest first) and skips a failing one for 5 minutes.</div>
  <table class="dt"><thead><tr><th>Provider</th><th>Key</th><th class="n">Priority</th><th>Status</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="helper">No AI keys yet. Add one below.</td></tr>'}</tbody></table>
  <div id="admMsg"></div>
  <h3 class="h3" style="font-size:16px;margin:24px 0 8px">Add an AI key</h3>
  <form id="addForm" autocomplete="off">
    <div class="grid2">
      <div class="field"><label class="lbl" for="pProv">Provider</label><select class="inp" id="pProv"><option value="openrouter">OpenRouter</option><option value="anthropic">Anthropic (Claude)</option><option value="nvidia">NVIDIA (free, build.nvidia.com)</option><option value="nasa">NASA Earthdata token (GPM rain)</option><option value="openai">OpenAI-compatible</option></select></div>
      <div class="field"><label class="lbl" for="pLabel">Name</label><input class="inp" id="pLabel" maxlength="60" value="OpenRouter main"></div>
      <div class="field"><label class="lbl" for="pModel">Model</label><input class="inp" id="pModel" maxlength="120" value="openrouter/auto"></div>
      <div class="field"><label class="lbl" for="pPrio">Priority (1 = first)</label><input class="inp" id="pPrio" type="number" min="0" max="999" value="1"></div>
      <div class="field" style="grid-column:1/-1"><label class="lbl" for="pUrl">Base URL</label><input class="inp" id="pUrl" value="https://openrouter.ai/api/v1"></div>
      <div class="field" style="grid-column:1/-1"><label class="lbl" for="pKey">API key</label><input class="inp" id="pKey" type="password" autocomplete="new-password" spellcheck="false" required><div class="helper">Sent once over HTTPS to the server, then never shown again.</div></div>
    </div>
    <div class="row" style="justify-content:flex-end"><button class="btn primary" type="submit">Save key</button></div>
  </form>
  ${admPayHTML(d)}
  <h3 class="h3" style="font-size:16px;margin:24px 0 8px">Test the full AI advisor</h3>
  <div class="row"><button class="btn tertiary sm" id="e2e">Ask a test question as a visitor would</button></div><div id="e2eOut" class="ai-box" style="display:none"></div>`;
  wireAdmPay(d);
  $('#pProv').onchange = () => { const [u, m] = PROV_DEF[$('#pProv').value]; $('#pUrl').value = u; $('#pModel').value = m; $('#pLabel').value = $('#pProv').selectedOptions[0].text.split(' ')[0] + ' main'; };
  $('#addForm').onsubmit = async (e) => {
    e.preventDefault();
    const key = $('#pKey').value.trim(); $('#pKey').value = '';
    await admDo('add', { provider: { provider: $('#pProv').value === 'nvidia' ? 'openai' : $('#pProv').value, label: $('#pLabel').value, model: $('#pModel').value, base_url: $('#pUrl').value, priority: $('#pPrio').value, api_key: key } });
  };
  $('#admBody').querySelectorAll('tr[data-id] button').forEach((b) => b.onclick = async () => {
    const id = b.closest('tr').dataset.id, p = d.providers.find((x) => x.id === id), a = b.dataset.a;
    if (a === 'test') { b.textContent = 'Testing…'; try { const t = await admCall('test', { id }); $('#admMsg').innerHTML = t.ok ? `<div class="note ok">Working — answered in ${t.ms} ms (${esc(t.model)}): “${esc(t.reply)}”</div>` : `<div class="note err">Failed after ${t.ms} ms: ${esc(t.error)}</div>`; admRender(await admCall('list')); } catch (e) { $('#admMsg').innerHTML = `<div class="note err">${esc(e.message)}</div>`; } return; }
    if (a === 'rotate') { const k = prompt(`New API key for “${p.label}” (the old one is replaced):`); if (k) await admDo('update', { id, provider: { api_key: k.trim() } }); return; }
    if (a === 'edit') { const m = prompt('Model', p.model); if (m === null) return; const pr = prompt('Priority (lower runs first)', p.priority); if (pr === null) return; await admDo('update', { id, provider: { model: m, priority: pr } }); return; }
    if (a === 'toggle') return admDo('update', { id, provider: { enabled: !p.enabled } });
    if (a === 'del' && confirm(`Delete “${p.label}”? The key is removed from the server and cannot be recovered.`)) return admDo('delete', { id });
  });
  $('#e2e').onclick = async () => {
    const o = $('#e2eOut'); o.style.display = 'block'; o.textContent = 'Asking…';
    const t0 = performance.now();
    try {
      const ses = (await admClient().auth.getSession()).data.session;
      const r = await fetch(SB_URL + '/functions/v1/floodcheck-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB_KEY, Authorization: 'Bearer ' + ses.access_token }, body: JSON.stringify({ site: { place: 'Test plot, Jangwani', risk_level: 'high', water_on_plot_m: 0.6, floods_every_years: 10, building_plan: 'Family house' }, question: 'One short sentence: is this plot safe?', lang: 'en' }) });
      const j = await r.json(); o.innerHTML = r.ok ? `<div class="helper">${Math.round(performance.now() - t0)} ms</div>` + md(j.answer) : `<div class="note err" style="margin:0">${esc(j.error)}</div>`;
    } catch (e) { o.textContent = e.message; }
  };
}

function admStatsHTML(st) {
  if (!st) return '';
  const n = (x) => Number(x || 0).toLocaleString();
  const tile = (lab, a, b) => `<div style="background:#fff;border:1px solid #e0e0e0;padding:16px"><div class="helper">${lab}</div><div style="font-size:28px;line-height:36px">${n(a)}</div><div class="helper">${b}</div></div>`;
  const daily = st.daily || [], mx = Math.max(1, ...daily.map((x) => x.visits));
  const bars = daily.map((x) => `<div title="${esc(x.day)}: ${x.visits} visits, ${x.visitors} people, ${x.checks} checks" style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px">
    <div style="font-size:11px;color:#525252">${x.visits || ''}</div><div style="width:70%;background:#243C94;height:${Math.round(90 * x.visits / mx)}px"></div><div style="width:70%;background:#8BC741;height:${Math.round(90 * Math.min(x.checks, x.visits || x.checks) / mx)}px"></div>
    <div style="font-size:11px;color:#6f6f6f">${esc(String(x.day).slice(8, 10))}</div></div>`).join('');
  const kv = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="tag">${esc(k)}: ${n(v)}</span>`).join(' ') || '<span class="helper">None yet</span>';
  return `<h3 class="h3" style="font-size:16px;margin:24px 0 8px">Visitors and checks</h3>
  <div class="helper" style="margin-bottom:8px">Counted without names, phone numbers or IP addresses: each browser gets a random id. Days are Tanzania time.</div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px">
    ${tile('People today', st.visitors.today, `${n(st.visits.today)} visits`)}${tile('People, last 7 days', st.visitors.d7, `${n(st.visits.d7)} visits`)}${tile('People, last 30 days', st.visitors.d30, `${n(st.visitors.new30)} new`)}
    ${tile('Flood checks today', st.checks.today, `${n(st.checks.d7)} in 7 days`)}${tile('Flood checks, 30 days', st.checks.d30, `by ${n(st.checks.people30)} people · ${n(st.checks.all)} ever`)}
  </div>
  <div style="background:#fff;border:1px solid #e0e0e0;padding:16px;margin-top:8px"><div class="helper">Last 14 days: <span style="color:#243C94">■ visits</span> <span style="color:#5e8f2a">■ flood checks</span></div><div style="display:flex;gap:2px;height:140px;margin-top:8px">${bars}</div></div>
  <div style="margin-top:8px;display:grid;gap:6px"><div><span class="helper">Came from (30 days):</span> ${(st.sources || []).map((x) => `<span class="tag">${esc(x.host)}: ${n(x.n)}</span>`).join(' ') || '<span class="helper">None yet</span>'}</div>
  <div><span class="helper">Device:</span> ${kv(st.devices)} <span class="helper" style="margin-left:12px">Language:</span> ${kv(st.langs)}</div></div>
  <table class="dt" style="margin-top:8px"><thead><tr><th>Latest checks</th><th>Place</th><th>Result</th></tr></thead><tbody>
  ${(st.recent_checks || []).map((c) => `<tr><td>${new Date(c.at).toLocaleString()}</td><td>${esc(c.place || '')}<div class="helper"><a href="https://www.openstreetmap.org/?mlat=${+c.lat}&mlon=${+c.lon}#map=16/${+c.lat}/${+c.lon}" target="_blank" rel="noopener">${(+c.lat).toFixed(4)}, ${(+c.lon).toFixed(4)}</a></div></td><td>${esc(c.level || '')}</td></tr>`).join('') || '<tr><td colspan="3" class="helper">No checks yet.</td></tr>'}
  </tbody></table>`;
}
function admPayHTML(d) {
  const tag = (s) => `<span class="tag ${s === 'approved' ? 'low' : s === 'pending' ? 'moderate' : 'vhigh'}">${esc(s)}</span>`;
  return `<h3 class="h3" style="font-size:16px;margin:32px 0 8px">Payments</h3>
  <table class="dt"><thead><tr><th>When</th><th>Ref</th><th>Name / phone</th><th class="n">TSh</th><th>Status</th><th></th></tr></thead><tbody>
  ${d.payments.map((p) => `<tr data-pid="${esc(p.id)}"><td>${new Date(p.created_at).toLocaleString()}</td><td class="mono">${esc(p.ref)}</td><td>${esc(p.payer_name)}<div class="helper">${esc(p.payer_phone)}</div></td><td class="n">${Number(p.amount_tzs).toLocaleString()}</td><td>${tag(p.status)}<div class="helper">${p.approved_by ? 'by ' + esc(p.approved_by) : ''}${p.reports_left != null ? ' · ' + p.reports_left + ' left' : ''}</div>${p.status === 'pending' && p.hold_reason ? `<div class="helper" style="color:#b28600"><b>Check by hand:</b> ${esc(p.hold_reason)}. Open your M-Pesa / Airtel app: approve only if the money is really there.</div>` : ''}</td>
    <td style="white-space:nowrap">${p.status === 'pending' ? '<button class="btn ghost sm" data-pa="ok">Approve</button><button class="btn ghost sm" data-pa="no" style="color:#da1e28">Reject</button>' : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="helper">No payments yet.</td></tr>'}
  </tbody></table>
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">Payment SMS received by your phone</h3>
  <table class="dt"><thead><tr><th>When</th><th>From</th><th>Read as</th><th>Result</th></tr></thead><tbody>
  ${d.sms.map((m) => `<tr data-sid="${+m.id}"><td>${new Date(m.created_at).toLocaleString()}</td><td>${esc(m.sender)}</td><td>${m.amount_tzs ? 'TSh ' + Number(m.amount_tzs).toLocaleString() : '—'} · ${esc(m.payer_name || '?')} · ${esc(m.payer_phone || '?')}</td><td>${m.balance_tzs != null ? `<div class="helper">Balance TSh ${Number(m.balance_tzs).toLocaleString()} · ${m.trusted ? 'verified' : 'not verified'}</div>` : ''}${esc(m.result || '')}${m.balance_tzs != null && !m.trusted ? ' <button class="btn ghost sm" data-st>This is real</button>' : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="helper">None yet.</td></tr>'}
  </tbody></table>
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">Phones that approve payments</h3>
  ${d.new_device_key ? `<div class="note ok">Pairing key — type it into the FloodCheck Pay app now. It is shown only once:<div class="mono" style="font-size:20px;margin-top:8px;user-select:all">${esc(d.new_device_key)}</div></div>` : ''}
  <table class="dt"><thead><tr><th>Phone</th><th>Last seen</th><th></th></tr></thead><tbody>
  ${d.devices.map((v) => `<tr data-did="${esc(v.id)}"><td>${esc(v.label)} ${v.revoked ? '<span class="tag">Revoked</span>' : ''}</td><td>${v.last_seen_at ? new Date(v.last_seen_at).toLocaleString() : 'never'}</td><td>${v.revoked ? '' : '<button class="btn ghost sm" data-dr style="color:#da1e28">Revoke</button>'}</td></tr>`).join('') || '<tr><td colspan="3" class="helper">No phone paired yet.</td></tr>'}
  </tbody></table>
  <div class="row" style="margin-top:8px"><button class="btn tertiary sm" id="pairBtn">Pair a phone</button></div>
  <h3 class="h3" style="font-size:16px;margin:32px 0 8px">Flood reports from the public</h3>
  <p class="helper">Photos are private: only you see them here (links work for 1 hour). Hide anything wrong or rude; it leaves the public map at once.</p>
  <table class="dt"><thead><tr><th>When / where</th><th>Water</th><th>Photo</th><th></th></tr></thead><tbody>
  ${(d.reports || []).map((r) => `<tr data-rid="${esc(r.id)}"${r.hidden ? ' style="opacity:.5"' : ''}><td>${new Date(r.created_at).toLocaleString()}<div class="helper"><a href="https://www.openstreetmap.org/?mlat=${+r.lat}&mlon=${+r.lon}#map=17/${+r.lat}/${+r.lon}" target="_blank" rel="noopener">${(+r.lat).toFixed(5)}, ${(+r.lon).toFixed(5)}</a>${r.note ? ' · ' + esc(r.note) : ''}</div></td>
    <td>${esc(r.depth_level)}${r.year ? ' · ' + (+r.year) : ''}</td>
    <td>${r.photo_url && r.photo_url.startsWith(SB_URL) ? `<a href="${esc(r.photo_url)}" target="_blank" rel="noopener"><img src="${esc(r.photo_url)}" alt="Flood photo" style="width:96px;height:72px;object-fit:cover;border-radius:6px"></a>` : '—'}</td>
    <td style="white-space:nowrap"><button class="btn ghost sm" data-rh="${r.hidden ? '0' : '1'}">${r.hidden ? 'Show' : 'Hide'}</button><button class="btn ghost sm" data-rd style="color:#da1e28">Delete</button></td></tr>`).join('') || '<tr><td colspan="4" class="helper">No reports yet.</td></tr>'}
  </tbody></table>`;
}
function wireAdmPay(d) {
  document.querySelectorAll('tr[data-pid] button').forEach((b) => b.onclick = () => {
    const id = b.closest('tr').dataset.pid, ok = b.dataset.pa === 'ok';
    if (confirm(ok ? 'Approve this payment by hand? Only do this if you SEE the money in your M-Pesa / Airtel app (not just an SMS: SMS can be faked).' : 'Reject this payment request?')) admDo(ok ? 'pay_approve' : 'pay_reject', { id });
  });
  document.querySelectorAll('tr[data-sid] button[data-st]').forEach((b) => b.onclick = () => { if (confirm('Mark this SMS as real? Only do this if your M-Pesa / Airtel app shows exactly this balance. Its balance becomes the starting point for checking the next payments.')) admDo('sms_trust', { id: +b.closest('tr').dataset.sid }); });
  document.querySelectorAll('tr[data-did] button').forEach((b) => b.onclick = () => { if (confirm('Revoke this phone? It will stop approving payments.')) admDo('device_revoke', { id: b.closest('tr').dataset.did }); });
  document.querySelectorAll('tr[data-rid] button[data-rh]').forEach((b) => b.onclick = () => admDo('report_hide', { id: b.closest('tr').dataset.rid, hidden: b.dataset.rh === '1' }));
  document.querySelectorAll('tr[data-rid] button[data-rd]').forEach((b) => b.onclick = () => { if (confirm('Delete this report and its photo for good?')) admDo('report_delete', { id: b.closest('tr').dataset.rid }); });
  $('#pairBtn').onclick = () => { const l = prompt('Name for this phone', 'My Android'); if (l) admDo('device_pair', { label: l }); };
}
async function admDo(action, extra) {
  try { admRender(await admCall(action, extra)); $('#admMsg').innerHTML = '<div class="note ok">Saved.</div>'; }
  catch (e) { const m = $('#admMsg'); if (m) m.innerHTML = `<div class="note err">${esc(e.message)}</div>`; else alert(e.message); }
}

readHash();
})();
>>>>>>> app.js
