// FloodCheck TZ owner login: a code goes to the owner's email, and nowhere else. The website and the FloodCheck phone app both use it.
// A login lasts 30 days, then a new code is needed. The app's SMS key keeps working until the phone is revoked, so payments never stop.
import nodemailer from "npm:nodemailer@6.9.16";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
async function sha(s: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
const rand = (n: number, abc: string) => { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a).map((x) => abc[x % abc.length]).join(""); };
const ago = (min: number) => new Date(Date.now() - min * 60e3).toISOString(), ahead = (min: number) => new Date(Date.now() + min * 60e3).toISOString();
const DAYS30 = 30 * 24 * 60, TRIES = 5;
const mask = (e: string) => e.replace(/^(.{2}).*(.{2}@)/, "$1•••$2");

async function mail(db: any, to: string, subject: string, text: string, big = "") {
  const { data } = await db.rpc("kana_mail_creds"), c = Array.isArray(data) ? data[0] : data; // the company Gmail kept in the vault
  if (!c?.gmail_user || !c?.gmail_pass) throw new Error("email sender not set");
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: c.gmail_user, pass: String(c.gmail_pass).replace(/\s+/g, "") } });
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:16px;color:#161616;max-width:480px"><p style="color:#0B3C7A;font-weight:600">FloodCheck</p>${big ? `<p style="font-size:34px;letter-spacing:4px;font-weight:600;color:#0B3C7A;margin:16px 0">${big}</p>` : ""}<p>${text}</p></div>`;
  await t.sendMail({ from: `"FloodCheck" <${c.gmail_user}>`, to, subject, html, text: (big ? big + "\n\n" : "") + text });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text(); if (raw.length > 2000) return json({ error: "Too large" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return json({ error: "Bad JSON" }, 400); }
  const url = Deno.env.get("SUPABASE_URL")!, secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, db = createClient(url, secret, { auth: { persistSession: false } });
  const act = String(b?.action ?? "");

  // the owner is the first FloodCheck admin with a confirmed email
  const owner = async (id?: string) => {
    const { data } = await db.from("floodcheck_admins").select("user_id").order("created_at");
    for (const a of data ?? []) { if (id && a.user_id !== id) continue; const { data: u } = await db.auth.admin.getUserById(a.user_id); if (u?.user?.email && u.user.email_confirmed_at) return u.user; }
    return null;
  };
  // sessions for the admin page and for the FloodCheck account of this owner
  const enter = async (u: any, until: string) => {
    const { data: l, error } = await db.auth.admin.generateLink({ type: "magiclink", email: u.email }); // makes a token, sends nothing
    if (error || !l?.properties?.hashed_token) throw new Error("no token");
    const auth = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: s } = await auth.auth.verifyOtp({ token_hash: l.properties.hashed_token, type: "magiclink" });
    if (s?.user?.id !== u.id || !s.session) throw new Error("no session");
    const { data: acc } = await db.from("floodcheck_accounts").select("id").eq("user_id", u.id).maybeSingle(); let session = "";
    if (acc) {
      session = rand(40, "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789");
      await db.from("floodcheck_sessions").delete().eq("account_id", acc.id).lt("expires_at", new Date().toISOString());
      await db.from("floodcheck_sessions").insert({ token_hash: await sha(session), account_id: acc.id, expires_at: until });
    }
    return { access_token: s.session.access_token, refresh_token: s.session.refresh_token, session, until };
  };

  try {
    if (act === "code") {
      const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown", ipHash = await sha(ip + "|fcapp|" + secret.slice(-16));
      const { data: day } = await db.from("floodcheck_codes").select("created_at,ip_hash").gte("created_at", ago(24 * 60)), rows: any[] = day ?? [];
      if (rows.some((r) => r.created_at > ago(1))) return json({ error: "A code was just sent. Check your email, also Spam. You can ask again in 1 minute." }, 429);
      if (rows.length >= 30 || rows.filter((r) => r.ip_hash === ipHash && r.created_at > ago(60)).length >= 5) return json({ error: "Too many codes. Try again in an hour." }, 429);
      const u = await owner(); if (!u) return json({ error: "No owner email is set" }, 503);
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, "0");
      const { data: made } = await db.from("floodcheck_codes").insert({ user_id: u.id, code_hash: await sha(code + "|" + secret), tries: 0, expires_at: ahead(15), ip_hash: ipHash }).select("id").maybeSingle();
      if (!made) return json({ error: "Could not save. Try again." }, 500);
      await db.from("floodcheck_codes").delete().lt("created_at", ago(2 * 24 * 60));
      const nice = code.slice(0, 4) + " " + code.slice(4);
      try { await mail(db, u.email!, "FloodCheck code: " + nice, "Type this code in FloodCheck. It works for 15 minutes. Never give it to anyone. If you did not ask for it, ignore this email.", nice); }
      catch (e) { console.error("mail", String((e as Error).message).slice(0, 200)); await db.from("floodcheck_codes").delete().eq("id", made.id); return json({ error: "The email could not be sent. Try again, or use your password." }, 502); }
      return json({ ok: true, sent_to: mask(u.email!) });
    }

    if (act === "check") {
      const code = String(b.code ?? "").replace(/\D/g, ""); if (code.length !== 8) return json({ error: "The code has 8 numbers." }, 400);
      const { data: open } = await db.from("floodcheck_codes").select("id,user_id,code_hash,tries").gte("expires_at", new Date().toISOString()).lt("tries", TRIES);
      if (!open?.length) return json({ error: "This code has ended. Ask for a new one." }, 400);
      const h = await sha(code + "|" + secret); let hit: any = null;
      for (const r of open) { // the try is counted first, so guesses sent together cannot pass the limit
        const { data: got } = await db.from("floodcheck_codes").update({ tries: r.tries + 1 }).eq("id", r.id).eq("tries", r.tries).select("id").maybeSingle();
        if (got && r.code_hash === h) hit = r;
      }
      if (!hit) return json({ error: "Wrong code. Check the newest email." }, 400);
      const u = await owner(hit.user_id); if (!u) return json({ error: "This email is not an admin any more" }, 403);
      const { data: used } = await db.from("floodcheck_codes").delete().eq("user_id", u.id).eq("id", hit.id).select("id"); // one code, one login
      if (!used?.length) return json({ error: "This code has ended. Ask for a new one." }, 400);
      const key = rand(48, "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"), until = ahead(DAYS30), label = String(b.label ?? "Website").replace(/[<>]/g, "").slice(0, 40) || "Website";
      const row = { login_hash: await sha(key), login_until: until, label, last_seen_at: new Date().toISOString() };
      // the same phone after 30 days: keep its row, so its SMS key stays the same
      const { data: again } = b.old ? await db.from("floodcheck_devices").update(row).eq("login_hash", await sha(String(b.old))).eq("user_id", u.id).eq("revoked", false).select("id").maybeSingle() : { data: null };
      if (!again) { const { error } = await db.from("floodcheck_devices").insert({ ...row, user_id: u.id, revoked: false }); if (error) return json({ error: "Could not save. Try again." }, 500); }
      const res = await enter(u, until);
      await mail(db, u.email!, "New FloodCheck login", `Someone logged in with your code on: ${label.replace(/&/g, "&amp;")}. If this was not you, open the FloodCheck admin page and press Revoke next to it.`).catch(() => {});
      return json({ key, ...res });
    }

    // everything below needs a login key
    const k = String(b.key ?? ""), { data: d } = k.length === 48 ? await db.from("floodcheck_devices").select("id,user_id,login_until,revoked").eq("login_hash", await sha(k)).maybeSingle() : { data: null };
    if (!d || d.revoked || !d.login_until || Date.parse(d.login_until) <= Date.now()) return json({ error: "Log in again" }, 401);
    if (act === "logout") { await db.from("floodcheck_devices").update({ login_until: new Date().toISOString() }).eq("id", d.id); return json({ ok: true }); }
    const u = await owner(d.user_id); if (!u) return json({ error: "Log in again" }, 401);
    if (act === "open") { await db.from("floodcheck_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", d.id); return json(await enter(u, d.login_until)); }
    if (act === "pair") { // this phone may now send payment SMS
      const p = () => rand(4, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"), sms = `FC-${p()}-${p()}-${p()}-${p()}`;
      const { error } = await db.from("floodcheck_devices").update({ key_hash: await sha(sms) }).eq("id", d.id);
      return error ? json({ error: "Could not save. Try again." }, 500) : json({ sms_key: sms });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) { console.error(String((e as Error)?.message ?? e).slice(0, 200)); return json({ error: "Something went wrong. Try again." }, 500); }
});
