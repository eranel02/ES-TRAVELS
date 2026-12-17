/**
 * Database test harness.
 *
 * Creates a throwaway database on a local PostgreSQL server, applies the
 * Supabase stub (tests only) and every migration, and offers helpers that run
 * SQL exactly the way PostgREST does: `set local role authenticated` plus the
 * JWT claims GUC, so Row Level Security is really exercised.
 *
 * Configure with TEST_DATABASE_URL (a superuser connection to a server where a
 * database may be created). Tests are skipped when it is not set.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import pg from "pg";

const ROOT = path.resolve(__dirname, "../..");
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
export const hasDb = Boolean(TEST_DATABASE_URL);

export type Db = {
  pool: pg.Pool;
  name: string;
  close: () => Promise<void>;
};

export async function createTestDb(): Promise<Db> {
  if (!TEST_DATABASE_URL) throw new Error("TEST_DATABASE_URL is not set");
  const name = `es_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const admin = new pg.Client({ connectionString: TEST_DATABASE_URL });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = new URL(TEST_DATABASE_URL);
  url.pathname = `/${name}`;
  const pool = new pg.Pool({ connectionString: url.toString(), max: 4 });

  const stub = readFileSync(path.join(ROOT, "supabase/tests/supabase_stub.sql"), "utf8");
  await pool.query(stub);
  const dir = path.join(ROOT, "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await pool.query(readFileSync(path.join(dir, file), "utf8"));
  }

  return {
    pool,
    name,
    close: async () => {
      await pool.end();
      const c = new pg.Client({ connectionString: TEST_DATABASE_URL });
      await c.connect();
      await c.query(`drop database if exists ${name} with (force)`);
      await c.end();
    },
  };
}

/** Creates an auth user (as Supabase Auth would) and returns its id. */
export async function createUser(db: Db, email: string, fullName = "Test User"): Promise<string> {
  const { rows } = await db.pool.query<{ id: string }>(
    `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
    [email, JSON.stringify({ full_name: fullName })],
  );
  return rows[0].id;
}

/**
 * Runs `fn` inside a transaction as the given user (or anon when null),
 * mirroring a PostgREST request. Rolls back on error and rethrows.
 */
export async function as<T>(
  db: Db,
  userId: string | null,
  fn: (q: (sql: string, params?: unknown[]) => Promise<pg.QueryResult>) => Promise<T>,
): Promise<T> {
  const client = await db.pool.connect();
  try {
    await client.query("begin");
    await client.query(`set local role ${userId ? "authenticated" : "anon"}`);
    await client.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify(userId ? { sub: userId, role: "authenticated" } : { role: "anon" }),
    ]);
    const result = await fn((sql, params) => client.query(sql, params as unknown[]));
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

/** Creates an agency owned by `ownerId` through the real RPC. */
export async function createAgency(db: Db, ownerId: string, name: string, slug: string) {
  return as(db, ownerId, async (q) => {
    const { rows } = await q(`select public.create_agency($1, $2) as id`, [name, slug]);
    return rows[0].id as string;
  });
}

export async function roleId(db: Db, agencyId: string, key: string): Promise<string> {
  const { rows } = await db.pool.query(`select id from public.roles where agency_id = $1 and key = $2`, [
    agencyId,
    key,
  ]);
  return rows[0].id;
}

/** Invites `email` with `roleKey` as `inviterId` and accepts as `userId`. */
export async function addMember(
  db: Db,
  agencyId: string,
  inviterId: string,
  userId: string,
  email: string,
  roleKey: string,
) {
  const rid = await roleId(db, agencyId, roleKey);
  const token = await as(db, inviterId, async (q) => {
    const { rows } = await q(`select public.create_invitation($1, $2, $3) as t`, [agencyId, email, rid]);
    return rows[0].t as string;
  });
  await as(db, userId, (q) => q(`select public.accept_invitation($1)`, [token]));
}
