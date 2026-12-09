import { createHmac, timingSafeEqual } from "node:crypto";

/** Did this webhook body really come from Paystack? Paystack signs the raw body with our secret key
 *  (HMAC-SHA512, hex) in the `x-paystack-signature` header. Compared in constant time. */
export function validSignature(rawBody: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  const want = createHmac("sha512", secret).update(rawBody).digest();
  const got = Buffer.from(header.trim(), "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}
