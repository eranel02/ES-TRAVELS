#!/usr/bin/env node
/**
 * DEVELOPMENT-ONLY demo seed for ES TRAVELS (Phase 1 scope: agency + team).
 *
 * Creates fictional, clearly-marked demo users (…@demo.es-travels.test) and
 * the "ES TRAVELS (DEMO)" agency with one member per role. Business demo data
 * (customers, quotations, bookings…) is added as those modules are built.
 *
 * Safety: refuses to run unless SUPABASE_URL points at localhost/127.0.0.1,
 * or ALLOW_REMOTE_SEED=yes is set explicitly. Never run against production.
 *
 * Usage:
 *   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY=<local secret> node scripts/seed-dev.mjs
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const secret = process.env.SUPABASE_SECRET_KEY;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const host = new URL(url).hostname;
if (!["localhost", "127.0.0.1"].includes(host) && process.env.ALLOW_REMOTE_SEED !== "yes") {
  console.error(`Refusing to seed non-local Supabase (${host}). Set ALLOW_REMOTE_SEED=yes only for disposable environments.`);
  process.exit(1);
}
if (!secret || !publishable) {
  console.error("Set SUPABASE_SECRET_KEY and SUPABASE_PUBLISHABLE_KEY (see `npx supabase status`).");
  process.exit(1);
}

const PASSWORD = "Demo-Password-2026";
const DOMAIN = "demo.es-travels.test";
const people = [
  { key: "owner", name: "אסתר שמש (דמו)", email: `owner@${DOMAIN}` },
  { key: "manager", name: "מיכאל ברק (דמו)", email: `manager@${DOMAIN}` },
  { key: "agent", name: "נועה גל (דמו)", email: `agent1@${DOMAIN}` },
  { key: "agent", name: "Daniel Rose (Demo)", email: `agent2@${DOMAIN}` },
  { key: "finance", name: "רונית אור (דמו)", email: `finance@${DOMAIN}` },
];

const admin = createClient(url, secret, { auth: { persistSession: false } });

async function ensureUser(p) {
  const { data, error } = await admin.auth.admin.createUser({
    email: p.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: p.name, locale: p.email.includes("agent2") ? "en" : "he" },
  });
  if (error && !/already/i.test(error.message)) throw error;
  return data?.user?.id;
}

async function signedIn(email) {
  const c = createClient(url, publishable, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return c;
}

for (const p of people) await ensureUser(p);

const owner = await signedIn(people[0].email);
let { data: agency } = await owner.from("agencies").select("id, slug").eq("slug", "es-travels-demo").maybeSingle();
if (!agency) {
  const { data: id, error } = await owner.rpc("create_agency", {
    p_name: "ES TRAVELS (DEMO)",
    p_slug: "es-travels-demo",
    p_default_locale: "he",
    p_default_currency: "ILS",
    p_timezone: "Asia/Jerusalem",
  });
  if (error) throw error;
  agency = { id, slug: "es-travels-demo" };
  await owner
    .from("agencies")
    .update({ contact_email: `info@${DOMAIN}`, contact_phone: "+972 3 000 0000", address: "כתובת דמו, תל אביב" })
    .eq("id", id);
}

const { data: roles } = await owner.from("roles").select("id, key").eq("agency_id", agency.id);
const roleId = (k) => roles.find((r) => r.key === k).id;

for (const p of people.slice(1)) {
  const c = await signedIn(p.email);
  const { data: already } = await c.from("agencies").select("id").eq("id", agency.id).maybeSingle();
  if (already) continue;
  const { data: token, error } = await owner.rpc("create_invitation", {
    p_agency_id: agency.id,
    p_email: p.email,
    p_role_id: roleId(p.key),
  });
  if (error) throw error;
  const res = await c.rpc("accept_invitation", { p_token: token });
  if (res.error) throw res.error;
}

console.log(`Seeded demo agency /a/${agency.slug}`);
console.log(`Demo logins (password ${PASSWORD}):`);
for (const p of people) console.log(`  ${p.key.padEnd(8)} ${p.email}`);
