import { expect } from "@playwright/test";

/** Local Supabase catches every email in Mailpit (supabase start: port 54324). */
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

/** A fresh, unique test address (never a real person's email). */
export const newEmail = (tag = "member") =>
  `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;

type Message = { ID: string; Created: string; Snippet: string };

/** Waits for a code email to `email` that arrived after `since`, and returns its 6-digit code. */
export async function codeFor(email: string, since = 0): Promise<string> {
  let code = "";
  await expect
    .poll(
      async () => {
        const res = await fetch(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        );
        const { messages } = (await res.json()) as { messages: Message[] };
        const fresh = messages.find((m) => Date.parse(m.Created) >= since - 1000);
        code = fresh?.Snippet.match(/\b(\d{6})\b/)?.[1] ?? "";
        return code;
      },
      { message: `code email for ${email}`, timeout: 15_000 },
    )
    .toMatch(/^\d{6}$/);
  return code;
}
