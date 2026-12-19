import { describe, expect, it } from "vitest";
import { judgeMailDomain, typoFix } from "@/lib/email";

describe("sign-up email check", () => {
  it("suggests the right address for a common spelling slip", () => {
    expect(typoFix("Ali@gmial.com")).toBe("ali@gmail.com");
    expect(typoFix("ali@gmail.com")).toBeNull();
  });
  it("accepts a domain that has mail servers", () => {
    expect(judgeMailDomain("gmail.com", { status: 0, records: ["5 gmail-smtp-in.l.google.com."] }, null)).toEqual({ ok: true });
  });
  it("rejects a domain that does not exist", () => {
    expect(judgeMailDomain("nope.invalid", { status: 3, records: [] }, null).ok).toBe(false);
  });
  it("rejects a domain that says it takes no mail, or has no servers at all", () => {
    expect(judgeMailDomain("example.com", { status: 0, records: ["0 ."] }, null).ok).toBe(false);
    expect(judgeMailDomain("empty.test", { status: 0, records: [] }, { status: 0, records: [] }).ok).toBe(false);
  });
  it("never blocks a sign-up when the lookup itself failed", () => {
    expect(judgeMailDomain("gmail.com", null, null)).toEqual({ ok: true });
    expect(judgeMailDomain("site.ae", { status: 0, records: [] }, null)).toEqual({ ok: true });
  });
});
