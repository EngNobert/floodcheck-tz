// FloodCheck TZ payments for buyers: request a plan, check status, unlock a plot report.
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
function view(p: any) {
  const active = p.status === "approved" && (!p.expires_at || Date.parse(p.expires_at) > Date.now());
  // plots paid for stay open even after the plan ends
  return { ref: p.ref, plan: p.plan, amount_tzs: p.amount_tzs, status: active ? "approved" : p.status === "approved" ? "expired" : p.status, checking: p.status === "pending" && !!p.hold_reason, reports_left: p.reports_left, expires_at: p.expires_at, plots: (p.unlocked_plots ?? []).length, unlocked_plots: p.status === "approved" ? p.unlocked_plots ?? [] : [] };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text(); if (raw.length > 4000) return json({ error: "Too large" }, 413);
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
  return json({ error: "Unknown action" }, 400);
});
