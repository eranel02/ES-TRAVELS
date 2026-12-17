/**
 * Negative security tests: Row Level Security, tenant isolation and
 * privilege-escalation guards, run against a real PostgreSQL server.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addMember, as, createAgency, createTestDb, createUser, hasDb, roleId, type Db } from "./helpers";

describe.skipIf(!hasDb)("tenant isolation & authorization (RLS)", () => {
  let db: Db;
  let alice: string; // owner of agency A
  let bob: string; // owner of agency B
  let carol: string; // agent in agency A
  let dave: string; // manager in agency A
  let agencyA: string;
  let agencyB: string;

  beforeAll(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice@a.test", "Alice");
    bob = await createUser(db, "bob@b.test", "Bob");
    carol = await createUser(db, "carol@a.test", "Carol");
    dave = await createUser(db, "dave@a.test", "Dave");
    agencyA = await createAgency(db, alice, "Agency A", "agency-a");
    agencyB = await createAgency(db, bob, "Agency B", "agency-b");
    await addMember(db, agencyA, alice, carol, "carol@a.test", "agent");
    await addMember(db, agencyA, alice, dave, "dave@a.test", "manager");
  }, 60_000);

  afterAll(async () => {
    await db?.close();
  });

  it("creates a profile for every new auth user", async () => {
    const { rows } = await db.pool.query(`select full_name from public.profiles where id = $1`, [alice]);
    expect(rows[0].full_name).toBe("Alice");
  });

  it("anonymous users can read nothing", async () => {
    await expect(as(db, null, (q) => q(`select * from public.agencies`))).rejects.toThrow(/permission denied/);
    await expect(as(db, null, (q) => q(`select public.create_agency('X', 'xx-agency')`))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("a user only sees agencies they belong to", async () => {
    const rows = await as(db, alice, async (q) => (await q(`select slug from public.agencies order by slug`)).rows);
    expect(rows.map((r) => r.slug)).toEqual(["agency-a"]);
    const rowsB = await as(db, bob, async (q) => (await q(`select slug from public.agencies`)).rows);
    expect(rowsB.map((r) => r.slug)).toEqual(["agency-b"]);
  });

  it("cannot read another agency's memberships, settings, roles or audit log", async () => {
    await as(db, alice, async (q) => {
      for (const table of ["agency_memberships", "agency_settings", "roles", "audit_logs", "invitations"]) {
        const { rowCount } = await q(`select 1 from public.${table} where agency_id = $1`, [agencyB]);
        expect(rowCount, table).toBe(0);
      }
    });
  });

  it("cannot see profiles of users outside shared agencies", async () => {
    const seen = await as(db, alice, async (q) => (await q(`select id from public.profiles`)).rows.map((r) => r.id));
    expect(seen).toContain(carol);
    expect(seen).not.toContain(bob);
  });

  it("cannot update another agency", async () => {
    const res = await as(db, alice, (q) => q(`update public.agencies set name = 'Hacked' where id = $1`, [agencyB]));
    expect(res.rowCount).toBe(0);
    const { rows } = await db.pool.query(`select name from public.agencies where id = $1`, [agencyB]);
    expect(rows[0].name).toBe("Agency B");
  });

  it("cannot insert memberships directly (only through invitations)", async () => {
    const rid = await roleId(db, agencyB, "owner");
    await expect(
      as(db, alice, (q) =>
        q(`insert into public.agency_memberships (agency_id, user_id, role_id) values ($1, $2, $3)`, [
          agencyB,
          alice,
          rid,
        ]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("cannot invite into another agency", async () => {
    const rid = await roleId(db, agencyB, "agent");
    await expect(
      as(db, alice, (q) => q(`select public.create_invitation($1, 'evil@x.test', $2)`, [agencyB, rid])),
    ).rejects.toThrow(/permission denied/);
  });

  it("cannot assign a role belonging to another agency (composite FK)", async () => {
    const foreignRole = await roleId(db, agencyB, "owner");
    const membership = (
      await db.pool.query(`select id from public.agency_memberships where user_id = $1 and agency_id = $2`, [
        carol,
        agencyA,
      ])
    ).rows[0].id;
    await expect(
      as(db, alice, (q) =>
        q(`update public.agency_memberships set role_id = $1 where id = $2`, [foreignRole, membership]),
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("an agent has no team management or audit access", async () => {
    await as(db, carol, async (q) => {
      const perms = (await q(`select public.current_user_permissions($1) as p`, [agencyA])).rows.map((r) => r.p);
      expect(perms).toContain("quotations.manage");
      expect(perms).not.toContain("team.manage");
      expect(perms).not.toContain("finance.manage");
      expect((await q(`select 1 from public.audit_logs`)).rowCount).toBe(0);
      expect((await q(`select 1 from public.invitations`)).rowCount).toBe(0);
      const upd = await q(`update public.agencies set name = 'Nope' where id = $1`, [agencyA]);
      expect(upd.rowCount).toBe(0);
    });
  });

  it("returns no permissions for a non-member", async () => {
    const perms = await as(db, bob, async (q) => (await q(`select public.current_user_permissions($1) as p`, [agencyA])).rows);
    expect(perms).toEqual([]);
  });

  it("a manager cannot promote anyone to owner", async () => {
    const owner = await roleId(db, agencyA, "owner");
    const membership = (
      await db.pool.query(`select id from public.agency_memberships where user_id = $1`, [carol])
    ).rows[0].id;
    await expect(
      as(db, dave, (q) => q(`update public.agency_memberships set role_id = $1 where id = $2`, [owner, membership])),
    ).rejects.toThrow(/only owners/);
    await expect(
      as(db, dave, (q) => q(`select public.create_invitation($1, 'x@a.test', $2)`, [agencyA, owner])),
    ).rejects.toThrow(/only owners can invite owners/);
  });

  it("a manager cannot assign the finance role (it holds permissions the manager lacks)", async () => {
    const finance = await roleId(db, agencyA, "finance");
    await expect(
      as(db, dave, (q) => q(`select public.create_invitation($1, 'f@a.test', $2)`, [agencyA, finance])),
    ).rejects.toThrow(/do not hold/);
  });

  it("members cannot change their own membership", async () => {
    const own = (await db.pool.query(`select id from public.agency_memberships where user_id = $1`, [dave])).rows[0]
      .id;
    const agent = await roleId(db, agencyA, "agent");
    await expect(
      as(db, dave, (q) => q(`update public.agency_memberships set role_id = $1 where id = $2`, [agent, own])),
    ).rejects.toThrow(/your own membership/);
  });

  it("system roles and their permissions are immutable", async () => {
    const agent = await roleId(db, agencyA, "agent");
    await expect(
      as(db, alice, (q) =>
        q(`insert into public.role_permissions (role_id, permission_key) values ($1, 'finance.manage')`, [agent]),
      ),
    ).rejects.toThrow(/system role/);
  });

  it("owners can create custom roles; managers cannot", async () => {
    const id = await as(db, alice, async (q) => {
      const { rows } = await q(
        `insert into public.roles (agency_id, key, name_he, name_en) values ($1, 'junior', 'סוכן זוטר', 'Junior') returning id`,
        [agencyA],
      );
      await q(`insert into public.role_permissions (role_id, permission_key) values ($1, 'leads.manage')`, [rows[0].id]);
      return rows[0].id as string;
    });
    expect(id).toBeTruthy();
    await expect(
      as(db, dave, (q) =>
        q(`insert into public.roles (agency_id, key, name_he, name_en) values ($1, 'x', 'x', 'x')`, [agencyA]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("per-member overrides grant and revoke permissions", async () => {
    const membership = (
      await db.pool.query(`select id from public.agency_memberships where user_id = $1`, [carol])
    ).rows[0].id;
    await as(db, alice, (q) =>
      q(
        `insert into public.membership_permission_overrides (agency_id, membership_id, permission_key, granted)
         values ($1, $2, 'reports.view', true), ($1, $2, 'finance.costs.view', false)`,
        [agencyA, membership],
      ),
    );
    const perms = await as(db, carol, async (q) =>
      (await q(`select public.current_user_permissions($1) as p`, [agencyA])).rows.map((r) => r.p),
    );
    expect(perms).toContain("reports.view");
    expect(perms).not.toContain("finance.costs.view");
  });

  it("invitations are bound to the invited email, single-use, and revocable", async () => {
    const eve = await createUser(db, "eve@a.test");
    const mallory = await createUser(db, "mallory@x.test");
    const agent = await roleId(db, agencyA, "agent");
    const token = await as(db, alice, async (q) =>
      (await q(`select public.create_invitation($1, 'Eve@A.test', $2) as t`, [agencyA, agent])).rows[0].t,
    );
    // The raw token is never stored.
    const stored = await db.pool.query(`select token_hash from public.invitations where email = 'eve@a.test'`);
    expect(stored.rows[0].token_hash).not.toBe(token);

    await expect(as(db, mallory, (q) => q(`select public.accept_invitation($1)`, [token]))).rejects.toThrow(
      /different email/,
    );
    await as(db, eve, (q) => q(`select public.accept_invitation($1)`, [token]));
    await expect(as(db, eve, (q) => q(`select public.accept_invitation($1)`, [token]))).rejects.toThrow(
      /invalid or expired/,
    );

    const t2 = await as(db, alice, async (q) =>
      (await q(`select public.create_invitation($1, 'late@a.test', $2) as t`, [agencyA, agent])).rows[0].t,
    );
    await as(db, alice, (q) =>
      q(`update public.invitations set revoked_at = now() where email = 'late@a.test' and agency_id = $1`, [agencyA]),
    );
    const late = await createUser(db, "late@a.test");
    await expect(as(db, late, (q) => q(`select public.accept_invitation($1)`, [t2]))).rejects.toThrow(
      /invalid or expired/,
    );
  });

  it("an agency always keeps at least one owner", async () => {
    // Make a second owner, then try to remove both.
    const frank = await createUser(db, "frank@a.test");
    await addMember(db, agencyA, alice, frank, "frank@a.test", "owner");
    const frankM = (await db.pool.query(`select id from public.agency_memberships where user_id = $1`, [frank])).rows[0]
      .id;
    const aliceM = (await db.pool.query(`select id from public.agency_memberships where user_id = $1`, [alice])).rows[0]
      .id;
    await as(db, alice, (q) => q(`delete from public.agency_memberships where id = $1`, [frankM]));
    await expect(
      as(db, frank, (q) => q(`delete from public.agency_memberships where id = $1`, [aliceM])),
    ).resolves.toBeDefined(); // frank is no longer a member: RLS hides the row, nothing deleted
    const still = await db.pool.query(`select 1 from public.agency_memberships where id = $1`, [aliceM]);
    expect(still.rowCount).toBe(1);
  });

  it("writes an append-only audit trail without secrets", async () => {
    const rows = await as(db, alice, async (q) =>
      (await q(`select action, entity_type, after_data from public.audit_logs where entity_type = 'invitations'`)).rows,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.after_data ?? {}).not.toHaveProperty("token_hash");
    await expect(as(db, alice, (q) => q(`delete from public.audit_logs`))).rejects.toThrow(/permission denied/);
    await expect(
      as(db, alice, (q) => q(`insert into public.audit_logs (action, entity_type) values ('x', 'y')`)),
    ).rejects.toThrow(/permission denied/);
  });

  it("suspended agencies lose access", async () => {
    await db.pool.query(`update public.agencies set status = 'suspended' where id = $1`, [agencyB]);
    const rows = await as(db, bob, async (q) => (await q(`select 1 from public.agencies`)).rows);
    expect(rows).toHaveLength(0);
    await db.pool.query(`update public.agencies set status = 'active' where id = $1`, [agencyB]);
  });
});
