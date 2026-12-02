#!/usr/bin/env node
// Make an existing Amor account a moderator, admin, or venue admin (date spots only). Run by the owner, with the project's
// URL and service-role key in the environment (never committed):
//   NEXT_PUBLIC_SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/add-staff.mjs someone@example.com [moderator|admin|venue_admin]
// To remove someone: … node scripts/add-staff.mjs someone@example.com remove
import { createClient } from "@supabase/supabase-js";

const [email, role = "moderator"] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!email || !["moderator", "admin", "venue_admin", "remove"].includes(role)) {
  console.log("Usage: node scripts/add-staff.mjs <email> [moderator|admin|venue_admin|remove]");
  process.exit(email ? 1 : 0);
}
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false } });
let user = null;
for (let page = 1; !user; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase()) ?? null;
  if (data.users.length < 1000) break;
}
if (!user) {
  console.error("No account with that email. They need to sign in to Amor once first.");
  process.exit(1);
}
const { error } =
  role === "remove"
    ? await admin.from("staff").delete().eq("user_id", user.id)
    : await admin.from("staff").upsert({ user_id: user.id, role });
if (error) throw error;
console.log(role === "remove" ? "Removed from staff." : `Added as ${role}.`);
