import { paystackSettings } from "@/lib/env";

/** Server-only Paystack client: start a payment, check it, refund it. Never import in browser code. */
export type Verified = {
  status: "success" | "failed" | "abandoned" | "pending";
  amountKobo: number;
  currency: string;
  id: number;
  /** The card Paystack can charge again (renew automatically), when it can. */
  authorization?: {
    code: string;
    reusable: boolean;
    last4: string;
    brand: string;
    channel: string;
  };
};
export type Paystack = {
  initialize(p: {
    email: string;
    amountKobo: number;
    reference: string;
    callbackUrl: string;
    /** Renew automatically: Paystack's page offers cards only (they're what can be charged again). */
    cardOnly?: boolean;
    /** Split with an organiser: Amor keeps chargeKobo (and bears Paystack's fee), they get the rest. Only for a
     *  database from before organisers were paid after the event; event tickets are no longer split. */
    split?: { subaccount: string; chargeKobo: number };
  }): Promise<{ authorizationUrl: string }>;
  /** Nigerian banks an organiser can be paid into. */
  listBanks(): Promise<{ code: string; name: string }[]>;
  resolveAccount(bankCode: string, accountNumber: string): Promise<{ accountName: string }>;
  createSubaccount(p: {
    businessName: string;
    bankCode: string;
    accountNumber: string;
  }): Promise<{ code: string }>;
  /** Payouts after the event: the organiser's bank account as a Paystack transfer recipient (type nuban). */
  createTransferRecipient(p: {
    name: string;
    bankCode: string;
    accountNumber: string;
  }): Promise<{ code: string }>;
  /**
   * Send an organiser their payout from Amor's balance. `accepted: false`: Paystack refused it (4xx, e.g. not enough
   * balance). Throws on an outage or no answer: then Paystack may or may not have it, so ask verifyTransfer later.
   */
  transfer(p: {
    amountKobo: number;
    recipient: string;
    reference: string;
    reason: string;
  }): Promise<
    | { accepted: true; status: string; transferCode?: string }
    | { accepted: false; message?: string }
  >;
  /** What Paystack says about a payout: null if it has none with this reference. */
  verifyTransfer(
    reference: string,
  ): Promise<{ status: string; amountKobo: number; transferCode?: string } | null>;
  verify(reference: string): Promise<Verified | null>;
  refund(reference: string): Promise<{ ok: boolean }>;
  /** Charge a saved card (an Amor Plus renewal). "pending" means Paystack hasn't decided yet. */
  chargeAuthorization(p: {
    authorizationCode: string;
    email: string;
    amountKobo: number;
    reference: string;
  }): Promise<{ status: "success" | "failed" | "pending" }>;
};

const REFERENCE = /^[A-Za-z0-9._-]{1,100}$/;
/** Payout references: Paystack wants transfer references in lower case. */
const PAYOUT_REFERENCE = /^amor_payout_[0-9a-f-]{36}$/;

