import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validSignature } from "../../../src/lib/payments/signature";

const body = JSON.stringify({
  event: "charge.success",
  data: { reference: "amor_ref_1", amount: 1025381 },
});
const sign = (b: string, secret: string) => createHmac("sha512", secret).update(b).digest("hex");

describe("Paystack webhook signature", () => {
  it("accepts a body signed with our secret", () => {
    expect(validSignature(body, sign(body, "sk_test_x"), "sk_test_x")).toBe(true);
  });
  it("refuses a changed body, a wrong secret, or no signature", () => {
    expect(validSignature(body.replace("1025381", "1"), sign(body, "sk_test_x"), "sk_test_x")).toBe(
      false,
    );
    expect(validSignature(body, sign(body, "sk_test_other"), "sk_test_x")).toBe(false);
    expect(validSignature(body, null, "sk_test_x")).toBe(false);
    expect(validSignature(body, "abc", "sk_test_x")).toBe(false);
    expect(validSignature(body, sign(body, ""), "")).toBe(false);
  });
});
