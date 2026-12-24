// Manage the hosted Supabase project through the Management API.
// The access token is injected by this environment's network proxy (never stored in the repo). Node's fetch
// only uses that proxy when told to, so run it as:
//   NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node scripts/supabase-cloud.mjs <command>
// (without them Supabase answers 401 "JWT could not be decoded": the placeholder token went out unreplaced).
//   node scripts/supabase-cloud.mjs auth      configure email one-time-code login
//   node scripts/supabase-cloud.mjs push      apply supabase/migrations/*.sql not yet applied
//   node scripts/supabase-cloud.mjs status    show auth settings and applied migrations
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const REF = process.env.SUPABASE_PROJECT_REF ?? "dhercadkifmtstsurcwo";
const API = `https://api.supabase.com/v1/projects/${REF}`;
const root = path.resolve(import.meta.dirname, "..");
const headers = { "content-type": "application/json", authorization: "Bearer proxy-injected" };

async function api(method, url, body) {
  const res = await fetch(`${API}${url}`, { method, headers, body: body && JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} → ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}
const sql = (query) => api("POST", "/database/query", { query });

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://app.localhost:3000";
// The same code email is used locally, in CI and in the cloud (supabase/templates/code.html).
const CODE_EMAIL = await readFile(path.join(root, "supabase/templates/code.html"), "utf8");

async function auth() {
  const wanted = {
    site_url: APP_URL,
    uri_allow_list: [APP_URL, `${APP_URL}/**`, "http://app.localhost:3000/**"].join(","),
    external_email_enabled: true,
    external_phone_enabled: false,
    external_anonymous_users_enabled: false,
    mailer_otp_length: 6,
    mailer_otp_exp: 600,
    mailer_subjects_confirmation: "Your Amor code",
    mailer_templates_confirmation_content: CODE_EMAIL,
    mailer_subjects_magic_link: "Your Amor code",
    mailer_templates_magic_link_content: CODE_EMAIL,
  };
  await api("PATCH", "/config/auth", wanted);
  // Read back until the settings are live (updates can take a few seconds to show).
  const keys = [
    "site_url",
    "external_phone_enabled",
    "mailer_otp_length",
    "mailer_otp_exp",
    "mailer_subjects_magic_link",
  ];
  for (let i = 0; i < 10; i++) {
    const now = await api("GET", "/config/auth");
    const wrong = keys.filter((k) => now[k] !== wanted[k]);
    if (!wrong.length) return console.log("auth configured and verified");
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("auth settings did not take effect; check the Supabase dashboard");
}

async function push() {
  await sql(`create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);`);
  const applied = new Set(
    (await sql("select version from supabase_migrations.schema_migrations")).map((r) => r.version),
  );
  const files = (await readdir(path.join(root, "supabase/migrations")))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of files) {
    const [version, ...rest] = f.replace(/\.sql$/, "").split("_");
    if (applied.has(version)) continue;
    const body = await readFile(path.join(root, "supabase/migrations", f), "utf8");
    const name = rest.join("_").replaceAll("'", "''");
    await sql(
      `begin;\n${body}\ninsert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${name}');\ncommit;`,
    );
    console.log("applied", f);
  }
  console.log("migrations up to date");
}

async function status() {
  const a = await api("GET", "/config/auth");
  const pick = [
    "site_url",
    "external_email_enabled",
    "external_phone_enabled",
    "external_anonymous_users_enabled",
    "mailer_otp_length",
    "mailer_otp_exp",
    "mailer_subjects_magic_link",
  ];
  console.log(Object.fromEntries(pick.map((k) => [k, a[k]])));
  try {
    console.log(
      "migrations:",
      (
        await sql(
          "select version, name from supabase_migrations.schema_migrations order by version",
        )
      ).map((r) => `${r.version}_${r.name}`),
    );
  } catch {
    console.log("migrations: none yet");
  }
}

const cmd = process.argv[2];
const run = { auth, push, status }[cmd];
if (!run) {
  console.error("usage: supabase-cloud.mjs auth|push|status");
  process.exit(2);
}
await run();
