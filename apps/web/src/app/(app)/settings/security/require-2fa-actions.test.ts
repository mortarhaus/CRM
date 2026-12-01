import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startDatabase, type TestDatabase } from "@/test/postgres";
import { rendered } from "@/test/rendered";

// Phase 3 plan Tasks 22 and 23: the require_2fa switch through action() on the real crm_app role. Step-up is a step_up
// row for the signed-in session, as verifyStepUp writes it (its code check is tested in lib/auth/step-up.test.ts).
let databaseUrl = "";
vi.mock("@/lib/env", () => ({ getEnv: () => ({ DATABASE_URL: databaseUrl }) }));
let signedIn: { userId: string; sessionId: string; workspaceId: string; twoFactor: boolean } | null = null;
vi.mock("@/lib/auth/session", () => ({
  getCurrentSession: async () =>
    signedIn && {
      user: { id: signedIn.userId, twoFactorEnabled: signedIn.twoFactor },
      session: { id: signedIn.sessionId, activeOrganizationId: signedIn.workspaceId },
    },
}));

const actions = await import("./require-2fa-actions");
const setRequire2fa = rendered(actions.setRequire2fa, () => signedIn?.workspaceId);
const { ActionRefusedError, requireWorkspaceMember } = await import("@/lib/auth/action");
const { listAdminsWithoutTwoFactor } = await import("@/db/system");

let database: TestDatabase;
let admin: postgres.Sql;
let workspaceId = "";

async function createWorkspace(): Promise<string> {
  const [org] = await admin<{ id: string }[]>`
    insert into organization (name, slug, created_at) values ('security', ${`security-${randomUUID()}`}, now()) returning id`;
  if (!org) throw new Error("workspace not created");
  await admin`insert into workspace_settings (workspace_id, country) values (${org.id}, 'MY')`;
  return org.id;
}

async function addMember(role: string, options: { twoFactor?: boolean; workspace?: string; name?: string } = {}): Promise<string> {
  const [user] = await admin<{ id: string }[]>`
    insert into "user" (name, email, two_factor_enabled)
    values (${options.name ?? "Member"}, ${`member-${randomUUID()}@example.test`}, ${options.twoFactor ?? true}) returning id`;
  if (!user) throw new Error("user not created");
  await admin`insert into member (organization_id, user_id, role, created_at)
    values (${options.workspace ?? workspaceId}, ${user.id}, ${role}, now())`;
  return user.id;
}

// Signs a member in (2FA on unless twoFactor is false); with stepUp, this session passed a code check just now.
async function signInAs(
  role: string,
  options: { stepUp?: boolean; twoFactor?: boolean; workspace?: string; userId?: string } = {},
): Promise<string> {
  const workspace = options.workspace ?? workspaceId;
  const userId = options.userId ?? (await addMember(role, { twoFactor: options.twoFactor ?? true, workspace }));
  const sessionId = randomUUID();
  signedIn = { userId, sessionId, workspaceId: workspace, twoFactor: options.twoFactor ?? true };
  if (options.stepUp) await admin`insert into step_up (workspace_id, session_id, verified_at) values (${workspace}, ${sessionId}, now())`;
  return userId;
}

async function settings(workspace = workspaceId) {
  const [row] = await admin<{ require_2fa: boolean; version: number }[]>`
    select require_2fa, version from workspace_settings where workspace_id = ${workspace}`;
  if (!row) throw new Error("no settings row");
  return row;
}

const audits = (workspace = workspaceId) => admin<{ actor_user_id: string; before: unknown; after: unknown }[]>`
  select actor_user_id, before, after from audit_log
  where workspace_id = ${workspace} and action = 'workspace.require_2fa_changed' order by created_at`;

async function switchTo(value: boolean) {
  await admin`update workspace_settings set require_2fa = ${value} where workspace_id = ${workspaceId}`;
}

const ask = (value: "on" | "off" | string) => {
  const form = new FormData();
  form.set("require2fa", value);
  return setRequire2fa(null, form);
};

async function refusal(run: Promise<unknown>): Promise<string | null> {
  try {
    await run;
    return null;
  } catch (error) {
    if (error instanceof ActionRefusedError) return error.status;
    throw error;
  }
}

beforeAll(async () => {
  database = await startDatabase();
  databaseUrl = database.appUrl;
  admin = postgres(database.adminUrl, { max: 1, onnotice: () => {} });
});

beforeEach(async () => {
  workspaceId = await createWorkspace();
});

afterAll(async () => {
  const cache = globalThis as typeof globalThis & { crmDb?: { sql: { end(): Promise<void> } } };
  await cache.crmDb?.sql.end();
  cache.crmDb = undefined;
  await admin?.end();
  await database?.stop();
});

