-- pgcrypto: secure hashing (HMAC for the NIN fingerprint) and random UUIDs.
-- On Supabase it lives in the "extensions" schema; "if not exists" keeps this safe there.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
