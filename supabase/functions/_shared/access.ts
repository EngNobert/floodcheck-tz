// FloodCheck TZ: who is signed in and what they have paid for. Used by floodcheck-pay and floodcheck-ai.
export async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
// The same land drawn again moves its middle point a little, so anything within 250 m is the same plot.
export function near(a: string, b: string) {
  const [y, x] = String(a).split(",").map(Number), [v, u] = String(b).split(",").map(Number);
  return Math.hypot((y - v) * 111320, (x - u) * 111320 * Math.cos(y * Math.PI / 180)) <= 250; // false when a number is missing
}
export const isActive = (p: any) => p.status === "approved" && !!p.expires_at && Date.parse(p.expires_at) > Date.now();

export async function accountOf(db: any, session: unknown) {
  const s = String(session ?? ""); if (s.length < 30 || s.length > 80) return null;
  const { data: ses } = await db.from("floodcheck_sessions").select("account_id,expires_at").eq("token_hash", await sha(s)).maybeSingle();
  if (!ses || Date.parse(ses.expires_at) <= Date.now()) return null;
  const { data: a } = await db.from("floodcheck_accounts").select("id,phone,email,reset_email,name,free,brand_name,brand_contact,brand_logo").eq("id", ses.account_id).maybeSingle();
  return a ?? null;
}
// pro = the Pro plan that ends last (or free access given by the owner); passes = running one-plot passes
export async function paid(db: any, me: any) {
  const { data } = await db.from("floodcheck_payments").select("*").eq("account_id", me.id).order("created_at", { ascending: false }).limit(200);
  const all: any[] = data ?? [], run = all.filter(isActive);
  const pro = run.filter((p) => /^pro/.test(p.plan)).sort((a, b) => Date.parse(b.expires_at) - Date.parse(a.expires_at))[0] ?? null;
  return { all, pro: me.free ? { free: true, expires_at: null } : pro, passes: run.filter((p) => /^plot/.test(p.plan)) };
}
export const opens = (a: { pro: any; passes: any[] }, plot: string) => !!a.pro || a.passes.some((p) => (p.unlocked_plots ?? []).some((x: string) => near(x, plot)));
