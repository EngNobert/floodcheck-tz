/* FloodCheck TZ water engine: rain harvest, water pond and farm calculations.
   Pure maths, no page code, so it can be tested on its own (tests/water-engine.test.js).
   Units: mm, m2, m3, days. Rain is a daily record of 30+ years for the exact place. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pct = (arr, p) => { if (!arr.length) return 0; const a = [...arr].sort((x, y) => x - y), k = p * (a.length - 1), i = Math.floor(k); return a[i] + (a[Math.min(a.length - 1, i + 1)] - a[i]) * (k - i); };
  const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;

  /* ---------- climate ---------- */
  // raw: { time:['1991-01-01',…], rain:[], et0:[], temp:[] }.
  // ref: 12 monthly means from the gauge-corrected rain map (best), or one yearly figure of a second record, or null.
  // The daily record gives the day-by-day pattern; its amounts can be 40% wrong, so each month is scaled to the map.
  // With only a second yearly record, the lower of the two is used: a tank planned on too much rain runs dry.
  function climate(raw, ref) {
    let n = raw.time.length; while (n > 365 && raw.rain[n - 1] == null) n--;
    const y0 = +raw.time[0].slice(0, 4), rain = new Float32Array(n), et0 = new Float32Array(n), temp = new Float32Array(n), mon = new Uint8Array(n), year = new Int16Array(n), doy = new Int16Array(n);
    let lastE = 4.5, lastT = 25;
    for (let i = 0; i < n; i++) {
      const t = raw.time[i]; year[i] = +t.slice(0, 4); mon[i] = +t.slice(5, 7) - 1;
      doy[i] = i && year[i] === year[i - 1] ? doy[i - 1] + 1 : 0;
      rain[i] = Math.max(0, raw.rain[i] || 0); lastE = et0[i] = raw.et0?.[i] ?? lastE; lastT = temp[i] = raw.temp?.[i] ?? lastT;
    }
    const years = []; // only complete years count for yearly figures
    for (let y = y0; y <= year[n - 1]; y++) { const a = year.indexOf(y); let b = a; while (b < n && year[b] === y) b++; if (b - a >= 365) years.push({ y, a, b }); }
    const sum = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i]; return s; };
    const own = mean(years.map((o) => sum(rain, o.a, o.b)));
    const map12 = Array.isArray(ref), powerAnnual = map12 ? ref.reduce((x, y) => x + y, 0) : ref; let factor = 1;
    if (map12 && powerAnnual > 50) {
      const m = new Array(12).fill(0), base = years.filter((o) => o.y <= 2020); for (const o of base) for (let i = o.a; i < o.b; i++) m[mon[i]] += rain[i];
      const f = m.map((v, k) => clamp((ref[k] + 3) / (v / base.length + 3), 0.3, 3)); for (let i = 0; i < n; i++) rain[i] *= f[mon[i]];
      factor = powerAnnual / own;
    } else { factor = powerAnnual > 50 && own > 0 ? clamp(powerAnnual / own, 0.5, 1) : 1; if (factor < 1) for (let i = 0; i < n; i++) rain[i] *= factor; }
    return summary({ gauged: map12, n, rain, et0, temp, mon, year, doy, years, factor, other: powerAnnual || null, own });
  }
  function summary(c) { // yearly and monthly figures of a daily record
    const { rain, et0, temp, mon } = c, years = c.years.map((o) => { let s = 0; for (let i = o.a; i < o.b; i++) s += rain[i]; return { ...o, rain: s }; });
    const all = years.map((o) => o.rain), monthly = new Array(12).fill(0), monEt = new Array(12).fill(0), monT = new Array(12).fill(0), cnt = new Array(12).fill(0);
    for (const o of years) for (let i = o.a; i < o.b; i++) { monthly[mon[i]] += rain[i]; monEt[mon[i]] += et0[i]; monT[mon[i]] += temp[i]; cnt[mon[i]]++; }
    for (let m = 0; m < 12; m++) { monthly[m] /= years.length; monEt[m] /= years.length; monT[m] /= cnt[m]; }
    const near = (p) => { const v = pct(all, p); return years.reduce((b, o) => Math.abs(o.rain - v) < Math.abs(b.rain - v) ? o : b, years[0]); };
    return { ...c, years, annual: mean(all), monthly, monEt, monT, pick: { typical: near(0.5), dry: near(0.1), wet: near(0.9) }, wetDays: mean(years.map((o) => { let k = 0; for (let i = o.a; i < o.b; i++) if (rain[i] > 1) k++; return k; })) };
  }

  // monthly rain at a place from the packed map (rain-tz.json); rough = mountains or lake shore, where rain changes within a few km
  function rainMap(M, lat, lon) {
    const bin = typeof atob === 'function' ? atob(M.data) : Buffer.from(M.data, 'base64').toString('binary'), y = (M.lat0 - lat) / M.step - 0.5, x = (lon - M.lon0) / M.step - 0.5;
    if (y < -0.5 || x < -0.5 || y > M.rows - 0.5 || x > M.cols - 0.5) return null;
    const j = clamp(Math.floor(y), 0, M.rows - 2), i = clamp(Math.floor(x), 0, M.cols - 2), b = clamp(y - j, 0, 1), a = clamp(x - i, 0, 1), v = (m, jj, ii) => (bin.charCodeAt((m * M.rows + jj) * M.cols + ii) / 255) ** 2 * M.max;
    const months = Array.from({ length: 12 }, (_, m) => (v(m, j, i) * (1 - a) + v(m, j, i + 1) * a) * (1 - b) + (v(m, j + 1, i) * (1 - a) + v(m, j + 1, i + 1) * a) * b);
    const near = []; for (let jj = Math.max(0, j - 1); jj <= Math.min(M.rows - 1, j + 2); jj++) for (let ii = Math.max(0, i - 1); ii <= Math.min(M.cols - 1, i + 2); ii++) { let t = 0; for (let m = 0; m < 12; m++) t += v(m, jj, ii); near.push(t); }
    return { months, rough: Math.max(...near) / Math.max(1, Math.min(...near)) > 2 };
  }

  /* ---------- a hotter future: about 2050 (2041–2070) against 1981–2010 ---------- */
  // future-tz.json: for each climate model and month, the change in rain (ratio) and in temperature (°C), 1 degree grid
  function futureMap(M, lat, lon) {
    const bin = typeof atob === 'function' ? atob(M.data) : Buffer.from(M.data, 'base64').toString('binary'), y = (M.lat0 - lat) / M.step - 0.5, x = (lon - M.lon0) / M.step - 0.5;
    if (y < -0.5 || x < -0.5 || y > M.rows - 0.5 || x > M.cols - 0.5) return null;
    const j = clamp(Math.floor(y), 0, M.rows - 2), i = clamp(Math.floor(x), 0, M.cols - 2), b = clamp(y - j, 0, 1), a = clamp(x - i, 0, 1), size = 12 * M.rows * M.cols;
    const v = (k, m) => { const at = (jj, ii) => bin.charCodeAt(k * size + (m * M.rows + jj) * M.cols + ii); return (at(j, i) * (1 - a) + at(j, i + 1) * a) * (1 - b) + (at(j + 1, i) * (1 - a) + at(j + 1, i + 1) * a) * b; };
    return M.models.map((name, k) => ({ name, rain: Array.from({ length: 12 }, (_, m) => v(2 * k, m) / 100), warm: Array.from({ length: 12 }, (_, m) => v(2 * k + 1, m) / 40) }));
  }
  const DONE = 0.3; // °C of that warming already inside the 1991–today record, whose middle is about 13 years later than the map's
  const ET_PER_C = 0.02; // FAO 56 formula at Tanzanian temperatures with the same relative humidity: 1.8–2.3% more evaporation per °C
  const STORM_PER_C = 0.07; // warmer air holds about 7% more water per °C, and big storms grow by about that much
  function hotter(cl, f) { // the same days, with one model's changes put on them
    const rain = new Float32Array(cl.n), et0 = new Float32Array(cl.n), temp = new Float32Array(cl.n), up = f.warm.map((w) => Math.max(0, w - DONE)), warm = mean(up), P24 = {};
    for (let i = 0; i < cl.n; i++) { const m = cl.mon[i]; rain[i] = cl.rain[i] * f.rain[m]; et0[i] = cl.et0[i] * (1 + ET_PER_C * up[m]); temp[i] = cl.temp[i] + up[m]; }
    for (const T of Object.keys(cl.P24 || {})) P24[T] = cl.P24[T] * (1 + STORM_PER_C) ** warm;
    return Object.assign(summary({ ...cl, rain, et0, temp }), { P24, model: f.name, warm });
  }
  // how often today's 1-in-T storm comes once every storm is k times bigger
  function oftener(P24, T, k) {
    const Ts = Object.keys(P24).map(Number).sort((a, b) => a - b), want = P24[T] / k; if (want <= P24[Ts[0]]) return Ts[0];
    for (let i = 1; i < Ts.length; i++) { const a = P24[Ts[i - 1]], b = P24[Ts[i]]; if (want <= b) return Math.exp(Math.log(Ts[i - 1]) + (Math.log(Ts[i]) - Math.log(Ts[i - 1])) * (want - a) / Math.max(1e-6, b - a)); }
    return T;
  }

  /* ---------- runoff: SCS curve number, with dry, normal and soaked ground ---------- */
  const cnDry = (c) => 4.2 * c / (10 - 0.058 * c), cnWet = (c) => 23 * c / (10 + 0.13 * c);
  function scs(P, cn) { const S = 25400 / cn - 254, Ia = 0.2 * S; return P > Ia ? (P - Ia) ** 2 / (P + 0.8 * S) : 0; }
  // 13 mm in 5 days as the dry limit gives 7% of yearly rain from ploughed land and 13% from bare land near Tanga;
  // plots measured at Mlingano, Tanga lost 5–7% and 12–15%.
  const DRY5 = 13;
  function runoffDaily(cl, cn) { // mm per day
    const q = new Float32Array(cl.n), d = cnDry(cn), w = cnWet(cn); let p5 = 0;
    for (let i = 0; i < cl.n; i++) { if (cl.rain[i] > 2) q[i] = scs(cl.rain[i], p5 > 53 ? w : p5 < DRY5 ? d : cn); p5 += cl.rain[i]; if (i >= 5) p5 -= cl.rain[i - 5]; }
    return q;
  }

  /* ---------- a store: roof tank (covered) or ground pond (open) ---------- */
  // inflow m3/day array, cap m3, use m3/day. Open ponds lose water to sun and soil over the wet area.
  // Order each day: rain in, spill, then use (yield after spillage: the careful choice).
  function store(cl, inflow, o) {
    const { n, years } = cl, lvl = new Float32Array(n), cap = o.cap, use = o.use || 0, loss = o.loss; let v = 0;
    const got = new Float32Array(n), spill = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      v += inflow[i]; if (v > cap) { spill[i] = v - cap; v = cap; }
      if (loss) v = Math.max(0, v - loss(i, v, cap));
      const u = Math.min(v, use); v -= u; got[i] = u; lvl[i] = v;
    }
    const per = years.map((y) => { let a = 0, b = 0, c = 0, ok = 0; for (let i = y.a; i < y.b; i++) { a += inflow[i]; b += got[i]; c += spill[i]; if (got[i] >= use * 0.999) ok++; } return { in: a, used: b, spill: c, ok: ok / (y.b - y.a) }; });
    const mOk = new Array(12).fill(0), mN = new Array(12).fill(0), mL = new Array(12).fill(0);
    for (const y of years) for (let i = y.a; i < y.b; i++) { mN[cl.mon[i]]++; if (got[i] >= use * 0.999) mOk[cl.mon[i]]++; mL[cl.mon[i]] += lvl[i]; }
    let fr = 0, fk = 0; for (let i = 1; i < n; i++) if (cl.rain[i] > 30) { fr += cap - lvl[i - 1]; fk++; } // space left when big rain comes
    return { lvl, got, spill, inYear: mean(per.map((p) => p.in)), used: mean(per.map((p) => p.used)), usedDry: pct(per.map((p) => p.used), 0.1), inDry: pct(per.map((p) => p.in), 0.1), spillYear: mean(per.map((p) => p.spill)), ok: mean(per.map((p) => p.ok)), okDry: pct(per.map((p) => p.ok), 0.1), monOk: mOk.map((v, k) => v / mN[k]), monLvl: mL.map((v, k) => v / mN[k]), free: fk ? fr / fk : cap };
  }
  const ROOF = { iron: 0.9, tile: 0.8, concrete: 0.8, thatch: 0.2 };
  const FIRST_FLUSH = 1; // mm of each rainy day sent away: it carries dust and bird droppings
  function roofInflow(cl, area, cr) { const q = new Float32Array(cl.n); for (let i = 0; i < cl.n; i++) q[i] = Math.max(0, cl.rain[i] - FIRST_FLUSH) * cr * area / 1000; return q; }
  const SEEP = { A: 30, B: 13, C: 5, D: 2.5, lined: 0.3 }; // mm/day; FAO: sand 25–250, sandy loam 13–76, clay loam 2.5–15, loamy clay 0.25–5
  const SEEP_PUDDLED = { A: 15, B: 4.5, C: 1.5, D: 1 }; // after the bottom is worked wet and compacted (FAO)
  function pondLoss(cl, depth, seep) { // simple pond with a mean depth; the wet area shrinks as it empties
    return (i, v, cap) => { const A = cap / depth, f = cap > 0 ? v / cap : 0; return Math.min(v, (1.05 * cl.et0[i] + seep) / 1000 * A * Math.sqrt(f)); };
  }

  /* ---------- 1. rain harvest ---------- */
  // o: { mode:'roof'|'land'|'both', roof, cr, tank(m3), use(m3/d), land, cn, uphill(m2), cnUp, pond(m3), landUse(m3/d), soil, lined, P24:{T:mm} }
  function harvest(cl, o) {
    const out = { annual: cl.annual }, wantRoof = o.mode !== 'land', wantLand = o.mode !== 'roof';
    if (wantRoof) {
      const q = roofInflow(cl, o.roof, o.cr); out.roof = store(cl, q, { cap: o.tank, use: o.use }); out.roofQ = q;
      const sizes = [0.5, 1, 2, 3, 5, 10, 15, 20, 30, 50, 75, 100, 150, 200, 300, 500], uses = sizes.map((s) => store(cl, q, { cap: s, use: o.use }));
      out.curve = sizes.map((s, k) => ({ size: s, ok: uses[k].ok, used: uses[k].used }));
      const top = uses.at(-1).used; const k = uses.findIndex((u) => u.ok >= 0.95 || u.used >= 0.9 * top); out.best = sizes[k < 0 ? sizes.length - 1 : k];
      out.enoughRoof = out.roof.inYear >= o.use * 365;
      out.roofNeed = o.use * 365 / Math.max(1e-6, out.roof.inYear / o.roof); // roof area whose rain equals the yearly use
    }
    if (wantLand) {
      const own = runoffDaily(cl, o.cn), up = o.uphill > 0 ? runoffDaily(cl, o.cnUp) : null, q = new Float32Array(cl.n);
      for (let i = 0; i < cl.n; i++) q[i] = own[i] * o.land / 1000 + (up ? up[i] * o.uphill / 1000 : 0);
      out.landQ = q; out.land = store(cl, q, { cap: o.pond, use: o.landUse, loss: pondLoss(cl, 2, o.lined ? SEEP.lined : SEEP_PUDDLED[o.soil]) });
      out.landOnly = mean(cl.years.map((y) => { let s = 0; for (let i = y.a; i < y.b; i++) s += own[i]; return s * o.land / 1000; }));
    }
    out.caught = (out.roof ? out.roof.inYear - out.roof.spillYear : 0) + (out.land ? out.land.inYear - out.land.spillYear : 0);
    out.usable = (out.roof?.used || 0) + (out.land?.used || 0); // what the tank and pond really give
    out.available = (out.roof?.inYear || 0) + (out.land?.inYear || 0);
    out.storms = stormSplit(o, out); return out;
  }
  // How much of one storm's runoff the stores hold back, with the space that is really left when big rain comes
  function stormSplit(o, h) {
    const T = Object.keys(o.P24 || {}).map(Number).sort((a, b) => a - b), res = [];
    for (const t of T) {
      const P = o.P24[t], roofR = o.roof * o.cr * P / 1000, plotLand = Math.max(0, o.land - o.roof), landR = scs(P, o.cn) * plotLand / 1000, upR = scs(P, o.cnUp) * (o.uphill || 0) / 1000;
      const keepRoof = h.roof ? Math.min(roofR, h.roof.free) : 0, keepLand = h.land ? Math.min(landR + upR + (roofR - keepRoof), h.land.free) : 0;
      const plot = roofR + landR, total = plot + upR, kept = keepRoof + keepLand;
      res.push({ T: t, P, plot, total, kept, left: total - kept, share: total ? kept / total : 0, sharePlot: plot ? Math.min(1, kept / plot) : 0 });
    }
    return res;
  }
  // store size that holds back a given share of the storm (assumes it is kept empty for the rains)
  function poolFor(o, T, share) { const P = o.P24[T]; return share * (o.roof * o.cr * P / 1000 + scs(P, o.cn) * Math.max(0, o.land - o.roof) / 1000 + scs(P, o.cnUp) * (o.uphill || 0) / 1000); }

  /* ---------- 2. water pond, for any mix of uses ---------- */
  // litres a day: cattle 40 (local breeds 25, dairy 50 and more in the heat), goats and sheep 5, people 50 at home without piped water
  const DRINK = { cattle: 0.04, goats: 0.005, people: 0.05 };
  // o: { cattle, goats, people, garden(m2 watered), other(m3/day) } -> m3 needed each day of the record.
  // The garden is watered once the root zone has lost 30 mm; 70% of the water given reaches the roots.
  function pondNeed(cl, o) {
    const day = (o.cattle || 0) * DRINK.cattle + (o.goats || 0) * DRINK.goats + (o.people || 0) * DRINK.people + (o.other || 0), q = new Float32Array(cl.n); let dep = 15;
    for (let i = 0; i < cl.n; i++) { q[i] = day; if (o.garden > 0) { dep = Math.max(0, dep + cl.et0[i] - cl.rain[i] * 0.8); if (dep > 30) { q[i] += (dep - 30) / 1000 * o.garden / 0.7; dep = 30; } } }
    return q;
  }
  // Pond twice as long as wide, sides sloping 2:1. depth = deepest water. Volume and water area at any level.
  function pondShape(area, depth, slope = 2) {
    const W = Math.sqrt(area / 2), L = 2 * W, s = Math.min(slope, W * 0.45 / depth); // small ponds need steeper sides
    const w0 = W - 2 * s * depth, l0 = L - 2 * s * depth;
    const areaAt = (h) => (w0 + 2 * s * h) * (l0 + 2 * s * h), volAt = (h) => w0 * l0 * h + s * (w0 + l0) * h * h + 4 / 3 * s * s * h ** 3;
    const levelAt = (v) => { let a = 0, b = depth; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (volAt(m) < v) a = m; else b = m; } return (a + b) / 2; };
    return { W, L, slope: s, bottom: [w0, l0], volume: volAt(depth), areaAt, volAt, levelAt };
  }
  // o: { area, depth, soil, lined, catch(m2 of land), cnUp, roof(m2), cr, need: pondNeed(), fish: true|false, feed:'low'|'pellets' }
  // With fish the other uses stop at the depth fish need; without fish they stop where the mud starts (a tenth of the depth).
  function waterPond(cl, o) {
    const fish = o.fish !== false, need = o.need || new Float32Array(cl.n);
    const g = pondShape(o.area, o.depth), seep = o.lined ? SEEP.lined : SEEP_PUDDLED[o.soil], q = o.catch > 0 ? runoffDaily(cl, o.cnUp) : null, n = cl.n;
    const inflow = (i) => (q ? q[i] * o.catch / 1000 : 0) + (o.roof ? Math.max(0, cl.rain[i] - FIRST_FLUSH) * o.cr * o.roof / 1000 : 0) + cl.rain[i] * o.area / 1000;
    const low = fish ? Math.min(1, o.depth * 0.75) : o.depth * 0.1, vLow = g.volAt(low), vFull = g.volume;
    // table of level and area by volume: quick lookups for 12,000 days
    const K = 200, lv = new Float32Array(K + 1), ar = new Float32Array(K + 1); for (let k = 0; k <= K; k++) { lv[k] = g.levelAt(vFull * k / K); ar[k] = g.areaAt(lv[k]); }
    const at = (tab, v) => { const x = clamp(v / vFull, 0, 1) * K, k = Math.min(K - 1, Math.floor(x)); return tab[k] + (tab[k + 1] - tab[k]) * (x - k); };
    const lossAt = (i, v) => (1.05 * cl.et0[i] + seep) / 1000 * at(ar, v);
    const run = (top) => {
      const level = new Float32Array(n), add = new Float32Array(n), spill = new Float32Array(n), got = new Float32Array(n); let v = top ? vFull : 0;
      for (let i = 0; i < n; i++) { v += inflow(i); if (v > vFull) { spill[i] = v - vFull; v = vFull; } v = Math.max(0, v - lossAt(i, v)); got[i] = Math.min(need[i], Math.max(0, v - vLow)); v -= got[i]; add[i] = need[i] - got[i]; if (top && fish && v < vLow) { add[i] += vLow - v; v = vLow; } level[i] = at(lv, v); }
      return { level, add, spill, got };
    };
    const nat = run(false), kept = run(true);
    const mAdd = Array.from({ length: 12 }, () => []), mLvl = new Array(12).fill(0), mOk = new Array(12).fill(0), mN = new Array(12).fill(0), yAdd = [], yUse = [], yNeed = [], yOk = [];
    for (const y of cl.years) { const m = new Array(12).fill(0); let u = 0, w = 0, g1 = 0; for (let i = y.a; i < y.b; i++) { const k = cl.mon[i]; m[k] += kept.add[i]; mLvl[k] += nat.level[i]; mN[k]++; u += nat.got[i]; w += need[i]; if ((!fish || nat.level[i] >= low - 0.005) && nat.add[i] <= 0.001 * need[i] + 1e-6) { mOk[k]++; g1++; } } yUse.push(u); yNeed.push(w); yOk.push(g1 / (y.b - y.a)); m.forEach((v, k) => mAdd[k].push(v)); yAdd.push(m.reduce((a, b) => a + b, 0)); }
    // when to fill: days from the 1st of each month to 95% full, rain only (middle year)
    const soak = 0.3 * g.bottom[0] * g.bottom[1]; // FAO: 300 mm of water to wet the bottom the first time
    const fill = Array.from({ length: 12 }, (_, m) => { const ds = []; for (const y of cl.years) { let i = y.a; while (cl.mon[i] !== m) i++; let v = -soak, d = 0; const s = i; for (; i < n && d < 365; i++, d++) { v += inflow(i); if (v > 0) v = Math.max(0, v - lossAt(i, v)); if (v >= vFull * 0.95) break; } if (s + 365 <= n || v >= vFull * 0.95) ds.push(v >= vFull * 0.95 ? d + 1 : 999); } return pct(ds, 0.5); });
    const bestMonth = fill.indexOf(Math.min(...fill));
    // fish, from trials and surveys in Tanzania: about 0.05–0.06 kg/m2 a year with manure only, 0.45–0.68 with good feeding
    const kg = o.feed === 'pellets' ? [0.45, 0.68] : [0.05, 0.15];
    const cool = cl.monT.map((t) => t < 22);
    // safe overflow: rational peak flow of the 1-in-25-year storm from the land that drains in, over a 20 cm deep spillway
    const P25 = o.P24?.[25] || 120, tc = clamp(0.02 * Math.pow(Math.sqrt(Math.max(o.catch, 100)) * 1.5, 0.77) * Math.pow(0.03, -0.385) / 60, 0.17, 6);
    const Qp = 0.278 * 0.5 * (P25 * Math.pow(tc / 24, 0.33) / tc) * (o.catch + o.area) / 1e6, spillW = Math.max(0.5, Qp / (1.7 * 0.2 ** 1.5));
    return { fish, needYear: mean(yNeed), needDay: mean(yNeed) / 365, usedYear: mean(yUse), usedDry: pct(yUse, 0.1), okDry: pct(yOk, 0.1), shape: g, volume: vFull, low, level: nat.level, levelKept: kept.level, addDaily: kept.add, spill: nat.spill, monLvl: mLvl.map((v, k) => v / mN[k]), monOk: mOk.map((v, k) => v / mN[k]), ok: mean(mOk.map((v, k) => v / mN[k])), monAdd: mAdd.map(mean), monAddDry: mAdd.map((a) => pct(a, 0.9)), addYear: mean(yAdd), addDry: pct(yAdd, 0.9), fill, bestMonth, lossDay: (1.05 * mean(cl.monEt) * 12 / 365 + seep) / 1000 * o.area, seep, fingerlings: Math.round(o.area * 3), kg: kg.map((k) => k * o.area), cool, bankTop: o.depth + 0.5, spillW, Qp };
  }

  /* ---------- 3. farm ---------- */
  // FAO 56 tables 11, 12 and 22 (stage days, Kc, root depth m, depletion p) and FAO 33 Ky (yield lost per share of water missing)
  const CROPS = {
    maize: { st: [20, 35, 40, 30], kc: [0.3, 1.2, 0.35], z: 1.0, p: 0.55, ky: 1.25, wet: 0.5 },
    rice: { st: [30, 30, 60, 30], kc: [1.05, 1.2, 0.75], z: 0.5, p: 0.2, ky: 1.1, wet: 0, bund: 100 },
    beans: { st: [20, 30, 40, 20], kc: [0.4, 1.15, 0.35], z: 0.6, p: 0.45, ky: 1.15, wet: 0.8 },
    sorghum: { st: [20, 35, 40, 30], kc: [0.3, 1.05, 0.55], z: 1.2, p: 0.55, ky: 0.9, wet: 0.3 },
    sunflower: { st: [25, 35, 45, 25], kc: [0.35, 1.1, 0.35], z: 1.0, p: 0.45, ky: 0.95, wet: 0.5 },
    groundnut: { st: [25, 35, 45, 25], kc: [0.4, 1.15, 0.6], z: 0.6, p: 0.5, ky: 0.7, wet: 0.6 },
    cotton: { st: [30, 50, 60, 55], kc: [0.35, 1.18, 0.6], z: 1.2, p: 0.65, ky: 0.85, wet: 0.5 },
    tomato: { st: [30, 40, 40, 25], kc: [0.6, 1.15, 0.8], z: 0.8, p: 0.4, ky: 1.05, wet: 0.8 },
    onion: { st: [15, 25, 70, 40], kc: [0.7, 1.05, 0.75], z: 0.4, p: 0.3, ky: 1.1, wet: 0.8 },
  };
  const TAW = { A: 90, B: 120, C: 150, D: 120 }; // mm of water a metre of soil can give a crop
  function season(cl, s, crop, soil, cn, opt = {}) { // one season from day index s; opt.scale(monthsAhead) changes the rain; opt.irr waters the crop
    const c = CROPS[crop], [a, b, m, e] = c.st, len = a + b + m + e; if (s < 5 || s + len > cl.n) return null;
    const t1 = TAW[soil] / 1000 * 1000, d = cnDry(cn), w = cnWet(cn); let p5 = 0; for (let i = s - 5; i < s; i++) p5 += cl.rain[i];
    let dep = t1 * 0.3 * 0.8, eta = 0, etm = 0, rainS = 0, irr = 0, heavy = 0, run = 0; // depletion of the root zone, mm
    for (let i = Math.max(0, s - 30); i < s; i++) dep = clamp(dep + 0.3 * cl.et0[i] - cl.rain[i] * 0.8, 0, t1 * 0.3); // soil water before planting
    const tr = opt.trace ? [] : null;
    for (let k = 0; k < len; k++) {
      const i = s + k, P = cl.rain[i] * (opt.scale ? opt.scale(k) : 1), z = c.z * clamp(0.3 + 0.7 * k / (a + b), 0.3, 1), taw = t1 * z;
      const kc = k < a ? c.kc[0] : k < a + b ? c.kc[0] + (c.kc[1] - c.kc[0]) * (k - a) / b : k < a + b + m ? c.kc[1] : c.kc[1] + (c.kc[2] - c.kc[1]) * (k - a - b - m) / e;
      const tm = kc * cl.et0[i], p = clamp(c.p + 0.04 * (5 - tm), 0.1, 0.8);
      const q = c.bund ? 0 : P > 2 ? scs(P, p5 > 53 ? w : p5 < DRY5 ? d : cn) : 0; run += q;
      const zPrev = c.z * clamp(0.3 + 0.7 * (k - 1) / (a + b), 0.3, 1); dep += t1 * (z - zPrev) * 0.35; // roots reach new, partly dry soil
      dep -= P - q; if (dep < -(c.bund || 0)) dep = -(c.bund || 0); if (c.bund && dep < 0) dep = Math.min(0, dep + 3); // paddy: water held by the bunds seeps 3 mm a day
      const raw = p * taw; if (opt.irr && dep > raw) { irr += dep; dep = 0; }
      const ks = dep <= raw ? 1 : clamp((taw - dep) / (taw - raw), 0, 1), ta = ks * tm; dep = Math.min(taw, dep + ta);
      eta += ta; etm += tm; rainS += P; if (P > 50) heavy++; p5 += P - (i >= 5 ? cl.rain[i - 5] : 0); if (tr) tr.push({ k, P, ks, wet: clamp(1 - dep / taw, 0, 1.2) });
    }
    return { y: clamp(1 - c.ky * (1 - eta / etm), 0, 1), rain: rainS, need: etm, irr, heavy, run, trace: tr, len };
  }
  // o: { crop, soil, land(m2), cn, uphill, cnUp, outlook:{month(0-11): ratio} , plant: dekad 0-35 or null }
  const dekDay = (dk) => { const m = Math.floor(dk / 3); return [m, [0, 10, 20][dk % 3]]; };
  function starts(cl, dk) { const [m, dd] = dekDay(dk), out = []; for (const y of cl.years) { let i = y.a; while (cl.mon[i] !== m) i++; out.push(i + dd); } return out; }
  function farm(cl, o) {
    const cal = o.cal || farmCalendar(cl, o), best = cal.best, dk = o.plant ?? best, long = CROPS[o.crop].st.reduce((x, y) => x + y, 0), ss = starts(cl, dk).filter((s) => s >= 5 && s + long <= cl.n);
    const rs = ss.map((s) => season(cl, s, o.crop, o.soil, o.cn)).filter(Boolean), ir = ss.map((s) => season(cl, s, o.crop, o.soil, o.cn, { irr: true })).filter(Boolean);
    const ys = rs.map((r) => r.y), order = rs.map((r, k) => [r.y, k]).sort((a, b) => a[0] - b[0]);
    const irr = ir.map((r) => r.irr), len = rs[0].len, up = o.uphill > 0 ? runoffDaily(cl, o.cnUp) : null, own = runoffDaily(cl, o.cn);
    // runoff leaving the farm (and coming from uphill) in the 60 days before planting and during the season: what a pond could catch
    const catchable = ss.map((s) => { let v = 0; for (let i = Math.max(0, s - 60); i < Math.min(cl.n, s + len); i++) v += own[i] * o.land / 1000 + (up ? up[i] * o.uphill / 1000 : 0); return v; });
    const needDry = pct(irr, 0.8) * o.land / 1000 / 0.8; // 80% reaches the roots
    const res = { cal, best, dk, len, yield: mean(ys), yMid: pct(ys, 0.5), yDry: pct(ys, 0.1), good: ys.filter((y) => y >= 0.8).length / ys.length, bad: ys.filter((y) => y < 0.5).length / ys.length, seasons: rs.length, rain: pct(rs.map((r) => r.rain), 0.5), rainDry: pct(rs.map((r) => r.rain), 0.1), rainWet: pct(rs.map((r) => r.rain), 0.9), need: mean(rs.map((r) => r.need)), irrMid: pct(irr, 0.5), irrDry: pct(irr, 0.8), needDry, catchDry: pct(catchable, 0.2), heavy: mean(rs.map((r) => r.heavy)), heavyYears: rs.filter((r) => r.heavy).length / rs.length, startIdx: { typical: ss[order[Math.floor(order.length / 2)][1]], dry: ss[order[Math.floor(order.length * 0.1)][1]], wet: ss[order[Math.floor(order.length * 0.9)][1]] } };
    res.pond = Math.min(needDry, res.catchDry); res.covers = needDry > 0 ? Math.min(1, res.catchDry / needDry) : 1;
    if (o.outlook) { const m0 = dekDay(dk)[0]; const so = ss.map((s) => season(cl, s, o.crop, o.soil, o.cn, { scale: (k) => o.outlook[cl.mon[s + k]] ?? 1 })).filter(Boolean); res.next = { y: mean(so.map((r) => r.y)), bad: so.filter((r) => r.y < 0.5).length / so.length, rain: pct(so.map((r) => r.rain), 0.5), known: o.outlook[m0] != null && o.outlook[(m0 + 1) % 12] != null }; }
    return res;
  }
  function farmCalendar(cl, o) { // every 10-day planting window of the year, tested on every year of the record
    const mean36 = [], bad = []; for (let dk = 0; dk < 36; dk++) { const ys = []; for (const s of starts(cl, dk)) { const r = season(cl, s, o.crop, o.soil, o.cn); if (r) ys.push(r.y); } mean36.push(mean(ys)); bad.push(ys.filter((y) => y < 0.5).length / (ys.length || 1)); }
    return { mean: mean36, bad, best: mean36.indexOf(Math.max(...mean36)) };
  }

  /* ---------- plain words to a tool and its numbers (works offline, both languages) ---------- */
  const num = (s) => parseFloat(String(s).replace(/,/g, ''));
  function understand(text) {
    const t = ' ' + String(text || '').toLowerCase().replace(/[’']/g, '') + ' ', out = { tool: null, set: {} }, has = (re) => re.test(t);
    const crops = { maize: /maize|corn|mahindi/, rice: /\brice|paddy|mpunga|mchele/, beans: /bean|maharag/, sorghum: /sorghum|mtama/, sunflower: /sunflower|alizeti/, groundnut: /groundnut|peanut|karanga/, cotton: /cotton|pamba/, tomato: /tomato|nyanya/, onion: /onion|vitunguu/ };
    for (const [k, re] of Object.entries(crops)) if (has(re)) { out.set.crop = k; break; }
    const fish = has(/fish|samaki|tilapia|perege|sato|catfish|kambale/), beast = has(/cattle|\bcows?\b|livestock|goats?\b|sheep|ng ?ombe|mifugo|mbuzi|kondoo/);
    if (fish || has(/\bponds?\b|bwawa|mabwawa|lambo\b|malambo|\bdams?\b/) || beast && !has(/tank|tangi|tanki|roof|\bpaa\b/)) { out.tool = 'pond'; if (fish) out.set.fish = true; }
    else if (out.set.crop || has(/farm|crop|plant(ing)?\b|irrigat|kilimo|shamba|kulima|kupanda|mazao|umwagilia/) && !has(/harvest(ing)? (the )?(rain|water)|vuna maji|kuvuna maji|uvunaji/)) out.tool = 'farm';
    else if (has(/harvest|tank|tangi|tanki|roof|\bpaa\b|vuna|uvunaji|gutter|gata|simtank/)) out.tool = 'harvest';
    else if (has(/flood|furik|mafuriko|jaa maji|build|jenga|buy|nunua|kiwanja|plot|house|nyumba/)) out.tool = 'flood';
    else if (has(/rain|mvua/)) out.tool = 'harvest';
    let m;
    if ((m = t.match(/(?:ekari|eka)\s*([\d.,]+)/) || t.match(/([\d.,]+)\s*(acre|ekari|eka)/))) out.set.land = num(m[1]) * 4046.86;
    else if ((m = t.match(/([\d.,]+)\s*(ha\b|hectare|hekta)/) || t.match(/hekta\w*\s*([\d.,]+)/))) out.set.land = num(m[1]) * 1e4;
    if ((m = t.match(/([\d.,]+)\s*(?:x|kwa|by|×)\s*([\d.,]+)\s*(?:m\b|mita|metre|meter)?/))) { const a = num(m[1]) * num(m[2]); if (a >= 4 && a < 1e6) out.set[out.tool === 'pond' ? 'area' : out.tool === 'harvest' ? 'roof' : 'land'] = a; }
    if ((m = t.match(/([\d.,]+)\s*(?:m2|m²|sqm|square met|mita za mraba)/) || t.match(/(?:m2|mita za mraba)\s*([\d.,]+)/))) out.set[out.tool === 'pond' ? 'area' : out.tool === 'harvest' ? 'roof' : 'land'] = num(m[1]);
    if ((m = t.match(/watu\s*([\d.,]+)/) || t.match(/([\d.,]+)\s*(?:people|persons|watu)/))) out.set.people = num(m[1]);
    if (out.tool === 'pond') for (const [k, re] of [['cattle', 'cattle|cows?|ng ?ombe'], ['goats', 'goats?|sheep|mbuzi|kondoo']]) if ((m = t.match(new RegExp('([\\d.,]+)\\s*(?:' + re + ')')) || t.match(new RegExp('(?:' + re + ')\\s*([\\d.,]+)')))) out.set[k] = num(m[1]);
    if ((m = t.match(/lita\s*([\d.,]+)/) || t.match(/([\d.,]+)\s*(?:l\b|lit|ltr)/))) out.set.tank = num(m[1]) / 1000;
    for (const k of Object.keys(out.set)) if (k !== 'crop' && k !== 'fish' && !(out.set[k] > 0)) delete out.set[k];
    return out;
  }

  const api = { climate, rainMap, futureMap, hotter, oftener, STORM_PER_C, DONE, scs, runoffDaily, store, harvest, stormSplit, poolFor, pondShape, pondNeed, waterPond, DRINK, season, farm, farmCalendar, dekDay, understand, pct, mean, clamp, CROPS, ROOF, SEEP, SEEP_PUDDLED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FCE = api;
})(typeof window !== 'undefined' ? window : globalThis);
