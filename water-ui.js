/* FloodCheck TZ: home page and the three water tools (rain harvest, fish pond, farm).
   The maths is in water-engine.js; the map, terrain and Pro plan come from app.js through window.FC. */
(() => {
  'use strict';
  const F = window.FC, E = window.FCE, { S, $, esc } = F, sw = () => S.lang === 'sw', L = (en, s) => (sw() ? s : en);
  const MON = () => (sw() ? 'Jan Feb Mac Apr Mei Jun Jul Ago Sep Okt Nov Des' : 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' ');
  const MONL = () => (sw() ? 'Januari Februari Machi Aprili Mei Juni Julai Agosti Septemba Oktoba Novemba Desemba' : 'January February March April May June July August September October November December').split(' ');
  const nf = (v) => Math.round(v).toLocaleString('en-US'), nice = (v) => { if (!(v > 0)) return 0; const p = 10 ** (Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  const lit = (m3) => (m3 >= 1000 ? nf(nice(m3)) + ' m³' : nf(nice(m3 * 1000)) + ' L'), m3 = (v) => (v < 10 ? v.toFixed(1) : nf(nice(v))) + ' m³', pc = (v) => Math.round(v * 100) + '%';
  const land = (a) => { const x = (a / 4046.86).toFixed(a > 40000 ? 0 : 1); return a >= 4046 ? L(x + ' acres', 'ekari ' + x) : nf(a) + ' m²'; };
  const W = window.FCW = { goal: 'flood', plan: {}, hist: [] };
  const DEMO = { ll: [37.66, -6.82], name: 'Morogoro' };

  /* ================= the tools, in plain words ================= */
  const ICON = {
    flood: '<path d="M2 20c3 0 3 2 6 2s3-2 6-2 3 2 6 2 3-2 6-2 2 1 4 1.6M2 26c3 0 3 2 6 2s3-2 6-2 3 2 6 2 3-2 6-2 2 1 4 1.6M6 17V10l9-7 9 7v7"/>',
    harvest: '<path d="M3 13 13 4l10 9M6 11v15h9M20 14v3M18 17h10v11H18zM18 22h10"/><path d="M27 3c-1.500 2-2.500 3-2.500 4.500a2.500 2.500 0 0 0 5 0C29.500 6 28.500 5 27 3z"/>',
    pond: '<path d="M2 12c3 0 4 14 14 14s11-14 14-14"/><path d="M9 17c3-4 8-4 11 0-3 4-8 4-11 0zM20 17l4-2.500v5z"/><path d="M12.500 16.400h.1"/>',
    farm: '<path d="M16 28V12M16 18c-6 0-8-3-8-8 5 0 8 2 8 8zM16 14c0-6 3-9 9-9 0 6-3 9-9 9zM4 28h24"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const TOOLS = () => ({
    flood: { t: L('Will this land flood?', 'Je, ardhi hii hufurika?'), s: L('See the water rise on your plot before you buy or build.', 'Ona maji yakipanda kwenye kiwanja kabla ya kununua au kujenga.'), b: [L('How deep and how often', 'Kina na mara ngapi'), L('How high to raise the floor', 'Msingi uinuliwe kiasi gani'), L('Test drains, walls and ponds', 'Jaribu mifereji, kuta na mabwawa')], pro: false, go: L('Check my land', 'Kagua ardhi yangu') },
    harvest: { t: L('Harvest rain water', 'Vuna maji ya mvua'), s: L('Know how much water your roof and land can catch, and the right tank.', 'Jua paa na ardhi yako vinaweza kukusanya maji kiasi gani, na tanki linalofaa.'), b: [L('Litres a year and best tank size', 'Lita kwa mwaka na ukubwa wa tanki'), L('Days without buying water', 'Siku bila kununua maji'), L('How much flood water you hold back', 'Mafuriko unayoyapunguza')], pro: true, go: L('Plan my harvest', 'Panga uvunaji') },
    pond: { t: L('Fish pond', 'Bwawa la samaki'), s: L('See if rain can keep the pond full, month by month.', 'Ona kama mvua inatosha kujaza bwawa, mwezi kwa mwezi.'), b: [L('Best month to fill it', 'Mwezi bora wa kulijaza'), L('Water to add in dry months', 'Maji ya kuongeza kiangazi'), L('Number of fish and safe overflow', 'Idadi ya samaki na njia ya maji kuzidi')], pro: true, go: L('Plan my pond', 'Panga bwawa') },
    farm: { t: L('Farming and rain', 'Kilimo na mvua'), s: L('Find the best time to plant and the risk of losing the crop.', 'Pata wakati bora wa kupanda na hatari ya kupoteza mazao.'), b: [L('Best planting dates', 'Tarehe bora za kupanda'), L('Good, middle and bad years', 'Miaka mizuri, ya kati na mibaya'), L('Water needed to save the crop', 'Maji ya kuokoa mazao')], pro: true, go: L('Plan my season', 'Panga msimu') },
  });
  const CROP = () => ({ maize: L('Maize', 'Mahindi'), rice: L('Rice', 'Mpunga'), beans: L('Beans', 'Maharage'), sorghum: L('Sorghum', 'Mtama'), sunflower: L('Sunflower', 'Alizeti'), groundnut: L('Groundnuts', 'Karanga'), cotton: L('Cotton', 'Pamba'), tomato: L('Tomatoes', 'Nyanya'), onion: L('Onions', 'Vitunguu') });

  /* ================= home page ================= */
  const home = document.createElement('main'); home.id = 'home'; home.dataset.notr = ''; document.body.appendChild(home);
  function drawHome() {
    const T = TOOLS(), price = S.proPlans?.[0], q0 = $('#askQ')?.value || '';
    home.innerHTML = `<div class="hw">
      <section class="hero"><h1>${L('What do you want to know about your land?', 'Unataka kujua nini kuhusu ardhi yako?')}</h1>
        <p>${L('Pick a tool. FloodCheck uses 30+ years of rain, forecasts, climate change to 2050 and the real shape of your ground.', 'Chagua zana. FloodCheck hutumia mvua ya miaka 30+, utabiri, mabadiliko ya hali ya hewa hadi 2050 na umbo halisi la ardhi yako.')}</p>
        <form id="askF"><label class="sr" for="askQ">${L('Tell Maji what you want', 'Mwambie Maji unachotaka')}</label><input id="askQ" autocomplete="off" maxlength="300" value="${esc(q0)}" placeholder="${L('Or just say it: “I have 2 acres and want to plant maize”', 'Au sema tu: “Nina ekari 2 nataka kupanda mahindi”')}"><button class="btn primary">${L('Go', 'Nenda')}</button></form>
        <p id="askMsg" class="helper" role="status"></p></section>
      <section class="tools">${Object.entries(T).map(([k, t]) => `<article class="tool" data-t="${k}"><div class="pic">${svg(k)}</div><span class="plan ${t.pro ? 'p' : 'f'}">${t.pro ? 'Pro' : L('Free', 'Bure')}</span>
        <h2>${t.t}</h2><p>${t.s}</p><ul>${t.b.map((x) => `<li>${x}</li>`).join('')}</ul>
        <button class="btn ${t.pro && !F.isPro() ? 'tertiary' : 'primary'}" data-open="${k}">${t.pro && !F.isPro() ? L('Try the example', 'Jaribu mfano') : t.go}</button></article>`).join('')}</section>
      <section class="how3"><h2>${L('How it works', 'Inavyofanya kazi')}</h2><ol><li><b>${L('Show your land', 'Onyesha ardhi yako')}</b><span>${L('Tap the map, draw it, or use GPS.', 'Gusa ramani, ichore, au tumia GPS.')}</span></li><li><b>${L('Move the sliders', 'Sogeza vipimo')}</b><span>${L('The picture and the numbers change at once.', 'Picha na namba hubadilika papo hapo.')}</span></li><li><b>${L('Get the plan', 'Pata mpango')}</b><span>${L('Sizes, months and steps. Ask the AI anything.', 'Vipimo, miezi na hatua. Uliza AI chochote.')}</span></li></ol></section>
      <section class="plans"><div><h2>${L('Free', 'Bure')}</h2><p>${L('Flood check, full report, AI engineer, and an example of every tool.', 'Ukaguzi wa mafuriko, ripoti kamili, mhandisi wa AI, na mfano wa kila zana.')}</p></div>
        <div class="pr"><h2>FloodCheck Pro</h2><p>${L('Rain harvest, fish pond and farm tools on your own land, AI help in each, your logo on reports and data download.', 'Zana za kuvuna mvua, bwawa la samaki na kilimo kwenye ardhi yako, msaada wa AI, nembo yako kwenye ripoti na kupakua takwimu.')}</p>
        <button class="btn primary" id="homePro">${F.isPro() ? L('My Pro plan', 'Pro yangu') : price ? L(`From TSh ${nf(price.amount_tzs)} for ${price.days} days`, `Kuanzia TSh ${nf(price.amount_tzs)} kwa siku ${price.days}`) : L('See prices', 'Ona bei')}</button></div></section>
      <p class="fine">${L('Estimates for planning, not a survey. Confirm big works with an engineer.', 'Ni makadirio ya kupanga, si upimaji. Thibitisha kazi kubwa na mhandisi.')} <a href="#" id="homeHow">${L('Data and methods', 'Takwimu na mbinu')}</a></p></div>`;
    home.querySelectorAll('[data-open]').forEach((b) => b.onclick = () => start(b.dataset.open));
    $('#homePro').onclick = F.openPro; $('#homeHow').onclick = (e) => { e.preventDefault(); F.openModal('howModal'); };
    $('#askF').onsubmit = (e) => { e.preventDefault(); const q = $('#askQ').value.trim(); if (!q) return; const u = E.understand(q);
      if (!u.tool) { $('#askMsg').textContent = L('Say it with a word like flood, tank, fish or maize, or pick a tool below.', 'Tumia neno kama mafuriko, tanki, samaki au mahindi, au chagua zana hapa chini.'); return; }
      start(u.tool, u.set); };
  }
  function showHome(on) { document.body.classList.toggle('at-home', on); if (on) { stop(); drawHome(); home.scrollTop = 0; } else setTimeout(() => F.map.resize(), 60); }
  W.home = () => showHome(true);

  /* ================= choosing a tool ================= */
  const demo = () => W.goal !== 'flood' && !F.isPro();
  function start(goal, set = {}) {
    W.goal = goal; W.ask = set; W.hist = []; document.body.dataset.goal = goal; showHome(false); W.res = null; W.chat = '';
    if (goal === 'flood') { catchLayer(null); return F.goStep(1); }
    if (demo()) return open(DEMO.ll, null, DEMO.name);
    if (W.place?.demo) { W.place = null; }
    if (S.site) open(S.site, S.plot, S.siteName); else { F.goStep(1); F.landSay(TOOLS()[goal].t, L('First, show me the land. Drawing the boundary gives the best answer.', 'Kwanza, nionyeshe ardhi. Ukichora mipaka utapata jibu bora.')); }
  }
  W.start = start;
  W.next = () => { if (W.goal === 'flood') return false; if (demo()) F.openPro(); else open(S.site, S.plot, S.siteName); return true; };
  W.onPro = () => { if (document.body.classList.contains('at-home')) drawHome(); else if (W.goal !== 'flood' && W.place?.demo && F.isPro()) { W.place = null; start(W.goal, W.ask); } };
  W.relang = () => { if (document.body.classList.contains('at-home')) drawHome(); else if (W.goal !== 'flood' && W.res) draw(); drawBack(); };

  /* ================= data for one place ================= */
  const cache = new Map(), J = async (u, ms = 45000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }), j = await r.json(); if (!r.ok || j.error) throw new Error(j.reason || 'data ' + r.status); return j; };
  async function kept(u) { // long rain records are kept on the phone: the same place opens at once next time, even on slow internet
    const c = await window.caches?.open('fc-rain').catch(() => null), hit = await c?.match(u); if (hit) return hit.json();
    const j = await J(u, 70000); if (c) try { await c.put(u, new Response(JSON.stringify(j), { headers: { 'Content-Type': 'application/json' } })); const k = await c.keys(); if (k.length > 12) await c.delete(k[0]); } catch {} return j;
  }
  async function demoRain() { // the free example comes from our own site: 35 years of days in about 70 KB
    const d = await J('demo-rain.json?v=1', 20000), b = atob(d.data), n = d.days, raw = { time: [], rain: [], et0: [], temp: [] }, t0 = Date.parse(d.from);
    for (let i = 0; i < n; i++) { raw.time.push(new Date(t0 + i * 864e5).toISOString().slice(0, 10)); raw.rain.push((b.charCodeAt(2 * i) + 256 * b.charCodeAt(2 * i + 1)) / 10); raw.et0.push(b.charCodeAt(2 * n + i) / 20); raw.temp.push(b.charCodeAt(3 * n + i) / 5); } return raw;
  }
  let futTz = null; const future = async (lat, lon) => { futTz ??= await J('future-tz.json?v=1', 15000).catch(() => null); return futTz && E.futureMap(futTz, lat, lon); };
  W.future = future; W.yearRain = async (lat, lon) => { rainTz ??= await J('rain-tz.json?v=1', 15000).catch(() => null); const s = rainTz && E.rainMap(rainTz, lat, lon); return s && s.months.reduce((a, b) => a + b, 0); };
  let rainTz = null; // monthly rain for Tanzania, corrected with rain gauges (small file, loaded once)
  async function nasaDaily(at, lat) { // NASA POWER, with evaporation from temperature (Hargreaves)
      const p = (await J(`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR,T2M,T2M_MAX,T2M_MIN&community=AG&${at}&start=19910101&end=${F.UPTO.replace(/-/g, '')}&format=JSON`, 90000)).properties.parameter;       const ks = Object.keys(p.PRECTOTCORR), ph = lat * Math.PI / 180; const raw = { time: [], rain: [], et0: [], temp: [] };
      for (const k of ks) { const t = `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6)}`, n = (Date.parse(t) - Date.parse(k.slice(0, 4) + '-01-01')) / 864e5, dr = 1 + 0.033 * Math.cos(2 * Math.PI * n / 365), de = 0.409 * Math.sin(2 * Math.PI * n / 365 - 1.39), ws = Math.acos(-Math.tan(ph) * Math.tan(de)), Ra = 37.6 * dr * (ws * Math.sin(ph) * Math.sin(de) + Math.cos(ph) * Math.cos(de) * Math.sin(ws)) * 0.408;
        const v = (x) => (x > -900 ? x : null), T = v(p.T2M[k]), a = v(p.T2M_MAX[k]), b = v(p.T2M_MIN[k]); raw.time.push(t); raw.rain.push(v(p.PRECTOTCORR[k])); raw.temp.push(T); raw.et0.push(T == null || a == null || b == null ? null : 0.0023 * Ra * (T + 17.8) * Math.sqrt(Math.max(0, a - b))); }
    return { raw, src: 'NASA POWER' };
  }
  async function getClimate(lat, lon) {
    const key = lat.toFixed(2) + ',' + lon.toFixed(2); if (cache.has(key)) return cache.get(key);
    rainTz ??= await J('rain-tz.json?v=1', 15000).catch(() => null); const spot = rainTz && E.rainMap(rainTz, lat, lon);
    const at = `latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}`, pAnn = spot ? null : J(`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=PRECTOTCORR&community=AG&${at}&format=JSON`, 25000).then((j) => j.properties.parameter.PRECTOTCORR.ANN * 365.25).catch(() => null);
    let raw, src = 'ERA5';
    if (lat === DEMO.ll[1] && lon === DEMO.ll[0]) raw = await demoRain().catch(() => null);
    if (!raw) {
      const era = kept(`https://archive-api.open-meteo.com/v1/archive?${at}&start_date=1991-01-01&end_date=${+F.UPTO.slice(0, 4) - 1}-12-31&daily=precipitation_sum,et0_fao_evapotranspiration,temperature_2m_mean&timezone=auto`).then(({ daily: d }) => ({ src: 'ERA5', raw: { time: d.time, rain: d.precipitation_sum, et0: d.et0_fao_evapotranspiration, temp: d.temperature_2m_mean } }));
      // if ERA5 fails or takes over 10 s, NASA's satellite record is asked too, and the first answer is used
      const backup = new Promise((go) => { const t = setTimeout(go, 10000); era.then(() => clearTimeout(t), () => { clearTimeout(t); go(); }); }).then(() => nasaDaily(at, lat));
      ({ raw, src } = await Promise.any([era, backup]));
    }
    const max = {}; raw.time.forEach((t, i) => { const y = t.slice(0, 4); max[y] = Math.max(max[y] || 0, raw.rain[i] || 0); });
    const cl = E.climate(raw, spot ? spot.months : src === 'ERA5' ? await pAnn : null); cl.rough = !!spot?.rough; cl.P24 = F.designStorms(Object.values(max), lon, lat); cl.src = src; const fm = await future(lat, lon); cl.fut = fm && fm.map((f) => E.hotter(cl, f)).sort((a, b) => a.annual - b.annual); cache.set(key, cl); return cl;
  }
  async function getOutlook(lat, lon) {
    const at = `latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}`, o = {};
    await Promise.all([J(`https://api.open-meteo.com/v1/forecast?${at}&daily=precipitation_sum&forecast_days=16&timezone=auto`, 15000).then((j) => { o.days = j.daily.precipitation_sum.map((v) => v || 0); o.from = j.daily.time[0]; }).catch(() => {}),
      J(`https://seasonal-api.open-meteo.com/v1/seasonal?${at}&monthly=precipitation_mean,precipitation_anomaly`, 15000).then((j) => { o.months = j.monthly.time.map((t, i) => { const m = j.monthly.precipitation_mean[i], a = j.monthly.precipitation_anomaly[i]; return { m: +t.slice(5, 7) - 1, r: m == null || a == null || m - a < 10 ? 1 : E.clamp(m / (m - a), 0.5, 1.5) }; }); }).catch(() => {})]);
    return o;
  }
  // the shape of the ground: which land drains through the plot, what covers it, and its lowest place
  async function getGround(ll, plot) {
    const area = plot ? F.ringArea(plot.coordinates[0].slice(0, -1)) : 900, N = 96, size = Math.min(4, Math.max(1.5, Math.sqrt(area) * 5 / 1000)), D = F.makeDomain(ll[0], ll[1], size, N), C = N * N;
    const [z0, els, up] = await Promise.all([F.getDEM(D), F.getVT(D).catch(() => F.getOSM(D)).catch(() => []), Promise.race([F.getUpstreamDEM(D).catch(() => null), new Promise((r) => setTimeout(r, 15000, null))])]);
    const Y = F.osmLayers(els), ras = (x, m, w) => F.rasterize(D, x, m, w), wa = ras(Y.water, 'fill'), we = ras(Y.wetland, 'fill'), gr = ras(Y.green, 'fill'), bu = ras(Y.built, 'fill'), bl = ras(Y.bld.map((b) => ({ rings: b.rings })), 'fill'), ro = ras(Y.roads, 'line', 'w'), burn = F.burnGrid(D, Y.chan);
    const sea = new Uint8Array(C), z = new Float32Array(C), chan = new Float32Array(C); for (let c = 0; c < C; c++) { sea[c] = z0[c] <= 0 ? 1 : 0; z[c] = z0[c] - burn[c]; chan[c] = burn[c] > 0 ? 1 : 0; }
    const hy = F.hydro(z, N, D.dx, sea, chan), mask = new Uint8Array(C), pm = plot ? ras([{ rings: plot.coordinates }], 'fill') : null; let any = false;
    if (pm) for (let c = 0; c < C; c++) if (pm[c] > 0.3) { mask[c] = 1; any = true; }
    if (!any) { const [i, j] = F.cellOf(D, ll[0], ll[1]); mask[j * N + i] = 1; }
    const st = new Int8Array(C).fill(-1); // 1 = drains through the plot
    for (let c = 0; c < C; c++) { const path = []; let k = c; while (k >= 0 && st[k] < 0 && !mask[k]) { path.push(k); st[k] = 0; k = hy.rcv[k]; if (path.length > C) break; } const hit = k >= 0 && (mask[k] || st[k] === 1) && !(path.includes(k)) ? 1 : 0; for (const q of path) st[q] = hit; }
    const mix = () => ({ imp: 0, water: 0, wetland: 0, green: 0, built: 0, mixed: 0, n: 0 }), own = mix(), hill = mix(), cells = [], pc2 = [];
    for (let c = 0; c < C; c++) { const o = mask[c] ? own : st[c] === 1 ? hill : null; if (!o) continue; const imp = Math.min(1, bl[c] + ro[c] * 0.9); o.imp += imp; o[wa[c] > 0.5 ? 'water' : we[c] > 0.5 ? 'wetland' : gr[c] > 0.5 ? 'green' : bu[c] > 0.3 ? 'built' : 'mixed'] += 1 - imp; o.n++; if (mask[c]) pc2.push(c); else cells.push(c); }
    let river = 0; if (up) for (const e of F.upstreamEntries(up, D, z, sea)) if (e.idx.some((c) => mask[c] || st[c] === 1)) river += e.A;
    const low = pc2.reduce((a, b) => (z[b] < z[a] ? b : a), pc2[0]), cen = (c) => F.toLL(D.west + ((c % N) + 0.5) * D.cell, D.north - (((c / N) | 0) + 0.5) * D.cell);
    let roof = 0; if (plot) for (const b of Y.bld) { const q = F.centroid(b.rings[0]); if (inside(q, plot.coordinates[0])) roof += F.ringArea(b.rings[0].slice(0, -1)); }
    return { area, D, N, own, hill, uphill: cells.length * D.dx * D.dx, cells, river, upOk: !!up, low: cen(low), roof, slope: slopeOf(z, pc2, N, D.dx), stream: pc2.some((c) => hy.drain[c]) };
  }
  const inside = (p, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
  const slopeOf = (z, cs, N, dx) => { let s = 0, k = 0; for (const c of cs) { const i = c % N, j = (c / N) | 0; if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue; s += Math.hypot(z[c + 1] - z[c - 1], z[c + N] - z[c - N]) / (2 * dx); k++; } return k ? s / k : 0.02; };
  function cnOf(m, soil) { if (!m?.n) return F.CN_TABLE.mixed[soil]; const T = F.CN_TABLE; return Math.min(98, (m.imp * 98 + m.water * 98 + m.wetland * T.wetland[soil] + m.green * T.green[soil] + m.built * T.built[soil] + m.mixed * T.mixed[soil]) / m.n); }
  async function catchLayer(g) { // blue = land whose rain runs to the plot; ring = lowest place
    await F.mapReady; const map = F.map, fc = { type: 'FeatureCollection', features: [] };
    if (g) { const { D, N } = g, h = D.cell; for (const c of g.cells) { const x = D.west + (c % N) * h, y = D.north - ((c / N) | 0) * h, a = F.toLL(x, y), b = F.toLL(x + h, y - h); fc.features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]], [a[0], a[1]]]] } }); } fc.features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: g.low } }); }
    if (map.getSource('wcatch')) map.getSource('wcatch').setData(fc);
    else { map.addSource('wcatch', { type: 'geojson', data: fc }); map.addLayer({ id: 'wcatch', type: 'fill', source: 'wcatch', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#7DB8E2', 'fill-opacity': 0.38, 'fill-antialias': false } }, 'plot-fill'); map.addLayer({ id: 'wlow', type: 'circle', source: 'wcatch', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 9, 'circle-color': '#1A5FB4', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } }); }
    $('#legend').style.display = g ? 'block' : 'none'; if (g) $('#legend').innerHTML = `<span data-notr><b>${L('Rain that runs to your land', 'Mvua inayotiririkia kwako')}</b><div class="ramp" style="background:#7DB8E2"></div>${L('Blue dot: lowest place, best for a pond', 'Doti ya bluu: mahali pa chini, panafaa bwawa')}</span>`;
  }

  /* ================= opening a tool ================= */
  let run = 0; const P50 = () => W.when === '2050', mid = (c) => (c.fut ? c.fut[c.fut.length >> 1] : c); // the middle model stands for 2050
  async function open(ll, plot, name) {
    const me = ++run, isDemo = demo(); F.goStep(5); stop(); if (innerWidth <= 900) window.sheetTo?.('full');
    if (W.place && W.place.k === JSON.stringify([ll, plot])) { plan(); return calc(true); }
    $('#water').innerHTML = `<div class="say"><div class="av">${drop}</div><div class="bub"><b>${L('Reading 30+ years of rain here…', 'Nasoma mvua ya miaka 30+ ya hapa…')}</b> ${L('and which land drains to yours.', 'na ardhi ipi inatiririsha maji kwako.')}</div></div><div class="bar"><i style="width:100%;animation:pulse 1.6s ease-in-out infinite"></i></div>`;
    const slow = setTimeout(() => { const el = $('#water .bub'); if (me === run && el && !$('#wOut')) el.insertAdjacentHTML('beforeend', ` <span class="helper" style="display:block">${L('Your internet is slow. Still loading, please wait.', 'Intaneti yako ni ya polepole. Bado inapakia, tafadhali subiri.')}</span>`); }, 12000);
    if (isDemo) F.map.jumpTo({ center: ll, zoom: 13 });
    try {
      const pOut = getOutlook(ll[1], ll[0]), pG = isDemo ? null : getGround(ll, plot).catch(() => null);
      const [cl, g] = await Promise.all([getClimate(ll[1], ll[0]), pG]); if (me !== run) return;
      W.place = { k: JSON.stringify([ll, plot]), ll, name, now: cl, cl: P50() ? mid(cl) : cl, g, demo: isDemo, area: plot ? F.ringArea(plot.coordinates[0].slice(0, -1)) : null, uphill: g ? g.uphill : isDemo ? 20000 : 0 };
      plan(true); if (g) { catchLayer(g); F.map.fitBounds([[g.D.bbox.w, g.D.bbox.s], [g.D.bbox.e, g.D.bbox.n]], { padding: 30, duration: 700 }); } calc(true);
      pOut.then((o) => { if (me !== run) return; W.place.out = o; calc(); drawParts(); });
    } catch (e) { clearTimeout(slow); if (me !== run) return; console.error(e); $('#water').innerHTML = `<div class="note err"><b>${L('The rain records did not load.', 'Rekodi za mvua hazikupatikana.')}</b> ${L('Check your internet and try again in a minute.', 'Kagua intaneti kisha ujaribu tena baada ya dakika moja.')}</div><button class="btn primary" id="wRetry">${L('Try again', 'Jaribu tena')}</button>`; $('#wRetry').onclick = () => open(ll, plot, name); }
  }
  const drop = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C12 9.5 7 14 7 20a9 9 0 0 0 18 0c0-6-5-10.500-9-17z"/></svg>';

  /* ================= the plan: inputs people can move ================= */
  function plan(fresh) {
    const p = W.place, a = p.area || (p.demo ? 4047 : 1000), up = p.uphill, cap3 = Math.min(up, 3 * a); // FAO: about 3 parts of catchment to 1 part used is common
    if (fresh || !W.plan.soil) W.plan = { mode: a > 1500 ? 'both' : 'roof', roof: Math.round(p.g?.roof > 20 ? p.g.roof : 120), cr: 0.9, mat: 'iron', tank: 5, use: 0.2, land: Math.round(a), uphill: Math.round(cap3), pond: Math.max(20, nice(a * 0.02)), landUse: Math.max(0.1, nice(a * 0.00015)), soil: 'B', lined: false, price: 0, year: 'typical',
      area: Math.round(Math.min(400, Math.max(100, a * 0.3))), depth: 1.5, catch: Math.round(Math.min(up + a * 0.5, 3000)), fish: 'tilapia', feed: 'low', crop: 'maize', plant: null };
    if (fresh && p.demo) Object.assign(W.plan, { catch: 20000, area: 300, depth: 1.8 });
    if (p.demo && p.dg !== W.goal) { W.plan.soil = W.goal === 'pond' ? 'D' : 'B'; p.dg = W.goal; } // the pond example is on clay, which suits a pond
    const s = W.ask || {}, P = W.plan; W.ask = null; applySet(s);
    if (s.people) P.use = s.people * 0.05;
  }
  const LIM = () => { const u = Math.max(1, Math.round(W.place.uphill)), a = W.place.area || 4e5; return { roof: [10, 3000], tank: [0.5, 500], use: [0.02, 20], land: [100, Math.max(4e5, a)], uphill: [0, u], pond: [5, 20000], landUse: [0.05, 200], area: [20, 10000], depth: [0.8, 3], catch: [0, Math.max(20000, u)] }; };
  function applySet(s) { const lim = LIM(), P = W.plan; let ch = 0; for (const [k, v] of Object.entries(s || {})) {
    if (lim[k] && Number.isFinite(+v)) { P[k] = E.clamp(+v, ...lim[k]); ch++; } else if (k === 'people' && +v > 0) { P.use = E.clamp(v * 0.05, ...lim.use); ch++; }
    else if (k === 'crop' && E.CROPS[v]) { P.crop = v; P.plant = null; ch++; } else if (k === 'soil' && /^[ABCD]$/.test(v)) { P.soil = v; ch++; } else if (k === 'mode' && ['roof', 'land', 'both'].includes(v)) { P.mode = v; ch++; } else if (k === 'lined' && typeof v === 'boolean') { P.lined = v; ch++; }
    else if (k === 'feed' && ['low', 'pellets'].includes(v)) { P.feed = v; ch++; } else if (k === 'plant_month' && v >= 1 && v <= 12) { P.plant = (Math.round(v) - 1) * 3; ch++; } }
    if (s?.roof && W.goal === 'harvest' && P.mode === 'land' || s?.tank && P.mode === 'land') P.mode = 'both'; if (s?.pond && P.mode === 'roof') P.mode = 'both'; return ch; }
  function calc(full) {
    W.res = solve(W.place.cl, true);
    if (full) draw(); else drawParts(); movie(); if (full && !matchMedia('(prefers-reduced-motion:reduce)').matches) play();
    clearTimeout(W.later); W.later = setTimeout(compare, 350);
  }
  // the same plan under today's rain and under each climate model, one at a time so the page never stops
  async function compare() {
    const p = W.place, c = p?.now; if (!c?.fut) return; const me = W.cmp = {}, sum = []; const row = (cl, r) => (W.goal === 'harvest' ? [r.usable, r.roof ? r.roof.ok * 365 : r.land.ok * 365, cl.P24[10]] : W.goal === 'pond' ? [r.addYear, r.ok * 365, cl.P24[25]] : [r.yield, r.yDry, r.best]);
    for (const x of [c, ...c.fut]) { sum.push(row(x, solve(x))); await new Promise((ok) => setTimeout(ok, 0)); if (W.cmp !== me || W.place !== p) return; }
    const f = sum.slice(1), col = (k) => { const a = f.map((v) => v[k]).sort((x, y) => x - y); return { now: sum[0][k], lo: a[0], mid: a[a.length >> 1], hi: a.at(-1) }; };
    W.fut = { goal: W.goal, warm: E.mean(c.fut.map((x) => x.warm)), rain: { now: c.annual, lo: c.fut[0].annual, mid: mid(c).annual, hi: c.fut.at(-1).annual }, a: col(0), b: col(1), c: col(2) }; drawFuture();
  }
  function drawFuture() {
    const box = $('#wFut'), F5 = W.fut; if (!box || !F5 || F5.goal !== W.goal) return; const { a, b, c, warm } = F5, rng = (o, f) => { const x = f(o.lo), y = f(o.hi), u = y.match(/(\s?[^\d.,]+)$/)?.[1] || ''; return x === y ? x : `${u && x.endsWith(u) ? x.slice(0, -u.length) : x}–${y}`; }, row = (t, o, f) => `<tr><td>${t}</td><td class="n">${f(o.now)}</td><td class="n"><b>${rng(o, f)}</b></td></tr>`, day = (v) => nf(v), P = W.plan;
    const tol = W.goal === 'pond' ? Math.max(a.now * 0.05, W.res.volume * 0.05) : a.now * 0.05, worse = W.goal === 'pond' ? a.mid > a.now + tol : a.mid < a.now - tol, better = W.goal === 'pond' ? a.mid < a.now - tol : a.mid > a.now + tol, split = a.lo < a.now - tol && a.hi > a.now + tol;
    const head = split ? L('It could go either way. Plan with room to spare.', 'Inaweza kwenda pande zote mbili. Panga kwa nafasi ya ziada.') : worse ? L('It gets harder here. Prepare now.', 'Hali itakuwa ngumu zaidi. Jiandae sasa.') : better ? L('It may get easier here, but storms get heavier.', 'Huenda ikawa rahisi zaidi, lakini mvua kubwa zitaongezeka.') : L('Little change expected here.', 'Hakuna mabadiliko makubwa hapa.');
    const tip = W.goal === 'harvest' ? L('Make overflow pipes and spillways one size bigger.', 'Weka mabomba na njia za kuzidi kubwa kidogo zaidi.') : W.goal === 'pond' ? L('Raise the banks a little and keep a second water source.', 'Inua kingo kidogo na uwe na chanzo cha pili cha maji.') : L('Heat can lower the crop further. Drought-tolerant seed and a small pond protect you most.', 'Joto linaweza kupunguza zaidi. Mbegu zinazostahimili ukame na bwawa dogo hukulinda zaidi.');
    box.innerHTML = `<h3 class="h3">${L('When the <b>climate changes</b>', 'Hali ya <b>hewa ikibadilika</b>')}</h3><p><b>${head}</b> ${tip}</p>
      <table class="dt"><thead><tr><th></th><th class="n">${L('Now', 'Sasa')}</th><th class="n">${L('About 2050', 'Kama 2050')}</th></tr></thead><tbody>${row(L('Rain a year (mm)', 'Mvua kwa mwaka (mm)'), F5.rain, day)}${W.goal === 'harvest' ? row(L('Water you can use a year', 'Maji ya kutumia kwa mwaka'), a, lit) + row(L('Days covered', 'Siku zinazotosha'), b, day) + row(L('Big storm, 1 in 10 years (mm)', 'Mvua kubwa, mara 1 / miaka 10 (mm)'), c, day)
        : W.goal === 'pond' ? row(L('Water to add a year', 'Maji ya kuongeza kwa mwaka'), a, m3) + row(L('Days deep enough', 'Siku zenye kina cha kutosha'), b, day) + row(L('Big storm, 1 in 25 years (mm)', 'Mvua kubwa, mara 1 / miaka 25 (mm)'), c, day)
        : row(L('Crop you can expect', 'Mazao ya kutarajia'), a, pc) + row(L('Bad year (1 in 10)', 'Mwaka mbaya (1 kati ya 10)'), b, pc)}</tbody></table>
      <div class="chips noprint" style="margin-top:10px">${[['now', L('Show today', 'Onyesha sasa')], ['2050', L('Show about 2050', 'Onyesha 2050')]].map(([v, t]) => `<button type="button" class="chip${(v === '2050') === P50() ? ' on' : ''}" aria-pressed="${(v === '2050') === P50()}" data-w="${v}"><b>${t}</b></button>`).join('')}</div>
      <p class="helper">${L(`Range from 5 climate models: about ${warm.toFixed(1)} °C hotter than now if the world keeps high emissions. Nobody can say which one will be right.`, `Kiwango kutoka mifano 5 ya hali ya hewa: joto zaidi kwa takriban ${warm.toFixed(1)} °C kama uchafuzi wa dunia utaendelea kuwa mkubwa. Hakuna anayejua upi utakuwa sahihi.`)}</p>`;
    box.hidden = false; box.querySelectorAll('[data-w]').forEach((el) => el.onclick = () => { if ((el.dataset.w === '2050') === P50()) return; W.when = el.dataset.w; const p = W.place; p.cl = P50() ? mid(p.now) : p.now; calc(); $('#wSay').scrollIntoView({ block: 'center', behavior: 'smooth' }); });
  }
  function solve(cl, main) {
    const { g } = W.place, P = W.plan, cn = cnOf(g?.own, P.soil), cnUp = cnOf(g?.hill, P.soil), base = { soil: P.soil, cn, cnUp, uphill: P.uphill, land: P.land, P24: cl.P24 };
    if (W.goal === 'harvest') return E.harvest(cl, { ...base, mode: P.mode, roof: P.roof, cr: P.cr, tank: P.tank, use: P.use, pond: P.pond, landUse: P.landUse, lined: P.lined, land: Math.max(P.land, P.roof) });
    if (W.goal === 'pond') return E.fishPond(cl, { area: P.area, depth: P.depth, soil: P.soil, lined: P.lined, catch: P.catch, cnUp, roof: 0, cr: P.cr, feed: P.feed, P24: cl.P24 });
    // the coming-season forecast belongs to today's climate only; the calendar is slow, so each climate keeps its own
    const out = main && !P50() && W.place.out?.months ? Object.fromEntries(W.place.out.months.map((x) => [x.m, x.r])) : null, o = { crop: P.crop, soil: P.soil, land: P.land, cn, uphill: P.uphill, cnUp, outlook: out, plant: P.plant }, k = P.crop + P.soil + cn.toFixed(1);
    if (cl.calK !== k) { cl.cal = E.farmCalendar(cl, o); cl.calK = k; } return E.farm(cl, { ...o, cal: cl.cal });
  }

  /* ================= the screen ================= */
  const chips = (k, opts, v) => `<div class="chips">${opts.map(([x, t]) => `<button type="button" class="chip${x === v ? ' on' : ''}" aria-pressed="${x === v}" data-c="${k}" data-v="${x}"><b>${t}</b></button>`).join('')}</div>`;
  const SL = () => { const lm = LIM(); return {
    roof: { t: L('Roof area', 'Ukubwa wa paa'), u: 'm²', lo: 20, hi: 1000 }, tank: { t: L('Tank', 'Tanki'), u: 'L', k: 1000, lo: 0.5, hi: 100 }, use: { t: L('Water used each day', 'Maji ya kutumia kwa siku'), u: 'L', k: 1000, lo: 0.02, hi: 5 },
    pond: { t: L('Ground pond', 'Bwawa la ardhini'), u: 'm³', lo: 5, hi: 5000 }, landUse: { t: L('Pond water used each day', 'Maji ya bwawa kwa siku'), u: 'L', k: 1000, lo: 0.05, hi: 50 }, uphill: { t: L('Uphill land you take water from', 'Ardhi ya juu unayochukua maji'), u: 'm²', lo: 0, hi: lm.uphill[1], lin: 1 },
    area: { t: L('Pond water area', 'Eneo la maji ya bwawa'), u: 'm²', lo: 20, hi: 5000 }, depth: { t: L('Depth', 'Kina'), u: 'm', lo: 0.8, hi: 3, lin: 1, d: 1 }, catch: { t: L('Land that drains into the pond', 'Ardhi inayotiririsha maji bwawani'), u: 'm²', lo: 0, hi: Math.max(20000, lm.catch[1]), lin: 2 }, land: { t: L('Farm size', 'Ukubwa wa shamba'), u: L('acres', 'ekari'), k: 1 / 4046.86, lo: 400, hi: 400000, d: 1 } }; };
  const toS = (d, v) => (d.lin === 1 ? (v - d.lo) / (d.hi - d.lo) : d.lin === 2 ? Math.sqrt(v / d.hi) : Math.log(Math.max(v, d.lo) / d.lo) / Math.log(d.hi / d.lo)) * 1000;
  const fromS = (d, x) => { x /= 1000; const v = d.lin === 1 ? d.lo + x * (d.hi - d.lo) : d.lin === 2 ? x * x * d.hi : d.lo * (d.hi / d.lo) ** x; return d.d ? v : nice(v); };
  const showV = (d, v) => { const x = v * (d.k || 1); return d.d ? x.toFixed(d.d) : x < 10 && x % 1 ? x.toFixed(1) : nf(x); };
  const slider = (k) => { const d = SL()[k], v = W.plan[k]; return d.hi <= d.lo ? '' : `<div class="sld"><label for="s_${k}">${d.t}</label><span class="val"><input id="n_${k}" data-n="${k}" inputmode="decimal" aria-label="${d.t}" value="${showV(d, v)}"> ${d.u}</span><input type="range" id="s_${k}" data-s="${k}" min="0" max="1000" value="${E.clamp(toS(d, v), 0, 1000)}"></div>`; };
  const SOIL = () => [['A', L('Sandy', 'Kichanga')], ['B', L('Sandy loam', 'Tifutifu kichanga')], ['C', L('Clay loam', 'Tifutifu mfinyanzi')], ['D', L('Heavy clay', 'Mfinyanzi mzito')]];
  function inputs() {
    const P = W.plan;
    if (W.goal === 'harvest') return chips('mode', [['roof', L('From the roof', 'Kwenye paa')], ['land', L('From the land', 'Kwenye ardhi')], ['both', L('Both', 'Vyote')]], P.mode) + (P.mode !== 'land' ? slider('roof') + slider('tank') + slider('use') : '') + (P.mode !== 'roof' ? slider('pond') + slider('landUse') + (W.place.uphill > 0 ? slider('uphill') : '') : '');
    if (W.goal === 'pond') return slider('area') + slider('depth') + slider('catch') + `<div class="lbl2">${L('Soil', 'Udongo')}</div>` + chips('soil', SOIL(), P.soil);
    return chips('crop', Object.entries(CROP()), P.crop) + slider('land') + `<div class="lbl2">${L('Soil', 'Udongo')}</div>` + chips('soil', SOIL(), P.soil);
  }
  function more() {
    const P = W.plan, h = [];
    if (W.goal === 'harvest') { h.push(`<div class="lbl2">${L('Roof material', 'Aina ya paa')}</div>` + chips('mat', [['iron', L('Iron sheets', 'Mabati')], ['tile', L('Tiles', 'Vigae')], ['concrete', L('Concrete', 'Zege')], ['thatch', L('Thatch', 'Nyasi')]], P.mat)); if (P.mode !== 'roof') h.push(slider('land').replace(L('Farm size', 'Ukubwa wa shamba'), L('Your land', 'Ardhi yako')), `<div class="lbl2">${L('Soil', 'Udongo')}</div>` + chips('soil', SOIL(), P.soil)); h.push(`<div class="field"><label class="lbl" for="wPrice">${L('What you pay for 1,000 L of water (TSh)', 'Unalipa kiasi gani kwa lita 1,000 (TSh)')}</label><input class="inp" id="wPrice" inputmode="numeric" value="${P.price || ''}"></div>`); }
    if (W.goal === 'pond') h.push(`<div class="lbl2">${L('Feeding', 'Ulishaji')}</div>` + chips('feed', [['low', L('Manure and greens', 'Mbolea na majani')], ['pellets', L('Fish feed every day', 'Chakula cha samaki kila siku')]], P.feed));
    if (W.goal !== 'farm' && (W.goal === 'pond' || P.mode !== 'roof')) h.push(`<label class="chk"><input type="checkbox" id="wLined" ${P.lined ? 'checked' : ''}> ${L('Pond has a plastic lining', 'Bwawa lina plastiki chini')}</label>`);
    if (W.goal === 'farm' && W.place.uphill > 0) h.push(slider('uphill'));
    return h.join('');
  }
  function draw() {
    const T = TOOLS()[W.goal], p = W.place;
    $('#water').innerHTML = `${p.demo ? `<div class="demo"><b>${L('Example near Morogoro.', 'Mfano karibu na Morogoro.')}</b> ${L('Move the sliders to try it.', 'Sogeza vipimo ujaribu.')} <button class="btn primary sm" id="wGetPro">${L('Use it on my land with Pro', 'Tumia kwenye ardhi yangu kwa Pro')}</button></div>` : ''}
      <div class="say"><div class="av">${drop}</div><div class="bub" id="wSay" aria-live="polite"></div></div>
      <div class="scene"><canvas id="wCv" role="img" aria-label="${T.t}"></canvas><div class="sbar"><button type="button" class="pp" id="wPlay" aria-label="${L('Play or pause', 'Cheza au simamisha')}"></button><input type="range" id="wT" min="0" max="364" value="0" aria-label="${L('Day', 'Siku')}"><span id="wDay"></span></div></div>
      <div class="yrs" id="wYrs"></div>
      <div class="card2" id="wIn">${inputs()}<button type="button" class="btn tertiary" id="wBest">${L('Choose the best for me', 'Nichagulie bora zaidi')}</button><p class="helper" id="wBestMsg" role="status"></p>
        <details class="adv" id="wMore"><summary>${L('More settings', 'Mipangilio zaidi')}</summary><div id="wMoreIn">${more()}</div></details></div>
      <div id="wOut"></div><div class="card2" id="wFut" hidden></div>
      <div class="card2 noprint"><h3 class="h3">${L('Ask <b>Maji AI</b>', 'Uliza <b>Maji AI</b>')}</h3><p class="helper">${L('Ask, or tell it to change the plan: “try a 10,000 litre tank”.', 'Uliza, au mwambie abadilishe mpango: “jaribu tanki la lita 10,000”.')}</p>
        <div class="qs">${quick().map((q) => `<button type="button" class="q">${q}</button>`).join('')}</div>
        <form id="wAsk"><input class="inp" id="wQ" maxlength="600" autocomplete="off" aria-label="${L('Your question', 'Swali lako')}" placeholder="${L('Your question', 'Swali lako')}"><button class="btn primary">${L('Ask', 'Uliza')}</button></form><div class="ai-box" id="wAi" hidden></div></div>
      <div class="row noprint" style="margin:14px 0"><button class="btn tertiary sm" id="wPdf">${L('Save as PDF', 'Hifadhi PDF')}</button><button class="btn tertiary sm" id="wCsv">${L('Download data', 'Pakua takwimu')}</button><button class="btn ghost sm" id="wLand">${L('Change land', 'Badili ardhi')}</button></div>
      <p class="fine" id="wSrc"></p>`;
    wire($('#water')); drawParts(); drawFuture();
    $('#wGetPro') && ($('#wGetPro').onclick = F.openPro);
    $('#wBest').onclick = best; $('#wPlay').onclick = () => (mv.on ? stop() : play()); $('#wT').oninput = (e) => { stop(); mv.d = +e.target.value; paint(); };
    $('#wAsk').onsubmit = (e) => { e.preventDefault(); ask($('#wQ').value.trim()); }; $('#water').querySelectorAll('.q').forEach((b) => b.onclick = () => ask(b.textContent));
    $('#wPdf').onclick = pdf; $('#wCsv').onclick = csv; $('#wLand').onclick = () => (demo() ? F.openPro() : F.goStep(1));
    if (W.chat) { $('#wAi').hidden = false; $('#wAi').innerHTML = W.chat; }
  }
  let raf = 0; const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => calc()); };
  function wire(root) {
    root.querySelectorAll('[data-s]').forEach((el) => el.oninput = () => { const k = el.dataset.s, d = SL()[k]; W.plan[k] = E.clamp(fromS(d, +el.value), ...LIM()[k]); root.ownerDocument.getElementById('n_' + k).value = showV(d, W.plan[k]); soon(); });
    root.querySelectorAll('[data-n]').forEach((el) => el.onchange = () => { const k = el.dataset.n, d = SL()[k], v = parseFloat(el.value.replace(/,/g, '')) / (d.k || 1); if (v >= 0) W.plan[k] = E.clamp(v, ...LIM()[k]); el.value = showV(d, W.plan[k]); $('#s_' + k).value = toS(d, W.plan[k]); soon(); });
    root.querySelectorAll('[data-c]').forEach((el) => el.onclick = () => { const k = el.dataset.c; W.plan[k] = el.dataset.v; if (k === 'mat') W.plan.cr = E.ROOF[el.dataset.v]; if (k === 'crop') W.plan.plant = null; redrawIn(); soon(); });
    const pr = $('#wPrice'); if (pr) pr.oninput = () => { W.plan.price = +pr.value.replace(/\D/g, '') || 0; soon(); }; const ln = $('#wLined'); if (ln) ln.onchange = () => { W.plan.lined = ln.checked; soon(); };
  }
  function redrawIn() { const box = $('#wIn'), btn = $('#wBest'); while (box.firstChild !== btn) box.firstChild.remove(); btn.insertAdjacentHTML('beforebegin', inputs()); $('#wMoreIn').innerHTML = more(); wire(box); }
  function best() { // sizes chosen by testing them on every year of rain
    const P = W.plan, { cl } = W.place, r = W.res; let msg;
    if (W.goal === 'harvest') { if (P.mode !== 'land') P.tank = r.best; if (P.mode !== 'roof') { const T = cl.P24[10], want = E.poolFor({ roof: 0, cr: 0, land: P.land, cn: cnOf(W.place.g?.own, P.soil), uphill: P.uphill, cnUp: cnOf(W.place.g?.hill, P.soil), P24: { 10: T } }, 10, 0.5); P.pond = E.clamp(nice(want), 5, Math.max(20, P.land * 0.1 * 2)); }
      msg = P.mode === 'land' ? L('Pond sized to hold half of a big storm, using at most a tenth of your land.', 'Bwawa la kushika nusu ya mvua kubwa, lisizidi sehemu ya kumi ya ardhi.') : L(`${nf(P.tank * 1000)} L: a bigger tank would add little.`, `Lita ${nf(P.tank * 1000)}: tanki kubwa zaidi lingeongeza kidogo tu.`); }
    else if (W.goal === 'pond') { // most fish water that rain alone keeps deep enough 9 days in 10
      let top = null; for (const A of [50, 75, 100, 150, 200, 300, 400, 600, 800, 1200, 2000, 3000]) { if (W.place.area && A > W.place.area * 0.6) break; const x = E.fishPond(cl, { area: A, depth: P.depth, soil: P.soil, lined: P.lined, catch: P.catch, cnUp: cnOf(W.place.g?.hill, P.soil), feed: P.feed, P24: cl.P24 }); if (x.ok >= 0.9) top = A; }
      if (top) { P.area = top; msg = L(`${top} m² is the biggest pond that rain alone keeps full enough.`, `${top} m² ni bwawa kubwa zaidi ambalo mvua pekee inalitosheleza.`); } else msg = L('Rain alone cannot keep a pond full here. Add water in dry months, line the pond, or drain more land into it.', 'Mvua pekee haitoshi hapa. Ongeza maji kiangazi, weka plastiki, au elekeza maji ya ardhi zaidi.'); }
    else { P.plant = null; const sc = Object.keys(E.CROPS).map((c) => [c, E.farmCalendar(cl, { crop: c, soil: P.soil, cn: cnOf(W.place.g?.own, P.soil) })]).map(([c, k]) => [c, k.mean[k.best]]).sort((a, b) => b[1] - a[1]); msg = L('Planting date set to the best one. Crops that suit this rain most: ', 'Tarehe bora ya kupanda imewekwa. Mazao yanayofaa zaidi mvua hii: ') + sc.slice(0, 3).map(([c, y]) => `${CROP()[c]} (${pc(y)})`).join(', ') + '.'; }
    redrawIn(); calc(); $('#wBestMsg').textContent = msg;
  }

  /* ================= results in plain words ================= */
  const kpi = (k, v, s) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  const bars = (vals, f, col, lab) => { const mx = Math.max(1e-9, ...vals); return `<div class="mfc">${vals.map((v, i) => `<div class="mf"><span class="v">${f(v)}</span><i style="height:${Math.max(2, v / mx * 70)}px;background:${typeof col === 'function' ? col(v, i) : col}"></i><b>${lab ? lab[i] : MON()[i][0]}</b></div>`).join('')}</div>`; };
  const steps = (xs) => `<ol class="todo">${xs.filter(Boolean).map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const dk = (d) => { const [m, x] = E.dekDay(((d % 36) + 36) % 36); return `${[L('early', 'mwanzo wa'), L('mid', 'katikati ya'), L('late', 'mwisho wa')][x / 10]} ${MONL()[m]}`; };
  function drawParts() {
    if (!$('#wOut')) return; const P = W.plan, r = W.res, { cl, out, g } = W.place; let say, html;
    const wet = cl.monthly.indexOf(Math.max(...cl.monthly)), river = g?.river > 0.3 || g?.stream;
    const steep = g && g.slope > 0.12 && (W.goal === 'pond' || (W.goal === 'harvest' && P.mode !== 'roof')) ? `<div class="note warn">${L(`This land is steep (${pc(g.slope)}). A dug pond can slip or break here. Use a roof tank, or get an engineer for a pond.`, `Ardhi hii ina mteremko mkali (${pc(g.slope)}). Bwawa la kuchimba linaweza kuporomoka. Tumia tanki la paa, au tafuta mhandisi.`)}</div>` : '';
    const noRiver = g && !g.upOk ? `<div class="note">${L('Rivers from far away could not be checked just now. If a river or valley is near, run the flood check too.', 'Mito ya mbali haikuweza kukaguliwa sasa. Kama kuna mto au bonde karibu, fanya pia ukaguzi wa mafuriko.')}</div>` : '';
    const permit = steep + noRiver + (river ? `<div class="note warn">${L('A stream or valley crosses this land. Do not block it. Ask the Basin Water Board before you build a pond or dam there.', 'Kuna mkondo au bonde linapita hapa. Usiuzibe. Uliza Bodi ya Maji ya Bonde kabla ya kujenga bwawa hapo.')}</div>` : '');
    if (W.goal === 'harvest') {
      const R = r.roof, G = r.land, s10 = r.storms.find((s) => s.T === 10), days = R ? Math.round(R.ok * 365) : 0, half = E.poolFor({ roof: P.roof, cr: P.cr, land: Math.max(P.land, P.roof), cn: cnOf(g?.own, P.soil), uphill: P.mode === 'roof' ? 0 : P.uphill, cnUp: cnOf(g?.hill, P.soil), P24: cl.P24 }, 10, 0.5);
      say = `<b>${L(`You can store and use about ${lit(r.usable)} a year.`, `Unaweza kuhifadhi na kutumia takriban ${lit(r.usable)} kwa mwaka.`)}</b> ${r.usable < 0.7 * r.available ? L(`${lit(r.available)} falls or runs to it: more storage or more use gives you more.`, `Yanayoingia ni ${lit(r.available)}: hifadhi kubwa au matumizi zaidi yatakupa zaidi.`) : ''} ${R ? L(`Your tank covers ${days} days of the year.`, `Tanki lako linatosha siku ${days} za mwaka.`) : ''} ${s10 ? L(`In a big storm you hold back ${pc(s10.share)} of the water that would run off.`, `Kwenye mvua kubwa unazuia ${pc(s10.share)} ya maji ambayo yangetiririka.`) : ''}`;
      const use = (R?.used || 0) + (G?.used || 0), fcL = !P50() && out?.days && R ? out.days.reduce((a, v) => a + Math.max(0, v - 1), 0) * P.cr * P.roof / 1000 : null;
      html = `<div class="kpis">${R ? kpi(L('From the roof', 'Kutoka paa'), lit(R.inYear), L('a year', 'kwa mwaka')) + kpi(L('Days covered', 'Siku zinazotosha'), days, L(`dry year: ${Math.round(R.okDry * 365)}`, `mwaka mkavu: ${Math.round(R.okDry * 365)}`)) + kpi(L('Best tank', 'Tanki bora'), nf(r.best * 1000) + ' L', L('bigger adds little', 'kubwa zaidi huongeza kidogo')) : ''}${G ? kpi(L('From the land', 'Kutoka ardhini'), m3(G.inYear), L('runs to the pond a year', 'huingia bwawani kwa mwaka')) + kpi(L('Pond water used', 'Maji ya bwawa'), m3(G.used), L(`a year · ${Math.round(G.ok * 365)} days covered`, `kwa mwaka · siku ${Math.round(G.ok * 365)}`)) : ''}${kpi(L('Rain here', 'Mvua ya hapa'), nf(cl.annual) + ' mm', L(`a year, most in ${MONL()[wet]}`, `kwa mwaka, zaidi ${MONL()[wet]}`))}${P.price ? kpi(L('You save', 'Unaokoa'), 'TSh ' + nf(nice(use * P.price)), L('a year', 'kwa mwaka')) : ''}</div>
        <div class="card2"><h3 class="h3">${L('Turn <b>flood water</b> into stored water', 'Geuza <b>mafuriko</b> kuwa akiba ya maji')}</h3>
          ${r.storms.map((s) => `<div class="st"><span>${s.T === 2 ? L('Heavy rain', 'Mvua kubwa') : L(`1 in ${s.T} years`, `Mara 1 / miaka ${s.T}`)}<small>${nf(s.P)} mm</small></span><div class="stb"><i style="width:${s.share * 100}%"></i></div><b>${pc(s.share)}</b></div>`).join('')}
          <p class="helper">${L('Blue: rain water from your land that your tank and pond hold, instead of running off. It counts the space usually left when big rain comes.', 'Bluu: maji ya ardhi yako yanayoshikwa na tanki na bwawa badala ya kutiririka. Inahesabu nafasi inayobaki mvua kubwa inapokuja.')} ${s10 ? L(`To hold half of a 1-in-10-year storm you need ${m3(half)} of empty space.`, `Kushika nusu ya mvua ya mara 1 kwa miaka 10 unahitaji nafasi tupu ya ${m3(half)}.`) : ''}</p>
          ${W.place.demo ? '' : `<button class="btn tertiary noprint" id="wFlood">${L('Watch the flood with and without it', 'Ona mafuriko yakiwepo na bila hifadhi')}</button>`}</div>${permit}
        <div class="card2"><h3 class="h3">${L('Rain by <b>month</b>', 'Mvua kwa <b>mwezi</b>')}</h3>${bars(cl.monthly, (v) => nf(v), (v, i) => (R ? (R.monOk[i] > 0.8 ? '#0B3C7A' : R.monOk[i] > 0.4 ? '#7DB8E2' : '#ff832b') : '#0B3C7A'))}<p class="helper">${R ? L('mm of rain. Orange months: the tank often runs dry.', 'mm za mvua. Miezi ya chungwa: tanki huisha mara nyingi.') : L('mm of rain.', 'mm za mvua.')}</p>${fcL != null ? `<div class="note">${L(`Next ${out.days.length} days: about ${nf(out.days.reduce((a, b) => a + b, 0))} mm forecast. Your roof could catch ${lit(fcL)}.`, `Siku ${out.days.length} zijazo: utabiri ni mm ${nf(out.days.reduce((a, b) => a + b, 0))}. Paa lako linaweza kukusanya ${lit(fcL)}.`)}</div>` : ''}</div>
        <div class="card2"><h3 class="h3">${L('How to <b>do it</b>', 'Jinsi ya <b>kufanya</b>')}</h3>${steps([
          R && L(`Fit gutters along the roof, falling 1 cm every metre towards the pipe.`, `Weka gata kwenye paa, zikishuka sm 1 kila mita kuelekea bomba.`),
          R && L(`Send away the first ${nf(P.roof * 1)} L of each rain. It carries dust and bird droppings.`, `Mwaga lita ${nf(P.roof * 1)} za kwanza za kila mvua. Zina vumbi na kinyesi cha ndege.`),
          R && L(`Put a ${nf(P.tank * 1000)} L tank on a firm base, with a screen, a tight lid and an overflow pipe.`, `Weka tanki la lita ${nf(P.tank * 1000)} kwenye msingi imara, lenye wavu, mfuniko na bomba la kuzidi.`),
          R && L('Filter and treat the water before drinking.', 'Chuja na tibu maji kabla ya kunywa.'),
          G && L(`Dig a pond of ${m3(P.pond)} at the lowest place${g ? ' (blue dot on the map)' : ''}, about 2 m deep, with sloping sides.`, `Chimba bwawa la ${m3(P.pond)} mahali pa chini${g ? ' (doti ya bluu kwenye ramani)' : ''}, kina kama m 2, kingo zenye mteremko.`),
          G && L('Lead runoff in through a small mud trap, and give extra water a grassed way out. Fence it for children.', 'Ingiza maji kupitia shimo dogo la kunasa tope, na uache njia yenye nyasi ya maji kuzidi. Weka uzio kwa usalama wa watoto.'),
          s10 && L('Before heavy rain, use some water so there is space to hold the storm.', 'Kabla ya mvua kubwa, tumia maji kidogo ili kubaki na nafasi.')])}</div>`;
    } else if (W.goal === 'pond') {
      const dry = r.monOk.map((v, i) => [v, i]).filter(([v]) => v < 0.5).map(([, i]) => MON()[i]), cold = r.cool.map((v, i) => (v ? MON()[i] : 0)).filter(Boolean), f = r.fill[r.bestMonth], g2 = r.shape;
      say = `<b>${r.ok >= 0.9 ? L('Rain can keep this pond going.', 'Mvua inatosha kuendesha bwawa hili.') : r.ok >= 0.5 ? L('Rain keeps it going part of the year.', 'Mvua inatosha sehemu ya mwaka.') : L('Rain alone is not enough here.', 'Mvua pekee haitoshi hapa.')}</b> ${f < 365 ? L(`Start filling in ${MONL()[r.bestMonth]}: it is full in about ${Math.round(f)} days.`, `Anza kujaza ${MONL()[r.bestMonth]}: litajaa baada ya siku kama ${Math.round(f)}.`) : L('It does not fill from rain in a normal year.', 'Halijai kwa mvua katika mwaka wa kawaida.')} ${dry.length === 12 ? L('It stays too shallow all year without added water.', 'Kina ni kidogo mwaka mzima bila kuongeza maji.') : dry.length ? L(`Too shallow in ${dry.join(', ')}.`, `Maji hupungua sana ${dry.join(', ')}.`) : ''}`;
      html = `<div class="kpis">${kpi(L('Water it holds', 'Maji linaloshika'), m3(r.volume), `${g2.L.toFixed(0)} × ${g2.W.toFixed(0)} m`)}${kpi(L('Water to add', 'Maji ya kuongeza'), m3(r.addYear), L(`a year · dry year ${m3(r.addDry)}`, `kwa mwaka · mkavu ${m3(r.addDry)}`))}${kpi(L('Fish to stock', 'Vifaranga'), nf(nice(r.fingerlings)), L('about 3 per m²', 'kama 3 kwa m²'))}${kpi(L('Fish a year', 'Samaki kwa mwaka'), `${nf(nice(r.kg[0]))}–${nf(nice(r.kg[1]))} kg`, P.feed === 'pellets' ? L('with daily fish feed', 'kwa chakula cha kila siku') : L('manure and greens only', 'mbolea na majani tu'))}</div>
        <div class="card2"><h3 class="h3">${L('Water <b>depth</b> from rain alone', '<b>Kina</b> cha maji kwa mvua pekee')}</h3>${bars(r.monLvl, (v) => v.toFixed(1), (v) => (v >= r.low ? '#0B3C7A' : v >= r.low * 0.6 ? '#7DB8E2' : '#ff832b'))}<p class="helper">${L(`Metres, average year. Fish need at least ${r.low.toFixed(1)} m. The pond loses about ${m3(r.lossDay)} a day to sun and soil.`, `Mita, mwaka wa kawaida. Samaki wanahitaji angalau m ${r.low.toFixed(1)}. Bwawa hupoteza ${m3(r.lossDay)} kwa siku kwa jua na udongo.`)}</p>
          ${r.addYear > 1 ? `<div class="lbl2">${L('Water to add each month (m³)', 'Maji ya kuongeza kila mwezi (m³)')}</div>${bars(r.monAdd, (v) => (v >= 1 ? nf(v) : ''), '#ff832b')}` : ''}${cold.length ? `<div class="note">${L(`Cool months (${cold.join(', ')}): tilapia grow slowly below about 22 °C.`, `Miezi ya baridi (${cold.join(', ')}): perege hukua polepole chini ya 22 °C.`)}</div>` : ''}</div>${permit}
        <div class="card2"><h3 class="h3">${L('How to <b>build it</b>', 'Jinsi ya <b>kujenga</b>')}</h3>${steps([
          P.soil === 'A' && !P.lined ? L('Sand leaks fast. Use a plastic lining or bring in clay.', 'Mchanga huvuja haraka. Weka plastiki au leta mfinyanzi.') : L('Test the soil: fill a 1 m hole with water. If most is still there next day, it can hold a pond.', 'Pima udongo: jaza maji shimo la m 1. Kama mengi yapo kesho yake, udongo unafaa.'),
          L(`Dig ${g2.L.toFixed(0)} × ${g2.W.toFixed(0)} m at the top, ${P.depth.toFixed(1)} m deep, sides sloping ${g2.slope.toFixed(1)} to 1.`, `Chimba ${g2.L.toFixed(0)} × ${g2.W.toFixed(0)} m juu, kina m ${P.depth.toFixed(1)}, kingo zenye mteremko ${g2.slope.toFixed(1)} kwa 1.`),
          L('Raise the banks 50 cm above the water and compact them wet, in 15 cm layers.', 'Inua kingo sm 50 juu ya maji, shindilia zikiwa na unyevu, tabaka za sm 15.'),
          L(`Make an overflow at least ${r.spillW.toFixed(1)} m wide with a net, so storms do not break the bank or wash fish out.`, `Weka njia ya kuzidi yenye upana wa m ${r.spillW.toFixed(1)} au zaidi na wavu, mvua isivunje ukingo au kuondoa samaki.`),
          f < 365 && L(`Fill from ${MONL()[r.bestMonth]}. Add manure, wait until the water turns green, then stock about ${nf(nice(r.fingerlings))} fingerlings.`, `Jaza kuanzia ${MONL()[r.bestMonth]}. Weka mbolea, subiri maji yawe kijani, kisha weka vifaranga ${nf(nice(r.fingerlings))}.`),
          r.addYear > 1 && L(`Have a well, tank or pump ready for ${m3(Math.max(...r.monAddDry))} in the hardest month.`, `Andaa kisima, tanki au pampu ya ${m3(Math.max(...r.monAddDry))} kwa mwezi mgumu zaidi.`),
          L('Check the land for floods first: flood water carries fish away.', 'Kagua mafuriko kwanza: mafuriko huondoa samaki.')])}<button class="btn tertiary noprint" id="wToFlood">${L('Check this place for floods', 'Kagua mafuriko ya hapa')}</button></div>`;
    } else {
      const c = CROP()[P.crop], cur = r.dk, nx = r.next, word = r.yield >= 0.8 ? L('Rain suits this crop here.', 'Mvua ya hapa inafaa zao hili.') : r.yield >= 0.55 ? L('It can work, with risk.', 'Inawezekana, lakini kuna hatari.') : L('Rain alone is not enough for this crop.', 'Mvua pekee haitoshi zao hili.');
      say = `<b>${word}</b> ${L(`Best time to plant ${c.toLowerCase()}: ${dk(r.best)}.`, `Wakati bora wa kupanda ${c.toLowerCase()}: ${dk(r.best)}.`)} ${L(`About ${Math.round(r.good * 10)} years in 10 are good.`, `Takriban miaka ${Math.round(r.good * 10)} kati ya 10 ni mizuri.`)} ${r.bad >= 0.05 ? L(`In ${Math.round(r.bad * 10) || 1} in 10 you lose half the crop or more.`, `Miaka ${Math.round(r.bad * 10) || 1} kati ya 10 hupoteza nusu ya mazao au zaidi.`) : ''}`;
      html = `<div class="kpis">${kpi(L('Crop you can expect', 'Mazao ya kutarajia'), pc(r.yield), L('of the most rain allows', 'ya kiwango cha juu'))}${kpi(L('Bad year (1 in 10)', 'Mwaka mbaya (1 kati ya 10)'), pc(r.yDry), L('of the full crop', 'ya mazao kamili'))}${kpi(L('Rain in the season', 'Mvua ya msimu'), nf(r.rain) + ' mm', L(`dry ${nf(r.rainDry)} · wet ${nf(r.rainWet)}`, `kavu ${nf(r.rainDry)} · nyingi ${nf(r.rainWet)}`))}${kpi(L('Heavy rain', 'Mvua kubwa'), pc(r.heavyYears), L('of seasons get a 50 mm day', 'ya misimu hupata siku ya mm 50'))}</div>
        <div class="card2"><h3 class="h3">${L('When to <b>plant</b>', 'Lini <b>upande</b>')}</h3><div class="cal" role="group" aria-label="${L('Planting dates', 'Tarehe za kupanda')}">${r.cal.mean.map((v, i) => `<button type="button" data-d="${i}" class="${i === cur ? 'on' : ''}" title="${dk(i)}: ${pc(v)}" aria-label="${dk(i)}: ${pc(v)}"><i style="height:${Math.max(3, v * 100)}%;background:${v >= 0.8 ? '#0B3C7A' : v >= 0.55 ? '#7DB8E2' : '#ff832b'}"></i>${i % 3 === 0 ? `<b>${MON()[i / 3][0]}</b>` : ''}</button>`).join('')}</div>
          <p class="helper">${L(`Tap a bar to try that date. Now: ${dk(cur)}, harvest ${dk(cur + Math.round(r.len / 10))}. Tested on ${r.seasons} real seasons.`, `Gusa mstari kujaribu tarehe hiyo. Sasa: ${dk(cur)}, kuvuna ${dk(cur + Math.round(r.len / 10))}. Imejaribiwa kwa misimu halisi ${r.seasons}.`)}</p>
          ${nx?.known ? `<div class="note ${nx.y < r.yield - 0.07 ? 'warn' : ''}"><b>${L('Coming season', 'Msimu ujao')}:</b> ${nx.rain > r.rain * 1.08 ? L('wetter than normal', 'mvua zaidi ya kawaida') : nx.rain < r.rain * 0.92 ? L('drier than normal', 'mvua chini ya kawaida') : L('near normal', 'mvua ya kawaida')}, ${L(`crop about ${pc(nx.y)}. Seasonal forecasts are often wrong; check TMA too.`, `mazao kama ${pc(nx.y)}. Utabiri wa msimu hukosea mara nyingi; angalia pia TMA.`)}</div>` : ''}</div>
        <div class="card2"><h3 class="h3">${L('Save the crop with <b>stored rain</b>', 'Okoa mazao kwa <b>maji ya akiba</b>')}</h3><p>${r.needDry * 1000 < 500 ? L('This season rarely needs watering.', 'Msimu huu hauhitaji kumwagilia mara nyingi.') : L(`In a dry year ${land(P.land)} needs about <b>${m3(r.needDry)}</b> of extra water. Runoff could give <b>${m3(r.catchDry)}</b>, enough for ${pc(r.covers)} of it, if you have a pond of about ${m3(r.pond)}.`, `Mwaka mkavu ${land(P.land)} huhitaji kama <b>${m3(r.needDry)}</b> za ziada. Maji yanayotiririka yanaweza kutoa <b>${m3(r.catchDry)}</b>, yanatosha ${pc(r.covers)}, ukiwa na bwawa la kama ${m3(r.pond)}.`)}</p><button class="btn tertiary noprint" id="wToHarvest">${L('Plan that pond', 'Panga bwawa hilo')}</button></div>${permit}
        <div class="card2"><h3 class="h3">${L('What to <b>do</b>', 'Cha <b>kufanya</b>')}</h3>${steps([
          L(`Prepare the land before ${dk(cur)}. Plant after 2 or 3 good rains, not the first one.`, `Andaa shamba kabla ya ${dk(cur)}. Panda baada ya mvua nzuri 2 au 3, si ya kwanza.`),
          P.crop === 'rice' ? L('Build bunds 25 cm high to hold rain in the field.', 'Jenga matuta ya sm 25 kushika mvua shambani.') : g && g.slope > 0.03 ? L('The land slopes. Make ridges or terraces across the slope so rain soaks in.', 'Ardhi ina mteremko. Weka matuta ya kukinga mteremko ili mvua iingie ardhini.') : L('Make ridges and leave mulch so rain soaks in.', 'Weka matuta na matandazo ili mvua iingie ardhini.'),
          r.bad > 0.2 && P.crop !== 'sorghum' && L('Risk is high: choose a short-season seed, or put part of the land under sorghum.', 'Hatari ni kubwa: tumia mbegu ya muda mfupi, au panda mtama sehemu ya shamba.'),
          r.heavyYears > 0.5 && P.crop !== 'rice' && L('Dig a drain along the lower side. Heavy rain is likely and roots die in standing water.', 'Chimba mfereji upande wa chini. Mvua kubwa inatarajiwa, na mizizi hufa kwenye maji yaliyotuama.'),
          r.needDry > 1 && L('Water at flowering first: that is when dry days cost the most.', 'Mwagilia kwanza wakati wa maua: hapo ukame huumiza zaidi.')])}</div>`;
    }
    $('#wSay').innerHTML = (P50() && cl.model ? `<span class="tag info">${L('About 2050', 'Kama 2050')}</span> ` : '') + say; $('#wOut').innerHTML = html;
    $('#wYrs').innerHTML = chips('year', [['typical', L('Normal year', 'Mwaka wa kawaida')], ['dry', L('Dry year', 'Mwaka mkavu')], ['wet', L('Wet year', 'Mwaka wa mvua nyingi')]], P.year); $('#wYrs').querySelectorAll('button').forEach((b) => b.onclick = () => { P.year = b.dataset.v; drawParts(); movie(); mv.d = 0; play(); });
    $('#wOut').querySelectorAll('[data-d]').forEach((b) => b.onclick = () => { P.plant = +b.dataset.d; calc(); });
    $('#wFlood') && ($('#wFlood').onclick = () => { const v = (P.mode !== 'land' ? P.tank : 0) + (P.mode !== 'roof' ? P.pond : 0); W.goal = 'flood'; document.body.dataset.goal = 'flood'; stop(); catchLayer(null); F.testStorage(v); });
    $('#wToFlood') && ($('#wToFlood').onclick = () => { if (W.place.demo) return F.openPro(); start('flood'); F.goStep(2); });
    $('#wToHarvest') && ($('#wToHarvest').onclick = () => { const pond = r.pond, use = Math.max(0.1, r.needDry / r.len); W.goal = 'harvest'; document.body.dataset.goal = 'harvest'; P.mode = 'land'; P.pond = E.clamp(nice(pond), 5, 20000); P.landUse = E.clamp(nice(use), 0.05, 200); calc(true); F.top(); });
    const src = (cl.src === 'ERA5' ? 'ERA5' : 'NASA POWER (satellite)') + (cl.gauged ? L(', set to the CHELSA rain map, which is corrected with rain gauges', ', ikirekebishwa kwa ramani ya mvua ya CHELSA iliyosahihishwa na vipimo vya mvua') : '');
    $('#wSrc').innerHTML = `${cl.rough ? `<span class="note warn" style="display:block">${L('Rain changes a lot within a few kilometres here (hills or lake shore). Ask for the nearest rain gauge record before spending big money.', 'Mvua ya hapa hubadilika sana ndani ya kilomita chache (milima au ziwa). Uliza rekodi ya kipimo cha mvua cha karibu kabla ya kutumia pesa nyingi.')}</span>` : ''}${L(`Rain: ${src}, ${cl.years[0].y}–${cl.years.at(-1).y}. Checked against real gauges in Dar es Salaam, Mwanza, Arusha and Tabora: yearly rain within 10%.`, `Mvua: ${src}, ${cl.years[0].y}–${cl.years.at(-1).y}. Imelinganishwa na vipimo halisi vya Dar es Salaam, Mwanza, Arusha na Tabora: tofauti ya mvua ya mwaka ni chini ya 10%.`)} ${W.goal === 'farm' ? L('Crop figures count water only: poor seed, soil or pests lower them.', 'Namba za mazao zinahesabu maji tu: mbegu, udongo au wadudu hupunguza zaidi.') : ''} ${L('Methods: SCS runoff, FAO crop water and pond guides.', 'Mbinu: SCS na miongozo ya FAO ya maji ya mazao na mabwawa.')}`;
  }

  /* ================= the moving picture ================= */
  const mv = { on: false, d: 0, last: 0, tick: 0 };
  function movie() { // the days to show, taken from a real year of the record
    const { cl } = W.place, P = W.plan, r = W.res; if (!$('#wCv')) return;
    if (W.goal === 'farm') { const s = r.startIdx[P.year], t = E.season(cl, s, P.crop, P.soil, cnOf(W.place.g?.own, P.soil), { trace: true }); mv.a = s; mv.n = t.len; mv.tr = t.trace; mv.y = t.y; }
    else { const y = cl.pick[P.year]; mv.a = y.a; mv.n = 365; mv.tr = null; }
    $('#wT').max = mv.n - 1; if (mv.d >= mv.n) mv.d = 0; paint();
  }
  function play() { if (!$('#wCv') || !mv.n) return; mv.on = true; $('#wPlay').classList.add('on'); mv.last = performance.now(); cancelAnimationFrame(mv.f); mv.f = requestAnimationFrame(frame); }
  function stop() { mv.on = false; cancelAnimationFrame(mv.f); $('#wPlay')?.classList.remove('on'); }
  function frame(t) { if (!mv.on || !$('#wCv')) return; const dt = E.clamp(t - mv.last, 0, 100); mv.last = t; mv.d += dt / 1000 * (mv.n / 26); if (mv.d >= mv.n) mv.d = 0; if (!document.hidden) paint(t); mv.f = requestAnimationFrame(frame); }
  const lerp = (a, b, f) => a + (b - a) * f;
  function paint(t = performance.now()) {
    const cv = $('#wCv'); if (!cv || !W.place || !mv.n) return; const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d'), { cl } = W.place, P = W.plan, r = W.res, k = E.clamp(Math.floor(mv.d) || 0, 0, mv.n - 1), i = mv.a + k, rain = cl.rain[i], X = w / 380, Yk = h / 200; c.setTransform(dpr * X, 0, 0, dpr * Yk, 0, 0);
    const wet = Math.min(1, rain / 30); mv.sky = lerp(mv.sky ?? wet, wet, 0.15); const s = mv.sky;
    const g = c.createLinearGradient(0, 0, 0, 130); g.addColorStop(0, `rgb(${lerp(125, 92, s)},${lerp(184, 112, s)},${lerp(226, 135, s)})`); g.addColorStop(1, `rgb(${lerp(226, 170, s)},${lerp(240, 184, s)},${lerp(250, 196, s)})`); c.fillStyle = g; c.fillRect(0, 0, 380, 200);
    if (s < 0.5) { c.globalAlpha = 1 - s * 2; c.fillStyle = '#FFD966'; c.beginPath(); c.arc(330, 32, 14, 0, 7); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = '#9DBE8B'; c.beginPath(); c.moveTo(0, 105); c.quadraticCurveTo(90, 70, 190, 100); c.quadraticCurveTo(290, 122, 380, 92); c.lineTo(380, 200); c.lineTo(0, 200); c.fill();
    ({ harvest: scHarvest, pond: scPond, farm: scFarm })[W.goal](c, { i, k, t, rain, P, r, cl });
    if (rain > 0.5) { c.strokeStyle = 'rgba(235,245,255,.75)'; c.lineWidth = 1; c.beginPath(); const nD = Math.min(90, 8 + rain * 2.2); for (let q = 0; q < nD; q++) { const x = (q * 73.7 + 11) % 390, y = (q * 47.3 + t * 0.32) % 200; c.moveTo(x, y); c.lineTo(x - 2, y + 8); } c.stroke(); }
    const [mm, dd] = md(cl, i); $('#wDay').textContent = `${dd} ${MON()[mm]} · ${rain > 0.5 ? nf(rain) + ' mm' : L('dry', 'kavu')}`; const T = $('#wT'); if (document.activeElement !== T || mv.on) T.value = k;
  }
  const md = (cl, i) => { const m = cl.mon[i]; let d = 1, q = i; while (q > 0 && cl.mon[q - 1] === m && d < 31) { q--; d++; } return [m, d]; };
  const label = (c, s, x, y, al = 'center') => { c.font = '600 10.5px "Segoe UI",system-ui,sans-serif'; c.textAlign = al; const tw = c.measureText(s).width; c.fillStyle = 'rgba(255,255,255,.9)'; const x0 = al === 'center' ? x - tw / 2 : al === 'right' ? x - tw : x; c.beginPath(); c.roundRect(x0 - 5, y - 10, tw + 10, 15, 7); c.fill(); c.fillStyle = '#14202E'; c.fillText(s, x, y + 1); };
  const water = (c, x0, x1, y, yb, t, shape) => { c.save(); shape && shape(); const g = c.createLinearGradient(0, y, 0, yb); g.addColorStop(0, '#4FA3DC'); g.addColorStop(1, '#12508F'); c.fillStyle = g; c.beginPath(); c.moveTo(x0, yb); c.lineTo(x0, y); for (let x = x0; x <= x1; x += 6) c.lineTo(x, y + Math.sin(x * 0.12 + t * 0.003) * 1.1); c.lineTo(x1, y); c.lineTo(x1, yb); c.fill(); c.restore(); };
  function scHarvest(c, { i, t, rain, P, r }) {
    const roof = P.mode !== 'land', pd = P.mode !== 'roof', x0 = pd ? 22 : 70; c.fillStyle = '#7FA76B'; c.fillRect(0, 128, 380, 72); c.fillStyle = '#9A7B55'; c.fillRect(0, 150, 380, 50);
    // house
    c.fillStyle = '#F4EFE6'; c.fillRect(x0 + 10, 88, 96, 48); c.fillStyle = '#6B4A34'; c.fillRect(x0 + 48, 106, 17, 30); c.fillStyle = '#8FC1E3'; c.fillRect(x0 + 20, 100, 18, 14); c.fillRect(x0 + 76, 100, 18, 14);
    c.fillStyle = '#1A5FB4'; c.beginPath(); c.moveTo(x0, 90); c.lineTo(x0 + 28, 58); c.lineTo(x0 + 88, 58); c.lineTo(x0 + 116, 90); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; for (let q = 0; q < 8; q++) { c.beginPath(); c.moveTo(x0 + 34 + q * 7, 59); c.lineTo(x0 + 10 + q * 14, 89); c.stroke(); }
    if (roof) { const th = 30 + 22 * E.clamp(Math.log10(P.tank * 2) / 2.3, 0, 1), tx = x0 + 128, ty = 136 - th, f = r.roof.lvl[i] / P.tank;
      c.strokeStyle = '#E8EDF2'; c.lineWidth = 4; c.beginPath(); c.moveTo(x0 - 1, 91); c.lineTo(x0 + 117, 91); c.lineTo(tx + 16, 93); c.lineTo(tx + 16, ty); c.stroke(); if (rain > 1) { c.strokeStyle = '#2F86CC'; c.lineWidth = 2; c.setLineDash([5, 4]); c.lineDashOffset = -t * 0.05; c.stroke(); c.setLineDash([]); }
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(tx, ty, 46, th); if (f > 0.01) water(c, tx, tx + 46, 136 - th * f, 136, t); c.strokeStyle = '#0B3C7A'; c.lineWidth = 2; c.strokeRect(tx, ty, 46, th); label(c, `${nf(r.roof.lvl[i] * 1000)} L`, tx + 23, ty - 8); if (r.roof.spill[i] > 0.01) { c.strokeStyle = '#4FA3DC'; c.lineWidth = 3; c.beginPath(); c.moveTo(tx + 46, ty + 4); c.quadraticCurveTo(tx + 58, ty + 8, tx + 60, 140); c.stroke(); } if (f < 0.02) label(c, L('Tank empty', 'Tanki tupu'), tx + 23, 148); }
    if (pd) { const f = Math.sqrt(r.land.lvl[i] / P.pond), a = 232, b = 366, top = 140, bot = 186; const sh = () => { c.beginPath(); c.moveTo(a, top); c.lineTo(a + 26, bot); c.lineTo(b - 26, bot); c.lineTo(b, top); c.closePath(); }; sh(); c.fillStyle = '#6E5438'; c.fill(); if (f > 0.02) water(c, a, b, bot - (bot - top - 3) * f, bot, t, () => { sh(); c.clip(); });
      if (rain > 12) { c.strokeStyle = '#4FA3DC'; c.lineWidth = 3; c.setLineDash([9, 6]); c.lineDashOffset = -t * 0.06; c.beginPath(); c.moveTo(200, 143); c.lineTo(a + 4, 143); c.stroke(); c.setLineDash([]); } label(c, m3(Math.max(0.01, r.land.lvl[i])), (a + b) / 2, 134); }
  }
  function scPond(c, { i, k, t, rain, P, r }) {
    c.fillStyle = '#7FA76B'; c.fillRect(0, 96, 380, 104); c.fillStyle = '#9A7B55'; c.beginPath(); c.moveTo(0, 112); c.lineTo(44, 100); c.lineTo(62, 92); c.lineTo(82, 104); c.lineTo(298, 104); c.lineTo(318, 92); c.lineTo(338, 104); c.lineTo(380, 108); c.lineTo(380, 200); c.lineTo(0, 200); c.fill();
    const top = 104, bot = 178, sh = () => { c.beginPath(); c.moveTo(74, top - 4); c.lineTo(128, bot); c.lineTo(252, bot); c.lineTo(306, top - 4); c.closePath(); }; sh(); c.fillStyle = '#6E5438'; c.fill(); const lv = r.level[i], y = bot - (bot - top) * Math.min(1, lv / P.depth); if (lv > 0.02) water(c, 70, 310, y, bot, t, () => { sh(); c.clip(); });
    const yl = bot - (bot - top) * r.low / P.depth; c.strokeStyle = '#fff'; c.setLineDash([4, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(90, yl); c.lineTo(290, yl); c.stroke(); c.setLineDash([]);
    if (lv > 0.35) { c.save(); sh(); c.clip(); const nF = 7; for (let q = 0; q < nF; q++) { const dir = q % 2 ? 1 : -1, x = 190 + dir * Math.sin(t * 0.0005 * (1 + q * 0.13) + q * 2) * 58, yy = y + 12 + ((q * 0.37) % 1) * Math.max(2, bot - y - 22), go = dir * Math.cos(t * 0.0005 * (1 + q * 0.13) + q * 2) > 0 ? 1 : -1, wag = Math.sin(t * 0.012 + q) * 2; c.fillStyle = lv < r.low ? '#F2A65A' : '#DCE6EE'; c.beginPath(); c.ellipse(x, yy, 8, 3.600, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - go * 7, yy); c.lineTo(x - go * 13, yy - 4 + wag); c.lineTo(x - go * 13, yy + 4 + wag); c.fill(); c.fillStyle = '#14202E'; c.beginPath(); c.arc(x + go * 5, yy - 1, 0.900, 0, 7); c.fill(); } c.restore(); }
    if (rain > 8 && P.catch > 0) { c.strokeStyle = '#4FA3DC'; c.lineWidth = 4; c.setLineDash([9, 6]); c.lineDashOffset = -t * 0.06; c.beginPath(); c.moveTo(0, 106); c.lineTo(50, 97); c.lineTo(80, 105); c.stroke(); c.setLineDash([]); }
    if (r.spill[i] > 0.5) { c.strokeStyle = '#4FA3DC'; c.lineWidth = 4; c.beginPath(); c.moveTo(300, 102); c.lineTo(318, 98); c.lineTo(340, 107); c.lineTo(380, 111); c.stroke(); label(c, L('Overflow', 'Yanazidi'), 344, 86); }
    label(c, `${lv.toFixed(1)} m`, 190, Math.min(y - 8, 96)); if (lv < r.low) label(c, L('Too shallow: add water', 'Kina kidogo: ongeza maji'), 190, 192);
  }
  function scFarm(c, { k, t, P, r }) {
    const d = mv.tr[Math.min(k, mv.tr.length - 1)], cr = E.CROPS[P.crop], [a, b, m, e] = cr.st, gr = Math.min(1, 0.06 + k / (a + b)), old = E.clamp((k - a - b - m) / e, 0, 1); mv.h = k === 0 ? 1 : lerp(mv.h ?? 1, d.ks, 0.08); const hl = mv.h, wt = Math.min(1, d.wet);
    c.fillStyle = `rgb(${lerp(181, 92, wt)},${lerp(142, 66, wt)},${lerp(98, 44, wt)})`; c.fillRect(0, 132, 380, 68); c.fillStyle = 'rgba(47,134,204,.55)'; c.fillRect(0, 200 - 62 * wt, 380, 62 * wt);
    if (P.crop === 'rice' && d.wet > 1) { c.fillStyle = 'rgba(79,163,220,.8)'; c.fillRect(0, 129, 380, 6); }
    const H = { maize: 62, sorghum: 66, sunflower: 62, rice: 34, cotton: 42, beans: 24, groundnut: 18, tomato: 36, onion: 22 }[P.crop] * gr, green = `rgb(${lerp(196, lerp(64, 190, old), hl)},${lerp(160, lerp(140, 160, old), hl)},${lerp(84, lerp(60, 74, old), hl)})`, fruit = { maize: '#F1C21B', sorghum: '#9C3D22', sunflower: '#F9B300', rice: '#E3C565', cotton: '#fff', beans: '#5B8C3A', groundnut: '#5B8C3A', tomato: '#DA2A1E', onion: '#A2417E' }[P.crop];
    for (let q = 0; q < 15; q++) { const x = 16 + q * 25, sway = Math.sin(t * 0.0015 + q) * 2 * gr, dr = (1 - hl) * 6; c.strokeStyle = green; c.lineWidth = 2.200; c.beginPath(); c.moveTo(x, 133); c.quadraticCurveTo(x, 133 - H / 2, x + sway, 133 - H); c.stroke(); c.lineWidth = 2; for (let l = 1; l <= 4; l++) { const y = 133 - H * l / 5, s = H * 0.24 * (l % 2 ? 1 : -1); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.6, y - 5 * gr, x + s, y + 1 + dr); c.stroke(); } if (k > a + b + 8) { c.fillStyle = fruit; c.beginPath(); c.arc(x + sway * (P.crop === 'maize' ? 0.5 : 1) + (P.crop === 'maize' ? 4 : 0), 133 - H * (P.crop === 'maize' || P.crop === 'tomato' ? 0.55 : 1), P.crop === 'sunflower' ? 6 : 3.500, 0, 7); c.fill(); }
      c.strokeStyle = 'rgba(255,245,225,.5)'; c.lineWidth = 1; for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(x, 133); c.lineTo(x + s * 5 * gr, 133 + 34 * gr); c.stroke(); } }
    label(c, `${L('Day', 'Siku')} ${k + 1}`, 34, 20); label(c, d.ks < 0.6 ? L('Crop is thirsty', 'Mazao yana kiu') : d.wet > 1.050 && P.crop !== 'rice' ? L('Soil very wet', 'Udongo umelowa sana') : L('Growing well', 'Yanakua vizuri'), 190, 20); label(c, L('Water in the soil', 'Maji ardhini'), 190, 192); if (k > mv.n - 12) label(c, `${L('Harvest', 'Mavuno')}: ${pc(mv.y)}`, 330, 40);
  }

  /* ================= AI: explains, and changes the plan when asked ================= */
  const quick = () => (W.goal === 'harvest' ? [L('What will it cost me to start?', 'Nianze na nini kwa gharama ndogo?'), L('How do I reduce flooding with this?', 'Nitapunguzaje mafuriko kwa njia hii?')] : W.goal === 'pond' ? [L('Is this a good place for fish?', 'Je, hapa panafaa samaki?'), L('How do I survive the dry months?', 'Nitavukaje miezi ya kiangazi?')] : [L('What is my biggest risk?', 'Hatari yangu kubwa ni ipi?'), L('Which crop is safer here?', 'Zao gani ni salama zaidi hapa?')]);
  function facts() {
    const P = W.plan, r = W.res, { cl, g, ll, out } = W.place, f1 = (v) => +(+v).toFixed(2), b = { place: W.place.name, lat: f1(ll[1]), lon: f1(ll[0]), rain_mm_year: Math.round(cl.annual), rain_by_month_mm: cl.monthly.map(Math.round), soil: SOIL().find((s) => s[0] === P.soil)[1], stream_crosses_land: !!(g?.stream || g?.river > 0.3), uphill_area_draining_here_m2: Math.round(W.place.uphill), forecast_next_16_days_mm: out?.days ? Math.round(out.days.reduce((a, v) => a + v, 0)) : null, showing: P50() ? 'about 2050' : 'today' };
    if (W.fut?.goal === W.goal) { const F5 = W.fut, t = (o, k = 1) => ({ now: Math.round(o.now * k), low: Math.round(o.lo * k), high: Math.round(o.hi * k) }); b.climate_about_2050 = { hotter_by_c: +F5.warm.toFixed(1), rain_mm_year: t(F5.rain), ...(W.goal === 'harvest' ? { usable_m3_year: t(F5.a), days_covered: t(F5.b), storm_1_in_10_years_mm: t(F5.c) } : W.goal === 'pond' ? { water_to_add_m3_year: t(F5.a), days_deep_enough: t(F5.b) } : { crop_percent: t(F5.a, 100), crop_percent_bad_year: t(F5.b, 100) }) }; }
    if (W.goal === 'harvest') return { ...b, plan: { mode: P.mode, roof_m2: P.roof, tank_m3: P.tank, use_m3_per_day: P.use, land_m2: P.land, pond_m3: P.pond, pond_use_m3_per_day: P.landUse, uphill_m2: P.uphill }, roof: r.roof && { catch_m3_year: f1(r.roof.inYear), used_m3_year: f1(r.roof.used), days_covered: Math.round(r.roof.ok * 365), days_covered_dry_year: Math.round(r.roof.okDry * 365), best_tank_m3: r.best }, land: r.land && { runoff_m3_year: Math.round(r.land.inYear), used_m3_year: Math.round(r.land.used), days_covered: Math.round(r.land.ok * 365) }, storms: r.storms.map((s) => ({ one_in_years: s.T, rain_mm: Math.round(s.P), runoff_m3: Math.round(s.total), held_back_m3: Math.round(s.kept), held_back_percent: Math.round(s.share * 100) })) };
    if (W.goal === 'pond') return { ...b, plan: { area_m2: P.area, depth_m: P.depth, catch_m2: P.catch, lined: P.lined, feed: P.feed }, volume_m3: Math.round(r.volume), depth_by_month_rain_only_m: r.monLvl.map(f1), minimum_depth_m: f1(r.low), water_to_add_by_month_m3: r.monAdd.map(Math.round), water_to_add_dry_year_m3: Math.round(r.addDry), best_month_to_fill: r.fill[r.bestMonth] > 365 ? null : r.bestMonth + 1, days_to_fill: r.fill[r.bestMonth] > 365 ? 'does not fill' : Math.round(r.fill[r.bestMonth]), loss_m3_day: f1(r.lossDay), fingerlings: r.fingerlings, fish_kg_year: r.kg.map(Math.round), months_too_cool: r.cool.map((v, i) => (v ? i + 1 : 0)).filter(Boolean), overflow_width_m: f1(r.spillW) };
    return { ...b, plan: { crop: P.crop, land_m2: P.land, planting: dk(r.dk) }, best_planting: dk(r.best), crop_percent_average: Math.round(r.yield * 100), crop_percent_bad_year: Math.round(r.yDry * 100), good_seasons_percent: Math.round(r.good * 100), failed_seasons_percent: Math.round(r.bad * 100), season_rain_mm: Math.round(r.rain), season_rain_dry_mm: Math.round(r.rainDry), crop_water_need_mm: Math.round(r.need), extra_water_dry_year_m3: Math.round(r.needDry), runoff_available_m3: Math.round(r.catchDry), pond_needed_m3: Math.round(r.pond), seasons_with_50mm_day_percent: Math.round(r.heavyYears * 100), coming_season: r.next?.known ? { crop_percent: Math.round(r.next.y * 100), rain_mm: Math.round(r.next.rain) } : null };
  }
  async function ask(q) {
    if (!q) return; const box = $('#wAi'); box.hidden = false; $('#wQ').value = '';
    if (demo()) { box.innerHTML = `<p>${L('Maji AI answers about your own land with FloodCheck Pro.', 'Maji AI hujibu kuhusu ardhi yako ukiwa na FloodCheck Pro.')}</p><button class="btn primary sm" id="wAiPro">${L('See Pro', 'Ona Pro')}</button>`; $('#wAiPro').onclick = F.openPro; return; }
    // sizes said in the question are used at once, without waiting for the AI
    const u = E.understand(q).set, local = /\b(try|use|change|make|set|what if|if i|jaribu|tumia|badili|weka|nikiwa|kama|je nikiweka)\b/i.test(q) && applySet(u); if (local) { redrawIn(); calc(); }
    box.innerHTML = `<p class="helper">${L('Maji AI is reading your plan…', 'Maji AI anasoma mpango wako…')}</p>`; const goal = W.goal;
    const call = async (question) => { const r = await fetch(F.SB_URL + '/functions/v1/floodcheck-ai', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: F.SB_KEY }, body: JSON.stringify({ tool: goal, token: S.proKey?.token, site: facts(), question, lang: S.lang, history: W.hist }) }), j = await r.json(); if (!r.ok) throw new Error(j.error || 'AI'); return j; };
    try {
      let j = await call(q); // the AI may ask for a change; the calculator, not the AI, makes the new numbers
      if (j.run && !local && applySet(j.run)) { redrawIn(); calc(); j = await call(q + '\n(The plan was changed as asked and recalculated. Explain the new results. Do not ask for another change.)'); }
      if (goal !== W.goal) return; W.hist.push({ role: 'user', content: q }, { role: 'assistant', content: j.answer }); W.hist = W.hist.slice(-6); W.chat = `<p class="you">${esc(q)}</p>` + F.md(j.answer);
    } catch (e) { W.chat = `<p>${local ? L('Your plan was updated above.', 'Mpango wako umebadilishwa hapo juu.') + ' ' : ''}${L('The AI is not available now. The results above still work.', 'AI haipatikani kwa sasa. Matokeo hapo juu bado yanafanya kazi.')}</p>`; }
    if ($('#wAi')) $('#wAi').innerHTML = W.chat;
  }

  /* ================= report and data ================= */
  async function pdf() {
    if (demo()) return F.openPro(); const b = S.pro || {};
    $('#wBrand').innerHTML = `${b.brand_logo ? `<img src="${esc(b.brand_logo)}" alt="">` : ''}<div class="pb-main"><b>${esc(b.brand_name || 'FloodCheck Pro')}</b>${b.brand_contact ? `<span>${esc(b.brand_contact)}</span>` : ''}<span>${TOOLS()[W.goal].t} · ${esc(W.place.name || '')} · ${new Date().toLocaleDateString('en-GB')}</span></div>`;
    stop(); document.body.classList.add('branded'); try { $('#printmap').src = (await F.grabMap()).toDataURL('image/jpeg', 0.85); } catch {} setTimeout(() => window.print(), 250);
  }
  function csv() {
    if (demo()) return F.openPro(); const q = (v) => { const s = Array.isArray(v) ? v.map((x) => (x && typeof x === 'object' ? Object.entries(x).map(([a, y]) => a + ' ' + y).join(' ') : x)).join(typeof v[0] === 'object' ? '; ' : ' ') : typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? ''); return /[",\n]/.test(s) || /^[=+@]/.test(s) ? `"${s.replace(/"/g, '""').replace(/^([=+@])/, "'$1")}"` : s; }, f = facts(), r = W.res, { cl } = W.place, rows = [['FloodCheck TZ', W.goal], ...Object.entries(f).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).map(([a, x]) => [k + ' ' + a, x]) : [[k, v]])], M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
    rows.push([], ['Month', 'Rain mm', 'Evaporation mm', ...(W.goal === 'pond' ? ['Pond depth m', 'Water to add m3'] : W.goal === 'harvest' && r.roof ? ['Tank level m3', 'Share of days covered'] : [])], ...M.map((m, i) => [m, cl.monthly[i].toFixed(0), cl.monEt[i].toFixed(0), ...(W.goal === 'pond' ? [r.monLvl[i].toFixed(2), r.monAdd[i].toFixed(1)] : W.goal === 'harvest' && r.roof ? [r.roof.monLvl[i].toFixed(2), r.roof.monOk[i].toFixed(2)] : [])]), [], ['Year', 'Rain mm'], ...cl.years.map((y) => [y.y, y.rain.toFixed(0)]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((x) => x.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `floodcheck-${W.goal}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ================= first screen ================= */
  function drawBack() { $('#homeBtn').lastChild.textContent = L('All tools', 'Zana zote'); }
  $('#homeBtn').onclick = W.home; document.querySelector('header .brand').onclick = W.home; drawBack(); document.body.dataset.goal = 'flood';
  addEventListener('resize', () => paint()); if (!/^#(@|verify|admin)/.test(location.hash)) showHome(true);
  addEventListener('hashchange', () => { if (/^#(@|verify)/.test(location.hash)) showHome(false); });
})();
