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
const REF = "amor_payout_0b5e2f6c-1d2a-4c3b-9e8f-7a6b5c4d3e2f";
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

  it("refunds a whole payment by its reference (no amount: a split comes back from both shares)", async () => {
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
      channel: "card",
    });
  });

  it("a card Paystack refuses outright (4xx) is a failed renewal; an outage (5xx) is an error", async () => {
    const r = { authorizationCode: "AUTH_x", email: "a@b.c", amountKobo: 1, reference: "amor_r4" };
    expect(
      await make(
        stub(400, { status: false, message: "Invalid authorization" }),
      ).chargeAuthorization(r),
    ).toEqual({
      status: "failed",
    });
    await expect(make(stub(502, {})).chargeAuthorization(r)).rejects.toThrow();
  });

  it("renew automatically: card only at checkout, and verify says which channel paid", async () => {
    const fetch = stub(200, {
      status: true,
      data: { authorization_url: "https://checkout.paystack.com/x" },
    });
    await make(fetch).initialize({
      email: "a@b.c",
      amountKobo: 619290,
      reference: "amor_r5",
      callbackUrl: "https://app.amor.example/plus",
      cardOnly: true,
    });
    expect(JSON.parse(String(fetch.mock.calls[0]![1]?.body)).channels).toEqual(["card"]);
    const v = stub(200, {
      status: true,
      data: {
        status: "success",
        amount: 1,
        currency: "NGN",
        id: 1,
        authorization: {
          authorization_code: "AUTH_b",
          reusable: true,
          last4: "0001",
          brand: "x",
          channel: "bank",
        },
      },
    });
    expect((await make(v).verify("amor_r5"))?.authorization?.channel).toBe("bank");
  });

  it("splits a payment to an organiser's subaccount, with Amor bearing Paystack's fee", async () => {
    const fetch = stub(200, {
      status: true,
      data: { authorization_url: "https://checkout.paystack.com/s" },
    });
    await make(fetch).initialize({
      email: "a@b.c",
      amountKobo: 525000,
      reference: "amor_s1",
      callbackUrl: "https://app.amor.example/events/e1",
      split: { subaccount: "ACCT_abc", chargeKobo: 75000 },
    });
    expect(JSON.parse(String(fetch.mock.calls[0]![1]?.body))).toMatchObject({
      subaccount: "ACCT_abc",
      transaction_charge: 75000,
      bearer: "account",
    });
  });

  it("lists Nigerian banks, one entry per code", async () => {
    const fetch = stub(200, {
      status: true,
      data: [
        { code: "058", name: "Guaranty Trust Bank", slug: "gtb" },
        { code: "044", name: "Access Bank" },
        { code: "058", name: "GTB again" },
      ],
    });
    expect(await make(fetch).listBanks()).toEqual([
      { code: "058", name: "Guaranty Trust Bank" },
      { code: "044", name: "Access Bank" },
    ]);
    expect(fetch.mock.calls[0]![0]).toBe("https://paystack.test/bank?country=nigeria");
  });

  it("asks Paystack whose account a number is", async () => {
    const fetch = stub(200, { status: true, data: { account_name: "TEST ACCOUNT" } });
    expect(await make(fetch).resolveAccount("058", "0123456789")).toEqual({
      accountName: "TEST ACCOUNT",
    });
    expect(fetch.mock.calls[0]![0]).toBe(
      "https://paystack.test/bank/resolve?account_number=0123456789&bank_code=058",
    );
  });

  it("makes a subaccount for an organiser, Amor's share 10%", async () => {
    const fetch = stub(201, { status: true, data: { subaccount_code: "ACCT_abc" } });
    expect(
      await make(fetch).createSubaccount({
        businessName: "Vibes",
        bankCode: "058",
        accountNumber: "0123456789",
      }),
    ).toEqual({ code: "ACCT_abc" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://paystack.test/subaccount");
    expect(JSON.parse(String(init?.body))).toEqual({
      business_name: "Vibes",
      settlement_bank: "058",
      account_number: "0123456789",
      percentage_charge: 10,
    });
  });

  it("makes a transfer recipient for an organiser's bank account (Amor pays them after the event)", async () => {
    const fetch = stub(201, { status: true, data: { recipient_code: "RCP_abc" } });
    expect(
      await make(fetch).createTransferRecipient({
        name: "TEST ACCOUNT",
        bankCode: "058",
        accountNumber: "0123456789",
      }),
    ).toEqual({ code: "RCP_abc" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://paystack.test/transferrecipient");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      type: "nuban",
      name: "TEST ACCOUNT",
      account_number: "0123456789",
      bank_code: "058",
      currency: "NGN",
    });
  });

  it("sends a payout from Amor's balance with Amor's reference", async () => {
    const fetch = stub(200, {
      status: true,
      data: { status: "pending", transfer_code: "TRF_1", reference: REF, amount: 900_000 },
    });
    expect(
      await make(fetch).transfer({
        amountKobo: 900_000,
        recipient: "RCP_abc",
        reference: REF,
        reason: "Amor: Games Night",
      }),
    ).toEqual({ accepted: true, status: "pending", transferCode: "TRF_1" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://paystack.test/transfer");
    expect(JSON.parse(String(init?.body))).toEqual({
      source: "balance",
      amount: 900_000,
      recipient: "RCP_abc",
      reference: REF,
      reason: "Amor: Games Night",
      currency: "NGN",
    });
  });

  it("a transfer Paystack refuses (4xx) says so; an outage (5xx) is an error, so nothing is assumed", async () => {
    const p = { amountKobo: 1, recipient: "RCP_abc", reference: REF, reason: "x" };
    expect(
      await make(stub(400, { status: false, message: "Insufficient balance" })).transfer(p),
    ).toEqual({ accepted: false, message: "Insufficient balance" });
    // Paystack's message is kept for staff, but never an account number in it.
    expect(
      await make(stub(422, { status: false, message: "Account 0123456789 is invalid" })).transfer(
        p,
      ),
    ).toEqual({ accepted: false, message: "Account … is invalid" });
    await expect(make(stub(503, {})).transfer(p)).rejects.toThrow(/503/);
    await expect(
      make(stub(200, {})).transfer({ ...p, reference: "amor_payout_NOT ok" }),
    ).rejects.toThrow(/reference/);
  });

  it("verifies a transfer by its reference: status and amount; unknown is null", async () => {
    const fetch = stub(200, {
      status: true,
      data: { status: "success", amount: 900_000, reference: REF, transfer_code: "TRF_1" },
    });
    expect(await make(fetch).verifyTransfer(REF)).toEqual({
      status: "success",
      amountKobo: 900_000,
      transferCode: "TRF_1",
    });
    expect(fetch.mock.calls[0]![0]).toBe(`https://paystack.test/transfer/verify/${REF}`);
    expect(await make(stub(404, { status: false })).verifyTransfer(REF)).toBeNull();
    await expect(make(stub(500, {})).verifyTransfer(REF)).rejects.toThrow(/500/);
  });

  it("account errors never carry the account number", async () => {
    const down = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => {
      throw new TypeError(`fetch failed: ${url}`);
    });
    for (const fetch of [stub(422, { status: false, message: "0123456789" }), down]) {
      const p = make(fetch);
      for (const call of [
        () => p.resolveAccount("058", "0123456789"),
        () =>
          p.createSubaccount({ businessName: "V", bankCode: "058", accountNumber: "0123456789" }),
        () =>
          p.createTransferRecipient({ name: "V", bankCode: "058", accountNumber: "0123456789" }),
      ]) {
        const error = (await call().catch((e: unknown) => e)) as Error;
        expect(error).toBeInstanceOf(Error);
        expect(`${error.message} ${String(error.cause ?? "")}`).not.toContain("0123456789");
      }
    }
  });
});
