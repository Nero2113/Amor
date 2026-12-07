/** Test-only job secret (not a real secret: it only works against the test server). */
export const TEST_CRON_SECRET = "test-only-cron-secret-0123456789abcdef";

/** Test-only Paystack secret, shared by the app under test and the stand-in Paystack (fake-paystack.mjs). */
export const TEST_PAYSTACK_SECRET = "sk_test_amor_e2e_only_not_a_real_key";
export const FAKE_PAYSTACK = "http://127.0.0.1:4010";
