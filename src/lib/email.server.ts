// Server-only: asks public DNS whether an email domain can receive mail. Free, no email is sent.
import { type DnsAnswer, type EmailVerdict, emailDomain, judgeMailDomain } from "./email";

const TYPE = { MX: 15, A: 1 } as const;

async function lookup(domain: string, type: keyof typeof TYPE): Promise<DnsAnswer | null> {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { Status?: number; Answer?: { type: number; data: string }[] };
    if (typeof j.Status !== "number") return null;
    return { status: j.Status, records: (j.Answer ?? []).filter((r) => r.type === TYPE[type]).map((r) => r.data) };
  } catch {
    return null;
  }
}

export async function checkEmailDomain(email: string): Promise<EmailVerdict> {
  const domain = emailDomain(email);
  const mx = await lookup(domain, "MX");
  const a = mx && mx.status === 0 && !mx.records.length ? await lookup(domain, "A") : null;
  return judgeMailDomain(domain, mx, a);
}
