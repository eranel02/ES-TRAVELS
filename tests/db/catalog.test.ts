import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PERMISSIONS, SYSTEM_ROLES } from "@/lib/auth/permissions";
import { createTestDb, hasDb, type Db } from "./helpers";

describe.skipIf(!hasDb)("permission catalog parity", () => {
  let db: Db;
  beforeAll(async () => {
    db = await createTestDb();
  }, 60_000);
  afterAll(async () => db?.close());

  it("TypeScript and database permission catalogs match", async () => {
    const { rows } = await db.pool.query(`select key from public.permissions order by key`);
    expect(rows.map((r) => r.key)).toEqual([...PERMISSIONS].sort());
  });

  it("every system role exists as a template", async () => {
    const { rows } = await db.pool.query(`select key from public.roles where agency_id is null order by key`);
    expect(rows.map((r) => r.key)).toEqual([...SYSTEM_ROLES].sort());
  });

  it("every RLS-capable public table has RLS enabled", async () => {
    const { rows } = await db.pool.query(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(rows).toEqual([]);
  });
});
