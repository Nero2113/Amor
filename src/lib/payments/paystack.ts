import { paystackSettings } from "@/lib/env";

/** Server-only Paystack client: start a payment, check it, refund it. Never import in browser code. */
export type Verified = {
  status: "success" | "failed" | "abandoned" | "pending";
  amountKobo: number;
  currency: string;
  id: number;
  /** The card Paystack can charge again (renew automatically), when it can. */
  authorization?: { code: string; reusable: boolean; last4: string; brand: string };
};
export type Paystack = {
  initialize(p: {
    email: string;
    amountKobo: number;
    reference: string;
    callbackUrl: string;
  }): Promise<{ authorizationUrl: string }>;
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
  const fail = async (what: string, res: Response) => {
    throw new Error(`Paystack ${what}: ${res.status}`);
  };
  return {
    async initialize({ email, amountKobo, reference, callbackUrl }) {
      const res = await call("/transaction/initialize", {
        email,
        amount: amountKobo,
        currency: "NGN",
        reference: ref(reference),
        callback_url: callbackUrl,
      });
      if (!res.ok) return fail("initialize", res);
      const json = (await res.json()) as { data?: { authorization_url?: string } };
      const url = json.data?.authorization_url;
      if (!url) throw new Error("Paystack initialize: no checkout link");
      return { authorizationUrl: url };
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
