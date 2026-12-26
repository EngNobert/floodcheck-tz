// FloodCheck TZ: the owner's paired Android phone forwards mobile-money SMS here.
// Auth: x-device-key (pairing key from the admin page; only its SHA-256 is stored).
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseSms, matches, approve, trustedSender, serviceKey, checkBalance, hold } from "./match.ts";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-device-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
async function sha(s: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join(""); }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const key = (req.headers.get("x-device-key") ?? "").trim().toUpperCase();
  if (key.length < 16) return json({ error: "No device key" }, 401);
  const { data: dev } = await db.from("floodcheck_devices").select("id,revoked").eq("key_hash", await sha(key)).maybeSingle();
  if (!dev || dev.revoked) return json({ error: "Phone not paired or revoked" }, 403);
  await db.from("floodcheck_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", dev.id);

  const raw = await req.text(); if (raw.length > 6000) return json({ error: "Too large" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return json({ error: "Bad JSON" }, 400); }
  if (b.ping) return json({ ok: true, result: "Paired and connected" });
  const from = String(b.from ?? "").slice(0, 40), body = String(b.body ?? "").slice(0, 2000);
  if (!body) return json({ error: "Empty SMS" }, 400);

  const p = parseSms(body);
  const service = serviceKey(from);
  const row: any = { device_id: dev.id, sender: from, service, body, amount_tzs: p.amount, balance_tzs: p.balance, payer_name: p.name, payer_phone: p.phone, txn_id: p.txn };
  if (!trustedSender(from)) row.result = "ignored: sender is a phone number, not a money service";
  else if (!p.received || !p.amount) row.result = "ignored: not a money-received message";
  // a fake SMS can copy the sender name "M-PESA", but it cannot know the owner's real balance
  const chk = row.result ? { trusted: false, why: "" } : await checkBalance(db, dev.id, service, p);
  row.trusted = chk.trusted;
  const { data: ins, error } = await db.from("floodcheck_sms").insert(row).select("id").maybeSingle();
  if (error) {
    if (String(error.message).includes("duplicate")) return json({ ok: true, result: "already used (same transaction id)" });
    return json({ error: error.message }, 500);
  }
  if (row.result) return json({ ok: true, result: row.result });

  const since = new Date(Date.now() - 48 * 3600e3).toISOString();
  const { data: pend } = await db.from("floodcheck_payments").select("id,ref,plan,amount_tzs,payer_name,payer_phone").eq("status", "pending").gte("created_at", since).order("amount_tzs", { ascending: false }).order("created_at"); // the dearest plan this payment covers comes first
  const hit = (pend ?? []).find((x: any) => matches(x, p));
  if (!hit) { await db.from("floodcheck_sms").update({ result: "no matching request yet" + (chk.trusted ? "" : " (not verified: " + chk.why + ")") }).eq("id", ins!.id); return json({ ok: true, result: "No matching request yet (kept for 6 h)", parsed: p }); }
  if (!chk.trusted) { await hold(db, hit, ins!.id, chk.why); return json({ ok: true, result: `Held for your approval: ${hit.ref} – ${hit.payer_name}. ${chk.why}`, parsed: p }); }
  const ok = await approve(db, hit, ins!.id, "sms");
  return json({ ok: true, result: ok ? `Approved ${hit.ref} – ${hit.payer_name}` : "Already approved", parsed: p });
});
