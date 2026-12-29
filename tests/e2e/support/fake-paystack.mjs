// A stand-in for Paystack's API in browser tests (never used by the app outside tests).
// It starts payments, shows a one-button checkout page, signs webhooks with the test secret and sends them to
// the app, answers verify calls, and accepts refunds (then sends refund.processed). No real money, no network.
// GET /test/transactions/<reference> shows what the app sent (amount, split, refunds) for tests to check.
// Organiser payouts: transfer recipients, transfers (they succeed 200 ms later and send transfer.success, or
// transfer.failed when the recipient code contains "fail"), transfer verify, and GET /test/transfers/<reference>.
import { createHmac } from "node:crypto";
import { createServer, request } from "node:http";

const PORT = Number(process.env.FAKE_PAYSTACK_PORT ?? 4010);
const SECRET = process.env.PAYSTACK_SECRET_KEY ?? "sk_test_amor_e2e_only_not_a_real_key";
const APP = { host: "127.0.0.1", port: 3000, hostHeader: "app.localhost:3000" };
const txs = new Map(); // reference → { amount, email, callback, paid, id }
const transfers = new Map(); // reference → { amount, recipient, source, reason, status, code, posts }
// Unique across runs: webhooks are de-duplicated by Paystack id, and a local database outlives the stand-in.
let nextId = Date.now();

const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => resolve(b));
  });

