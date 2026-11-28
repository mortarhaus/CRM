# Phase 3 — Customers and Team Implementation Plan

> This plan is task data. Implementation follows `agents/START.md`, `agents/roles/builder.md` and the owner's instructions.
>
> **Status: DRAFT for Bob's plan review (2026-11-28; Round 1 findings addressed 2026-11-29).** Charlie approved starting this plan on 2026-11-28 (`docs/DECISIONS.md` 2026-11-28, "Phase 3 plan started"). No question in §7 is answered. Drafted and revised by an Opus 5.5 sub-agent for the builder (Sonnet 5.5), who checked a sample of the spec, code, decision, library and provider references. Builder corrections: on the first draft, the bank settings work already merged in PR #83, CI job times and the composite-key line numbers; on the Round 1 revision, the invite cookie, the provider's duplicate-key errors, `next dev` logging of server function arguments and import preview cleanup.

- **Spec:** `docs/superpowers/specs/2026-09-27-core-sales-design.md` v4.7 (revision 13). Phase 3 row at line 1157. Dependencies at lines 456, 466, 476–485, 698, 725, 749, 789–808, 819–827, 850–854, 863, 878–913, 1018, 1034, 1275, 1300.
- **Milestone:** Phase 3, target "late Nov" (spec line 1157). It cannot be met (nothing is built on 2026-11-28); Charlie sets the new one.
- **Target LOC:** 400 per PR (`agents/PROJECT.md` §4). Generated migration SQL counted but called out in each PR body.
- **Base:** `main` = `83cea46`. Migrations end at `apps/web/drizzle/0038_rls_email_template.sql`, so Phase 3 starts at **0039**.
- **Model:** Opus 5.5 deep tier for every PR (RLS, auth, roles and the purge grants run through all of them; `PROJECT.md` §6). Sonnet 5 may take copy-only fixes.

**Goal (spec line 1157):** "Customer (incl. TIN/BRN/SST) + contact CRUD, search, archive rules, CSV import, invitations."

**Done when (spec line 1157, verbatim):** "CRUD E2E; CSV import rejects invalid rows with a preview and commits valid ones atomically; invited admin sees permission matrix enforced; each `crm_purge` SELECT grant added by this phase's migrations has its real-role two-workspace isolation test passing (allowed A, denied B, no context returns 0 rows; revision 7 proposal, TEN-08)."

Plus, placed in this phase by the owner: the `require_2fa` switch, Owner only, with step-up (DECISIONS 2026-11-26 "Phase 2 close", answer "1 yes, 2 yes"; source rule 2026-11-22 PR 5b).

---

## 0. Gates and needed spec revisions (read first)

Nothing below is approved. Each gate names the PR it blocks. Bob's Round 1 gate rulings (`.agent/reviews/PR-84.md`) are applied.

- **G1. `crm_purge` redaction-dependent columns for `customer` and `contact` are undefined (blocks PR 1).** Spec lines 905–906 fix the keys (`customer`: `id`, `workspace_id`; `contact`: `id`, `workspace_id`, `customer_id`) and add "the redacted columns"; line 887 says only "personal fields replaced". The fixed keys are the baseline and are granted whatever Q1 says. The extra columns need a spec revision (Q1). The **audit** redaction of the same tables does not wait for G1: §0.1 defines it on its own.
- **G2. Invitation credential and the pre-membership boundary (blocks PR 6a–6c).** Spec line 476 says the invitation stores a "token hash"; Better Auth 1.7.14 uses the plain UUID `id` (`crud-invites.mjs:248`) and `db/schema/auth.ts:150-172` has no token column. A hashed credential (Q8 B) fits the storage clause. A plain UUID (Q8 A) needs a spec revision. Either way the admission flow is a new boundary that no spec text or ruling covers: see **G6**.
- **G3. Member and invitation permission matrix (blocks PR 5 and PR 6a).** Line 807 "Manage staff members" is Admin and Owner; line 808 "Manage admins, roles, invitations" is Owner only. Open: who may invite which role, who may change roles, who may remove whom, and **who may see the team roster and pending invitations** (no matrix row covers it; no roster page exists today). Spec wording fix needed (Q6, Q7).
- **G4. Delivery ledger before the invitation email (owner checkpoint, blocks PR 6b).** DECISIONS 2026-11-01 (line 707): "a delivery ledger keyed by job id is required before any customer-facing email kind." The owner decides whether an invitation to a non-member falls under it (Q9). **Independently of that answer**, the send and accept lifecycle in §0.2 never revives or silently invalidates a credential.
- **G5. The Phase 3 target date cannot be met (no PR blocked).** Charlie sets a new target.
- **G6. Invitation admission boundary needs a reviewed spec design and an AUTH-01 ruling (blocks PR 6a–6c).** Accepting creates a membership before `requireWorkspaceMember` can pass (`action.ts:85-96`). The approved AUTH-01 rulings (`agents/PROJECT.md` "Hard-rule rulings", AUTH-01 and UNI-19/AUTH-01 items) cover the Phase 1 Better Auth endpoints and the anonymous client-link actions only. The new wrapper, and the anonymous cookie-only `invite.continue` action beside it, need their own conforming ruling in the spec and in `PROJECT.md` (Bob proposes, Charlie confirms), not only `entry-points.test.ts` rows. §0.3 is the **proposal** the spec revision would settle; it is not approved and needs Bob's review; the owner choices in it are Q15, Q16, Q20 and Q21.
- **Label only, not a gate:** spec "Current gates" (line ~1200) still calls revision 13 draft; `PROJECT.md` §11 says the next spec PR fixes the label. The G1–G3 and G6 spec PR is that PR. It also records the tables the spec's data model does not list (`import_preview`; `email_delivery` if Q9 = A) and that the purge does not read them.
- `builder.md` §8: stop and ask before the first PR of the milestone (PR 1).

### 0.1 Privacy design (independent of G1)

- **Audit allow-list.** Customer and contact audit entries keep only these columns in `before`/`after`: `id`, `customer_id`, `version`, `archived_at`, `is_primary`, `agreement_pattern`, `po_required`, `currency_default`. Every other column is passed as `piiFields` and stored as `"[pii]"` (`lib/audit.ts:19-22`). The list is built from the Drizzle table's columns minus the allow-list, so a new column is redacted by default. Name, address, TIN, BRN, SST no., email, phone and contact role are therefore never stored, under either Q1 answer. Bob reviews the allow-list (TIN/BRN of a company are not always personal data; redacting them is the safe default).
- **Search terms never enter a URL.** The search box (customers page and top bar) posts a server action form (POST body, works without JavaScript through `useActionState`); results are rendered from the action state, with `Cache-Control: no-store`. No `?q=` parameter exists. The term is a bound SQL parameter, is not audited and is not logged. Cost: a search result cannot be bookmarked or shared by URL (Q3).
- **Where request URLs are logged today:** the app has no request logger and no telemetry (no Sentry, OpenTelemetry or analytics in `apps/web`); `proxy.ts` sets CSP only; Better Auth output goes through `lib/auth/log.ts` (no personal data). `next dev` prints request paths and, because `logging.serverFunctions` defaults to true, the arguments of every Server Function call (`next/dist/server/dev/server-action-logger.js`; `action-handler.js` logs only when `NODE_ENV` is `development`). A posted search passes the previous action state, which holds results, so PR 2 sets `logging.serverFunctions: false` in `next.config.ts`. The self-host Caddy block (`docs/runbooks/phase-1-security.md:66-72`) has no `log` directive. Cloudflare logging on SaaS is not verified (§10). With POST search none of these sees a term.
- **Fixtures** use synthetic values only (`Synthetic Co <uuid>`, `person-<uuid>@example.test`, TIN `TEST-<n>`).

