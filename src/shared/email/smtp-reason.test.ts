import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { smtpFailureReason } from "./smtp-reason.ts";

describe("smtpFailureReason", () => {
  it("tells what to check for each kind of failure", () => {
    assert.match(smtpFailureReason({ code: "EAUTH" }), /SMTP_PASS/);
    assert.match(smtpFailureReason({ code: "ESOCKET" }), /SMTP_SECURE=true/);
    assert.match(smtpFailureReason({ code: "ETIMEDOUT" }), /SMTP_HOST/);
    assert.match(smtpFailureReason({ code: "EENVELOPE" }), /SMTP_FROM/);
  });
  it("never echoes a secret and falls back for unknown errors", () => {
    const r = smtpFailureReason(Object.assign(new Error("senha123 errada"), { code: "EAUTH" }));
    assert.ok(!r.includes("senha123"));
    assert.match(smtpFailureReason(new Error("x")), /registro do servidor/);
    assert.match(smtpFailureReason(null), /registro do servidor/);
  });
});
