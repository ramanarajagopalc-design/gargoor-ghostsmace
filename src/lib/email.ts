// Sign-up email checks that need no email to be sent: spelling slips and whether the
// address's domain can receive mail at all. Pure rules; the DNS lookup is in email.server.ts.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmail.con": "gmail.com", "gmail.co": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmaill.com": "gmail.com",
  "hotmial.com": "hotmail.com", "hotmail.con": "hotmail.com", "hotmai.com": "hotmail.com",
  "yaho.com": "yahoo.com", "yahoo.con": "yahoo.com", "yhoo.com": "yahoo.com",
  "outlok.com": "outlook.com", "outlook.con": "outlook.com",
  "iclod.com": "icloud.com", "icloud.con": "icloud.com",
};

export const emailDomain = (email: string): string => email.trim().toLowerCase().split("@").pop() ?? "";

/** The address the person probably meant, or null when the domain looks fine. */
export function typoFix(email: string): string | null {
  const mail = email.trim().toLowerCase();
  const fix = TYPOS[emailDomain(mail)];
  return fix ? `${mail.slice(0, mail.lastIndexOf("@"))}@${fix}` : null;
}

/** One DNS answer: status 0 = found, 3 = the domain does not exist; null = lookup failed. */
export interface DnsAnswer {
  status: number;
  records: string[];
}
export type EmailVerdict = { ok: true } | { ok: false; error: string };

/**
 * Can this domain receive email? A failed lookup never blocks a sign-up: only a clear
 * "no such domain" or "accepts no mail" answer does.
 */
export function judgeMailDomain(domain: string, mx: DnsAnswer | null, a: DnsAnswer | null): EmailVerdict {
  const bad = (why: string): EmailVerdict => ({ ok: false, error: `${why} Check the spelling of your email address.` });
  if (!mx) return { ok: true };
  if (mx.status === 3) return bad(`"${domain}" does not exist.`);
  if (mx.records.length) {
    // A lone "0 ." record is the standard way a domain says it accepts no mail.
    const real = mx.records.some((r) => (r.trim().split(/\s+/).pop() ?? ".") !== ".");
    return real ? { ok: true } : bad(`"${domain}" does not accept email.`);
  }
  if (!a || a.records.length) return { ok: true };
  return bad(`"${domain}" cannot receive email.`);
}
