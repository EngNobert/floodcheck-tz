// FloodCheck TZ accounts and payments: sign up, log in, request a plan, open a plot, keep past work, company branding, report IDs.
// Public endpoint. A person proves who they are with a phone number and password, then a random session token; only hashes are stored.
// The server is the only judge of what is paid for: the website asks here, never trusts the browser.
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseSms, matches, approve, hold, normPhone } from "./match.ts";
import { sha, near, accountOf, paid, opens } from "./access.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", TOKEN_ABC = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const rand = (n: number, abc = ABC) => { const a = crypto.getRandomValues(new Uint8Array(n)); return Array.from(a).map((x) => abc[x % abc.length]).join(""); };
const num = (v: unknown, lo: number, hi: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 1000) / 1000)) : null; };
const txt = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const hours = (h: number) => new Date(Date.now() - h * 3600e3).toISOString();
const PLOT = /^-?\d+\.\d{3},-?\d+\.\d{3}$/;

/* ---------- passwords ---------- */
async function passHash(pass: string, salt: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]);
  const d = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 200000 }, k, 256);
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
const same = (a: string, b: string) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0); return d === 0; };
const goodPass = (p: unknown) => typeof p === "string" && p.length >= 6 && p.length <= 100;
async function setPass(db: any, id: string, pass: string) {
  const salt = rand(24, TOKEN_ABC);
  await db.from("floodcheck_accounts").update({ pass_salt: salt, pass_hash: await passHash(pass, salt), fails: 0, locked_until: null }).eq("id", id);
  await db.from("floodcheck_sessions").delete().eq("account_id", id);
}
async function newSession(db: any, id: string) {
  const session = rand(40, TOKEN_ABC);
  await db.from("floodcheck_sessions").delete().eq("account_id", id).lt("expires_at", new Date().toISOString());
  await db.from("floodcheck_sessions").insert({ token_hash: await sha(session), account_id: id, expires_at: new Date(Date.now() + 180 * 86400e3).toISOString() });
  return session;
}
// Counts the try before looking at the answer, so many guesses sent at once cannot slip past the limit. 8 wrong tries lock the account for 15 minutes.
async function takeTry(db: any, a: any) {
  if (a.locked_until && Date.parse(a.locked_until) > Date.now()) return false;
  const n = a.locked_until ? 1 : a.fails + 1;
  const { data } = await db.from("floodcheck_accounts").update({ fails: n, locked_until: n >= 8 ? new Date(Date.now() + 15 * 60e3).toISOString() : null }).eq("id", a.id).eq("fails", a.fails).select("id").maybeSingle();
  return !!data;
}
const goodMail = (v: unknown) => { const m = String(v ?? "").trim().toLowerCase(); return m.length <= 120 && /^[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[a-z]{2,}$/.test(m) ? m : ""; };
// a customer, by phone number or by the email they gave
async function find(db: any, id: unknown) {
  const s = String(id ?? ""), mail = s.includes("@"), v = mail ? goodMail(s) : normPhone(s); if (!v) return null;
  const { data } = await db.from("floodcheck_accounts").select("*").eq(mail ? "reset_email" : "phone", v).maybeSingle(); return data ?? null;
}
async function sendCode(db: any, to: string, code: string, sw: boolean) { // from the company Gmail kept in the vault
  const { data } = await db.rpc("kana_mail_creds"), c = Array.isArray(data) ? data[0] : data; if (!c?.gmail_user || !c?.gmail_pass) throw new Error("email sender not set");
  const { default: nodemailer } = await import("npm:nodemailer@6.9.16"); // loaded only when a code is sent, so opening the site stays fast
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: c.gmail_user, pass: String(c.gmail_pass).replace(/\s+/g, "") } });
  const text = sw ? "Andika namba hii kwenye FloodCheck, kisha chagua nenosiri jipya. Inafanya kazi kwa dakika 15. Usimpe mtu yeyote. Kama hukuiomba, puuza barua hii." : "Type this code in FloodCheck, then choose a new password. It works for 15 minutes. Never give it to anyone. If you did not ask for it, ignore this email.";
  await t.sendMail({ from: `"FloodCheck" <${c.gmail_user}>`, to, subject: (sw ? "Namba ya FloodCheck: " : "FloodCheck code: ") + code, text: code + "\n\n" + text,
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:16px;color:#161616;max-width:480px"><p style="color:#0B3C7A;font-weight:600">FloodCheck</p><p style="font-size:34px;letter-spacing:4px;font-weight:600;color:#0B3C7A;margin:16px 0">${code}</p><p>${text}</p></div>` });
}
const LOCKED = "Too many tries. Wait 15 minutes and try again.", WRONG = "Wrong phone number, email or password.";

/* ---------- what the browser may see ---------- */
async function view(db: any, a: any) {
  const w = await paid(db, a), unused = w.passes.filter((p) => (p.reports_left ?? 0) > 0), p = w.pro;
  const wait = w.all.find((x) => x.status === "pending" && x.created_at > hours(48)), last = w.all.find((x) => x.approved_at);
  return { name: a.name, phone: a.phone ?? null, email: a.email ?? null, reset_email: a.reset_email ?? null, free: !!a.free, pro: !!p, until: p?.expires_at ?? null,
    plots: w.passes.flatMap((x) => (x.unlocked_plots ?? []).map((k: string) => ({ plot: k, until: x.expires_at }))), open: unused.length, open_until: unused.map((x) => x.expires_at).sort()[0] ?? null,
    pending: wait ? { ref: wait.ref, plan: wait.plan, amount_tzs: wait.amount_tzs, checking: !!wait.hold_reason } : null,
    ended: !p && !w.passes.length && last ? last.plan : null, brand_name: p ? a.brand_name ?? "" : "", brand_contact: p ? a.brand_contact ?? "" : "", brand_logo: p ? a.brand_logo ?? "" : "" };
}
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
const cleanWork = (s: any) => ({ title: txt(s?.title, 160), text: txt(s?.text, 700), rows: (Array.isArray(s?.rows) ? s.rows : []).slice(0, 14).map((r: any) => [txt(r?.[0], 60), txt(r?.[1], 80)]) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text(); if (raw.length > 160000) return json({ error: "Too large" }, 413);
  let b: any; try { b = JSON.parse(raw); } catch { return json({ error: "Bad JSON" }, 400); }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const act = String(b?.action ?? "");
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipHash = await sha(ip + "|fcpay|" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!.slice(-16));

  if (act === "verify") {
    const id = String(b.id ?? "").toUpperCase().replace(/\s+/g, "");
    if (!/^FCR-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(id)) return json({ error: "Report ID looks like FCR-ABCD-1234" }, 400);
    const { data: c } = await db.from("floodcheck_certificates").select("id,created_at,place,lat,lon,brand_name,brand_contact,summary").eq("id", id).maybeSingle();
    if (!c) return json({ ok: false, error: "No report with this ID. It may be fake." }, 404);
    return json({ ok: true, ...c });
  }

  /* ---------- sign up, log in, forgotten password ---------- */
  if (act === "login" && String(b.phone ?? "").includes("@")) { // makers: checked by Supabase Auth, and only for accounts set up on the server
    const { data: a } = await db.from("floodcheck_accounts").select("*").eq("email", String(b.phone).trim().toLowerCase().slice(0, 120)).maybeSingle();
    if (a?.user_id) {
    if (!await takeTry(db, a)) return json({ error: LOCKED }, 429);
    const auth = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } }); // its own client, so the other one keeps its rights
    const { data: ok } = await auth.auth.signInWithPassword({ email: a.email, password: String(b.password ?? "").slice(0, 100) });
    if (ok?.user?.id !== a.user_id || !ok.user.email_confirmed_at) return json({ error: WRONG }, 401);
    await db.from("floodcheck_accounts").update({ fails: 0, locked_until: null, last_seen_at: new Date().toISOString() }).eq("id", a.id);
    return json({ session: await newSession(db, a.id), ...await view(db, a) });
    }
  }
  if (act === "signup" || act === "login") {
    const byMail = act === "login" && String(b.phone ?? "").includes("@"), phone = byMail ? null : normPhone(b.phone ?? "");
    if (!byMail && !phone) return json({ error: "Phone number must be a Tanzanian mobile number, e.g. 0712 345 678." }, 400);
    const a = await find(db, b.phone);
    if (act === "signup") {
      const name = txt(b.name, 80), mail = String(b.email ?? "").trim() ? goodMail(b.email) : null;
      if (!goodPass(b.password)) return json({ error: "Use a password of at least 6 letters or numbers." }, 400);
      if (!/[a-z]{2,}.*\s+.*[a-z]{2,}/i.test(name)) return json({ error: "Write your full name (two names) exactly as on your mobile money account." }, 400);
      if (mail === "") return json({ error: "Check your email address." }, 400);
      if (a) return json({ error: "This number already has an account. Log in with its password." }, 409);
      const { count } = await db.from("floodcheck_accounts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hours(1));
      if ((count ?? 0) >= 10) return json({ error: "Too many requests. Wait an hour or contact us." }, 429);
      if (mail && await find(db, mail)) return json({ error: "This email already has an account. Log in with its password." }, 409);
      const salt = rand(24, TOKEN_ABC);
      const { data: made, error } = await db.from("floodcheck_accounts").insert({ phone, name, reset_email: mail, pass_salt: salt, pass_hash: await passHash(b.password, salt), ip_hash: ipHash }).select("*").maybeSingle();
      if (error || !made) return json({ error: "Could not save. Try again." }, 500);
      return json({ session: await newSession(db, made.id), ...await view(db, made) });
    }
    if (!a?.pass_hash) { await passHash(String(b.password ?? "").slice(0, 100), "x"); return json({ error: WRONG }, 401); }
    if (!await takeTry(db, a)) return json({ error: LOCKED }, 429);
    if (!same(await passHash(String(b.password ?? "").slice(0, 100), a.pass_salt), a.pass_hash)) return json({ error: WRONG }, 401);
    await db.from("floodcheck_accounts").update({ fails: 0, locked_until: null, last_seen_at: new Date().toISOString() }).eq("id", a.id);
    return json({ session: await newSession(db, a.id), ...await view(db, a) });
  }
  if (act === "forgot" || act === "reset") { // a 6-digit code to the person's own email, then a new password
    const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, id = String(b.phone ?? "");
    if (id.includes("@") ? !goodMail(id) : !normPhone(id)) return json({ error: "Type your phone number or email." }, 400);
    const a = await find(db, id);
    if (act === "forgot") {
      const { data: day } = await db.from("floodcheck_resets").select("account_id,created_at,ip_hash").gte("created_at", hours(24)), rows: any[] = day ?? [];
      if (rows.length >= 200 || rows.filter((r) => r.ip_hash === ipHash && r.created_at > hours(1)).length >= 10) return json({ error: "Too many requests. Wait an hour or contact us." }, 429);
      if (!a && id.includes("@")) { const { data: m } = await db.from("floodcheck_accounts").select("user_id").eq("email", goodMail(id)).maybeSingle(); if (m?.user_id) return json({ owner: true }); } // the owner has a separate login
      if (!a) return json({ error: "No account with this phone number or email." }, 404);
      if (!a.reset_email) return json({ no_email: true });
      const mine = rows.filter((r) => r.account_id === a.id);
      if (mine.some((r) => r.created_at > hours(1 / 60))) return json({ error: "A code was just sent. Check your email, also Spam. You can ask again in 1 minute." }, 429);
      if (mine.length >= 6) return json({ error: "Too many codes today. Contact us and we will help you." }, 429);
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0"), nice = code.slice(0, 3) + " " + code.slice(3);
      const { data: made } = await db.from("floodcheck_resets").insert({ account_id: a.id, code_hash: await sha(code + "|" + a.id + "|" + secret), tries: 0, expires_at: new Date(Date.now() + 15 * 60e3).toISOString(), ip_hash: ipHash }).select("id").maybeSingle();
      if (!made) return json({ error: "Could not save. Try again." }, 500);
      await db.from("floodcheck_resets").delete().lt("created_at", hours(48));
      try { await sendCode(db, a.reset_email, nice, b.lang === "sw"); }
      catch (e) { console.error("mail", String((e as Error).message).slice(0, 200)); await db.from("floodcheck_resets").delete().eq("id", made.id); return json({ error: "The email could not be sent. Try again in a minute." }, 502); }
      return json({ ok: true, sent_to: a.reset_email.replace(/^(.{1,2}).*(@.*)$/, "$1•••$2") });
    }
    const code = String(b.code ?? "").replace(/\D/g, "");
    if (code.length !== 6) return json({ error: "The code has 6 numbers." }, 400);
    if (!goodPass(b.password)) return json({ error: "Use a password of at least 6 letters or numbers." }, 400);
    const { data: open } = a ? await db.from("floodcheck_resets").select("id,code_hash,tries").eq("account_id", a.id).gte("expires_at", new Date().toISOString()).lt("tries", 5) : { data: [] };
    if (!open?.length) return json({ error: "This code has ended. Ask for a new one." }, 400);
    const h = await sha(code + "|" + a.id + "|" + secret); let hit = "";
    for (const r of open) { // the try is counted first, so guesses sent together cannot pass the limit
      const { data: got } = await db.from("floodcheck_resets").update({ tries: r.tries + 1 }).eq("id", r.id).eq("tries", r.tries).select("id").maybeSingle();
      if (got && same(r.code_hash, h)) hit = r.id;
    }
    if (!hit) return json({ error: "Wrong code. Check the newest email." }, 400);
    const { data: used } = await db.from("floodcheck_resets").update({ tries: 5 }).eq("id", hit).lt("tries", 6).gte("expires_at", new Date().toISOString()).select("id");
    if (!used?.length) return json({ error: "This code has ended. Ask for a new one." }, 400);
    await db.from("floodcheck_resets").update({ expires_at: new Date().toISOString() }).eq("account_id", a.id); // one code, one new password
    await setPass(db, a.id, b.password);
    return json({ session: await newSession(db, a.id), ...await view(db, a) });
  }

  /* ---------- everything below needs a signed-in person ---------- */
  const me = await accountOf(db, b.session);
  if (!me) return json({ error: "Log in again" }, 401);
  if (act === "logout") { await db.from("floodcheck_sessions").delete().eq("token_hash", await sha(String(b.session))); return json({ ok: true }); }
  if (act === "password" || act === "close" || act === "email") {
    const { data: a } = await db.from("floodcheck_accounts").select("*").eq("id", me.id).maybeSingle();
    if (!a.pass_hash) return json({ error: "This account uses the admin password." }, 400);
    if (act === "password" && !goodPass(b.password)) return json({ error: "Use a password of at least 6 letters or numbers." }, 400);
    if (!await takeTry(db, a)) return json({ error: LOCKED }, 429);
    if (!same(await passHash(String(b.old ?? "").slice(0, 100), a.pass_salt), a.pass_hash)) return json({ error: "The old password is wrong." }, 401);
    if (act === "email") { // the email that gets the code when the password is forgotten
      const mail = goodMail(b.email), other = mail && await find(db, mail); if (!mail) return json({ error: "Check your email address." }, 400);
      if (other && other.id !== me.id) return json({ error: "This email already has an account. Log in with its password." }, 409);
      const { data: done } = await db.from("floodcheck_accounts").update({ reset_email: mail, fails: 0, locked_until: null }).eq("id", me.id).select("*").maybeSingle();
      return done ? json(await view(db, done)) : json({ error: "Could not save. Try again." }, 500);
    }
    if (act === "close") { await db.from("floodcheck_accounts").delete().eq("id", me.id); return json({ ok: true }); } // past work and sessions go with it
    await setPass(db, me.id, b.password);
    return json({ session: await newSession(db, me.id), ...await view(db, me) });
  }

  if (act === "request") {
    const { data: plan } = await db.from("floodcheck_plans").select("*").eq("code", String(b.plan)).eq("active", true).maybeSingle();
    if (!plan) return json({ error: "Unknown plan" }, 400);
    const name = txt(b.name, 80), phone = normPhone(b.phone ?? "");
    if (!/[a-z]{2,}.*\s+.*[a-z]{2,}/i.test(name)) return json({ error: "Write your full name (two names) exactly as on your mobile money account." }, 400);
    if (!phone) return json({ error: "Phone number must be a Tanzanian mobile number, e.g. 0712 345 678." }, 400);
    // one open request at a time: choosing another plan replaces the one not paid yet
    const { data: old } = await db.from("floodcheck_payments").select("id,plan,payer_name,payer_phone,created_at,hold_reason").eq("account_id", me.id).eq("status", "pending");
    if (!(old ?? []).some((x: any) => x.plan === plan.code && x.payer_name === name && x.payer_phone === phone && x.created_at > hours(24))) {
      const { count } = await db.from("floodcheck_payments").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hours(1));
      if ((count ?? 0) >= 6) return json({ error: "Too many requests. Wait an hour or contact us." }, 429);
      const { error } = await db.from("floodcheck_payments").insert({ ref: "FC-" + rand(5), plan: plan.code, amount_tzs: plan.amount_tzs, payer_name: name, payer_phone: phone, token_hash: await sha(rand(40, TOKEN_ABC)), ip_hash: ipHash, account_id: me.id });
      if (error) return json({ error: "Could not save. Try again." }, 500);
      for (const x of old ?? []) if (!x.hold_reason) await db.from("floodcheck_payments").update({ status: "expired" }).eq("id", x.id).eq("status", "pending");
    }
    return json(await view(db, me));
  }

  if (act === "status") {
    const { data: pend } = await db.from("floodcheck_payments").select("*").eq("account_id", me.id).eq("status", "pending").is("hold_reason", null).gte("created_at", hours(48));
    for (const p of pend ?? []) {
      // the payment SMS may have arrived before the buyer filled in the form
      const { data: sms } = await db.from("floodcheck_sms").select("id,body,trusted,result").is("matched_payment", null).like("result", "no matching request yet%").gte("created_at", hours(6)).order("created_at");
      const hit = (sms ?? []).find((s: any) => matches(p, parseSms(s.body))), s = hit ? parseSms(hit.body) : null; if (!hit) continue;
      // one payment, two open requests: it belongs to the dearest one it covers
      const { data: dearer } = await db.from("floodcheck_payments").select("amount_tzs,payer_name,payer_phone").eq("status", "pending").gt("amount_tzs", p.amount_tzs).lte("amount_tzs", s!.amount ?? 0).gte("created_at", hours(48));
      if ((dearer ?? []).some((x: any) => matches(x, s!))) continue;
      if (hit.trusted) await approve(db, p, hit.id, "sms");
      else await hold(db, p, hit.id, String(hit.result).replace(/^.*not verified: /, "").replace(/\)$/, "") || "could not verify the SMS");
    }
    await db.from("floodcheck_accounts").update({ last_seen_at: new Date().toISOString() }).eq("id", me.id);
    return json(await view(db, me));
  }

  const plan = await paid(db, me);
  if (act === "unlock") { // a pass is tied to the first plot its owner confirms
    const plot = String(b.plot ?? ""); if (!PLOT.test(plot)) return json({ error: "Bad plot key" }, 400);
    if (opens(plan, plot)) return json(await view(db, me));
    const p = plan.passes.filter((x) => (x.reports_left ?? 0) > 0).sort((x, y) => Date.parse(x.expires_at) - Date.parse(y.expires_at))[0];
    if (!p) return json({ error: "Pay for this plot first" }, 402);
    const { data: done } = await db.from("floodcheck_payments").update({ unlocked_plots: [...(p.unlocked_plots ?? []), plot], reports_left: p.reports_left - 1 }).eq("id", p.id).eq("reports_left", p.reports_left).select("id").maybeSingle();
    if (!done) return json({ error: "Try again" }, 409);
    return json(await view(db, me));
  }

  /* ---------- past work ---------- */
  if (act === "work") {
    const { data } = await db.from("floodcheck_work").select("id,updated_at,tool,plot,place,lat,lon,summary,setup").eq("account_id", me.id).order("updated_at", { ascending: false }).limit(100);
    return json({ work: data ?? [] });
  }
  if (act === "work_save") {
    const plot = String(b.plot ?? ""), lat = num(b.lat, -90, 90), lon = num(b.lon, -180, 180);
    if (!PLOT.test(plot) || lat === null || lon === null || !["flood", "harvest", "pond", "farm"].includes(b.tool)) return json({ error: "Bad data" }, 400);
    if (!near(plot, lat + "," + lon) || !opens(plan, plot)) return json({ error: "Pay for this plot first" }, 402);
    const setup = b.setup && typeof b.setup === "object" && JSON.stringify(b.setup).length <= 12000 ? b.setup : {};
    const { data: has } = await db.from("floodcheck_work").select("id").eq("account_id", me.id).eq("tool", b.tool).eq("plot", plot).maybeSingle();
    if (!has) { // keep the newest 300
      const { data: old } = await db.from("floodcheck_work").select("id").eq("account_id", me.id).order("updated_at", { ascending: false }).range(299, 400);
      if (old?.length) await db.from("floodcheck_work").delete().in("id", old.map((x: any) => x.id));
    }
    const { error } = await db.from("floodcheck_work").upsert({ account_id: me.id, tool: b.tool, plot, place: txt(b.place, 120), lat, lon, summary: cleanWork(b.summary), setup, updated_at: new Date().toISOString() }, { onConflict: "account_id,tool,plot" });
    return error ? json({ error: "Could not save. Try again." }, 500) : json({ ok: true });
  }
  if (act === "work_delete") { await db.from("floodcheck_work").delete().eq("account_id", me.id).eq("id", String(b.id ?? "")); return json({ ok: true }); }

  /* ---------- Pro only ---------- */
  if (act === "brand") {
    if (!plan.pro) return json({ error: "Branding is part of FloodCheck Pro" }, 402);
    const logo = String(b.logo ?? "");
    if (logo && (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 150000)) return json({ error: "Logo must be a small PNG or JPG" }, 400);
    const { data: done } = await db.from("floodcheck_accounts").update({ brand_name: txt(b.name, 80) || null, brand_contact: txt(b.contact, 120) || null, brand_logo: logo || null }).eq("id", me.id).select("*").maybeSingle();
    return json(await view(db, done ?? me));
  }
  if (act === "certify") {
    if (!plan.pro) return json({ error: "Verified reports are part of FloodCheck Pro" }, 402);
    const { count } = await db.from("floodcheck_certificates").select("id", { count: "exact", head: true }).eq("account_id", me.id).gte("created_at", hours(24));
    if ((count ?? 0) >= 200) return json({ error: "Daily limit of 200 verified reports reached" }, 429);
    const lat = num(b.lat, -90, 90), lon = num(b.lon, -180, 180);
    if (lat === null || lon === null) return json({ error: "Bad location" }, 400);
    for (let i = 0; i < 4; i++) {
      const id = "FCR-" + rand(4) + "-" + rand(4);
      const { error } = await db.from("floodcheck_certificates").insert({ id, account_id: me.id, payment_id: plan.pro.id ?? null, plot: txt(b.plot, 40), place: txt(b.place, 120), lat, lon, brand_name: me.brand_name ?? null, brand_contact: me.brand_contact ?? null, summary: cleanSummary(b.summary) });
      if (!error) return json({ ok: true, id });
    }
    return json({ error: "Could not save. Try again." }, 500);
  }
  return json({ error: "Unknown action" }, 400);
});
