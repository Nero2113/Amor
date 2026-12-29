/**
 * Netlify scheduled functions call Amor's job routes (POST /api/jobs/<name>) with the job password, the way any
 * scheduler would. The website and the app are two Netlify sites built from the same code, so both have these
 * functions: only the app's site (URL's host is APP_HOST) actually calls, so each job runs once.
 */
export type JobEnv = Partial<Record<"URL" | "APP_HOST" | "CRON_SECRET", string>> &
  Record<string, string | undefined>;

export async function callJob(
  name: string,
  env: JobEnv,
  fetcher: (url: string, init?: RequestInit) => Promise<Response> = fetch,
): Promise<{ ran: boolean; status: number | null }> {
  const base = env.URL ? new URL(env.URL) : null;
  if (!base || !env.APP_HOST || base.host !== env.APP_HOST) return { ran: false, status: null };
  if (!env.CRON_SECRET || env.CRON_SECRET.length < 32)
    throw new Error("CRON_SECRET is missing or shorter than 32 characters");
  const res = await fetcher(new URL(`/api/jobs/${name}`, base).toString(), {
    method: "POST",
    headers: { authorization: `Bearer ${env.CRON_SECRET}` },
  });
  if (!res.ok)
    throw new Error(`job ${name} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { ran: true, status: res.status };
}
