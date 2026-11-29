import { createHmac } from "node:crypto";

/**
 * Test-only access to Supabase's admin API (the local stack in CI, or this machine's local
 * auth server). Never used by the app. In CI the key comes from `supabase status`.
 */
const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";

function localServiceKey() {
  // Local development secret only (the Supabase CLI's documented default), never a real key.
  const secret =
    process.env.SUPABASE_JWT_SECRET ?? "super-secret-jwt-token-with-at-least-32-characters-long";
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role: "service_role", iss: "supabase-demo", exp: 1983812996 })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY || localServiceKey();
const headers = () => ({
  apikey: key(),
  authorization: `Bearer ${key()}`,
  "content-type": "application/json",
});

async function userIdFor(email: string) {
  const res = await fetch(`${SUPABASE}/auth/v1/admin/users?page=1&per_page=1000`, {
    headers: headers(),
  });
  if (!res.ok) throw new Error(`admin list users: ${res.status} ${await res.text()}`);
  const { users } = (await res.json()) as { users: { id: string; email: string }[] };
  const u = users.find((x) => x.email === email);
  if (!u) throw new Error(`no user ${email}`);
  return u.id;
}

/** Marks a test member as having finished onboarding (what the database does on "Start meeting people"). */
export async function markOnboarded(email: string) {
  const id = await userIdFor(email);
  const res = await fetch(`${SUPABASE}/auth/v1/admin/users/${id}`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify({ app_metadata: { onboarded: true } }),
  });
  if (!res.ok) throw new Error(`admin update user: ${res.status} ${await res.text()}`);
}

/** Is the Supabase data API (PostgREST) running? It is in CI; this sandbox has only auth. */
export async function hasDataApi() {
  try {
    const res = await fetch(`${SUPABASE}/rest/v1/`, { headers: { apikey: key() } });
    return res.status !== 404;
  } catch {
    return false;
  }
}
