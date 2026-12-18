// FloodCheck TZ: read a Tanzanian mobile-money "money received" SMS and match it to a pending payment.
// Used by floodcheck-sms (phone forwards an SMS) and floodcheck-pay (buyer polls; catches SMS that arrived first).

export type Parsed = { amount: number | null; phone: string | null; name: string | null; txn: string | null; received: boolean };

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
  const am = t.match(/(?:TSh|Tsh|TZS|Sh)\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const amount = am ? Math.round(parseFloat(am[1].replace(/,/g, ""))) : null;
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
  return { amount, phone, name, txn, received };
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
