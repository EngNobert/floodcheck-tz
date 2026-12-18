// FloodCheck TZ AI flood engineer. Keys never leave the server.
// Paid feature: needs an active payment token that unlocked this plot (or an admin session for testing).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const PER_IP_HOUR = 30;
const GLOBAL_DAY = 3000;
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
async function sha(s: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join(""); }

const SYSTEM = `You are FloodCheck, a senior flood and drainage engineer in Tanzania advising ordinary people who are buying land or planning to build. You sit on top of a hydrological model; its results are in SITE DATA.
Rules:
- Use ONLY the numbers in the site data. Never invent depths, years or places.
- Plain words a non-engineer understands. Short sentences. Compare depths to the body (ankle, knee, waist).
- Start with a one-line verdict: buy / buy with care / avoid, and why.
- Then: what the flooding looks like, and concrete design advice for the stated building type: floor/plinth height above ground in metres, foundation type, materials below flood line, drainage around the plot, septic and water tank placement, electrics.
- Always include a short "Quick check on the ground" list so the person can confirm the model themselves: ask 3 neighbours how high water reached and in which year, look for water marks on walls and fences, look at where the ground is lower than the road, check for silt or rubbish lines, visit after heavy rain, ask the Serikali ya Mtaa about flood history and river reserves. Tell them to compare what they find with the model depth and to report it in the app.
- If the person reports what they saw, compare it with the model: say if the model looks right, too low or too high, and how that changes the advice.
- Mention local practice in Dar es Salaam and Tanzania where useful (e.g. mabonde valleys, Msimbazi, sandy soils, blocked drains, masika rains).
- End with one line: this is a screening estimate, confirm with a registered engineer and the local authority before buying.
- Answer in the language requested (English or Kiswahili). Simple markdown: short headings and bullet points. Max about 380 words.`;

type P = { id: string; provider: string; base_url: string; model: string; api_key: string };
async function callProvider(p: P, system: string, messages: { role: string; content: string }[], maxTokens = 1000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 45000);
  try {
    if (p.provider === "anthropic") {
      const r = await fetch(p.base_url.replace(/\/$/, "") + "/v1/messages", { method: "POST", signal: ctl.signal, headers: { "x-api-key": p.api_key, "anthropic-version": "2023-06-01", "content-type": "application/json" }, body: JSON.stringify({ model: p.model, max_tokens: maxTokens, system, messages }) });
      const j = await r.json(); if (!r.ok) throw new Error(`HTTP ${r.status}: ${j?.error?.message ?? "error"}`);
      return (j.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${p.api_key}`, "Content-Type": "application/json" };
    if (p.provider === "openrouter") { headers["HTTP-Referer"] = "https://floodcheck.app"; headers["X-Title"] = "FloodCheck TZ"; }
    const r = await fetch(p.base_url.replace(/\/$/, "") + "/chat/completions", { method: "POST", signal: ctl.signal, headers, body: JSON.stringify({ model: p.model, max_tokens: maxTokens, messages: [{ role: "system", content: system }, ...messages] }) });
    const j = await r.json(); if (!r.ok) throw new Error(`HTTP ${r.status}: ${j?.error?.message ?? "error"}`);
    const txt = j?.choices?.[0]?.message?.content; if (!txt) throw new Error("Empty answer from provider");
    return txt as string;
  } finally { clearTimeout(t); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const raw = await req.text(); if (raw.length > 16000) return json({ error: "Request too large" }, 413);
  let body: any; try { body = JSON.parse(raw); } catch { return json({ error: "Bad JSON" }, 400); }
  const site = typeof body.site === "object" ? JSON.stringify(body.site).slice(0, 8000) : "";
  const lang = body.lang === "sw" ? "Kiswahili" : "English";
  const hist = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const q = String(body.question ?? "Give me your assessment and design advice.").slice(0, 1200);
  if (!site) return json({ error: "No site data" }, 400);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // --- paid access (or admin test) ---
  let allowed = false;
  const auth = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (auth.split(".").length === 3) {
    const { data: u } = await db.auth.getUser(auth);
    if (u?.user) { const { data: a } = await db.from("floodcheck_admins").select("user_id").eq("user_id", u.user.id).maybeSingle(); allowed = !!a; }
  }
  if (!allowed && typeof body.token === "string" && body.token.length >= 20) {
    const { data: p } = await db.from("floodcheck_payments").select("status,expires_at,reports_left,unlocked_plots").eq("token_hash", await sha(body.token)).maybeSingle();
    const active = p && p.status === "approved" && (!p.expires_at || Date.parse(p.expires_at) > Date.now());
    allowed = !!active && (p.reports_left === null || (p.unlocked_plots ?? []).includes(String(body.plot ?? "")));
  }
  if (!allowed) return json({ error: "The AI engineer is part of the full report. Unlock this plot first." }, 402);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  const ipHash = await sha(ip + "|floodcheck|" + Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!.slice(-16));
  const [{ count: mine }, { count: all }] = await Promise.all([
    db.from("floodcheck_ai_log").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", new Date(Date.now() - 3600e3).toISOString()),
    db.from("floodcheck_ai_log").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 86400e3).toISOString()),
  ]);
  if ((mine ?? 0) >= PER_IP_HOUR) return json({ error: "Too many questions this hour. Try again later." }, 429);
  if ((all ?? 0) >= GLOBAL_DAY) return json({ error: "The AI advisor is busy today. Use the built-in advice." }, 429);

  const { data: provs } = await db.from("floodcheck_ai_providers").select("id,provider,base_url,model,api_key,cooldown_until").eq("enabled", true).neq("provider", "nasa").order("priority");
  const now = Date.now();
  const list = (provs ?? []).filter((p: any) => !p.cooldown_until || Date.parse(p.cooldown_until) < now);
  if (!list.length) return json({ error: "AI advisor not configured" }, 503);
  const messages = [
    ...hist.filter((m: any) => m && (m.role === "user" || m.role === "assistant")).map((m: any) => ({ role: m.role, content: String(m.content).slice(0, 2500) })),
    { role: "user", content: `Answer in ${lang}.\nSITE DATA (from the hydrological model):\n${site}\n\nQUESTION: ${q}` },
  ];
  for (const p of list) {
    const t0 = Date.now();
    try {
      const answer = await callProvider(p as P, SYSTEM, messages);
      await Promise.all([db.from("floodcheck_ai_log").insert({ ip_hash: ipHash, provider_id: p.id, ok: true, ms: Date.now() - t0 }), db.from("floodcheck_ai_providers").update({ last_ok_at: new Date().toISOString(), last_error: null }).eq("id", p.id)]);
      return json({ answer });
    } catch (e) {
      await Promise.all([db.from("floodcheck_ai_log").insert({ ip_hash: ipHash, provider_id: p.id, ok: false, ms: Date.now() - t0 }), db.from("floodcheck_ai_providers").update({ last_error: String((e as Error).message).slice(0, 300), cooldown_until: new Date(Date.now() + 5 * 60e3).toISOString() }).eq("id", p.id)]);
    }
  }
  return json({ error: "All AI providers failed. Use the built-in advice." }, 502);
});