export function createPaystack({
  apiUrl,
  secret,
  fetch = globalThis.fetch,
}: {
  apiUrl: string;
  secret: string;
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
}): Paystack {
  const call = (path: string, body?: unknown) =>
    fetch(`${apiUrl.replace(/\/$/, "")}${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  const ref = (r: string) => {
    if (!REFERENCE.test(r)) throw new Error("bad payment reference");
    return r;
  };
  const payoutRef = (r: string) => {
    if (!PAYOUT_REFERENCE.test(r)) throw new Error("bad payout reference");
    return r;
  };
  const fail = async (what: string, res: Response) => {
    throw new Error(`Paystack ${what}: ${res.status}`);
  };
  /** For requests that carry a bank account number: no error may repeat it (or the URL holding it). */
  const privately = async <T>(what: string, path: string, body?: unknown): Promise<T> => {
    const res = await call(path, body).catch(() => {
      throw new Error(`Paystack ${what}: no answer`);
    });
    if (!res.ok) return fail(what, res);
    const json = (await res.json().catch(() => null)) as { data?: T } | null;
    if (!json?.data) throw new Error(`Paystack ${what}: no data`);
    return json.data;
  };
  return {
    async initialize({ email, amountKobo, reference, callbackUrl, cardOnly, split }) {
      const res = await call("/transaction/initialize", {
        email,
        amount: amountKobo,
        currency: "NGN",
        reference: ref(reference),
        callback_url: callbackUrl,
        ...(cardOnly ? { channels: ["card"] } : {}),
        ...(split
          ? {
              subaccount: split.subaccount,
              transaction_charge: split.chargeKobo,
              bearer: "account",
            }
          : {}),
      });
      if (!res.ok) return fail("initialize", res);
      const json = (await res.json()) as { data?: { authorization_url?: string } };
      const url = json.data?.authorization_url;
      if (!url) throw new Error("Paystack initialize: no checkout link");
      return { authorizationUrl: url };
    },
    async listBanks() {
      const res = await call("/bank?country=nigeria");
      if (!res.ok) return fail("bank list", res);
      const { data } = (await res.json()) as { data: { code: string; name: string }[] };
      // Paystack lists a few codes twice; the first name wins.
      const banks = new Map<string, string>();
      for (const b of data) if (!banks.has(b.code)) banks.set(b.code, b.name);
      return [...banks].map(([code, name]) => ({ code, name }));
    },
    async resolveAccount(bankCode, accountNumber) {
      const q = new URLSearchParams({ account_number: accountNumber, bank_code: bankCode });
      const data = await privately<{ account_name?: string }>(
        "resolve account",
        `/bank/resolve?${q}`,
      );
      if (!data.account_name) throw new Error("Paystack resolve account: no name");
      return { accountName: data.account_name };
    },
    async createSubaccount({ businessName, bankCode, accountNumber }) {
      const data = await privately<{ subaccount_code?: string }>("subaccount", "/subaccount", {
        business_name: businessName,
        settlement_bank: bankCode,
        account_number: accountNumber,
        // Amor's share if a payment ever came without its own transaction_charge.
        percentage_charge: 10,
      });
      if (!data.subaccount_code) throw new Error("Paystack subaccount: no code");
      return { code: data.subaccount_code };
    },
    async createTransferRecipient({ name, bankCode, accountNumber }) {
      const data = await privately<{ recipient_code?: string }>(
        "transfer recipient",
        "/transferrecipient",
        {
          type: "nuban",
          name,
          account_number: accountNumber,
          bank_code: bankCode,
          currency: "NGN",
        },
      );
      if (!data.recipient_code) throw new Error("Paystack transfer recipient: no code");
      return { code: data.recipient_code };
    },
    async transfer({ amountKobo, recipient, reference, reason }) {
      const res = await call("/transfer", {
        source: "balance",
        amount: amountKobo,
        recipient,
        reference: payoutRef(reference),
        reason,
        currency: "NGN",
      });
      if (res.status >= 400 && res.status < 500) {
        // Paystack's reason, for staff: short, and never anything that could be an account number.
        const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
        const message =
          typeof body?.message === "string"
            ? body.message
                .replace(/\d{5,}/g, "…")
                .trim()
                .slice(0, 200)
            : "";
        return message ? { accepted: false, message } : { accepted: false };
      }
      if (!res.ok) return fail("transfer", res);
      const { data } = (await res.json().catch(() => ({}))) as {
        data?: { status?: string; transfer_code?: string };
      };
      return {
        accepted: true,
        status: String(data?.status ?? "pending"),
        ...(data?.transfer_code ? { transferCode: data.transfer_code } : {}),
      };
    },
    async verifyTransfer(reference) {
      const res = await call(`/transfer/verify/${encodeURIComponent(payoutRef(reference))}`);
      if (res.status === 404 || res.status === 400) return null;
      if (!res.ok) return fail("transfer verify", res);
      const { data } = (await res.json()) as {
        data?: { status?: string; amount?: number; transfer_code?: string };
      };
      if (!data || typeof data.amount !== "number")
        throw new Error("Paystack transfer verify: no data");
      return {
        status: String(data.status ?? "pending"),
        amountKobo: data.amount,
        ...(data.transfer_code ? { transferCode: data.transfer_code } : {}),
      };
    },
    async verify(reference) {
      const res = await call(`/transaction/verify/${encodeURIComponent(ref(reference))}`);
      if (res.status === 404 || res.status === 400) return null;
      if (!res.ok) return fail("verify", res);
      const { data } = (await res.json()) as {
        data: {
          status: Verified["status"];
          amount: number;
          currency: string;
          id: number;
          authorization?: {
            authorization_code?: string;
            reusable?: boolean;
            last4?: string;
            brand?: string;
            channel?: string;
          };
        };
      };
      const a = data.authorization;
      return {
        status: data.status,
        amountKobo: data.amount,
        currency: data.currency,
        id: data.id,
        ...(a?.authorization_code
          ? {
              authorization: {
                code: a.authorization_code,
                reusable: a.reusable === true,
                last4: a.last4 ?? "",
                brand: a.brand ?? "card",
                channel: a.channel ?? "card",
              },
            }
          : {}),
      };
    },
    async chargeAuthorization({ authorizationCode, email, amountKobo, reference }) {
      const res = await call("/transaction/charge_authorization", {
        authorization_code: authorizationCode,
        email,
        amount: amountKobo,
        currency: "NGN",
        reference: ref(reference),
      });
      // Paystack refusing the card itself (expired, invalid authorization) is a failed renewal: grace starts.
      // An outage (5xx) is an error, left for the reconcile job.
      if (res.status >= 400 && res.status < 500) return { status: "failed" };
      if (!res.ok) return fail("charge_authorization", res);
      const { data } = (await res.json()) as { data?: { status?: string } };
      return {
        status:
          data?.status === "success" ? "success" : data?.status === "failed" ? "failed" : "pending",
      };
    },
    async refund(reference) {
      const res = await call("/refund", { transaction: ref(reference) });
      if (!res.ok) return fail("refund", res);
      return { ok: true };
    },
  };
}

/** The app's Paystack client, from the server's settings. */
export function paystack(): Paystack {
  return createPaystack(paystackSettings());
}
