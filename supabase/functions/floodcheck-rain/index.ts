// FloodCheck TZ: NASA GPM IMERG half-hourly rain for one point and time window.
// The NASA Earthdata token is stored by the admin (provider "nasa") and never leaves the server.
// Final run (best, ~3.5 months late) for older storms, Late run (~14 h late) for recent ones.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const pad = (n: number, w: number) => String(n).padStart(w, "0");

function fileUrl(t: Date, run: "final" | "late", ver: string, base: string) {
  const y = t.getUTCFullYear(), m = t.getUTCMonth() + 1, d = t.getUTCDate();
  const doy = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
  const hh = t.getUTCHours(), mm = t.getUTCMinutes(), mod = hh * 60 + mm;
  const s = `${pad(hh, 2)}${pad(mm, 2)}00`, eMin = mm + 29, e = `${pad(hh, 2)}${pad(eMin, 2)}59`;
  const coll = run === "final" ? "GPM_3IMERGHH.07" : "GPM_3IMERGHHL.07";
  const pre = run === "final" ? "3B-HHR" : "3B-HHR-L";
  return `${base}/GPM_L3/${coll}/${y}/${pad(doy, 3)}/${pre}.MS.MRG.3IMERG.${y}${pad(m, 2)}${pad(d, 2)}-S${s}-E${e}.${pad(mod, 4)}.${ver}.HDF5`;
}

async function one(t: Date, run: "final" | "late", li: number, la: number, token: string) {
  // GES DISC OPeNDAP; precipitation[time][lon][lat] in mm/h
  for (const base of ["https://gpm1.gesdisc.eosdis.nasa.gov/opendap/hyrax", "https://gpm1.gesdisc.eosdis.nasa.gov/opendap"]) {
    for (const ver of ["V07B", "V07A"]) {
      const url = `${fileUrl(t, run, ver, base)}.ascii?precipitation[0:0][${li}:${li}][${la}:${la}]`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, redirect: "follow" });
      if (r.status === 401 || r.status === 403) throw new Error(`NASA login refused (${r.status}). Check the Earthdata token and that GES DISC is authorised in your Earthdata profile.`);
      if (!r.ok) { await r.body?.cancel(); continue; }
      const txt = await r.text();
      const nums = [...txt.matchAll(/,\s*(-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)\s*$/gm)].map((x) => +x[1]);
      if (!nums.length) continue;
      const v = nums[nums.length - 1];
      return v < 0 ? 0 : v; // -9999.9 = no data
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let b: any; try { b = JSON.parse((await req.text()).slice(0, 2000)); } catch { return json({ error: "Bad JSON" }, 400); }
  const lat = +b.lat, lon = +b.lon, hours = Math.min(72, Math.max(1, Math.round(+b.hours || 48)));
  const start = new Date(String(b.start));
  if (!(lat > -12.5 && lat < 0 && lon > 29 && lon < 41.5)) return json({ error: "Tanzania only" }, 400);
  if (isNaN(start.getTime()) || start.getTime() < Date.UTC(2000, 5, 1) || start.getTime() > Date.now()) return json({ error: "Bad start time" }, 400);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const t0 = new Date(Math.floor(start.getTime() / 1800e3) * 1800e3);
  const key = `${lat.toFixed(2)},${lon.toFixed(2)},${t0.toISOString()},${hours}`;
  const { data: hit } = await db.from("floodcheck_rain_cache").select("data").eq("key", key).maybeSingle();
  if (hit) return json(hit.data);

  const { data: p } = await db.from("floodcheck_ai_providers").select("id,api_key").eq("provider", "nasa").eq("enabled", true).order("priority").limit(1).maybeSingle();
  if (!p) return json({ error: "NASA rain not set up" }, 503);

  const li = Math.min(3599, Math.max(0, Math.floor((lon + 180) / 0.1))), la = Math.min(1799, Math.max(0, Math.floor((lat + 90) / 0.1)));
  const run: "final" | "late" = Date.now() - t0.getTime() > 120 * 864e5 ? "final" : "late";
  const steps = hours * 2, out: (number | null)[] = new Array(steps).fill(null);
  try {
    // 8 requests at a time, politely
    for (let k = 0; k < steps; k += 8) {
      await Promise.all(Array.from({ length: Math.min(8, steps - k) }, (_, j) => one(new Date(t0.getTime() + (k + j) * 1800e3), run, li, la, p.api_key).then((v) => { out[k + j] = v; })));
    }
  } catch (e) {
    await db.from("floodcheck_ai_providers").update({ last_error: String((e as Error).message).slice(0, 300) }).eq("id", p.id);
    return json({ error: String((e as Error).message) }, 502);
  }
  const got = out.filter((v) => v != null).length;
  if (got < steps * 0.8) return json({ error: `NASA files missing (${got} of ${steps} half-hours)` }, 502);
  const halfHourMm = out.map((v) => (v ?? 0) / 2); // mm/h over 30 min
  const res = { source: run === "final" ? "NASA GPM IMERG Final V07" : "NASA GPM IMERG Late V07", start: t0.toISOString(), halfHourMm, total: halfHourMm.reduce((a, b) => a + b, 0) };
  await Promise.all([db.from("floodcheck_rain_cache").upsert({ key, data: res }), db.from("floodcheck_ai_providers").update({ last_ok_at: new Date().toISOString(), last_error: null }).eq("id", p.id)]);
  return json(res);
});