function webhook(event, data) {
  const body = JSON.stringify({ event, data });
  const signature = createHmac("sha512", SECRET).update(body).digest("hex");
  return new Promise((resolve) => {
    const r = request(
      {
        host: APP.host,
        port: APP.port,
        path: "/api/paystack/webhook",
        method: "POST",
        headers: {
          host: APP.hostHeader,
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
          "x-paystack-signature": signature,
        },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode));
      },
    );
    r.on("error", () => resolve(0));
    r.end(body);
  });
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const authed = req.headers.authorization === `Bearer ${SECRET}`;
  if (req.method === "GET" && url.pathname === "/health") return json(res, 200, { ok: true });

  // Organiser payouts: the bank list, the account check (only 0123456789 exists) and subaccounts.
  if (req.method === "GET" && url.pathname === "/bank") {
    if (!authed) return json(res, 401, { status: false });
    return json(res, 200, {
      status: true,
      data: [
        { code: "001", name: "Test Bank" },
        { code: "002", name: "Second Test Bank" },
      ],
    });
  }

  if (req.method === "GET" && url.pathname === "/bank/resolve") {
    if (!authed) return json(res, 401, { status: false });
    if (url.searchParams.get("account_number") !== "0123456789")
      return json(res, 422, { status: false, message: "Could not resolve account name" });
    return json(res, 200, { status: true, data: { account_name: "TEST ACCOUNT" } });
  }

  if (req.method === "POST" && url.pathname === "/subaccount") {
    if (!authed) return json(res, 401, { status: false });
    await readBody(req);
    return json(res, 201, { status: true, data: { subaccount_code: `ACCT_test${nextId++}` } });
  }

  if (req.method === "POST" && url.pathname === "/transferrecipient") {
    if (!authed) return json(res, 401, { status: false });
    const b = JSON.parse(await readBody(req));
    if (b.type !== "nuban" || b.account_number !== "0123456789")
      return json(res, 422, { status: false, message: "Cannot resolve account" });
    return json(res, 201, { status: true, data: { recipient_code: `RCP_test${nextId++}` } });
  }

  if (req.method === "POST" && url.pathname === "/transfer") {
    if (!authed) return json(res, 401, { status: false });
    const b = JSON.parse(await readBody(req));
    const known = transfers.get(b.reference);
    // Like Paystack: a reference is paid once; only a failed or reversed transfer can be tried again with it.
    if (known && !["failed", "reversed"].includes(known.status))
      return json(res, 400, { status: false, message: "Duplicate Transfer Reference" });
    const t = known ?? { posts: 0, code: `TRF_test${nextId++}` };
    Object.assign(t, {
      amount: b.amount,
      recipient: b.recipient,
      source: b.source,
      reason: b.reason,
      status: "pending",
      posts: t.posts + 1,
    });
    transfers.set(b.reference, t);
    json(res, 200, {
      status: true,
      data: { status: "pending", transfer_code: t.code, reference: b.reference, amount: b.amount },
    });
    setTimeout(() => {
      t.status = String(b.recipient).includes("fail") ? "failed" : "success";
      void webhook(t.status === "success" ? "transfer.success" : "transfer.failed", {
        reference: b.reference,
        amount: b.amount,
        status: t.status,
        transfer_code: t.code,
      });
    }, 200);
    return;
  }

  const transferVerify = url.pathname.match(/^\/transfer\/verify\/([\w.-]+)$/);
  if (req.method === "GET" && transferVerify) {
    if (!authed) return json(res, 401, { status: false });
    const t = transfers.get(transferVerify[1]);
    if (!t) return json(res, 404, { status: false, message: "Transfer not found" });
    return json(res, 200, {
      status: true,
      data: {
        status: t.status,
        amount: t.amount,
        reference: transferVerify[1],
        transfer_code: t.code,
      },
    });
  }

  // Test-only: what the app asked Paystack to transfer for a payout.
  const transferRecord = url.pathname.match(/^\/test\/transfers\/([\w.-]+)$/);
  if (req.method === "GET" && transferRecord) {
    const t = transfers.get(transferRecord[1]);
    if (!t) return json(res, 404, { status: false });
    const { amount, recipient, source, reason, status, posts } = t;
    return json(res, 200, { amount, recipient, source, reason, status, posts });
  }

  if (req.method === "POST" && url.pathname === "/transaction/initialize") {
    if (!authed) return json(res, 401, { status: false });
    const b = JSON.parse(await readBody(req));
    txs.set(b.reference, {
      amount: b.amount,
      email: b.email,
      callback: b.callback_url,
      paid: false,
      id: nextId++,
      // A split payment (organiser tickets): recorded so tests can check what Paystack was asked to do.
      subaccount: b.subaccount ?? null,
      transaction_charge: b.transaction_charge ?? null,
      bearer: b.bearer ?? null,
      refunds: [],
    });
    return json(res, 200, {
      status: true,
      data: {
        authorization_url: `http://127.0.0.1:${PORT}/checkout/${b.reference}`,
        reference: b.reference,
      },
    });
  }

  // Test-only: what the app asked for a payment (amount, split, refunds). Nothing secret is kept here.
  const record = url.pathname.match(/^\/test\/transactions\/([\w.-]+)$/);
  if (req.method === "GET" && record) {
    const tx = txs.get(record[1]);
    if (!tx) return json(res, 404, { status: false });
    const { amount, subaccount, transaction_charge, bearer, refunds } = tx;
    return json(res, 200, {
      amount,
      subaccount,
      transaction_charge,
      bearer,
      refunds: refunds ?? [],
    });
  }

  const checkout = url.pathname.match(/^\/checkout\/([\w.-]+)(\/pay)?$/);
  if (checkout) {
    const tx = txs.get(checkout[1]);
    if (!tx) return json(res, 404, { status: false });
    if (req.method === "GET" && !checkout[2]) {
      res.writeHead(200, { "content-type": "text/html" });
      return res.end(
        `<!doctype html><html lang="en"><title>Test checkout</title><main><h1>Test checkout</h1>` +
          `<p>NGN ${(tx.amount / 100).toFixed(2)}</p><form method="post" action="/checkout/${checkout[1]}/pay">` +
          `<button>Pay (test)</button></form></main></html>`,
      );
    }
    if (req.method === "POST" && checkout[2]) {
      tx.paid = true;
      await webhook("charge.success", {
        reference: checkout[1],
        id: tx.id,
        amount: tx.amount,
        currency: "NGN",
      });
      res.writeHead(302, { location: tx.callback });
      return res.end();
    }
  }

  const verify = url.pathname.match(/^\/transaction\/verify\/([\w.-]+)$/);
  if (req.method === "GET" && verify) {
    if (!authed) return json(res, 401, { status: false });
    const tx = txs.get(verify[1]);
    if (!tx) return json(res, 400, { status: false, code: "transaction_not_found" });
    return json(res, 200, {
      status: true,
      data: {
        status: tx.paid ? "success" : "abandoned",
        amount: tx.amount,
        currency: "NGN",
        id: tx.id,
        reference: verify[1],
        // Like Paystack: the card used, reusable for later charges (Amor Plus renewals).
        authorization: {
          authorization_code: `AUTH_${tx.email}`,
          reusable: true,
          last4: "4081",
          brand: "visa",
        },
      },
    });
  }

  if (req.method === "POST" && url.pathname === "/transaction/charge_authorization") {
    if (!authed) return json(res, 401, { status: false });
    const b = JSON.parse(await readBody(req));
    // A saved card is charged at once: "fail" cards are refused, others succeed.
    const ok = !String(b.authorization_code).includes("fail");
    txs.set(b.reference, {
      amount: b.amount,
      email: b.email,
      callback: null,
      paid: ok,
      id: nextId++,
    });
    return json(res, 200, {
      status: true,
      data: { status: ok ? "success" : "failed", reference: b.reference },
    });
  }

  if (req.method === "POST" && url.pathname === "/refund") {
    if (!authed) return json(res, 401, { status: false });
    const { transaction, amount } = JSON.parse(await readBody(req));
    txs.get(transaction)?.refunds?.push({ amount: amount ?? null });
    json(res, 200, {
      status: true,
      data: { status: "pending", transaction: { reference: transaction } },
    });
    setTimeout(
      () =>
        void webhook("refund.processed", {
          transaction_reference: transaction,
          status: "processed",
        }),
      200,
    );
    return;
  }
  json(res, 404, { status: false });
}).listen(PORT, "127.0.0.1");
