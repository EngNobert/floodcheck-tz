// FloodCheck TZ payments: request a Pro plan, check status, set company branding, issue and verify Pro reports.
// Public endpoint. The buyer proves ownership with a random token; only its hash is stored.
// The server is the only judge of which plots are paid for: the website asks here, never trusts the browser.
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseSms, matches, approve, hold, normPhone } from "./match.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const rand = (n: number, abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") => { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a).map((x) => abc[x % abc.length]).join(""); };
const isActive = (p: any) => p.status === "approved" && (!p.expires_at || Date.parse(p.expires_at) > Date.now());
const isPro = (p: any) => isActive(p) && /^pro/.test(String(p.plan));
function view(p: any) {
  const active = isActive(p);
  // plots paid for stay open even after the plan ends
  return { ref: p.ref, plan: p.plan, amount_tzs: p.amount_tzs, status: active ? "approved" : p.status === "approved" ? "expired" : p.status, checking: p.status === "pending" && !!p.hold_reason, reports_left: p.reports_left, expires_at: p.expires_at, plots: (p.unlocked_plots ?? []).length, unlocked_plots: p.status === "approved" ? p.unlocked_plots ?? [] : [],
    pro: isPro(p), brand_name: p.brand_name ?? "", brand_contact: p.brand_contact ?? "", brand_logo: p.brand_logo ?? "" };
}
const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 1000) / 1000)) : null; };
const txt = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
// Only the numbers a bank or buyer needs; nothing else from the browser is stored.
function cleanSummary(s: any) {
  return {
    level: ["low", "moderate", "high", "veryhigh"].includes(s?.level) ? s.level : "unknown",
    score: num(s?.score, 0, 100), depth_m: num(s?.depth_m, 0, 20), floods_every_years: num(s?.floods_every_years, 0, 1000),
    design_depth_m: num(s?.design_depth_m, 0, 20), water_hours: num(s?.water_hours, 0, 1000), height_above_stream_m: num(s?.height_above_stream_m, -50, 500),
    elevation_m: num(s?.elevation_m, -50, 6000), storm: txt(s?.storm, 120), building: txt(s?.building, 60),
    storms: (Array.isArray(s?.storms) ? s.storms : []).slice(0, 8).map((x: any) => ({ T: num(x?.T, 1, 1000), depth_m: num(x?.depth_m, 0, 20), hours: num(x?.hours, 0, 1000), rain_mm: num(x?.rain_mm, 0, 2000) })),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text(); if (raw.length > 160000) return json({ error: "Too large" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return json({ error: "Bad JSON" }, 400); }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const act = String(b.action ?? "");

  if (act === "request") {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
    const ipHash = await sha(ip + "|fcpay|" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!.slice(-16));
    const { count } = await db.from("floodcheck_payments").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 3600e3).toISOString());
    if ((count ?? 0) >= 6) return json({ error: "Too many requests. Wait an hour or contact us." }, 429);
    const { data: plan } = await db.from("floodcheck_plans").select("*").eq("code", String(b.plan)).eq("active", true).maybeSingle();
    if (!plan) return json({ error: "Unknown plan" }, 400);
    const name = String(b.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    const phone = normPhone(b.phone ?? "");
    if (name.length < 3 || !/[a-z]{2,}.*\s+.*[a-z]{2,}/i.test(name)) return json({ error: "Write your full name (two names) exactly as on your mobile money account." }, 400);
    if (!phone) return json({ error: "Phone number must be a Tanzanian mobile number, e.g. 0712 345 678." }, 400);
    const token = rand(32, "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789");
    const ref = "FC-" + rand(5);
    const { error } = await db.from("floodcheck_payments").insert({ ref, plan: plan.code, amount_tzs: plan.amount_tzs, payer_name: name, payer_phone: phone, token_hash: await sha(token), ip_hash: ipHash });
    if (error) return json({ error: "Could not save. Try again." }, 500);
    return json({ token, ref, amount_tzs: plan.amount_tzs, plan: plan.code });
  }

  if (act === "verify") {
    const id = String(b.id ?? "").toUpperCase().replace(/\s+/g, "");
    if (!/^FCR-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(id)) return json({ error: "Report ID looks like FCR-ABCD-1234" }, 400);
    const { data: c } = await db.from("floodcheck_certificates").select("id,created_at,place,lat,lon,brand_name,brand_contact,summary").eq("id", id).maybeSingle();
    if (!c) return json({ ok: false, error: "No report with this ID. It may be fake." }, 404);
    return json({ ok: true, ...c });
  }

  const token = String(b.token ?? "");
  if (token.length < 20) return json({ error: "No access token" }, 401);
  let { data: p } = await db.from("floodcheck_payments").select("*").eq("token_hash", await sha(token)).maybeSingle();
  if (!p) return json({ error: "Unknown token" }, 404);

  if (act === "status") {
    if (p.status === "pending" && !p.hold_reason) {
      // the payment SMS may have arrived before the buyer filled in the form
      const { data: sms } = await db.from("floodcheck_sms").select("id,body,trusted,result").is("matched_payment", null).like("result", "no matching request yet%").gte("created_at", new Date(Date.now() - 6 * 3600e3).toISOString()).order("created_at");
      const hit = (sms ?? []).find((s: any) => matches(p, parseSms(s.body)));
      if (hit) {
        if (hit.trusted) await approve(db, p, hit.id, "sms");
        else await hold(db, p, hit.id, String(hit.result).replace(/^.*not verified: /, "").replace(/\)$/, "") || "could not verify the SMS");
        ({ data: p } = await db.from("floodcheck_payments").select("*").eq("id", p.id).maybeSingle());
      }
    }
    return json(view(p));
  }

  if (act === "unlock") {
    const plot = String(b.plot ?? "").slice(0, 40);
    if (!/^-?\d+\.\d{3},-?\d+\.\d{3}$/.test(plot)) return json({ error: "Bad plot key" }, 400);
    const v = view(p);
    const plots: string[] = p.unlocked_plots ?? [];
    if (p.status === "approved" && plots.includes(plot)) return json({ ok: true, ...v });
    if (v.status !== "approved") return json({ ok: false, ...v, error: v.status === "pending" ? "Payment not confirmed yet" : "Plan not active" }, 402);
    if (p.reports_left !== null && p.reports_left <= 0) return json({ ok: false, ...v, error: "No reports left on this plan" }, 402);
    const upd: any = { unlocked_plots: [...plots, plot] };
    if (p.reports_left !== null) upd.reports_left = p.reports_left - 1;
    let q = db.from("floodcheck_payments").update(upd).eq("id", p.id);
    q = p.reports_left === null ? q.is("reports_left", null) : q.eq("reports_left", p.reports_left);
    const { data: done } = await q.select("*").maybeSingle();
    if (!done) return json({ error: "Try again" }, 409);
    return json({ ok: true, ...view(done) });
  }
  if (act === "brand") {
    if (!isPro(p)) return json({ error: "Branding is part of FloodCheck Pro" }, 402);
    const logo = String(b.logo ?? "");
    if (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 150000)) return json({ error: "Logo must be a small PNG or JPG" }, 400);
    const { data: done } = await db.from("floodcheck_payments").update({ brand_name: txt(b.name, 80) || null, brand_contact: txt(b.contact, 120) || null, brand_logo: logo || null }).eq("id", p.id).select("*").maybeSingle();
    return json(view(done ?? p));
  }

  if (act === "certify") {
    if (!isPro(p)) return json({ error: "Verified reports are part of FloodCheck Pro" }, 402);
    const { count } = await db.from("floodcheck_certificates").select("id", { count: "exact", head: true }).eq("payment_id", p.id).gte("created_at", new Date(Date.now() - 86400e3).toISOString());
    if ((count ?? 0) >= 200) return json({ error: "Daily limit of 200 verified reports reached" }, 429);
    const lat = num(b.lat, -90, 90), lon = num(b.lon, -180, 180);
    if (lat === null || lon === null) return json({ error: "Bad location" }, 400);
    for (let i = 0; i < 4; i++) {
      const id = "FCR-" + rand(4) + "-" + rand(4);
      const { error } = await db.from("floodcheck_certificates").insert({ id, payment_id: p.id, plot: txt(b.plot, 40), place: txt(b.place, 120), lat, lon, brand_name: p.brand_name, brand_contact: p.brand_contact, summary: cleanSummary(b.summary) });
      if (!error) return json({ ok: true, id });
    }
    return json({ error: "Could not save. Try again." }, 500);
  }
  return json({ error: "Unknown action" }, 400);
});
