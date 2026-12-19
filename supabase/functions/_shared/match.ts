// FloodCheck TZ: read a Tanzanian mobile-money "money received" SMS and match it to a pending payment.
// Used by floodcheck-sms (phone forwards an SMS) and floodcheck-pay (buyer polls; catches SMS that arrived first).

export type Parsed = { amount: number | null; balance: number | null; phone: string | null; name: string | null; txn: string | null; received: boolean };

const NOT_NAME = new Set(["TSH", "TZS", "SH", "MPESA", "M-PESA", "AIRTEL", "MONEY", "TIGO", "PESA", "MIXX", "YAS", "HALOPESA", "HALO", "SALIO", "BALANCE", "TID", "REF", "ID", "VODACOM", "TTCL", "CONFIRMED", "IMETHIBITISHWA", "KUTOKA", "FROM", "ON", "MNAMO", "SAA", "AT", "JUMLA", "AKAUNTI", "ACCOUNT", "NEW", "YAKO", "YOUR", "TRANSACTION", "MUAMALA", "UMEPOKEA", "RECEIVED", "YOU", "HAVE", "AM", "PM"]);

export function normPhone(p: string) {
  const d = String(p ?? "").replace(/\D/g, "");
  if (/^0[67]\d{8}$/.test(d)) return "255" + d.slice(1);
  if (/^255[67]\d{8}$/.test(d)) return d;
  if (/^[67]\d{8}$/.test(d)) return "255" + d;
  return null;
}

export function parseSms(body: string): Parsed {
  const t = String(body ?? "").replace(/\s+/g, " ").trim();
  const received = /(umepokea|received|imepokelewa|you have received|umetumiwa|amekutumia)/i.test(t) && !/(umetuma|you have sent|sent to|umelipa|paid to|umetoa|withdraw)/i.test(t);
  // money figures; the one after "salio / balance" is the new balance, the first other one is the amount
  const num = (x: string) => Math.round(parseFloat(x.replace(/,/g, "")));
  const money = [...t.matchAll(/(?:TSh|Tsh|TZS|Sh)\.?\s*([\d,]+(?:\.\d{1,2})?)/gi)];
  const isBal = (m: RegExpMatchArray) => /(salio|balance)[^.;]{0,40}$/i.test(t.slice(Math.max(0, m.index! - 45), m.index));
  const bm = money.find(isBal), am = money.find((m) => !isBal(m));
  const amount = am ? num(am[1]) : null, balance = bm ? num(bm[1]) : null;
  const ph = t.match(/(?:\+?255|\b0)\s?([67]\d{2})\s?(\d{3})\s?(\d{3})/);
  const phone = ph ? "255" + ph[1] + ph[2] + ph[3] : null;
  // name: capitalised words right after the phone number or after "kutoka/from"
  const capWords = (str: string) => {
    const got: string[] = [];
    for (const w of str.replace(/^[\s\-–,:.()]+/, "").split(/[\s,]+/)) {
      const c = w.replace(/[^A-Za-z'\-]/g, "");
      if (!c || !/^[A-Z]/.test(c) || NOT_NAME.has(c.toUpperCase()) || /\d/.test(w)) { if (got.length) break; else continue; }
      got.push(c.toUpperCase()); if (got.length === 4) break;
    }
    return got.length >= 2 ? got.join(" ") : null;
  };
  // name: capitalised words right after the phone number, else right after "kutoka/from"
  let name = ph ? capWords(t.slice(t.indexOf(ph[0]) + ph[0].length)) : null;
  if (!name) { const k = t.match(/(?:kutoka|from)\s+(.*)/i); if (k) name = capWords(k[1]); }
  const tx = t.match(/(?:TID|Muamala|Kumbukumbu|Transaction ID|Trans\.? ?ID|Ref(?:erence)?(?: No\.?)?)[:.\s#]*([A-Z0-9][A-Z0-9.]{5,})/i) ?? t.match(/^([A-Z0-9]{8,12})\b/);
  const txn = tx ? tx[1].replace(/\.$/, "").toUpperCase() : null;
  return { amount, balance, phone, name, txn, received };
}

const toks = (s: string) => String(s ?? "").toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter((w) => w.length >= 2);
export function nameScore(a: string, b: string) {
  const A = toks(a), B = toks(b); if (!A.length || !B.length) return 0;
  const hit = A.filter((w) => B.some((x) => x === w || (w.length >= 4 && x.length >= 4 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4)))))).length;
  return hit / Math.min(A.length, B.length);
}

// Is a pending payment the one this SMS paid for?
export function matches(p: { amount_tzs: number; payer_name: string; payer_phone: string }, s: Parsed) {
  if (!s.received || !s.amount || s.amount < p.amount_tzs) return false;
  const phoneOk = !!s.phone && s.phone === p.payer_phone;
  const nm = s.name ? nameScore(p.payer_name, s.name) : 0;
  return phoneOk ? nm >= 0.5 || !s.name : nm >= 0.99 && toks(p.payer_name).length >= 2;
}

export async function approve(db: any, payment: any, smsId: number | null, by: string) {
  const { data: plan } = await db.from("floodcheck_plans").select("*").eq("code", payment.plan).maybeSingle();
  const { data, error } = await db.from("floodcheck_payments").update({
    status: "approved", approved_at: new Date().toISOString(), approved_by: by, sms_id: smsId,
    reports_left: plan?.reports ?? null, expires_at: new Date(Date.now() + (plan?.days ?? 30) * 86400e3).toISOString(),
  }).eq("id", payment.id).eq("status", "pending").select("id").maybeSingle();
  if (error || !data) return false;
  if (smsId) await db.from("floodcheck_sms").update({ matched_payment: payment.id, result: "approved " + payment.ref }).eq("id", smsId);
  return true;
}

// Money-service sender IDs are letters; an SMS from a plain phone number is someone typing a fake receipt.
export const trustedSender = (from: string) => /[A-Za-z]/.test(String(from ?? "")) && !/^\+?\d+$/.test(String(from));

// Which money service sent it ("M-PESA" -> "MPESA"). A fake SMS can copy the name, but not the owner's real balance.
export const serviceKey = (from: string) => String(from ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);

// Balance chain: a real "money received" SMS shows new balance = last real balance + amount.
// Returns whether this SMS can be trusted, and why not.
export async function checkBalance(db: any, deviceId: string, service: string, p: Parsed): Promise<{ trusted: boolean; why: string }> {
  if (p.balance == null || p.amount == null) return { trusted: false, why: "no balance in the message" };
  const { data: last } = await db.from("floodcheck_sms").select("balance_tzs").eq("device_id", deviceId).eq("service", service).eq("trusted", true).not("balance_tzs", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!last) return { trusted: false, why: "first message from this money service: approve it by hand once" };
  const want = Number(last.balance_tzs) + p.amount;
  if (Math.abs(p.balance - want) <= 1) return { trusted: true, why: "" };
  return { trusted: false, why: `balance does not add up (expected TSh ${want.toLocaleString("en-US")}, message says TSh ${p.balance.toLocaleString("en-US")}). You may have spent money since, or the SMS is fake` };
}

// Payment matched an SMS that could not be verified: keep it waiting for the owner.
export async function hold(db: any, payment: any, smsId: number, why: string) {
  await db.from("floodcheck_payments").update({ hold_reason: why.slice(0, 300) }).eq("id", payment.id).eq("status", "pending");
  await db.from("floodcheck_sms").update({ matched_payment: payment.id, result: "held for you: " + why.slice(0, 250) }).eq("id", smsId);
}
