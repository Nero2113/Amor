import { describe, expect, it, vi } from "vitest";
import { createPaystack } from "../../../src/lib/payments/paystack";

function stub(status: number, json: unknown) {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () =>
      new Response(JSON.stringify(json), {
        status,
        headers: { "content-type": "application/json" },
      }),
  );
}
const make = (fetch: ReturnType<typeof stub>) =>
  createPaystack({ apiUrl: "https://paystack.test", secret: "sk_test_x", fetch });

describe("Paystack client", () => {
  it("starts a payment in kobo and naira, with our reference and return link", async () => {
    const fetch = stub(200, {
      status: true,
      data: { authorization_url: "https://checkout.paystack.com/abc" },
    });
    const r = await make(fetch).initialize({
      email: "ada@example.com",
      amountKobo: 1025381,
      reference: "amor_ref_1",
      callbackUrl: "https://app.amor.example/mixers/m1?paid=amor_ref_1",
    });
    expect(r).toEqual({ authorizationUrl: "https://checkout.paystack.com/abc" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://paystack.test/transaction/initialize");
    expect(init?.method).toBe("POST");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer sk_test_x");
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "ada@example.com",
      amount: 1025381,
      currency: "NGN",
      reference: "amor_ref_1",
      callback_url: "https://app.amor.example/mixers/m1?paid=amor_ref_1",
    });
  });

  it("checks a payment with Paystack", async () => {
    const fetch = stub(200, {
      status: true,
      data: {
        status: "success",
        amount: 1025381,
        currency: "NGN",
        id: 42,
        reference: "amor_ref_1",
      },
    });
    expect(await make(fetch).verify("amor_ref_1")).toEqual({
      status: "success",
      amountKobo: 1025381,
      currency: "NGN",
      id: 42,
    });
    expect(fetch.mock.calls[0]![0]).toBe("https://paystack.test/transaction/verify/amor_ref_1");
  });

  it("an unknown reference is null; other errors throw", async () => {
    expect(await make(stub(404, { status: false })).verify("nope")).toBeNull();
    // What the real Paystack answers for a reference it has never seen (checked against the sandbox).
    expect(
      await make(stub(400, { status: false, code: "transaction_not_found" })).verify("nope"),
    ).toBeNull();
    await expect(make(stub(500, { status: false })).verify("x")).rejects.toThrow();
    await expect(
      make(stub(401, { status: false })).initialize({
        email: "a@b.c",
        amountKobo: 1,
        reference: "r",
        callbackUrl: "https://x",
      }),
    ).rejects.toThrow();
  });

  it("refunds a whole payment by its reference", async () => {
    const fetch = stub(200, { status: true, data: { status: "pending" } });
    expect(await make(fetch).refund("amor_ref_1")).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://paystack.test/refund");
    expect(JSON.parse(String(init?.body))).toEqual({ transaction: "amor_ref_1" });
  });

  it("references are only letters, digits, dots, dashes and underscores", async () => {
    await expect(make(stub(200, {})).verify("../balance")).rejects.toThrow();
  });

  it("charges a saved card for a renewal", async () => {
    const fetch = stub(200, { status: true, data: { status: "success", reference: "amor_r2" } });
    expect(
      await make(fetch).chargeAuthorization({
        authorizationCode: "AUTH_abc",
        email: "ada@example.com",
        amountKobo: 615229,
        reference: "amor_r2",
      }),
    ).toEqual({ status: "success" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://paystack.test/transaction/charge_authorization");
    expect(JSON.parse(String(init?.body))).toEqual({
      authorization_code: "AUTH_abc",
      email: "ada@example.com",
      amount: 615229,
      currency: "NGN",
      reference: "amor_r2",
    });
    expect(
      await make(stub(200, { status: true, data: { status: "failed" } })).chargeAuthorization({
        authorizationCode: "AUTH_abc",
        email: "a@b.c",
        amountKobo: 1,
        reference: "amor_r3",
      }),
    ).toEqual({ status: "failed" });
  });

  it("verify passes on the card Paystack can reuse", async () => {
    const fetch = stub(200, {
      status: true,
      data: {
        status: "success",
        amount: 615229,
        currency: "NGN",
        id: 9,
        authorization: {
          authorization_code: "AUTH_abc",
          reusable: true,
          last4: "4081",
          brand: "visa",
        },
      },
    });
    expect((await make(fetch).verify("amor_r1"))?.authorization).toEqual({
      code: "AUTH_abc",
      reusable: true,
      last4: "4081",
      brand: "visa",
    });
  });
});
