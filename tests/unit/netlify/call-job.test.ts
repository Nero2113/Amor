import { describe, expect, it } from "vitest";
import { callJob } from "../../../netlify/lib/call-job";

const env = {
  URL: "https://amor-app.netlify.app",
  APP_HOST: "amor-app.netlify.app",
  CRON_SECRET: "test-only-cron-secret-0123456789abcdef",
};

describe("callJob (Netlify scheduled functions)", () => {
  it("calls the job on the app site with the job password", async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const r = await callJob("expire-matches", env, async (url, init) => {
      calls.push([String(url), init]);
      return new Response('{"expired":0}', { status: 200 });
    });
    expect(r).toEqual({ ran: true, status: 200 });
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBe("https://amor-app.netlify.app/api/jobs/expire-matches");
    expect(calls[0]![1]?.method).toBe("POST");
    expect(new Headers(calls[0]![1]?.headers).get("authorization")).toBe(
      `Bearer ${env.CRON_SECRET}`,
    );
  });

  it("does nothing on the website's site, so each job runs once", async () => {
    let called = false;
    const r = await callJob("mixers", { ...env, URL: "https://amor-ng.netlify.app" }, async () => {
      called = true;
      return new Response(null, { status: 200 });
    });
    expect(r).toEqual({ ran: false, status: null });
    expect(called).toBe(false);
  });

  it("refuses to run without a long enough job password", async () => {
    await expect(callJob("plus", { ...env, CRON_SECRET: "short" }, fetch)).rejects.toThrow(
      /CRON_SECRET/,
    );
  });

  it("reports a failed job so Netlify's log shows it", async () => {
    await expect(
      callJob("plus", env, async () => new Response("failed", { status: 500 })),
    ).rejects.toThrow(/plus.*500/);
  });
});
