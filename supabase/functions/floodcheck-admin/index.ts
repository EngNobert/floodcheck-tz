// FloodCheck TZ admin: AI keys, NASA Earthdata token, payments, paired SMS phones and flood reports. Signed-in, email-confirmed users listed in floodcheck_admins only.
// Keys are write-only: only a masked form is ever returned.
import { createClient } from "npm:@supabase/supabase-js@2";

// only the FloodCheck site (and a local test copy) may call the admin API from a browser
const ORIGINS = ["https://engnobert.github.io", "http://localhost:8765"];
let CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
async function sha(s: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
const rand = (n: number, abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") => { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a).map((x) => abc[x % abc.length]).join(""); };

const DEFAULT_URL: Record<string, string> = { openrouter: "https://openrouter.ai/api/v1", anthropic: "https://api.anthropic.com", openai: "https://api.openai.com/v1", nasa: "https://gpm1.gesdisc.eosdis.nasa.gov" };
const mask = (k: string) => (k.length > 12 ? k.slice(0, 6) + "…" + k.slice(-4) : "••••");
const COLS = "id,label,provider,base_url,model,api_key,priority,enabled,cooldown_until,last_tested_at,last_ok_at,last_error,updated_at";

async function callProvider(p: any, system: string, messages: { role: string; content: string }[], maxTokens = 60) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 30000);
  try {
    if (p.provider === "nasa") {
      // one half-hour of IMERG over Dar es Salaam, 15 April 2018 (Final run)
      const url = "https://gpm1.gesdisc.eosdis.nasa.gov/opendap/hyrax/GPM_L3/GPM_3IMERGHH.07/2018/105/3B-HHR.MS.MRG.3IMERG.20180415-S120000-E122959.0720.V07B.HDF5.ascii?precipitation[0:0][2192:2192][831:831]";
      const r = await fetch(url, { signal: ctl.signal, headers: { Authorization: `Bearer ${p.api_key}` } });
      const txt = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${r.status === 401 || r.status === 403 ? "NASA refused the token. Make a new token at urs.earthdata.nasa.gov and authorise “NASA GESDISC DATA ARCHIVE” under Applications." : txt.slice(0, 120)}`);
      if (!/precipitation/.test(txt)) throw new Error("NASA answered, but not with rain data: " + txt.slice(0, 120));
      return { text: "NASA GPM IMERG OK", model: p.model };
    }
    if (p.provider === "anthropic") {
      const r = await fetch(p.base_url.replace(/\/$/, "") + "/v1/messages", { method: "POST", signal: ctl.signal, headers: { "x-api-key": p.api_key, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model: p.model, max_tokens: maxTokens, system, messages }) });
      const j = await r.json(); if (!r.ok) throw new Error(`HTTP ${r.status}: ${j?.error?.message ?? "error"}`);
      return { text: (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n"), model: j.model };
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${p.api_key}`, "Content-Type": "application/json" };
    if (p.provider === "openrouter") { headers["HTTP-Referer"] = "https://floodcheck.app"; headers["X-Title"] = "FloodCheck TZ"; }
    const r = await fetch(p.base_url.replace(/\/$/, "") + "/chat/completions", { method: "POST", signal: ctl.signal, headers, body: JSON.stringify({ model: p.model, max_tokens: maxTokens, messages: [{ role: "system", content: system }, ...messages] }) });
    const j = await r.json(); if (!r.ok) throw new Error(`HTTP ${r.status}: ${j?.error?.message ?? "error"}`);
    const txt = j?.choices?.[0]?.message?.content; if (!txt) throw new Error("Empty answer from provider");
    return { text: txt as string, model: j?.model };
  } finally { clearTimeout(t); }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin") ?? "";
  CORS = { ...CORS, "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Vary": "Origin" };
  if (origin && !ORIGINS.includes(origin)) return new Response(JSON.stringify({ error: "Not allowed" }), { status: 403, headers: { "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: u, error: ue } = await db.auth.getUser(token);
  if (ue || !u?.user) return json({ error: "Not signed in" }, 401);
  if (!u.user.email_confirmed_at) return json({ error: "Confirm your email first" }, 403);
  const { data: adm } = await db.from("floodcheck_admins").select("user_id").eq("user_id", u.user.id).maybeSingle();
  if (!adm) return json({ error: "This account is not a FloodCheck admin", user_id: u.user.id }, 403);

  const raw = await req.text(); if (raw.length > 12000) return json({ error: "Too large" }, 413);
  let b: any; try { b = JSON.parse(raw || "{}"); } catch { return json({ error: "Bad JSON" }, 400); }
  const act = String(b.action ?? "list");

  const list = async (extra: Record<string, unknown> = {}) => {
    const since = new Date(Date.now() - 86400e3).toISOString();
    const [{ data }, { data: log }, { data: pays }, { data: sms }, { data: devs }, { data: reps }, { data: accs }] = await Promise.all([
      db.from("floodcheck_ai_providers").select(COLS).order("priority"),
      db.from("floodcheck_ai_log").select("ok").gte("created_at", since).limit(5000),
      db.from("floodcheck_payments").select("id,created_at,ref,plan,amount_tzs,payer_name,payer_phone,status,approved_at,approved_by,reports_left,expires_at,hold_reason").order("created_at", { ascending: false }).limit(60),
      db.from("floodcheck_sms").select("id,created_at,sender,amount_tzs,balance_tzs,trusted,payer_name,payer_phone,txn_id,result").order("created_at", { ascending: false }).limit(30),
      db.from("floodcheck_devices").select("id,created_at,label,revoked,last_seen_at").order("created_at", { ascending: false }),
      db.from("floodcheck_reports").select("id,created_at,lat,lon,depth_level,year,note,photo_path,hidden").order("created_at", { ascending: false }).limit(40),
      db.from("floodcheck_accounts").select("id,created_at,phone,email,name,free,last_seen_at").order("last_seen_at", { ascending: false }).limit(100),
    ]);
    // tidy up: photos older than a day that no report points to (a send that failed half-way)
    try {
      const { data: objs } = await db.storage.from("floodcheck-photos").list("reports", { limit: 200, sortBy: { column: "created_at", order: "asc" } });
      const old = (objs ?? []).filter((o: any) => o.created_at && Date.now() - new Date(o.created_at).getTime() > 86400e3).map((o: any) => "reports/" + o.name);
      if (old.length) { const { data: used } = await db.from("floodcheck_reports").select("photo_path").in("photo_path", old); const keep = new Set((used ?? []).map((u: any) => u.photo_path)); const gone = old.filter((x: string) => !keep.has(x)); if (gone.length) await db.storage.from("floodcheck-photos").remove(gone); }
    } catch (_) { /* tidy-up is best effort */ }
    const paths = (reps ?? []).map((r: any) => r.photo_path).filter(Boolean);
    const urls: Record<string, string> = {};
    if (paths.length) { const { data: su } = await db.storage.from("floodcheck-photos").createSignedUrls(paths, 3600); for (const x of su ?? []) if (x.signedUrl && x.path) urls[x.path] = x.signedUrl; }
    const reports = (reps ?? []).map((r: any) => ({ ...r, photo_url: r.photo_path ? urls[r.photo_path] ?? null : null }));
    const usage = { day_total: log?.length ?? 0, day_ok: log?.filter((l: any) => l.ok).length ?? 0 };
    const { data: stats } = await db.rpc("floodcheck_stats");
    return json({ me: u.user.email, usage, stats: stats ?? null, providers: (data ?? []).map((p: any) => ({ ...p, api_key: mask(p.api_key) })), payments: pays ?? [], sms: sms ?? [], devices: devs ?? [], accounts: accs ?? [], reports, ...extra });
  };

  const clean = (x: any, partial: boolean) => {
    const o: Record<string, unknown> = {};
    if (x.label !== undefined) o.label = String(x.label).trim().slice(0, 60);
    if (x.provider !== undefined) { if (!["openrouter", "anthropic", "openai", "nasa"].includes(x.provider)) throw new Error("Unknown provider"); o.provider = x.provider; }
    if (x.base_url !== undefined && x.base_url !== "") { const url = String(x.base_url).trim(); if (!/^https:\/\/[a-z0-9.-]+(\/[\w\-./]*)?$/i.test(url)) throw new Error("Base URL must be https"); o.base_url = url; }
    else if (!partial) o.base_url = DEFAULT_URL[String(x.provider)];
    if (x.model !== undefined) o.model = String(x.model).trim().slice(0, 120);
    if (x.api_key !== undefined && x.api_key !== "") { const k = String(x.api_key).trim(); if (k.length < 10 || k.length > 4000 || /\s/.test(k)) throw new Error("That does not look like an API key or token"); o.api_key = k; o.cooldown_until = null; o.last_error = null; }
    if (x.priority !== undefined) o.priority = Math.max(0, Math.min(999, parseInt(x.priority) || 0));
    if (x.enabled !== undefined) o.enabled = !!x.enabled;
    o.updated_at = new Date().toISOString();
    return o;
  };

  try {
    if (act === "list") return await list();
    if (act === "add") { const o = clean(b.provider ?? {}, false); if (!o.label || !o.model || !o.api_key || !o.provider) throw new Error("Label, provider, model and key are needed"); const { error } = await db.from("floodcheck_ai_providers").insert(o); if (error) throw error; return await list(); }
    if (act === "update") { const o = clean(b.provider ?? {}, true); const { error } = await db.from("floodcheck_ai_providers").update(o).eq("id", String(b.id)); if (error) throw error; return await list(); }
    if (act === "delete") { const { error } = await db.from("floodcheck_ai_providers").delete().eq("id", String(b.id)); if (error) throw error; return await list(); }
    if (act === "test") {
      const { data: p } = await db.from("floodcheck_ai_providers").select(COLS).eq("id", String(b.id)).maybeSingle(); if (!p) throw new Error("Not found");
      const t0 = Date.now();
      try { const r = await callProvider(p, "Reply with exactly: FloodCheck OK", [{ role: "user", content: "Test" }]); await db.from("floodcheck_ai_providers").update({ last_tested_at: new Date().toISOString(), last_ok_at: new Date().toISOString(), last_error: null, cooldown_until: null }).eq("id", p.id); return json({ ok: true, ms: Date.now() - t0, reply: String(r.text).slice(0, 200), model: r.model ?? p.model }); }
      catch (e) { const msg = String((e as Error).message).slice(0, 300); await db.from("floodcheck_ai_providers").update({ last_tested_at: new Date().toISOString(), last_error: msg }).eq("id", p.id); return json({ ok: false, ms: Date.now() - t0, error: msg }); }
    }
    // payments
    if (act === "pay_approve") {
      const { data: p } = await db.from("floodcheck_payments").select("*").eq("id", String(b.id)).maybeSingle(); if (!p) throw new Error("Not found");
      const { data: plan } = await db.from("floodcheck_plans").select("*").eq("code", p.plan).maybeSingle();
      const { data: held } = await db.from("floodcheck_sms").select("id").eq("matched_payment", p.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      await db.from("floodcheck_payments").update({ status: "approved", approved_at: new Date().toISOString(), approved_by: u.user.email, hold_reason: null, sms_id: held?.id ?? p.sms_id ?? null, reports_left: plan?.reports ?? null, expires_at: new Date(Date.now() + (plan?.days ?? 30) * 86400e3).toISOString() }).eq("id", p.id);
      // the owner saw the money in the account: that SMS's balance becomes the new trusted starting point
      if (held) await db.from("floodcheck_sms").update({ trusted: true, result: "approved by hand " + p.ref }).eq("id", held.id);
      return await list();
    }
    if (act === "sms_trust") { await db.from("floodcheck_sms").update({ trusted: true }).eq("id", Number(b.id)).not("balance_tzs", "is", null); return await list(); }
    if (act === "pay_reject") { await db.from("floodcheck_payments").update({ status: "rejected", approved_by: u.user.email }).eq("id", String(b.id)); return await list(); }
    // people: free access, and a new password for someone who forgot theirs (they call from their own number)
    if (act === "account_free") { await db.from("floodcheck_accounts").update({ free: b.free === true }).eq("id", String(b.id)); return await list(); }
    if (act === "account_password") {
      const pass = rand(8), salt = rand(24), { data: a } = await db.from("floodcheck_accounts").select("id,phone").eq("id", String(b.id)).maybeSingle(); if (!a?.phone) throw new Error("Only for phone accounts");
      const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]), d = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256); // same as floodcheck-pay
      await db.from("floodcheck_accounts").update({ pass_salt: salt, pass_hash: Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, "0")).join(""), fails: 0, locked_until: null }).eq("id", a.id);
      await db.from("floodcheck_sessions").delete().eq("account_id", a.id);
      return await list({ new_password: { phone: a.phone, pass } });
    }
    // phones that forward SMS
    if (act === "device_pair") {
      const key = `FC-${rand(4)}-${rand(4)}-${rand(4)}-${rand(4)}`;
      const { error } = await db.from("floodcheck_devices").insert({ label: String(b.label ?? "My phone").slice(0, 40), key_hash: await sha(key) });
      if (error) throw error;
      return await list({ new_device_key: key });
    }
    // flood reports from the public: hide, show again, or delete (with the photo)
    if (act === "report_hide") { await db.from("floodcheck_reports").update({ hidden: !!b.hidden }).eq("id", String(b.id)); return await list(); }
    if (act === "report_delete") {
      const { data: r } = await db.from("floodcheck_reports").select("photo_path").eq("id", String(b.id)).maybeSingle();
      if (r?.photo_path) await db.storage.from("floodcheck-photos").remove([r.photo_path]);
      await db.from("floodcheck_reports").delete().eq("id", String(b.id)); return await list();
    }
    if (act === "device_revoke") { // also closes an admin page that is still open on a lost phone; the owner's other logins open again by themselves
      await db.from("floodcheck_devices").update({ revoked: true }).eq("id", String(b.id));
      const { error: oe } = await db.auth.admin.signOut(token, "others"); if (oe) console.error("signOut", String(oe.message).slice(0, 200));
      return await list();
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) { return json({ error: String((e as any)?.message ?? e) }, 400); }
});