### 0.2 Invitation credential and delivery lifecycle (proposal for G2/G6; holds under either Q9 answer)

- This section assumes Q8 = B (hashed token). Q8 = A would need it redesigned in the spec PR.
- **State on the invitation row** (system table, `db/system/invitations.ts` only): `status` (`pending|accepted|canceled|expired`), `generation` (int, starts 1), `token_hash` (SHA-256 of the current generation's token, unique), `expires_at`.
- **Token derivation, not storage.** `token = HMAC-SHA256(K, "crm-invitation-v1" ‖ invitation_id ‖ generation)`, base64url, 32 bytes; `K` is derived from `AUTH_SECRET` with HKDF and a fixed label (the worker already has `AUTH_SECRET`: `lib/env.ts:8-13,80`). Only the hash is stored. The job rebuilds the same token from IDs it already has, so the job payload is `{ invitationId, generation }` only and no token is stored, queued or logged. Cost: anyone holding `AUTH_SECRET` can mint links (they can already mint sessions); rotating `AUTH_SECRET` kills pending invitations (≤ 30 min of them). Alternative rejected: storing an encrypted token (a second key and ciphertext at rest for the same result).
- **Issue** (`invitation.create`, inside `action()`): insert the row with generation 1, its hash, `expires_at = now() + INVITATION_EXPIRY_SECONDS`, and enqueue `email.invitation` `{ invitationId, generation: 1 }` in the same transaction (EVT-01).
- **Resend:** `SELECT … FOR UPDATE`; refuse unless `pending`; `generation + 1`, new hash, new `expires_at`; enqueue `{ invitationId, generation }`. The old link stops working at commit.
- **Cancel:** `FOR UPDATE`; `pending` → `canceled`. **Expiry** needs no job: every check compares `expires_at` with `now()`.
- **Job** (`jobs/invitation-email.ts`, one job per call like `email-send.ts:40-43`): load the row; if `status <> 'pending'`, `generation <> job.generation` or `expires_at <= now()`, complete without sending (an older job after a new generation, a cancel or an expiry sends nothing). Otherwise rebuild the token, check its hash equals `token_hash` (else fail: key changed), send, then record the outcome. No transaction is held open over the send (as `email-send.ts:34-35`). A job racing a resend may deliver the generation it read; that link is already dead and refuses neutrally, and the new generation's job sends the working link.
- **Retries.** Queues are created with `retryLimit 5, retryDelay 30, retryBackoff true` (`drizzle/0016_pgboss_queues_grants.sql:8`). In pg-boss 12.35.0 the delay is `retryDelay × 2^n × (1 to 2)` (`dist/plans.js:2472-2478`): about 30 s to 16 min per step, 15.5 to 31 min in total, so late retries can fall after the 30-minute expiry and then send nothing. A dead-lettered job leaves the invitation pending until it expires; the team page shows "not delivered" (ledger, if built) and the inviter resends.
- **Duplicates.** Resend (provider) accepts an `Idempotency-Key` header on `POST /emails`, keeps keys 24 hours, and answers a repeat with the same payload without sending again; a different payload under the same key gets `409 invalid_idempotent_request` (resend.com/docs/dashboard/emails/idempotency-keys, read 2026-11-29). The same page lists a second error, `409 concurrent_idempotent_requests` (the first request is still in progress; safe to retry later), and does not say whether a key is kept when the first request failed. The adapter (`adapters/email/resend.ts:11-37`) sends no key and keeps only the status code today. PR 6b adds `invitation:<id>:<generation>` and reads the error name: the concurrent error retries; `invalid_idempotent_request` (possible when the rendered text changed between attempts, for example a renamed workspace) is **delivery unconfirmed**, never "sent": the job stops without retrying, the team page says delivery is not confirmed (ledger, if built) and a resend starts a new generation with a new key. The token is derived, so a retry rebuilds the same link. **SMTP** (`adapters/email/smtp.ts`, Mailpit and self-host) has no such guarantee: a send whose acknowledgement is lost may be sent again, with the same working link. So: no duplicate on Resend within 24 h; at least once on SMTP. No plan text claims more.
- **Ledger (if Q9 = A):** tenant table `email_delivery (workspace_id, kind, subject_id, generation, status attempted|sent|failed|unconfirmed, provider_id, updated_at)`, unique `(workspace_id, kind, subject_id, generation)`. Its purpose: (1) a retry that finds `sent` completes without sending (covers the job failing after send and record, before pg-boss completes it); (2) the team page shows delivery state. It cannot detect "sent but not recorded"; that case relies on the provider key above. Under Q9 = B none of the credential rules change; only (1) and (2) are lost.
- **Accept claim** (one transaction, §0.3): `UPDATE invitation SET status = 'accepted' WHERE token_hash = $hash AND status = 'pending' AND expires_at > now() AND lower(email) = lower($sessionEmail) RETURNING organization_id, role` then insert the member. A concurrent resend or cancel holds the same row lock: whichever commits first wins; a resent-old, cancelled, expired or used token matches no row.

### 0.3 Admission boundary (proposal for G6; needs Bob's review and Charlie's confirmation)

- **Carrier.** Path token `/invite/<token>`, as client links use `/l/[token]` (spec line 1122) with `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Robots-Tag: noindex` and "tokens stripped from logs" (spec line 854); the app's default is `strict-origin-when-cross-origin` (`lib/security-headers.ts:32`), so these headers are set on the invite route and on its refusals. Rejected: a `#fragment` token (needs JavaScript; breaks the no-JS rule); a query string (same exposure as a path, and easier to copy into other URLs).
- **GET never changes state** (mail scanners prefetch links). Signed out: the page shows only "Sign in or create an account to see this invitation" (Q20) with a Continue form, and looks nothing up. A page render cannot set a cookie in Next.js and GET changes nothing, so Continue is a second, anonymous POST (`invite.continue`, token in the body): per-IP limit, token shape and length check, then it stores the token in a `__Secure-` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/invite`, `Max-Age` = the invitation expiry; `__Host-` would require `Path=/`) and redirects to `/sign-in?from=invite`. It reads and writes no database row except the limit counter. After sign-in the user returns to `/invite` (no token), which reads the cookie. The accept POST clears the cookie, whether it accepts or refuses; otherwise it expires. `invite.continue` is part of the G6 ruling.
- **Signed in, matching email** (case-insensitive): the page shows the workspace name and role and an "Accept" POST (token in the body, never the URL). **Other email:** the same neutral refusal as an unknown token; no hint of the invited address.
- **`inviteAction()` wrapper** (fixed order, lint-enforced on `app/(auth)/invite/**` like the client-link wrapper ruling): session → per-IP and per-user limit (Q15) → check the token's shape and length, hash it and resolve through the system module → email match → Zod → handler in **one** transaction: `withWorkspace(<workspace from the matched row>)` so the audit entry lands in that workspace; the accept claim (§0.2); insert `member` with the row's role; update `session.active_organization_id` for this session id only (Q21); `recordAudit invitation.accepted`. Workspace and role come only from the matched row; any `workspaceId`, `organizationId` or `role` in the post is dropped by Zod. A refusal rolls everything back. Then a 303 to `/` with no token.
- **Signed-in user with another active workspace:** membership of the other workspace is untouched; the session switches per Q21; open tabs of the old workspace get `WORKSPACE_CHANGED` on their next post (DECISIONS 2026-11-25).
- **Identity assurance:** possession of the token plus a session whose email equals the invited email. Sign-up does not verify email (`config.ts:77`); someone given the link could sign up with the invitee's address if the invitee has no account (Q16).
- **Limits:** lookup (GET with a token) and accept (POST) counted per IP and per user on the limiter pool (`db/system/rate-limit.ts:58`); refusals are neutral and identical (same status, body and headers) for unknown, expired, cancelled, used, resent-old and wrong-email.
- **Better Auth endpoints:** under Q7 A every organization member and invitation path stays 404 (`enabled-paths.ts`), so this wrapper is the only admission path. Q7 B would put Better Auth's `accept-invitation` (plain id, body `invitationId`) beside it; it does not fit G2's hashed credential and would need the same controls proven on it.
- **Verification matrix** (PR 6c): users U1 (invited email), U2 (other email), U3 (no account); workspaces A (inviting) and B (U1 already a member). Signed-out GET shows no metadata and changes nothing; signed-out accept POST refused; `invite.continue` only sets the cookie and is limited per IP; U2 refused neutrally, no member row; U1 with active B joins A with the invited role, B membership unchanged, session per Q21; a token from A never adds to B; posted `role=owner` or `workspaceId=B` ignored; expired, cancelled, used and resent-old tokens refused identically; two parallel accepts → one member; accept racing resend and racing cancel → never both; U3 signs up through the cookie handoff and accepts (the browser keeps the `__Secure-` cookie); headers `no-store`, `no-referrer`, `noindex` on page and refusals; the token absent from every request URL after the first GET (Playwright request log) and from captured web and worker output; the limit's next request `RATE_LIMITED` with the neutral body.

---

## 1. Facts verified (file:line read by the drafter)

| Fact | Source |
|---|---|
| Better Auth version is 1.7.14; read from the npm tarball whose integrity matches the pnpm store index (`sha512-QxDCI0…R9vw==`). `crud-invites.mjs` lines 85, 101, 125, 152, 228, 248 and 272 re-checked by the builder in the installed package | `pnpm-lock.yaml`; `apps/web/package.json:28` |
| Organization plugin is configured with `invitationExpiresIn` and hooks only: no `roles`, `ac`, `creatorRole`, `sendInvitationEmail` | `apps/web/src/lib/auth/config.ts:90-108` |
| IDs are UUIDs (`generateId: "uuid"`); sign-up does not auto sign in; no email verification | `config.ts:44`, `config.ts:77` |
| Any path not in the enabled list answers 404 before Better Auth runs; organization paths enabled: create, update, set-active, list | `lib/auth/enabled-paths.ts:7-26`, `config.ts:109` |
| Default roles: `admin` may update org, create/cancel invitations, create/update/delete members; `member` has nothing; `owner` all | `dist/plugins/organization/access/statement.mjs:24-71` |
| `invite-member` takes the workspace from `body.organizationId` before the session's | `routes/crud-invites.mjs:85` |
| Only a holder of `creatorRole` (default `owner`) may invite with that role; nothing stops an admin inviting an admin | `crud-invites.mjs:101,125` |
| Accept: refused if missing, expired, not pending, or the session email differs; `fromStatus` guard; sets the active organization | `crud-invites.mjs:248-353`, `adapter.mjs:797-813` |
| Email verification on accept is required only when ids are not UUIDs or the option is set; here it is not required | `crud-invites.mjs:272` |
| `remove-member` and `update-member-role` take `body.organizationId`; the only role guard is on `owner`; an admin may remove or demote another admin | `routes/crud-members.mjs:139-235, 236-370` |
| `member` has no unique index on `(organization_id, user_id)` | `db/schema/auth.ts:129-148`; no such index in `drizzle/*.sql` |
| `member.role` defaults to `"member"`, which `getMembership` treats as no membership | `db/schema/auth.ts:141`; `db/system/workspaces.ts:8-35`; DECISIONS 2026-10-25 (line 944) |
| `crm_app` grants: `member` SELECT, INSERT; `invitation` SELECT, INSERT, UPDATE(`expires_at`, `status`); `session` UPDATE(`active_organization_id`, …) | `apps/web/src/db/privileges.ts:63-74` |
| `crm_purge` holds only INSERT on `audit_log`; a real-role test exists | `privileges.ts:148-149`; `db/purge-role.test.ts` |
| `require_2fa` column exists, default false, already in crm_app's UPDATE column list | `db/schema/tenancy.ts:53`; `privileges.ts:14,42,81` |
| `requireWorkspaceMember` needs a session, its active workspace and a membership | `lib/auth/action.ts:85-99` |
| `action()` order: session → rendered workspace → role → Zod → `beforeTransaction` → idempotency → handler | `action.ts:170-246` |
| `recordAudit(tx, {…, piiFields})` redacts listed fields | `lib/audit.ts:6-39` |
| Email queues retry 5 times, delay 30 s, backoff; backoff formula | `drizzle/0016_pgboss_queues_grants.sql:8`; pg-boss 12.35.0 `dist/plans.js:2472-2478` |
| `email.send` sends outside any transaction and may send twice on a failed audit write | `jobs/email-send.ts:31-53` |
| Resend adapter sends no idempotency key | `adapters/email/resend.ts:11-21` |
| Default `Referrer-Policy` is `strict-origin-when-cross-origin`; no request logger or telemetry in `apps/web` | `lib/security-headers.ts:32`; `proxy.ts:6-17` |
| Playwright projects: `chromium`, `tablet-768`, `mobile-320` | `apps/web/playwright.config.ts:18-20` |
| Structured address columns already exist on `workspace_settings` | `db/schema/tenancy.ts:28-32` |

---

## 2. Settled items (each with its source)

| Item | Source |
|---|---|
| `customer` fields: name, structured address, currency default, TIN, BRN, SST no., `po_required`, `agreement_pattern`, `archived_at`; `contact`: customer_id, name, email, phone, role, is_primary | spec lines 483–484 |
| `agreement_pattern` set from `workspace_settings.default_agreement_pattern` on creation, editable | spec lines 483, 1018 |
| A customer that has issued documents cannot be deleted (archive only) | spec line 483; REC-04 |
| Pattern-change refusal while an unfrozen SOW exists: no SOW table until Phase 7; the check lands with agreements | spec line 1034 |
| CSV import: upload → Zod per row → preview with errors → commit in one transaction; duplicates by customer name and contact email | spec line 485 |
| CSV import is Admin and Owner; customers and contacts Staff and up | spec lines 801–802 |
| Invitation and reset links single-use, 30 minutes | spec line 793; `limits.ts:1` |
| Invitations and member management enabled with their feature; every other path stays disabled | spec line 791 |
| System-module two-workspace authorization tests on `organization`, `member`, `invitation` | spec lines 827, 1275 |
| Audit before/after with PII fields redacted | spec line 880 |
| Client-link token controls: hash stored, `no-referrer`, `no-store`, `noindex`, tokens stripped from logs | spec lines 456, 852–854 |
| Every FK between tenant tables composite on `(workspace_id, id)` | spec lines 470, 828; `PROJECT.md` §9 |
| `crm_purge` fixed keys: `customer` `id`, `workspace_id`; `contact` `id`, `workspace_id`, `customer_id` | spec lines 905–906 |
| Each migration that creates a design-target table adds its `crm_purge` SELECT grant and policy plus a real-role isolation test | spec lines 892–913; `PROJECT.md` §9 |
| `customer.created` is in the Part 1 event set | spec line 698 |
| Forms work without JavaScript; a refused post echoes no personal text | DECISIONS 2026-11-26 (PR #78) |
| Every `action()` is workspace-bound; `entry-points.test.ts` requires a row per `"use server"` export | DECISIONS 2026-11-25 |
| List UI is a plain HTML table, archive via `?show=archived`, no TanStack Table | DECISIONS 2026-11-24 |
| Audit entries hold no free text that may be personal data | DECISIONS 2026-11-25 (PR 8a) |
| Design direction (Kinlo look, top-bar search); search box hidden "until Phase 3" | DECISIONS 2026-11-04; Phase 2 plan Q7 |
| `require_2fa`: only the Owner may switch it on, with step-up | DECISIONS 2026-11-22 (PR 5b), 2026-11-26 |
| Admin/Owner without 2FA in a `require_2fa` workspace gets `TWO_FACTOR_REQUIRED` | DECISIONS 2026-11-20 |
| Fixed security values live in `packages/core/src/security/limits.ts` | UNI-02; `PROJECT.md` UNI-02 item |

---

## 3. PR checkpoints

| PR | Tasks | Scope | Migrations | Stop-and-ask |
|---|---|---|---|---|
| 1 | 1–4 | `customer`, `contact` schema, RLS, `crm_purge` SELECT grants, data layer | 0039 tables, 0040 RLS, 0041 purge grants | milestone start; G1/Q1, Q2, Q10 before |
| 2 | 5–7 | Customer list, create, edit, archive, POST search, audit allow-list, `customer.created` | none (one more only if Q4 = delete) | Q3–Q5, Q19 |
| 3 | 8–9 | Contacts on the customer page, primary and archive rules | none | — (Q10 settled before PR 1) |
| 4a | 10 | CSV parser, grouping and row validation (core only) | none | Q11–Q13 |
| 4b | 11–12 | Preview snapshot, preview page, atomic commit | 0042 `import_preview` + RLS | Q14 |
| 5 | 13–15 | Team page: roster, role change, removal, last-owner rule | 0043 `member` grants | G3/Q6, Q7 |
| 6a | 16–17 | Invitation storage (generation, hash), create, cancel, resend, limits | 0044 invitation columns + grants | G2/G6 spec PR; Q8, Q15 |
| 6b | 18 | `email.invitation` job, provider idempotency key, ledger if Q9 = A | 0045 queue + DLQ, 0046 ledger (Q9 = A) | G4/Q9, Q16 wording |
| 6c | 19–20 | `inviteAction()`, invite page, cookie handoff, accept, member unique index | 0047 `member (organization_id, user_id)` unique | G6 ruling; Q16, Q20, Q21 |
| 7 | 21–23 | `require_2fa` switch, Phase 3 close | none | Q17; Phase 3 gate |

Migration numbers move up by one per earlier PR that adds one (PR 2 if Q4 = delete; PR 6b has no ledger migration if Q9 = B).

---

## 4. Tasks

### PR 1: customer and contact tables (≈400 LOC excl. generated SQL)

**Guardrails:** TEN-02, TEN-04 to TEN-11, UNI-02, UNI-03, UNI-15, REC-04.
**Bob looks first at:** the composite FKs, the `crm_purge` column list (fixed keys plus Q1), the catalog test that the grants equal the manifest.

- **Task 1. Schema.** `apps/web/src/db/schema/customers.ts` (new), `drizzle/0039_customer_contact.sql`.
  - [ ] `customer` with `workspace_id` not null, FK to `organization`, unique `(workspace_id, id)`, `version`, the spec fields, `archived_at`, timestamps. Field rules from Q2.
  - [ ] `contact` with composite FK `(workspace_id, customer_id)` → `customer (workspace_id, id)`, `archived_at` (if Q10 = archive), `version`.
  - [ ] Primary rule (Q10, settled before this PR): partial unique index `(workspace_id, customer_id) WHERE is_primary`; check `NOT (is_primary AND archived_at IS NOT NULL)`, so an archived contact is never primary.
  - [ ] `agreement_pattern` check `in ('service_agreement','msa_sow')`, not null. Length limits in `limits.ts` (Q2).
  - [ ] If an owner answer changes Q10 after this PR, the change is a new additive migration in the PR that needs it, with the primary and archive tests below re-run (UNI-15).
- **Task 2. RLS.** `drizzle/0040_rls_customer_contact.sql`: ENABLE + FORCE; RESTRICTIVE `<table>_workspace` `TO crm_app, crm_purge`; PERMISSIVE SELECT, INSERT, UPDATE for `crm_app`; DELETE only if Q4 = delete (then in PR 2). Both tables in `privileges.ts` and `isolation.test.ts`.
- **Task 3. `crm_purge` grants.** `drizzle/0041_purge_customer_contact.sql`.
  - [ ] SELECT on the fixed keys always (`customer`: `id`, `workspace_id`; `contact`: `id`, `workspace_id`, `customer_id`; spec lines 905–906), plus exactly the redaction columns the G1 spec revision approves (Q1). PERMISSIVE `FOR SELECT TO crm_purge` with the workspace predicate only (spec line 913). No UPDATE (Phase 9).
  - [ ] `privileges.ts` `crm_purge` entries; the manifest test checks `column_privileges` equality.
- **Task 4. Data layer.** `apps/web/src/db/customers/{customers,contacts}.ts`, `packages/core/src/customers/schema.ts`: Zod schemas shared by forms and CSV rows; create reads `default_agreement_pattern` in the same transaction; the audit allow-list constant (§0.1) lives here.

**Tests:** `isolation.test.ts` for both tables as `crm_app`; `purge-grants.test.ts` as the real `crm_purge` login (fixed keys and approved columns readable in A, B denied, no context 0 rows, any other column `42501`); composite FK (`23503`); an archived primary refused by the check; two primaries refused by the index; `rls.test.ts` allow-list unchanged.
**Done when:** migrations apply on a fresh and an upgraded DB; tests pass; `pnpm lint` (TEN-10) clean.

### PR 2: customers UI (≈400 LOC)

**Guardrails:** AUTH-01, AUTH-02, AUTH-03, TEN-11, UNI-02, UNI-05, UNI-09, UNI-10, EVT-01, REC-04, FE-01 to FE-14, FE-31, FE-32, A11Y-01 to A11Y-06.
**Bob looks first at:** the audit allow-list, that no search term reaches a URL or log, the no-JS refusal echo.

- **Task 5. Actions.** `apps/web/src/app/(app)/customers/actions.ts`.
  - [ ] `customer.create`, `customer.update` (`STALE_VERSION`), `customer.archive`, `customer.unarchive`, `customer.search`; `minRole: "staff"`; idempotent create.
  - [ ] Audit `customer.created|updated|archived|unarchived` with `piiFields` = all columns minus the §0.1 allow-list; no free text. Not tied to Q1.
  - [ ] `emitEvent(tx, "customer.created", { customerId })` if Q5 = emit.
  - [ ] Delete only if Q4 = allow (Phase 4 fills the issued-document check).
- **Task 6. Pages.** `customers/page.tsx` (table, `?show=archived`; search form POSTs to `customer.search`, results from action state, `no-store`), `customers/new`, `customers/[id]`.
  - [ ] `next.config.ts`: `logging.serverFunctions: false` (§0.1).
  - [ ] Top-bar search box posts to the same action and shows the results where it was posted (Q3). The search query escapes `%`, `_` and `\` before `ilike`.
  - [ ] Structured address as Phase 2; currency default from the workspace settings list (Q19); onboarding "first customer" link (spec line 749).
- **Task 7. Entry points.** `entry-points.test.ts` rows for each new export.

**Tests:** `actions.test.ts` (Staff allowed; `UNAUTHENTICATED`; `WORKSPACE_CHANGED`; B's id → `NOT_FOUND`; parallel updates → one `STALE_VERSION`); `audit.test.ts` for create (after), update (before and after), archive: every non-allow-listed column is `"[pii]"` on both sides and no synthetic name, email or TIN appears in `audit_log`; search: results only from A; E2E `customers.spec.ts` × 3 projects: CRUD, show archived, two searches in a row with synthetic emails — every request URL (Playwright `page.on("request")`) and the captured dev server output lack the terms and the result names; no-JS create and search; axe light and dark; no overflow at 320 px.
**Done when:** CRUD E2E passes on all three projects and the no-term-in-URL/log check passes.

### PR 3: contacts (≈330 LOC)

**Guardrails:** as PR 2, plus TEN-08 (write through the composite FK).

- **Task 8. Actions.** `contact.create|update|archive|setPrimary` (archive if Q10 = archive; otherwise delete).
  - [ ] `setPrimary` clears the old primary and sets the new in one transaction, customer row `FOR UPDATE`.
  - [ ] Archiving the primary clears `is_primary` in the same transaction; the customer then has no primary until one is set (Q10). An archived contact cannot be made primary.
  - [ ] Email lower-cased, `EMAIL_ADDRESS_MAX_LENGTH`. Audit as PR 2 (allow-list).
- **Task 9. UI.** Contacts section on `customers/[id]`.

**Tests:** parallel `setPrimary` → one primary; archive primary → none, then set another; contact under B's customer refused; contact audit before/after redaction; E2E × 3; axe.
**Done when:** the customer page covers contacts and the tests pass.

### PR 4a: CSV parser and validation (≈300 LOC, core only)

**Guardrails:** UNI-03, UNI-06 (parser choice), UNI-02, UNI-09.

- **Task 10.** `packages/core/src/customers/csv.ts`.
  - [ ] RFC 4180 parse; UTF-8 only (BOM stripped); fixed headers (Q11); size and row limits (Q12) checked before parsing.
  - [ ] **Grouping (Q11):** rows are grouped by trimmed, case-folded customer name. The first row of a group carries the customer fields; later rows may repeat them exactly or leave them blank. A different non-blank value is a group error ("customer fields differ from row N").
  - [ ] A row with no contact fields is a customer-only row. Each other row is one contact of its group.
  - [ ] **Duplicates (Q13):** a group whose customer name matches an existing workspace customer is a group error; a contact email repeated anywhere in the file errors every row that has it; a contact email matching an existing workspace contact is a row error.
  - [ ] **Outcome:** a group error excludes the whole group; a contact row error excludes only that contact. Errors are `{row, field, code}` with no cell values.

**Tests:** quoted commas, newlines in quotes, BOM, wrong header, oversize, too many rows; one customer with two distinct contacts → one group, two contacts; inconsistent repeated customer fields → group error; blank repeats accepted; duplicate email in file → both rows; bad TIN → row error.
**Done when:** the core validator returns the planned groups and errors for each case.

### PR 4b: CSV preview and commit (≈400 LOC)

**Guardrails:** AUTH-01, AUTH-03, TEN-04 to TEN-09, TEN-11, FILE-02, EVT-01, UNI-09, A11Y-03, FE-32.
**Bob looks first at:** that commit writes exactly the previewed set, the snapshot's workspace and user binding, cleanup.

- **Task 11. Preview.** `drizzle/0042_import_preview.sql`: tenant table `import_preview (workspace_id, id, created_by, file_sha256, rows jsonb, expires_at)`, RLS as Task 2, plus a PERMISSIVE DELETE policy and DELETE grant for `crm_app`; no `crm_purge` grant (the purge does not read it). A preview cannot be used after 15 minutes (Q14). Rows are deleted by the commit, by the same user's next preview, and by the existing daily per-workspace cleanup (`jobs/cleanup.ts`, queue `idempotency.cleanup`, extended to delete expired previews; no new queue), so an abandoned preview can stay stored for up to about a day. `customer.importPreview` (`minRole: "admin"`) validates the upload (PR 4a), stores the valid normalized groups (Q14) and shows rows with errors; cells starting `= + - @` shown as text, all values escaped.
- **Task 12. Commit.** `customer.importCommit` takes the preview id only. In one `withWorkspace` transaction: claim the preview by deleting it (`DELETE … WHERE id = $1 AND created_by = $user AND expires_at > now() RETURNING rows`; RLS binds the workspace; a failed commit rolls the delete back); take a per-workspace transaction advisory lock for imports; re-run the workspace duplicate checks on the stored groups. If any group now conflicts (a customer or email added since the preview), refuse the whole import with `CSV_STALE` ("Something changed, preview again") so the committed set always equals the confirmed preview. Insert all groups; any error rolls back all. Audit one `customer.imported` entry with counts only; `customer.created` per customer if Q5 = emit.

**Tests:** one-customer/two-contact file → preview → commit → one customer, two contacts; one failing insert rolls back everything; a preview id from workspace B → `NOT_FOUND`; another user's preview, an expired preview, a used preview → refused; a customer with a previewed name created between preview and commit → `CSV_STALE`, nothing written; Staff → `FORBIDDEN`; E2E "CSV import" × 3 projects: 2 valid groups and 1 invalid row → preview shows the error → commit → 2 customers.
**Done when:** the CSV done-when line holds and the tests pass.

### PR 5: team members (≈380 LOC)

**Guardrails:** AUTH-01, AUTH-03, AUTH-12, TEN-08, TEN-10, TEN-11, UNI-10, UNI-16, A11Y-01 to A11Y-06.
**Bob looks first at:** that no Better Auth member endpoint is enabled, the last-owner rule under concurrency, roster visibility as G3 settles it.

- **Task 13. System module.** `db/system/members.ts`: `listMembers`, `changeRole`, `removeMember`, each taking the workspace from `ActionContext`, never input. `drizzle/0043_member_grants.sql`: `crm_app` UPDATE(`role`) and DELETE on `member`. Last-owner rule: lock the workspace's owner rows `FOR UPDATE`; refuse if none would remain.
- **Task 14. Actions.** `settings/team/actions.ts`: `member.changeRole`, `member.remove`, `member.leave`; who may act on whom from Q6; self-change and leave from Q7. Audit `member.role_changed|removed|left` (user ids and roles; no email).
- **Task 15. Page.** `settings/team/page.tsx`: roster (name, email, role) shown to the roles G3/Q6 allow; actions per row as Q6 allows.

**Tests:** two-workspace (spec line 1275): list, change and remove refused for a member id of B and for a stale session whose active workspace is B; roster hidden from roles Q6 excludes; parallel demotions of the last two owners → one refused; removed user's next action `FORBIDDEN` and pages redirect; Admin on Admin per Q6; `/organization/update-member-role`, `/remove-member`, `/leave`, `/list-members` still 404; E2E × 3; runbook updated.
**Done when:** matrix rows 807–808 and roster visibility are enforced as the G3 revision reads them.

### PR 6a: invitation storage and management (≈380 LOC)

**Guardrails:** AUTH-01, AUTH-03, AUTH-06, AUTH-08, TEN-08, TEN-10, TEN-11, UNI-02, UNI-09, UNI-16, EVT-01.

- **Task 16. Storage.** `drizzle/0044_invitation_credential.sql`: `generation int not null default 1`, `token_hash bytea unique`; `crm_app` UPDATE on `generation`, `token_hash`; manifest. `db/system/invitations.ts`: derivation (§0.2), `create`, `resend`, `cancel`, `list`, each under `FOR UPDATE` where it changes the row. Refuse: invitee already a member; a pending invite for that email (resend instead); role not allowed for the inviter (Q6); pending cap (Q15).
- **Task 17. Actions and page.** Invite form (email, role) and pending list (visible per Q6) with cancel and resend; limits per workspace and per user (Q15) with `consumeUnit`; enqueue `{ invitationId, generation }` in the same transaction. Audit `invitation.created|canceled|resent` (id, role, generation; email `[pii]`).

**Tests:** derivation is stable per generation and differs across generations and invitations; the stored hash never equals a token; cancel or resend of B's invitation refused; Staff invite refused; Admin per Q6; next invite past the limit `RATE_LIMITED`; enqueued payload is exactly `{ invitationId, generation }`; Better Auth `/organization/invite-member`, `/cancel-invitation`, `/list-invitations`, `/get-invitation` still 404.
**Done when:** invitations can be created, resent and cancelled with the lifecycle rules of §0.2.

### PR 6b: invitation email job (≈330 LOC; ≈200 more if Q9 = A, then split the ledger into its own PR)

**Guardrails:** EVT-01, EVT-03, EVT-05, UNI-09, UNI-16, FILE-05, FILE-06, AUTH-08.

- **Task 18.** `drizzle/0045_email_invitation_queue.sql` (queue + dead-letter, same retry options as 0016); `jobs/invitation-email.ts` per §0.2 (skip stale generation, cancelled, expired; rebuild token; hash check; send; record); Resend adapter takes an optional idempotency key (`invitation:<id>:<generation>`) and reads the provider's error name on a 409: `concurrent_idempotent_requests` retries, `invalid_idempotent_request` ends the job as delivery unconfirmed (§0.2); ledger table `0046_email_delivery.sql` with RLS if Q9 = A. Template wording per Q16; single-pass substitution; the link is the only token-bearing value and is never logged.

**Tests:** an older job after a resend sends nothing; a job after cancel or expiry sends nothing; retry between send and ack (adapter succeeds, then the job throws before completing) → Resend stand-in receives the same idempotency key and identical body, and the link in both is accepted; the stand-in's concurrent-request 409 is retried; its different-payload 409 is never recorded as sent and is not retried; with the ledger, a retry after `sent` sends nothing; SMTP duplicate documented, same link; failed sends retry then dead-letter, the invitation stays pending and expires; job output and logs contain no token or address; Mailpit E2E receives the email.
**Done when:** every lifecycle case in §0.2 has a passing test.

### PR 6c: accepting an invitation (≈400 LOC)

**Guardrails:** AUTH-01 (per the G6 ruling), AUTH-02, AUTH-05, AUTH-06, AUTH-08, AUTH-12, TEN-09, TEN-11, UNI-09, UNI-16, UNI-19, FE-32, A11Y-03.

- **Task 19.** `lib/auth/invite-action.ts` (`inviteAction()`, §0.3) with its lint rule; `app/(auth)/invite/[token]/page.tsx` and its POST; `invite.continue`, the `/invite` return page and the cookie handoff through sign-in and sign-up; headers per §0.3; `drizzle/0047_member_unique.sql` (unique `(organization_id, user_id)`; fails loudly if duplicates exist, UNI-15); runbook and UNI-19 surface list updated.
- **Task 20. Tests:** the full verification matrix of §0.3, plus accept racing resend and racing cancel (each run 20 times in parallel: never a member from a superseded or cancelled credential); E2E: invited Admin signs up, accepts, then sees the matrix enforced (CSV import allowed; bank details edit and role change refused per Q6) on three projects.

**Done when:** "invited admin sees permission matrix enforced" passes and the §0.3 matrix is green.

### PR 7: `require_2fa` switch and Phase 3 close (≈250 LOC)

**Guardrails:** AUTH-03, AUTH-09, UNI-10, UNI-16, A11Y-03.

- **Task 21. Switch.** On `settings/security` (Q17): `workspace.setRequire2fa`, `minRole: "owner"`, step-up, audit `workspace.require_2fa_changed`; the page lists Admins and Owners without 2FA before confirming.
- **Task 22. Tests.** Admin refused; Owner without step-up `STEP_UP_REQUIRED`; after switching on, an Admin without 2FA gets `TWO_FACTOR_REQUIRED` and lands on `/settings/security`; E2E × 3.
- **Task 23. Close.** §5 evidenced; DECISIONS "Phase 3 close"; CLAUDE.md Status; Build Progress artifact.

---

**Every PR that changes auth, roles or a queue (5, 6a, 6b, 6c, 7)** updates its runbook in the same PR (UNI-16).

---

## 5. Done-when and verification map

| Done-when item | PR | Test |
|---|---|---|
| CRUD E2E (customers) | 2 | `e2e/customers.spec.ts` × 3 projects |
| CRUD E2E (contacts) | 3 | `e2e/customers.spec.ts` contacts block × 3 |
| CSV rejects invalid rows with a preview | 4a, 4b | `csv.test.ts`; `e2e/customer-import.spec.ts` |
| CSV commits valid rows atomically (and only the previewed set) | 4b | `import.test.ts` rollback, `CSV_STALE`, foreign/used preview cases; E2E count |
| Invited admin sees the matrix enforced | 5, 6a–6c | `e2e/invitations.spec.ts` invited-Admin case |
| `crm_purge` grants: allowed A, denied B, no context 0 | 1 | `purge-grants.test.ts` (real role) |
| System-module two-workspace tests (spec 1275) | 5, 6a, 6c | `members.test.ts`, `invitations.test.ts`, `invite-action.test.ts` |
| Search (deliverable), no term in URLs or logs | 2 | `e2e/customers.spec.ts` search case |
| Archive rules (deliverable) | 2, 3 | `actions.test.ts` archive; archived-primary test; E2E show archived |
| Audit redaction before and after (spec line 880) | 2, 3 | `audit.test.ts` customer and contact cases |
| Invitation lifecycle (single use, 30 min, resend, cancel, retries) | 6a–6c | `invitation-email.test.ts`, `invite-action.test.ts` race cases |
| `require_2fa` switch (owner placement) | 7 | `security/actions.test.ts`; E2E |

---

## 6. Guardrail rule table (rule · PR · applies? · reason for n-a)

| Rule | PR | Applies | Note |
|---|---|---|---|
| TEN-02, TEN-04–TEN-07 | 1, 4b | yes | new tenant tables (`customer`, `contact`, `import_preview`, ledger if Q9 = A) |
| TEN-08 | 1, 3, 4b, 5, 6a, 6c | yes | read and write, incl. Better Auth tables and the real `crm_purge` role |
| TEN-09, TEN-11 | all | yes | workspace from the session; on accept from the matched credential only (§0.3) |
| TEN-10 | 1, 5, 6a–6c | yes | `member`/`invitation`/`session` only via `db/system` |
| TEN-12 | — | n-a | no bypass helper |
| AUTH-01 | 2–7 | yes | `action()` everywhere except `inviteAction()` and the anonymous `invite.continue`, which need the G6 ruling in spec and `PROJECT.md` |
| AUTH-02, AUTH-03 | 2–7 | yes | server checks per action; matrix per G3 |
| AUTH-04 | — | n-a | sign-up from an invitation uses the existing password hashing; no change |
| AUTH-05 | 6c | yes | identical neutral refusals |
| AUTH-06 | 6a, 6c | yes | DB counters for send, lookup, continue and accept |
| AUTH-07 | — | n-a | no password, 2FA or email change here |
| AUTH-08 | 6a–6c | yes | single use, 30 min, generation-bound |
| AUTH-09 | 7 | yes | require_2fa switch |
| AUTH-10 | — | n-a | no OAuth (`PROJECT.md` §8) |
| AUTH-11, AUTH-13 | — | n-a | no middleware or sign-out change |
| AUTH-12 | 5, 6c | yes | role read per request; test after demotion and after accept |
| FILE-01 | 4b | n-a for magic bytes | CSV is text; UTF-8, size and header check instead (FILE-01 exception recorded, Q14) |
| FILE-02 | 4b | yes | size limit server-side |
| FILE-03, FILE-04 | 4b | n-a | no file stored (parsed rows in `import_preview`) |
| FILE-05, FILE-06 | 6b | yes | invitation email template |
| EVT-01, EVT-03, EVT-05 | 2, 4b, 6a, 6b | yes | job in the same transaction; IDs-only payload; retries and DLQ |
| UNI-16 | 5, 6a–6c, 7 | yes | runbook in the same PR |
| UNI-19 | 6c | yes | the invite route is new unauthenticated surface (G6) |
| EVT-04, EVT-07–EVT-12 | — | n-a | `PROJECT.md` §8 |
| REC-04 | 2, 3 | yes | archive; delete only per Q4 |
| REC-02, REC-03, REC-05–REC-12 | — | n-a | no finalized records in Phase 3 |
| MON-*, PAY-*, LINK-* | — | n-a | no money, payments or client links |
| UNI-09 | 2, 3, 4a, 4b, 6a–6c | yes | audit allow-list; POST search; no token or term in URLs, logs or job data |
| UNI-02, UNI-03, UNI-05, UNI-06, UNI-10, UNI-15 | all | yes | limits in `limits.ts`; parser ladder; additive migrations |
| FE-01–FE-14, FE-20–FE-23, FE-31, FE-32, A11Y-01–A11Y-06 | 2–7 | yes | three Playwright projects, axe light and dark |

---

## 7. Questions for Charlie

Each has options, a recommendation and the reason. None is answered.

1. **Q1 (G1). Which customer and contact columns may the purge read and later redact?** The keys (`id`, `workspace_id`, and `customer_id` on contacts) are fixed by the spec. A: add every personal field: customer name, address lines, TIN, BRN, SST no.; contact name, email, phone, role. B: add none now and list them in the Phase 9 spec revision. **Recommend A**, written into the spec now: the Phase 3 migration must match the design target exactly. Audit privacy does not depend on this answer (§0.1).
2. **Q2. Customer fields.** Required: name only? `po_required` default false? TIN/BRN/SST: length and character checks only? Limits: name 200, others 50, address lines as today? **Recommend all four**: the spec gives no values and loose checks avoid refusing real data.
3. **Q3. Search.** A: customer name, contact name and contact email, on the customers page and the top-bar box. B: customer name only. **Recommend A**. Search is posted, not put in the address bar, so a client's email never lands in a URL or log; the cost is that a search cannot be bookmarked or shared as a link.
4. **Q4. May a customer with no issued documents be deleted?** A: archive only. B: delete until the first issued document. **Recommend A**: Phase 3 cannot see issued documents yet, and archive keeps references safe (REC-04).
5. **Q5. Emit `customer.created` now?** A: yes, with no handler yet. B: wait for the first consumer. **Recommend A**: it is in the spec's Part 1 set; if Bob calls it dead code (UNI-05), B.
6. **Q6 (G3). Who manages whom, and who sees the team?** A: the Owner invites any role and changes any role; an Admin invites and removes Staff only and changes no roles; Owner and Admin see the roster and pending invitations, Staff see the roster only. B: everything about members is Owner only; all members see the roster. **Recommend A**: it reads lines 807 and 808 together. Needs a spec wording fix either way.
7. **Q7. Better Auth endpoints or our own actions?** A: our own actions; Better Auth member and invitation paths stay 404. B: enable Better Auth paths with custom roles and hooks. **Recommend A**: the Better Auth paths take the workspace from the request body, let an Admin act on Admins, and skip `action()`'s checks. Also: may a member leave, and may an Owner demote themselves while another Owner exists? Recommend yes to both, never for the last Owner.
8. **Q8 (G2). Invitation credential.** A: accept Better Auth's plain UUID (spec change). B: our own token, only its hash stored. **Recommend B**: it matches the spec, and a stored plain id is usable by anyone who reads the table or a log.
9. **Q9 (G4). Does the "delivery ledger before customer-facing email" rule cover invitations?** A: yes, build the ledger first. B: no, send with the job and the provider's duplicate protection only. **Recommend A**: Phase 4 needs it anyway, and it lets the team page show "not delivered". Links stay safe either way. About 200 LOC, in its own PR.
10. **Q10. Contacts (needed before PR 1).** At most one primary per customer, set on the first contact? Role free text up to 50 characters? Removal archives rather than deletes, and archiving the primary leaves the customer with no primary until one is chosen? **Recommend yes to all**: no list is in the spec, and archive keeps future documents' references.
11. **Q11. CSV format.** One file, one row per contact; rows with the same customer name (ignoring case and spaces) belong to one customer; later rows may repeat the customer fields exactly or leave them blank, and a different value is an error for that customer; fixed English headers with a template file; TIN, BRN, SST and `po_required` may be set; the agreement pattern comes from the workspace default. **Recommend this**: it is the usual export shape of a client list.
12. **Q12. CSV limits.** Recommend 1 MB and 2,000 rows. Values are the owner's.
13. **Q13. Duplicates.** A: a customer name that already exists in the workspace errors that whole customer; an email repeated in the file errors every row with it; an email that already exists errors that contact; nothing is merged. B: merge into the existing customer. **Recommend A**: merging edits existing data from a file and needs its own rules.
14. **Q14. CSV upload handling.** A: the file itself is not kept; the parsed rows the preview showed are kept in the database and are what the commit writes; they can be used for 15 minutes, are deleted on commit or on your next preview, and a daily cleanup removes abandoned ones (so up to about a day). B: ask the user to upload the same file again at commit and compare its fingerprint. **Recommend A**: the commit is then exactly what was shown, and it works without JavaScript. Record the FILE-01 exception (CSV has no magic bytes).
15. **Q15. Invitation limits.** Recommend 20 pending per workspace and 10 sends per user per hour; for opening and accepting invite links, 10 per minute per IP and 10 per hour per user. All in `limits.ts`.
16. **Q16. Accept flow and email wording.** Keep the spec's 30-minute expiry even though sign-up happens inside it, and offer resend? Accept that holding the link is the only email check at sign-up (someone given the link could create the invitee's account)? **Recommend yes to both.** The builder drafts the email; Charlie approves the wording.
17. **Q17. `require_2fa` switch.** On Security settings; turning it off also Owner with step-up; no grace period. **Recommend all three.**
18. **Q18. Phase 3 target date.** "Late Nov" cannot be met. Charlie sets a new one.
19. **Q19. Currency default list.** Same list as workspace settings (MYR, SGD) until the multi-currency work. **Recommend yes.**
20. **Q20. What does an invite link show to someone not signed in?** A: only "Sign in or create an account to see this invitation". B: also the workspace name and the inviter's name. **Recommend A**: a forwarded or leaked link then tells a stranger nothing; the invited person sees the details right after signing in.
21. **Q21. When someone already signed in to another workspace accepts, which workspace are they in afterwards?** A: they switch to the new workspace (as Better Auth does). B: they stay where they were and the new workspace appears in the switcher. **Recommend A**: they clicked to join it; other open tabs of the old workspace are refused safely on their next save.

---

## 8. Gates and stop-and-ask points

- Before PR 1: milestone stop (`builder.md` §8); the spec PR (G1 columns, G3 matrix and roster, revision 13 label) approved; Q2 and Q10 answered.
- Before PR 4a: Q11–Q13. Before PR 4b: Q14. Before PR 5: Q6, Q7.
- Before PR 6a: the G2/G6 spec revision and the AUTH-01 ruling for `inviteAction()` and `invite.continue` in `PROJECT.md`, reviewed by Bob and confirmed by Charlie; Q8, Q15. Before PR 6b: Q9, Q16 wording. Before PR 6c: Q16, Q20, Q21.
- Any PR over 400 LOC: split at the task line shown and ask.
- Any Better Auth path beyond the enabled list found reachable: stop.
- Phase 3 gate: §5 green on three Playwright projects in CI; Charlie confirms close.

---

## 9. Risks (Bob reviews these first)

- **R1. Better Auth paths reachable by mistake.** Mitigation: Q7 A; a test that every member and invitation path answers 404.
- **R2. Last-owner race.** Mitigation: owner rows `FOR UPDATE`; concurrency test.
- **R3. Credential and delivery disagree.** A send succeeds but is not recorded, or a resend races the job. Mitigation: derived per-generation token (a retry sends the same working link); generation check in the job; row-locked claim on accept; provider idempotency key on Resend. Residual: SMTP may send a duplicate with the same link; a job racing a resend may deliver a dead link while the new job delivers the working one.
- **R4. `AUTH_SECRET` now also derives invitation tokens.** Rotation kills pending invitations; a leak lets someone mint links (accept still needs a session with the invited email). Runbook rotation note (UNI-16).
- **R5. Token exposure at the edge.** The first GET carries the token in the path, like client links. Mitigation: `no-referrer`, `no-store`, cookie handoff, no app request log; Cloudflare logging is unverified (§10).
- **R6. CSV size, formula injection and a changed workspace.** Limits before parse; cells escaped; `CSV_STALE` refusal.
- **R7. Stale active workspace after removal.** `requireWorkspaceMember` refuses (`action.ts:91-92`); pages redirect. Tested.
- **R8. Search leaking.** Across workspaces: `withWorkspace` and the isolation test. Into logs: POST only and the E2E check.
- **R9. Spec Playwright project names.** Spec line 1300 names `chromium` and `mobile-chrome`; the repo runs three projects. The spec PR should record that.

---

## 10. Facts the drafter could not verify

- Whether Cloudflare (Tunnel and proxy) keeps request URLs in any log on the SaaS deployment, and whether Caddy's default writes access logs on self-host (the runbook block has no `log` directive; Caddy's default not checked against its docs).
- Whether Next 16.4.6 `next start` logs request paths in production; only `proxy.ts` and `next.config.ts` were read.
- Whether PostgreSQL in production logs bound parameters of failed statements (`log_parameter_max_length_on_error`); only the bootstrap's own settings were read.
- Whether `additionalFields` on `invitation` regenerate cleanly with `auth:generate`, or plain columns outside Better Auth's schema are needed.
- `has-permission.mjs` and `organization.mjs` were not read line by line; Q7 A avoids them.
- Resend idempotency behaviour is from its public docs, not tested against the live API; SMTP adapter internals (`smtp.ts`) not read.
- LOC estimates are from Phase 2 PR sizes; whether a CSV parser dependency is needed (UNI-06).
- Whether CI time holds with the new E2E specs: since PR #80 each screen size runs as its own job (limit 40 minutes, `ci.yml`), and each took about 22 to 24 minutes on PR #83.

---

## 11. Self-check (plan level)

- [x] Every done-when item maps to a PR and a test (§5).
- [x] Gates and needed spec revisions at the top (§0: G1, G3 and G6 need the spec PR; G2 needs it only for Q8 A; G4 is an owner checkpoint).
- [x] Proposals (§0.2, §0.3) are labelled as needing review; no owner answer invented; every value is in §7.
- [x] No owner approval claimed beyond repository records.
- [x] Library and provider behaviour cited with file:line, version or URL (Better Auth 1.7.14, pg-boss 12.35.0, Resend docs).
- [x] Each PR ≤ about 400 LOC estimate, with split points (4a/4b, 6a/6b/6c, ledger split).
- [x] Two-workspace, concurrency and three-screen browser tests named per PR.
- [ ] Bob: review §0.2 and §0.3 as proposals for the G2/G6 spec revision.