describe("setRequire2fa", () => {
  it.each(["admin", "staff"])("refuses a member with role %s, even with step-up (FORBIDDEN), and changes nothing", async (role) => {
    await signInAs(role, { stepUp: true });
    const before = await settings();
    expect(await ask("on")).toEqual({ ok: false, status: "FORBIDDEN" });
    expect(await settings()).toEqual(before);
    expect(await audits()).toHaveLength(0);
  });

  it.each([
    { from: false, asked: "on" },
    { from: true, asked: "off" },
  ])("refuses an Owner without step-up when switching $asked (STEP_UP_REQUIRED), and changes nothing", async ({ from, asked }) => {
    await switchTo(from);
    await signInAs("owner");
    const before = await settings();
    expect(await ask(asked)).toEqual({ ok: false, status: "STEP_UP_REQUIRED" });
    expect(await settings()).toEqual(before);
    expect(await audits()).toHaveLength(0);
  });

  it("refuses an Owner without 2FA, even with a step-up row (TWO_FACTOR_REQUIRED): the switch cannot lock them out", async () => {
    await signInAs("owner", { stepUp: true, twoFactor: false });
    const before = await settings();
    expect(await ask("on")).toEqual({ ok: false, status: "TWO_FACTOR_REQUIRED" });
    expect(await settings()).toEqual(before);
    expect(await audits()).toHaveLength(0);
  });

  it("switches on, then off, for an Owner with step-up, auditing each change", async () => {
    const ownerId = await signInAs("owner", { stepUp: true });
    const { version } = await settings();
    expect(await ask("on")).toEqual({ ok: true, status: "DONE", data: { version: version + 1, require2fa: true } });
    expect(await settings()).toEqual({ require_2fa: true, version: version + 1 });
    expect(await ask("off")).toEqual({ ok: true, status: "DONE", data: { version: version + 2, require2fa: false } });
    expect(await settings()).toEqual({ require_2fa: false, version: version + 2 });
    expect(await audits()).toEqual([
      { actor_user_id: ownerId, before: { require_2fa: false, version }, after: { require_2fa: true, version: version + 1 } },
      { actor_user_id: ownerId, before: { require_2fa: true, version: version + 1 }, after: { require_2fa: false, version: version + 2 } },
    ]);
  });

  it("writes and audits nothing when the asked-for value is already stored (a stale or repeated post)", async () => {
    await switchTo(true);
    await signInAs("owner", { stepUp: true });
    const before = await settings();
    expect(await ask("on")).toEqual({ ok: true, status: "DONE", data: { version: before.version, require2fa: true } });
    expect(await settings()).toEqual(before);
    expect(await audits()).toHaveLength(0);
  });

  it("applies two concurrent posts one after the other: the second finds the value stored and writes nothing", async () => {
    await signInAs("owner", { stepUp: true });
    const { version } = await settings();
    const results = await Promise.all([ask("on"), ask("on")]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(await settings()).toEqual({ require_2fa: true, version: version + 1 });
    expect(await audits()).toHaveLength(1);
  });

  it("refuses a value that is not on or off (INVALID_INPUT)", async () => {
    await signInAs("owner", { stepUp: true });
    expect(await ask("true")).toEqual({ ok: false, status: "INVALID_INPUT", fields: ["require2fa"] });
  });

  it("acts only in the session's workspace: another workspace's Owner is refused, and the Owner of both changes one", async () => {
    const other = await createWorkspace();
    // An Owner of the other workspace only, whose session names this one: not a member here.
    await signInAs("owner", { stepUp: true, workspace: other });
    signedIn = signedIn && { ...signedIn, workspaceId };
    expect(await ask("on")).toEqual({ ok: false, status: "FORBIDDEN" });
    expect(await settings()).toEqual(expect.objectContaining({ require_2fa: false }));

    // The Owner of both, stepped up in both, switches it on in this workspace: the other is untouched.
    const ownerId = await signInAs("owner", { stepUp: true });
    await admin`insert into member (organization_id, user_id, role, created_at) values (${other}, ${ownerId}, 'owner', now())`;
    await admin`insert into step_up (workspace_id, session_id, verified_at) values (${other}, ${signedIn?.sessionId ?? ""}, now())`;
    const otherBefore = await settings(other);
    expect(await ask("on")).toEqual(expect.objectContaining({ ok: true, status: "DONE" }));
    expect(await settings()).toEqual(expect.objectContaining({ require_2fa: true }));
    expect(await settings(other)).toEqual(otherBefore);
    expect(await audits(other)).toHaveLength(0);
    expect(await audits()).toHaveLength(1);
  });
});

describe("after the switch is on (TWO_FACTOR_REQUIRED, DECISIONS 2026-11-20)", () => {
  it("refuses an Admin without 2FA whatever the minimum role, and lets Staff without 2FA and an Admin with 2FA through", async () => {
    await signInAs("owner", { stepUp: true });
    expect(await ask("on")).toEqual(expect.objectContaining({ ok: true }));

    await signInAs("admin", { twoFactor: false });
    expect(await refusal(requireWorkspaceMember("staff"))).toBe("TWO_FACTOR_REQUIRED");
    expect(await refusal(requireWorkspaceMember("admin"))).toBe("TWO_FACTOR_REQUIRED");

    await signInAs("staff", { twoFactor: false });
    expect(await refusal(requireWorkspaceMember("staff"))).toBeNull();
    await signInAs("admin");
    expect(await refusal(requireWorkspaceMember("admin"))).toBeNull();
  });
});

describe("listAdminsWithoutTwoFactor (shown before the switch is turned on)", () => {
  it("lists this workspace's Admins and Owners without 2FA only, by name", async () => {
    await addMember("owner", { name: "Owner With" });
    await addMember("owner", { name: "Zara Owner", twoFactor: false });
    await addMember("admin", { name: "Ali Admin", twoFactor: false });
    await addMember("staff", { name: "Sam Staff", twoFactor: false });
    await addMember("admin", { name: "Other Admin", twoFactor: false, workspace: await createWorkspace() });
    const listed = await listAdminsWithoutTwoFactor(workspaceId);
    expect(listed.map((person) => person.name)).toEqual(["Ali Admin", "Zara Owner"]);
    expect(await listAdminsWithoutTwoFactor("not-a-uuid")).toEqual([]);
  });
});
