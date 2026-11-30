# Phase 3 — Customers and Team Implementation Plan

> This plan is task data. Implementation follows `agents/START.md`, `agents/roles/builder.md` and the owner's instructions.
>
> **Status: DRAFT for Bob's plan review (2026-11-28; Round 1 findings addressed 2026-11-29; Round 2 findings addressed 2026-11-29; owner answers folded in 2026-11-30).** Charlie approved starting this plan on 2026-11-28 (`docs/DECISIONS.md` 2026-11-28, "Phase 3 plan started"). Charlie answered Q22–Q25 on 2026-11-29, all A (`docs/DECISIONS.md`), and Q1–Q21 on 2026-11-30, each as the plan recommended, with Q18 "just ASAP" (chat: "all recommended, Q1: but past invoice still need to be remain for tax purposes right? Q18: just ASAP"). Charlie answered Q26 (yes, the FILE-01 exception for CSV uploads) and Q27 (A) later on 2026-11-30 (`docs/DECISIONS.md`). Every question Q1–Q27 is answered. Still open: the email wording (Q16), the spec revision and the AUTH-01 ruling. Drafted and revised by an Opus 5.5 sub-agent for the builder (Sonnet 5.5), who checked a sample of the spec, code, decision, library and provider references. Builder corrections: on the first draft, the bank settings work already merged in PR #83, CI job times and the composite-key line numbers; on the Round 1 revision, the invite cookie, the provider's duplicate-key errors, `next dev` logging of server function arguments and import preview cleanup; on the Round 2 revision, the invite pages' referrer policy (it blocked the form posts), the invitation switch in the test stack (CI runs the production image), the logging check for paths not yet deployed, and smaller points on name keys, purge placeholders and expired pending invitations; on the Q1–Q21 fold-in, the 6c-1/6c-2 split (the ledger is the part that moves), decision references by heading instead of line number, the Q20 sentence on the signed-out pages and Q27; then the Q26 and Q27 answers.

- **Spec:** `docs/superpowers/specs/2026-09-27-core-sales-design.md` v4.7 (revision 13). Phase 3 row at line 1157. Dependencies at lines 456, 466, 476–485, 698, 725, 749, 789–808, 819–827, 850–854, 863, 878–913, 1018, 1034, 1275, 1300.
- **Milestone:** Phase 3, spec target "late Nov" (spec line 1157), not met. Charlie's target: "ASAP" (Q18, 2026-11-30); no date is set.
- **Target LOC:** 400 per PR (`agents/PROJECT.md` §4). Generated migration SQL counted but called out in each PR body.
- **Base:** `main` = `83cea46`. Migrations end at `apps/web/drizzle/0038_rls_email_template.sql`, so Phase 3 starts at **0039**.
- **Model:** Opus 5.5 deep tier for every PR (RLS, auth, roles and the purge grants run through all of them; `PROJECT.md` §6). Sonnet 5 may take copy-only fixes.

**Goal (spec line 1157):** "Customer (incl. TIN/BRN/SST) + contact CRUD, search, archive rules, CSV import, invitations."

**Done when (spec line 1157, verbatim):** "CRUD E2E; CSV import rejects invalid rows with a preview and commits valid ones atomically; invited admin sees permission matrix enforced; each `crm_purge` SELECT grant added by this phase's migrations has its real-role two-workspace isolation test passing (allowed A, denied B, no context returns 0 rows; revision 7 proposal, TEN-08)."

Plus, placed in this phase by the owner: the `require_2fa` switch, Owner only, with step-up (DECISIONS 2026-11-26 "Phase 2 close", answer "1 yes, 2 yes"; source rule 2026-11-22 PR 5b).

---

## 0. Gates and needed spec revisions (read first)

The owner choices behind G1–G5 are answered (§7); the spec revision and the G6 ruling are not approved. Each open gate names the PR it blocks. Bob's Round 1 gate rulings (`.agent/reviews/PR-84.md`) are applied.

- **G1. `crm_purge` redaction-dependent columns for `customer` and `contact` (blocks PR 1 until the spec revision is approved).** Spec lines 905–906 fix the keys (`customer`: `id`, `workspace_id`; `contact`: `id`, `workspace_id`, `customer_id`) and add "the redacted columns"; line 887 says only "personal fields replaced". Q1 = A chooses the columns: customer name, address lines, TIN, BRN, SST no.; contact name, email, phone, role. The spec revision writes them down; redaction stays limited to customers with no issued documents (spec line 887, policy line 913). The **audit** redaction of the same tables does not wait for G1: §0.1 defines it on its own.
- **G2. Invitation credential (closed by Q8 = B).** Spec line 476 says the invitation stores a "token hash"; Better Auth 1.7.14 uses the plain UUID `id` (`crud-invites.mjs:248`) and `db/schema/auth.ts:150-172` has no token column. Q8 = B (our own token, only its hash stored) fits the storage clause, so G2 needs no spec change. The admission flow is still a new boundary that no spec text or ruling covers: see **G6**.
- **G3. Member and invitation permission matrix (blocks PR 5 and PR 6d until the spec revision is approved).** Line 807 "Manage staff members" is Admin and Owner; line 808 "Manage admins, roles, invitations" is Owner only. Q6 = A and Q7 = A choose: the Owner invites any role and changes any role; an Admin invites and removes Staff only and changes no roles; Owner and Admin see the roster and pending invitations, Staff see the roster only; a member may leave; an Owner may demote themselves while another Owner exists; never the last Owner. Line 808 lists invitations as Owner only, so the spec wording must change to allow an Admin's Staff invitations; the spec revision records the matrix and roster rows.
- **G4. Delivery ledger before the invitation email (closed by Q9 = A).** DECISIONS 2026-11-01, "Phase 1 PR 8" test email entry, known gap: "a delivery ledger keyed by job id is required before any customer-facing email kind." Q9 = A: invitations fall under it, so the ledger is built in PR 6c-2, which merges before the first producer (6d), so no invitation email can be enqueued in production before the ledger exists (§3). The send and accept lifecycle in §0.2 never revives or silently invalidates a credential.
- **G5. The Phase 3 target date (closed by Q18).** "Late Nov" was not met; Charlie's answer is "ASAP", with no date. No PR is blocked.
- **G6. Invitation admission boundary (blocks PR 6a–6e; part (b) also blocks switching invitations on in production).**
  - **(a) Reviewed spec design and AUTH-01 ruling.** Accepting creates a membership before `requireWorkspaceMember` can pass (`action.ts:85-96`). The approved AUTH-01 rulings (`agents/PROJECT.md` "Hard-rule rulings", AUTH-01 and UNI-19/AUTH-01 items) cover the Phase 1 Better Auth endpoints and the anonymous client-link actions only; the theme route reading (DECISIONS 2026-11-04, "Phase 2 PR 1" item (3)) covers a signed-in, cookie-only route that touches no database row. The new `inviteAction()` wrapper and the anonymous `POST /invite/continue` route handler (§0.3; it writes the rate-limit counter, so the theme reading does not cover it) need their own conforming ruling in the spec and in `PROJECT.md` (Bob proposes, Charlie confirms), not only `entry-points.test.ts` rows. §0.3 is the **proposal** for that ruling; the owner choices in it are answered (Q15, Q16, Q20, Q21 as recommended; Q23–Q25: A); the email wording (Q16) is still to be approved.
  - **(b) Logging safety of the first request (prerequisite, §0.4).** The first GET of an invite link carries the credential in its path. Before any real invitation is sent or accepted on a deployment path, that path must pass the synthetic-token check of §0.4, and the code refuses to switch invitations on for any path not listed as verified (§0.4 "Enforcement"). The spec revision states this rule.
- **Label only, not a gate:** spec "Current gates" (line ~1200) still calls revision 13 draft; `PROJECT.md` §11 says the next spec PR fixes the label. The G1, G3 and G6 spec PR is that PR. It also names the CSV upload beside the PDF, PNG, JPG magic-byte rule at line 864 (Q26 = yes), and records the tables the spec's data model does not list (`import_preview`; `email_delivery`, Q9 = A) and that the purge does not read them.
- `builder.md` §8: stop and ask before the first PR of the milestone (PR 1).

### 0.1 Privacy design (independent of G1)

- **Audit allow-list.** Customer and contact audit entries keep only these columns in `before`/`after`: `id`, `customer_id`, `version`, `archived_at`, `is_primary`, `agreement_pattern`, `po_required`, `currency_default`. Every other column is passed as `piiFields` and stored as `"[pii]"` (`lib/audit.ts:19-22`). The list is built from the Drizzle table's columns minus the allow-list, so a new column (including `name_key`, §0.5) is redacted by default. Name, address, TIN, BRN, SST no., email, phone and contact role are therefore never stored. Bob reviews the allow-list (TIN/BRN of a company are not always personal data; redacting them is the safe default).
- **Search terms never enter a URL.** The search box (customers page and top bar) posts a server action form (POST body, works without JavaScript through `useActionState`); results are rendered from the action state, with `Cache-Control: no-store`. No `?q=` parameter exists. The term is a bound SQL parameter, is not audited and is not logged. Cost: a search result cannot be bookmarked or shared by URL (accepted, Q3 = A). Fields searched (Q3 = A): customer name, contact name and contact email, on the customers page and the top-bar box.
- **Where request URLs and values are logged today:** the app has no request logger and no telemetry (no Sentry, OpenTelemetry or analytics in `apps/web`); the image sets `NEXT_TELEMETRY_DISABLED=1` (`docker/Dockerfile:6,30`); `proxy.ts` sets CSP only; Better Auth output goes through `lib/auth/log.ts` (no personal data). In Next 16.4.6 the incoming-request logger exists only in the development server (`next/dist/server/dev/log-requests.js:28-59`, called only from `server/dev/next-dev-server.js:365`, skipped when `logging` is `false`); it prints `METHOD url status` for every request unless `logging.incomingRequests` is `false` or an `ignore` pattern matches `request.url` (`log-requests.js:28-42`; schema `server/config-schema.js:754-759`). It also prints Server Function arguments (`logging.serverFunctions`, default on). The production server has no request logger; it writes errors with `console.error` (`server/next-server.js:436,1452`). So PR 2 sets `logging.serverFunctions: false`, and PR 6b adds `logging.incomingRequests: { ignore: [/^\/invite\//] }`. The self-host Caddy block (`docs/runbooks/phase-1-security.md:66-72`) has no `log` directive; Caddy writes access logs only when that directive is set, and then includes the request URI (caddyserver.com/docs/caddyfile/directives/log, read 2026-11-29). On SaaS, TLS ends at Cloudflare, which therefore sees every URL; its HTTP request log dataset carries `ClientRequestURI` (developers.cloudflare.com/logs/reference/log-fields/zone/http_requests/, read 2026-11-29); whether that dataset or any other Cloudflare log is kept for this zone is not verified (§10).
- **Database logging.** PostgreSQL 17 defaults: `log_statement = none`, `log_min_duration_statement = -1`, `log_parameter_max_length_on_error = 0` (no bound values in error messages), `log_min_error_statement = ERROR` (the failing statement text is logged; with bound parameters it shows `$1`, not the value). A unique violation's `DETAIL` line, however, prints the key value (`Key (…)=(…) already exists`), whatever the parameter settings; `log_error_verbosity = terse` omits `DETAIL`. The app does not change these settings (only the bootstrap, inside its own transaction: `db/bootstrap.ts:46-50`). What production servers actually use is checked in PR 2 (Task 7a).
- **Fixtures** use synthetic values only (`Synthetic Co <uuid>`, `person-<uuid>@example.test`, TIN `TEST-<n>`).

### 0.2 Invitation credential and delivery lifecycle (proposal for the G6 spec revision; Q8 = B, Q9 = A)

- Q8 = B: our own token, only its hash stored.
- **State on the invitation row** (system table without RLS, `db/system/invitations.ts` only): `status` (`pending|accepted|canceled`), `issuance_id` (uuid, unique, replaced by every resend; each value is never reused or changed), `token_hash` (SHA-256 of the current issuance's token, unique), `expires_at`. "Expired" is never written: it is `status = 'pending' AND expires_at <= clock_timestamp()`, computed when read.
- **Token derivation, not storage.** `token = HMAC-SHA256(K, "crm-invitation-v1" ‖ issuance_id)`, base64url, 32 bytes; `K` is derived from `AUTH_SECRET` with HKDF and a fixed label (the worker already has `AUTH_SECRET`: `lib/env.ts:9-16,80`). Only the hash is stored; the database never receives the token itself, only its hash as a bound parameter, so a logged parameter is not a usable credential. Cost: anyone holding `AUTH_SECRET` can mint links (they can already mint sessions); rotating `AUTH_SECRET` kills pending invitations (≤ 30 min of them). Alternative rejected: storing an encrypted token (a second key and ciphertext at rest for the same result).
- **Job data follows the queue contract.** `enqueueJob(tx, "email.invitation", { workspaceId, invitationId, issuanceId }, { id: stableJobId("email.invitation", issuanceId) })`: every key ends in `Id`, every value is a uuid, `workspaceId` is present (`jobs/enqueue.ts:29-33,49-58`); `workspaceId` is the transaction's (`currentWorkspaceId()`), never input. The stable job id makes a repeated enqueue of one issuance one job. No counter, token or address is queued.
- **Issue** (`invitation.create`, inside `action()`): insert the row with a new `issuance_id`, its hash and `expires_at = clock_timestamp() + INVITATION_EXPIRY_SECONDS`, and enqueue the job in the same transaction (EVT-01).
- **Resend:** `SELECT … WHERE id = $id AND organization_id = $ctxWorkspace FOR UPDATE`; then, in later statements: refuse unless `pending` (expired-but-pending may be resent; that is what resend is for); new `issuance_id`, new hash, `expires_at = clock_timestamp() + INVITATION_EXPIRY_SECONDS` (evaluated after the lock, so a lock wait does not shorten the new link); enqueue for the new issuance. The old link stops working at commit.
- **Cancel:** same lock; `pending` → `canceled`. No expiry check is needed (cancelling an expired invitation is harmless).
- **Job** (`jobs/invitation-email.ts`, one job per call like `email-send.ts:40-43`; parses `{ workspaceId, invitationId, issuanceId }` with Zod): one system-module read `WHERE id = $invitationId AND organization_id = $workspaceId AND issuance_id = $issuanceId AND status = 'pending' AND expires_at > clock_timestamp()`. No row → complete without sending: this covers a job for a foreign workspace (the row is in another organization), a superseded issuance (resent), a cancel, an acceptance and an expiry. The read takes no lock and so never waits; `clock_timestamp()` is the moment of the read. It is only a sending filter: a link that expires while the email is in flight is refused at accept, which is the authoritative check. Otherwise rebuild the token from `issuanceId`, check its hash equals `token_hash` (else fail: key changed), send, then write the audit entry (and ledger row) under `withWorkspace(workspaceId)`, the workspace just proven to own the row (TEN-09). No transaction is held open over the send (as `email-send.ts:34-35`).
- **Retries.** Queues are created with `retryLimit 5, retryDelay 30, retryBackoff true` (`drizzle/0016_pgboss_queues_grants.sql:8`; same options for the new queue, as `0032`). In pg-boss 12.35.0 the delay is `retryDelay × 2^n × (1 to 2)` (`dist/plans.js:2472-2478`): about 30 s to 16 min per step, 15.5 to 31 min in total, so late retries can fall after the 30-minute expiry and then send nothing. A dead-lettered job leaves the invitation pending until it expires; the team page shows "not delivered" (ledger) and the inviter resends.
- **Duplicates.** Resend (provider) accepts an `Idempotency-Key` header on `POST /emails`, keeps keys 24 hours, and answers a repeat with the same payload without sending again; a different payload under the same key gets `409 invalid_idempotent_request` (resend.com/docs/dashboard/emails/idempotency-keys, read 2026-11-29). The same page lists a second error, `409 concurrent_idempotent_requests` (the first request is still in progress; safe to retry later), and does not say whether a key is kept when the first request failed. The adapter (`adapters/email/resend.ts:11-37`) sends no key and keeps only the status code today. PR 6c-1 adds `invitation:<issuanceId>` and reads the error name: the concurrent error retries; `invalid_idempotent_request` (possible when the rendered text changed between attempts, for example a renamed workspace) is **delivery unconfirmed**, never "sent": the job stops without retrying, the team page says delivery is not confirmed (ledger) and a resend starts a new issuance with a new key. The token is derived, so a retry rebuilds the same link. **SMTP** (`adapters/email/smtp.ts`, Mailpit and self-host) has no such guarantee: a send whose acknowledgement is lost may be sent again, with the same working link. So: no duplicate on Resend within 24 h; at least once on SMTP. No plan text claims more.
- **Ledger (Q9 = A):** tenant table `email_delivery (workspace_id, kind, subject_id, status attempted|sent|failed|unconfirmed, provider_id, updated_at)`, unique `(workspace_id, kind, subject_id)`, where `subject_id` is the issuance id. Its purpose: (1) a retry that finds `sent` completes without sending (covers the job failing after send and record, before pg-boss completes it); (2) the team page shows delivery state. It cannot detect "sent but not recorded"; that case relies on the provider key above. That decision keys the ledger "by job id"; here the job id is `stableJobId("email.invitation", issuanceId)`, one per issuance, so keying by issuance id is the same key in another form (the spec revision says so).
- **Accept claim** (one transaction, §0.3). Before it, a read-only resolve (`token_hash` → `organization_id`) picks the workspace for `withWorkspace`; it is not trusted for anything else. Inside `withWorkspace(<that workspace>)`:
  1. `SELECT id, role FROM invitation WHERE token_hash = $hash AND organization_id = $ws FOR UPDATE` (no row → neutral refusal).
  2. In a **later statement**, after the lock is held: `UPDATE invitation SET status = 'accepted' WHERE id = $id AND status = 'pending' AND expires_at > clock_timestamp() AND lower(email) = lower($sessionEmail) RETURNING organization_id, role` (no row → neutral refusal, roll back).
  3. Insert `member` with the returned role; update this session's `active_organization_id` (Q21 = A: the user switches to the new workspace); `recordAudit invitation.accepted`. All in the same transaction.
  - **Why lock first.** `now()` is the transaction start and stays fixed through a lock wait (PostgreSQL 17, "Current Date/Time"). A single `UPDATE … WHERE … expires_at > clock_timestamp()` is not enough either: the predicate is evaluated when the row is first scanned, before the wait, and PostgreSQL re-checks it after the wait only if the lock holder changed the row. A holder that only locked the row (a resend that was refused, a cancel that rolled back) leaves the earlier evaluation in place. Comparing in a statement that runs after the lock is held gives the time at the claim. A concurrent resend or cancel takes the same row lock: whichever commits first wins; a resent-old, cancelled, expired or used token matches no row.
- **Every expiry check in this plan** follows the same rule: authoritative checks lock first and compare with `clock_timestamp()` in a later statement (accept above; import preview commit, Task 12); non-authoritative checks are named as such (the job's sending filter, the `/invite` page's display, the team page's "expired" label); deadlines are computed with `clock_timestamp()` after any lock (issue, resend). No check uses `now()`.

### 0.3 Admission boundary (proposal for G6; needs Bob's review and Charlie's confirmation)

- **Carrier.** Path token `/invite/<token>`, as client links use `/l/[token]` (spec line 1122). Every `/invite` response and refusal sets `Referrer-Policy: strict-origin`, `Cache-Control: no-store` and `X-Robots-Tag: noindex`, and tokens are stripped from logs (§0.4). `strict-origin` sends at most the origin as referrer, so the token path never leaves in a `Referer`, also on same-origin requests (the app default, `strict-origin-when-cross-origin`, `lib/security-headers.ts:32`, would send it there). Spec line 854's `no-referrer` (client links) is **not** used here: under it a browser sends `Origin: null` on an ordinary form post (Fetch standard, "append a request Origin header"), so the `Origin` check of `/invite/continue` and Next's server action check (`next/dist/server/app-render/action-handler.js`, which compares `null` with the host) would refuse every no-JavaScript post. The G6 spec revision records the invite headers; client-link forms in Phases 6–7 meet the same problem and need their own answer. Rejected: a `#fragment` token (needs JavaScript; breaks the no-JS rule); a query string (same exposure as a path, and easier to copy into other URLs). The first GET is the only request whose URL holds the token; §0.4 covers what may log it.
- **GET never changes state** (mail scanners prefetch links). `/invite/<token>` renders the same static page for everyone, signed in or not, and looks nothing up: "Continue to see this invitation" (wording: Q27 = A) and a plain form whose `action` is the fixed path **`/invite/continue`**, with the token in a hidden field. A server action cannot be used here: without JavaScript it posts to the current page URL (and with JavaScript to the current path), which would send the credential in a second request URL.
- **`POST /invite/continue`** (route handler, anonymous; part of the G6 ruling). Fixed order: invitations switched on (§0.4), else neutral refusal → `Origin` equals the `APP_URL` origin, else 403 (as `(app)/theme/route.ts:11-13`; route handlers get none of Next's server action origin check) → body is form data, else 400 → per-IP limit (Q15) → token shape and length → set the token in a `__Secure-` cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/invite`, `Max-Age` = the invitation expiry; `__Host-` would require `Path=/`) → 303 to `/invite` if signed in, else to `/sign-in?from=invite`, which shows exactly "Sign in or create an account to see this invitation" (Q20 = A) (sign-in, including its two-factor step, and sign-up return to `/invite`). It reads and writes no row except the limit counter, and never logs or echoes the token. The cookie path covers `/invite` and `/invite/continue` only.
- **`/invite`** (tokenless page, reads the cookie). Signed out: the same Q20 sentence and sign-in prompt. Signed in, matching email (case-insensitive): the workspace name and role, and an "Accept" form, a server action through `inviteAction()` that posts to `/invite` (tokenless) and reads the token from the cookie, never the body or URL; Next's server action origin check applies. **Other email, or no valid pending invitation:** the same neutral refusal as an unknown token; no hint of the invited address. The page's lookup is read-only and counted per IP and per user.
- **`inviteAction()` wrapper** (fixed order, lint-enforced on `app/(auth)/invite/**` like the client-link wrapper ruling): invitations switched on → session → per-IP and per-user limit (Q15) → token from the cookie: shape and length, hash, resolve the workspace (§0.2) → Zod (the form carries no fields that matter; any `workspaceId`, `organizationId` or `role` is dropped) → the accept claim (§0.2) in one `withWorkspace` transaction, so the audit entry lands in that workspace. Workspace and role come only from the locked row. A refusal rolls everything back. The cookie is cleared on accept and on refusal; otherwise it expires. Then a 303 to `/` with no token.
- **Signed-in user with another active workspace:** membership of the other workspace is untouched; the session switches to the new workspace (Q21 = A); open tabs of the old workspace get `WORKSPACE_CHANGED` on their next post (DECISIONS 2026-11-25).
- **Identity assurance:** possession of the token plus a session whose email equals the invited email. Sign-up does not verify email (`config.ts:77`); someone given the link could sign up with the invitee's address if the invitee has no account (accepted, Q16).
- **Limits:** continue (POST), the `/invite` lookup and accept counted per IP (and per user where signed in) on the limiter pool (`db/system/rate-limit.ts:58`); refusals are neutral and identical (same status, body and headers) for unknown, expired, cancelled, used, resent-old and wrong-email.
- **Better Auth endpoints:** Q7 = A: every organization member and invitation path stays 404 (`enabled-paths.ts`), so this wrapper is the only admission path.
- **Verification matrix** (PR 6a and 6b): users U1 (invited email), U2 (other email), U3 (no account); workspaces A (inviting) and B (U1 already a member). `/invite/<token>` GET shows no metadata, looks nothing up and changes nothing; `/invite/continue` refuses a missing or foreign `Origin` (403) and a non-form body, only sets the cookie, and is limited per IP; signed-out accept refused; U2 refused neutrally, no member row; U1 with active B joins A with the invited role, B membership unchanged, session switched to A (Q21 = A); a token from A never adds to B; posted `role=owner` or `workspaceId=B` ignored; expired, cancelled, used and resent-old tokens refused identically; two parallel accepts → one member; accept racing resend and racing cancel → never both; **accept waiting on a held row lock across the expiry → refused, no member row, invitation still pending, no audit entry** (holder variants: commits without changing the row; rolls back); U3 signs up through the cookie handoff and accepts; with the switch off, continue and accept refuse neutrally; headers `no-store`, `strict-origin`, `noindex` on every `/invite` response and refusal; continue and accept succeed with JavaScript off (their `Origin` is not `null`); the token in exactly one request URL, the first GET (Playwright request log), and absent from captured web and worker output, including a forced error on each route; the limit's next request `RATE_LIMITED` with the neutral body.

### 0.4 Logging safety of the first request (G6 (b) prerequisite)

The first GET exposes the credential to everything between the browser and the app. A 30-minute, single-use, email-bound token limits what a logged copy is worth; it does not make logging acceptable.

| Layer | What it can record | Control | Checked by |
|---|---|---|---|
| `next dev` | every request URL; Server Function arguments | `logging.incomingRequests.ignore: [/^\/invite\//]` (PR 6b), `logging.serverFunctions: false` (PR 2) | E2E captures dev server output |
| Production Next (`next start`, standalone) | no request log; errors via `console.error` | no token in any thrown error or log call on `/invite` routes; forced-error test | integration test + §0.4 check |
| Next telemetry | build and dev only | `NEXT_TELEMETRY_DISABLED=1` in the image | Dockerfile |
| Self-host Caddy (runbook block) | nothing without a `log` directive; full URI with one | runbook: no access log, or a `filter` that replaces `request>uri` for `/invite/*` | §0.4 check on the reference stack |
| Cloudflare proxy (SaaS) | sees every URL (TLS ends there); request logs if a log product is on for the zone | keep HTTP request log products off for the zone, or exclude `/invite/*` (Q24 = A) | §0.4 check + dashboard review |
| Cloudflare Tunnel (`cloudflared`) | request lines at debug log level | run at the default level (not debug) | §0.4 check on `cloudflared` output |
| PostgreSQL | never receives the token (hash only) | — | §0.4 check on the server log |
| Email provider (Resend) | click tracking rewrites every link to a tracking host; open tracking adds a pixel; both per domain, off by default (resend.com/docs/dashboard/domains/tracking); sent content kept 30 days on the Free, Pro and Scale plans (resend.com/docs/knowledge-base/account-quotas-and-limits), content storage can be switched off only as a paid add-on (resend.com/docs/knowledge-base/how-do-i-ensure-sensitive-data-isnt-stored-on-resend) | tracking off on the sending domain; 30-day copy accepted, no storage add-on (Q25 = A) | §0.4 check: dashboard settings and the received link's host equals `APP_URL` |
| SMTP / Mailpit | the message, in the receiving server | self-host operator's mail server (Q23 = A) | Mailpit E2E checks link host |

- **Synthetic-token check (per deployment path).** A path is one of: SaaS (Cloudflare proxy + Tunnel, Resend) and self-host (the runbook Caddy block, SMTP). With invitations still off for real use, an operator runs the runbook script against the deployed stack with a **synthetic** token (well-formed, random, matching no row): GET `/invite/<syn>`, follow the Continue form to `/invite/continue`, the redirect, `/invite`, an accept post, and one forced error (a non-form body to continue). Then searches for the synthetic token in: web and worker container output, the PostgreSQL server log, Caddy output (self-host), `cloudflared` output and every Cloudflare log or analytics view enabled on the zone (SaaS). With the switch off the invite routes answer with their neutral refusal (so the forced-error leg is covered by tests only, and the later legs carry no token); the requests still pass through every layer, which is what is searched. The email row is checked without switching invitations on: the runbook script sends one invite-shaped message with a synthetic link through the configured adapter and sending domain to an operator-owned address. Pass = the token appears nowhere. Evidence (commands, timestamps, settings screenshots, no token values beyond the synthetic one) goes in the runbook and the PR that lists the path.
- **Enforcement.** A new setting `INVITATIONS_ENABLED` (`on|off`, default `off`) in the web and worker env schemas (`lib/env.ts`). With `NODE_ENV=production`, `on` passes the env check only when `APP_URL` is a loopback address (`isLoopbackUrl`, `lib/origin.ts`, as the existing `APP_URL` rule uses) or the deployment's key is in `VERIFIED_INVITATION_PATHS` (`lib/invitations/paths.ts`): web key `DEPLOYMENT_MODE:TRUSTED_CLIENT_IP_HEADER` (for example `saas:cf-connecting-ip`), worker key `DEPLOYMENT_MODE:EMAIL_PROVIDER`; otherwise the process stops at start naming the field, as the existing `TRUSTED_CLIENT_IP_HEADER` rule does (`lib/env.ts:55-58`). The list **starts empty**; an entry is added only by a reviewed PR that carries the §0.4 evidence for that path (Bob reviews, Charlie confirms). Off means: the invite form is hidden and `invitation.create|resend` refuse `FEATURE_OFF`; `/invite/continue` and accept refuse neutrally; the worker does not register the `email.invitation` handler, so any job waits unsent and is skipped later if expired. `pnpm dev` may set `on`. The CI browser tests run the **production image** (`.github/workflows/ci.yml` e2e job, `APP_URL=http://localhost:…`), so the loopback rule is what lets `docker/compose.dev.yml` set `on` for web and worker; the Playwright `webServer` env sets it for the dev servers. A loopback deployment cannot serve real invitees: its links and its `Origin` check accept only that machine. Test stacks use synthetic data only.
- **What this does not enforce:** the code cannot see the edge. A self-host operator who sets the listed values but runs a different, logging proxy defeats it (Q23); a Cloudflare log product switched on after the check is a change to the verified path (Q24). Both are runbook rules, accepted as residuals by Charlie (Q23 = A, Q24 = A).

### 0.5 Customer and contact write serialization (one contract for forms and import)

- **Conflict classes** (normalized keys: customer `name_key = lower(btrim(name))` with inner whitespace collapsed, as Q11 groups; contact `lower(email)`):
  - C1. Two customers with the same `name_key` in a workspace.
  - C2. Two contacts with the same email in a workspace.
  - C3. An import commit's previewed set no longer matching the workspace (C1 or C2 arose since the preview).
- **Lock.** Every path that can create a C1 or C2 conflict takes `pg_advisory_xact_lock(<64-bit key from 'crm.customer-writes' and workspace_id>)` as its **first** statement on customer tables, then runs its duplicate checks and writes: `customer.create`, `customer.update` (every update, not only renames: simpler to audit), `customer.unarchive`, `contact.create`, `contact.update`, `contact.unarchive` (Q10: removal archives), and `customer.importCommit`. The helper `lockCustomerWrites(tx)` (`db/customers/lock.ts`, PR 2) uses the transaction's workspace only; a test lists every customer/contact write action and asserts each calls it. Archive and `setPrimary` cannot create C1 or C2 and do not take it (there is no delete: Q4 = A, Q10). Lock order: the advisory lock before any customer or contact row lock; import commit locks its preview row first, then the advisory lock; no other path locks preview rows, so no cycle.
- **Database invariants (Q22 = A):** unique `(workspace_id, name_key)` on `customer` and unique `(workspace_id, lower(email))` on `contact` (archived rows included, per Q22), in PR 1's migration. Phase 9 redaction must then write values that cannot collide (a placeholder name containing the row id, a null email), or the second purged customer or contact would be refused by these indexes; the G1 spec revision says so. The checks under the lock make a violation unreachable in normal use; the index is the backstop, and a `23505` maps to the same refusal as the check. Because a unique violation's `DETAIL` prints the key, the checks run first and Task 7a confirms `log_error_verbosity` (§0.1).
- **Allowed outcomes** (Q13 for the import; Q22 for forms):

  | Race | Commits first | Result |
  |---|---|---|
  | form create/rename/unarchive (C1 or C2) vs import commit | form | import refuses `CSV_STALE`, nothing written |
  | same | import | form: refused `DUPLICATE_CUSTOMER` / `DUPLICATE_EMAIL`, no value echoed (Q22 = A) |
  | form vs form, same key | either | the second refused (Q22 = A) |
  | import vs import, overlapping | either | the second `CSV_STALE` |
  | form update of other fields vs import | either | both succeed, serialized |
  | archive vs import | either | no lock; the import may refuse `CSV_STALE` if it saw the row first (safe direction) |

- The preview and all-or-nothing guarantees of PR 4b are unchanged: the commit writes exactly the confirmed preview or nothing.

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
| `member.role` defaults to `"member"`, which `getMembership` treats as no membership | `db/schema/auth.ts:141`; `db/system/workspaces.ts:8-35`; DECISIONS 2026-10-25, "Phase 1 PR 3", open observations |
| `crm_app` grants: `member` SELECT, INSERT; `invitation` SELECT, INSERT, UPDATE(`expires_at`, `status`); `session` UPDATE(`active_organization_id`, …) | `apps/web/src/db/privileges.ts:63-74` |
| `crm_purge` holds only INSERT on `audit_log`; a real-role test exists | `privileges.ts:148-149`; `db/purge-role.test.ts` |
| `require_2fa` column exists, default false, already in crm_app's UPDATE column list | `db/schema/tenancy.ts:53`; `privileges.ts:14,42,81` |
| `requireWorkspaceMember` needs a session, its active workspace and a membership | `lib/auth/action.ts:85-99` |
| `action()` order: session → rendered workspace → role → Zod → `beforeTransaction` → idempotency → handler | `action.ts:170-246` |
| `recordAudit(tx, {…, piiFields})` redacts listed fields | `lib/audit.ts:6-39` |
| Job data: keys match `^[a-z][A-Za-z]*Id$`, values are uuids, `workspaceId` required; checked before every send; `stableJobId` makes one job per id set | `jobs/enqueue.ts:29-33,49-59,72-78` |
| Queues: a queue is worked only if `HANDLERS` has it; `startWorker` registers every `HANDLERS` entry; a new email kind gets its own queue and dead-letter queue by migration, with no grant change | `jobs/handlers.ts:8-36`; `worker/start.ts:31-33`; `drizzle/0032_bank_details_email_queue.sql:1-7` |
| Email queues retry 5 times, delay 30 s, backoff; backoff formula | `drizzle/0016_pgboss_queues_grants.sql:8`; pg-boss 12.35.0 `dist/plans.js:2472-2478` |
| `email.send` parses `{workspaceId, userId}`, sends outside any transaction and may send twice on a failed audit write | `jobs/email-send.ts:11,40-53` |
| Resend adapter sends no idempotency key | `adapters/email/resend.ts:11-21` |
| Next 16.4.6 logs incoming requests only in the dev server; `incomingRequests` takes `false` or `{ ignore: RegExp[] }` | `node_modules/next/dist/server/dev/log-requests.js:28-59`; `server/dev/next-dev-server.js:340-365`; `server/config-schema.js:754-759` |
| The image disables Next telemetry | `docker/Dockerfile:6,30` |
| A no-JS POST route handler with an `Origin` check exists (theme), under a reading that requires no database access | `app/(app)/theme/route.ts:9-30`; DECISIONS 2026-11-04, "Phase 2 PR 1" item (3) |
| Default `Referrer-Policy` is `strict-origin-when-cross-origin`; no request logger or telemetry in `apps/web` | `lib/security-headers.ts:32`; `proxy.ts:6-17` |
| Production start refuses a missing `TRUSTED_CLIENT_IP_HEADER` (pattern for the invitation switch) | `lib/env.ts:52-58` |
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
| Job data is IDs only, with `workspaceId` | `PROJECT.md` §9; `jobs/enqueue.ts:29-33` |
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
| 1 | 1–4 | `customer`, `contact` schema, RLS, `crm_purge` SELECT grants, data layer, duplicate keys | 0039 tables, 0040 RLS, 0041 purge grants | milestone start; G1 and G3 spec revision approved before |
| 2 | 5–7a | Customer list, create, edit, archive, POST search, audit allow-list, `customer.created`, write lock, production logging check | none | — (Q3–Q5, Q19 answered) |
| 3 | 8–9 | Contacts on the customer page, primary and archive rules, write lock | none | — |
| 4a | 10 | CSV parser, grouping and row validation (core only) | none | — (Q11–Q13 answered) |
| 4b | 11–12 | Preview snapshot, preview page, atomic commit under the shared lock | 0042 `import_preview` + RLS | — (Q26 = yes) |
| 5 | 13–15 | Team page: roster, role change, removal, last-owner rule | 0043 `member` grants | G3 spec revision |
| 6a | 16–17 | Invitation storage, the switch, `inviteAction()`, `/invite` page and accept (no producer) | 0044 invitation columns + grants, `member` unique | G6 (a) spec PR and ruling |
| 6b | 18 | `/invite/<token>` page, `POST /invite/continue`, cookie, headers, dev logging ignore | none | G6 (a) |
| 6c-1 | 19 | `email.invitation` queue, dead-letter queue, handler, token derivation, provider key and 409 handling, template (no producer yet) | 0045 queue + DLQ | G6 (a); Q16 email wording approved |
| 6c-2 | 19a | delivery ledger and its writes in the handler (no producer yet) | 0046 ledger | — (Q9 = A) |
| 6d | 20 | `invitation.create` and the invite form (first producer); end-to-end E2E | none | G3 spec revision |
| 6e | 21 | Pending list, resend, cancel, invitation limits | none | — |
| 7 | 22–24 | `require_2fa` switch, Phase 3 close | none | Phase 3 gate |

Migration numbers are fixed by the answers (Q4 = A adds no delete migration; Q9 = A keeps 0046). A later answer change moves the later numbers up by one per added migration.

**Each invitation merge is coherent on its own:**

| After | Production behaviour (switch off; no path verified) | Dev/CI behaviour (switch on) | Why each new function has a production caller (UNI-05) |
|---|---|---|---|
| 6a | `/invite` shows the sign-in prompt or the neutral refusal; nothing can create an invitation, so nothing can be accepted | accept matrix green on invitation rows written by a test fixture (`test/fixtures/invitations.ts`, test-only) | `inviteAction()` and the claim are called by the `/invite` page's accept form, a reachable route |
| 6b | `/invite/<token>` static page; continue refuses neutrally | the full link → continue → sign-in/sign-up → accept flow on fixture rows | the page and the route handler are reachable routes |
| 6c-1 | worker starts with the switch off and registers no invitation handler | queue exists, handler works fixture-enqueued jobs; Mailpit receives a link that 6a/6b accept | the handler is registered by `startWorker` (switch on); derivation, adapter key and template are called by the handler |
| 6c-2 | as 6c-1 | the handler records delivery state; a retry after `sent` sends nothing | the handler reads and writes the ledger |
| 6d | invite form hidden; `invitation.create` refuses `FEATURE_OFF` | the first producer: create → job → Mailpit → link → accept, E2E | `invitation.create` is the form's action |
| 6e | as 6d | resend and cancel enqueue on the existing queue | the team page calls them |

No producer merges before its queue and handler (6c-1 and 6c-2 before 6d), and no invitation can be created or delivered before it can be accepted (6a/6b before 6c-1/6d). Production use starts only when a path is added to `VERIFIED_INVITATION_PATHS` (§0.4), after 6e.

---

## 4. Tasks

### PR 1: customer and contact tables (≈420 LOC excl. generated SQL; the `name_key` and unique indexes add ≈20; split the data layer, Task 4, into its own PR if over)

**Guardrails:** TEN-02, TEN-04 to TEN-11, UNI-02, UNI-03, UNI-15, REC-04.
**Bob looks first at:** the composite FKs, the `crm_purge` column list (fixed keys plus the Q1 = A columns), the catalog test that the grants equal the manifest, the duplicate keys (§0.5).

- **Task 1. Schema.** `apps/web/src/db/schema/customers.ts` (new), `drizzle/0039_customer_contact.sql`.
  - [ ] `customer` with `workspace_id` not null, FK to `organization`, unique `(workspace_id, id)`, `version`, the spec fields, `archived_at`, timestamps, and `name_key` (generated, §0.5). Field rules (Q2 = A): name required, everything else optional; `po_required` default false; TIN, BRN and SST no. checked for length and characters only; name up to 200 characters, the other text fields up to 50, address lines as on `workspace_settings`.
  - [ ] `contact` with composite FK `(workspace_id, customer_id)` → `customer (workspace_id, id)`, `version`.
  - [ ] Primary rule: partial unique index `(workspace_id, customer_id) WHERE is_primary`.
  - [ ] Q10 (removal archives): `contact.archived_at` and the check `NOT (is_primary AND archived_at IS NOT NULL)`, so an archived contact is never primary. Contact role is free text up to 50 characters.
  - [ ] Unique (Q22 = A): `(workspace_id, name_key)` on `customer` and `(workspace_id, lower(email))` on `contact` (§0.5).
  - [ ] `agreement_pattern` check `in ('service_agreement','msa_sow')`, not null. Length limits in `limits.ts` (Q2, Q10).
  - [ ] If an owner answer changes Q10 or Q22 after this PR, the change is a new additive migration in the PR that needs it, with the primary, archive and duplicate tests re-run (UNI-15).
- **Task 2. RLS.** `drizzle/0040_rls_customer_contact.sql`: ENABLE + FORCE; RESTRICTIVE `<table>_workspace` `TO crm_app, crm_purge`; PERMISSIVE SELECT, INSERT, UPDATE for `crm_app`; no DELETE (Q4 = A: customers archive only; Q10: contacts archive). Both tables in `privileges.ts` and `isolation.test.ts`.
- **Task 3. `crm_purge` grants.** `drizzle/0041_purge_customer_contact.sql`.
  - [ ] SELECT on the fixed keys always (`customer`: `id`, `workspace_id`; `contact`: `id`, `workspace_id`, `customer_id`; spec lines 905–906), plus the redaction columns Q1 = A names (customer `name`, the address lines, `tin`, `brn`, `sst_no`; contact `name`, `email`, `phone`, `role`), exactly as the G1 spec revision writes them. PERMISSIVE `FOR SELECT TO crm_purge` with the workspace predicate only (spec line 913). No UPDATE (Phase 9).
  - [ ] `privileges.ts` `crm_purge` entries; the manifest test checks `column_privileges` equality.
- **Task 4. Data layer.** `apps/web/src/db/customers/{customers,contacts}.ts`, `packages/core/src/customers/schema.ts`: Zod schemas shared by forms and CSV rows; the `name_key` normalizer in core (shared with the CSV grouping); create reads `default_agreement_pattern` in the same transaction; the audit allow-list constant (§0.1) lives here.

**Tests:** `isolation.test.ts` for both tables as `crm_app`; `purge-grants.test.ts` as the real `crm_purge` login (fixed keys and approved columns readable in A, B denied, no context 0 rows, any other column `42501`); composite FK (`23503`); two primaries refused by the index; the core `name_key` normalizer and the generated column agree on a sample with mixed case, repeated and non-ASCII spaces and non-ASCII letters (a mismatch is fixed before merge); an archived primary refused by the check; a duplicate `name_key` or email refused by the index (`23505`), including against an archived row; `rls.test.ts` allow-list unchanged.
**Done when:** migrations apply on a fresh and an upgraded DB; tests pass; `pnpm lint` (TEN-10) clean.

### PR 2: customers UI (≈420 LOC; Task 7a is a runbook and evidence task, ≈30 LOC)

**Guardrails:** AUTH-01, AUTH-02, AUTH-03, TEN-11, UNI-02, UNI-05, UNI-09, UNI-10, EVT-01, REC-04, FE-01 to FE-14, FE-31, FE-32, A11Y-01 to A11Y-06.
**Bob looks first at:** the audit allow-list, that no search term reaches a URL or log, the write lock on every create/update/unarchive, the no-JS refusal echo.

- **Task 5. Actions.** `apps/web/src/app/(app)/customers/actions.ts`; `db/customers/lock.ts` (`lockCustomerWrites`, §0.5).
  - [ ] `customer.create`, `customer.update` (`STALE_VERSION`), `customer.archive`, `customer.unarchive`, `customer.search`; `minRole: "staff"`; idempotent create.
  - [ ] create, update and unarchive call `lockCustomerWrites(tx)` first, then check C1 under the lock; refuse a duplicate (§0.5 table, Q22 = A); the refusal names no value and suggests unarchiving when the match is archived.
  - [ ] Audit `customer.created|updated|archived|unarchived` with `piiFields` = all columns minus the §0.1 allow-list; no free text. Not tied to Q1.
  - [ ] `emitEvent(tx, "customer.created", { customerId })` (Q5 = A; if Bob calls it dead code under UNI-05, it is left out until its first consumer, as Q5 itself says).
  - [ ] No delete (Q4 = A: archive only).
- **Task 6. Pages.** `customers/page.tsx` (table, `?show=archived`; search form POSTs to `customer.search`, results from action state, `no-store`), `customers/new`, `customers/[id]`.
  - [ ] `next.config.ts`: `logging.serverFunctions: false` (§0.1).
  - [ ] Top-bar search box posts to the same action and shows the results where it was posted (Q3 = A). The search query escapes `%`, `_` and `\` before `ilike`.
  - [ ] Structured address as Phase 2; currency default from the workspace settings list, MYR and SGD (Q19); onboarding "first customer" link (spec line 749).
- **Task 7. Entry points.** `entry-points.test.ts` rows for each new export; a test that every customer and contact create, update and unarchive action calls `lockCustomerWrites` (extended in PR 3 and 4b).
- **Task 7a. Production logging check (carried from §0.1; not proven by tests).** Runbook section and evidence in the PR body, for each deployment path that exists when PR 2 is built (the self-host reference stack at least); a path not yet deployed is recorded as **not verified** and must pass this check before it holds real customer data: (1) `SHOW log_statement, log_min_duration_statement, log_min_error_statement, log_parameter_max_length, log_parameter_max_length_on_error, log_error_verbosity` on the production database; expected `none`, `-1`, `error`, any, `0`, and `terse` or a recorded owner acceptance; (2) one search with a synthetic term on the deployed stack, then the term searched for in web output, the PostgreSQL log, Caddy output and every Cloudflare log view enabled on the zone. A setting that differs is reported to Charlie before merge, not changed silently (the managed database's settings are the operator's).

**Tests:** `actions.test.ts` (Staff allowed; `UNAUTHENTICATED`; `WORKSPACE_CHANGED`; B's id → `NOT_FOUND`; parallel updates → one `STALE_VERSION`; two parallel creates with one name → one refused; a rename and a create to the same name in parallel → same); `audit.test.ts` for create (after), update (before and after), archive: every non-allow-listed column is `"[pii]"` on both sides and no synthetic name, email or TIN appears in `audit_log`; search: results only from A; E2E `customers.spec.ts` × 3 projects: CRUD, show archived, two searches in a row with synthetic emails — every request URL (Playwright `page.on("request")`) and the captured dev server output lack the terms and the result names; no-JS create and search; axe light and dark; no overflow at 320 px.
**Done when:** CRUD E2E passes on all three projects, the no-term-in-URL/log check passes, and Task 7a's evidence (or its "not verified" record per path) is in the PR.

### PR 3: contacts (≈350 LOC)

**Guardrails:** as PR 2, plus TEN-08 (write through the composite FK).

- **Task 8. Actions.** `contact.create|update|setPrimary|archive|unarchive` (Q10: removal archives; no delete). The first contact of a customer becomes its primary.
  - [ ] create, update and unarchive call `lockCustomerWrites(tx)` first, then check C2 under the lock; refuse a duplicate email (Q22 = A).
  - [ ] `setPrimary` clears the old primary and sets the new in one transaction, customer row `FOR UPDATE` (after the advisory lock when both are taken).
  - [ ] Archiving the primary clears `is_primary` in the same transaction; the customer then has no primary until one is set. An archived contact cannot be made primary.
  - [ ] Email lower-cased, `EMAIL_ADDRESS_MAX_LENGTH`. Audit as PR 2 (allow-list).
- **Task 9. UI.** Contacts section on `customers/[id]`.

**Tests:** first contact becomes primary; parallel `setPrimary` → one primary; archive primary → none, then set another; contact under B's customer refused; two parallel contact creates with one email (same or different customers) → one refused; contact audit before/after redaction; E2E × 3; axe.
**Done when:** the customer page covers contacts and the tests pass.

### PR 4a: CSV parser and validation (≈300 LOC, core only)

**Guardrails:** UNI-03, UNI-06 (parser choice), UNI-02, UNI-09.

- **Task 10.** `packages/core/src/customers/csv.ts`.
  - [ ] RFC 4180 parse; UTF-8 only (BOM stripped); fixed English headers with a template file (Q11); size and row limits, 1 MB and 2,000 rows in `limits.ts` (Q12), checked before parsing.
  - [ ] **Grouping (Q11):** rows are grouped by the PR 1 `name_key` normalizer. The first row of a group carries the customer fields; later rows may repeat them exactly or leave them blank. A different non-blank value is a group error ("customer fields differ from row N").
  - [ ] A row with no contact fields is a customer-only row. Each other row is one contact of its group.
  - [ ] **Duplicates (Q13):** a group whose `name_key` matches an existing workspace customer is a group error; a contact email repeated anywhere in the file errors every row that has it; a contact email matching an existing workspace contact is a row error. Archived rows count (Q22 = A).
  - [ ] **Outcome:** a group error excludes the whole group; a contact row error excludes only that contact. Errors are `{row, field, code}` with no cell values.

**Tests:** quoted commas, newlines in quotes, BOM, wrong header, oversize, too many rows, invalid UTF-8 refused; one customer with two distinct contacts → one group, two contacts; inconsistent repeated customer fields → group error; blank repeats accepted; duplicate email in file → both rows; bad TIN → row error.
**Done when:** the core validator returns the planned groups and errors for each case.

### PR 4b: CSV preview and commit (≈420 LOC; the race tests may move to a follow-up test-only PR if over)

**Guardrails:** AUTH-01, AUTH-03, TEN-04 to TEN-09, TEN-11, FILE-02, EVT-01, UNI-09, A11Y-03, FE-32.
**Bob looks first at:** that commit writes exactly the previewed set, the snapshot's workspace and user binding, the shared lock (§0.5), the expiry check at the claim, cleanup, and that the FILE-01 exception's checks hold (Q26; `PROJECT.md` §9).

- **Task 11. Preview.** `drizzle/0042_import_preview.sql`: tenant table `import_preview (workspace_id, id, created_by, file_sha256, rows jsonb, expires_at)`, RLS as Task 2, plus a PERMISSIVE DELETE policy and DELETE grant for `crm_app`; no `crm_purge` grant (the purge does not read it). `expires_at = clock_timestamp() + 15 min` (Q14). Rows are deleted by the commit, by the same user's next preview, and by the existing daily per-workspace cleanup (`jobs/cleanup.ts`, queue `idempotency.cleanup`, extended to delete expired previews; no new queue), so an abandoned preview can stay stored for up to about a day. `customer.importPreview` (`minRole: "admin"`) validates the upload (PR 4a), stores the valid normalized groups (Q14) and shows rows with errors; cells starting `= + - @` shown as text, all values escaped.
- **Task 12. Commit.** `customer.importCommit` takes the preview id only. In one `withWorkspace` transaction:
  1. `SELECT rows, expires_at FROM import_preview WHERE id = $1 AND created_by = $user FOR UPDATE` (RLS binds the workspace; no row → refused).
  2. In a later statement: `DELETE FROM import_preview WHERE id = $1 AND expires_at > clock_timestamp() RETURNING rows` (no row → expired, refused; §0.2 "Every expiry check"); a failed commit rolls the delete back.
  3. `lockCustomerWrites(tx)` (§0.5: the same lock as every form write).
  4. Re-run the workspace duplicate checks (C1, C2) on the stored groups under the lock. If any group now conflicts, refuse the whole import with `CSV_STALE` ("Something changed, preview again") so the committed set always equals the confirmed preview.
  5. Insert all groups; any error (including a `23505` from the Q22 A indexes) rolls back all. Audit one `customer.imported` entry with counts only; `customer.created` per customer (Q5 = A, with the same fallback as Task 5).

**Tests:** one-customer/two-contact file → preview → commit → one customer, two contacts; one failing insert rolls back everything; a preview id from workspace B → `NOT_FOUND`; another user's preview, an expired preview, a used preview → refused; **commit waiting on the preview row lock (held by a second commit of the same preview that then rolls back) across `expires_at` → refused as expired, nothing written**; a customer with a previewed name created between preview and commit → `CSV_STALE`, nothing written; **race tests (each run 20 times in parallel):** a `customer.create` with a previewed name against the commit, a `customer.update` renaming to a previewed name against the commit, a `contact.create` with a previewed email against the commit, and a `customer.unarchive` of a previewed name (archived rows count) against the commit — every run ends in one of the §0.5 outcomes and never with an import that silently committed a conflict; two overlapping imports → one `CSV_STALE`; Staff → `FORBIDDEN`; the preview writes nothing to object storage and `import_preview` holds parsed rows only (FILE-01 exception, Q26); E2E "CSV import" × 3 projects: 2 valid groups and 1 invalid row → preview shows the error → commit → 2 customers.
**Done when:** the CSV done-when line holds and the tests pass.

### PR 5: team members (≈380 LOC)

**Guardrails:** AUTH-01, AUTH-03, AUTH-12, TEN-08, TEN-10, TEN-11, UNI-10, UNI-16, A11Y-01 to A11Y-06.
**Bob looks first at:** that no Better Auth member endpoint is enabled, the last-owner rule under concurrency, roster visibility as Q6 = A and the G3 spec revision set it.

- **Task 13. System module.** `db/system/members.ts`: `listMembers`, `changeRole`, `removeMember`, each taking the workspace from `ActionContext`, never input. `drizzle/0043_member_grants.sql`: `crm_app` UPDATE(`role`) and DELETE on `member`. Last-owner rule: lock the workspace's owner rows `FOR UPDATE`; refuse if none would remain.
- **Task 14. Actions.** `settings/team/actions.ts`: `member.changeRole`, `member.remove`, `member.leave`; who may act on whom per Q6 = A (Owner on anyone; Admin removes Staff only and changes no roles); a member may leave, and an Owner may demote themselves while another Owner exists, never the last Owner (Q7 = A). Audit `member.role_changed|removed|left` (user ids and roles; no email).
- **Task 15. Page.** `settings/team/page.tsx`: roster (name, email, role) shown to Owner, Admin and Staff (Q6 = A); actions per row as Q6 = A allows.

**Tests:** two-workspace (spec line 1275): list, change and remove refused for a member id of B and for a stale session whose active workspace is B; Staff see the roster but no pending invitations and no row actions; parallel demotions of the last two owners → one refused; removed user's next action `FORBIDDEN` and pages redirect; Admin removing or changing an Admin or Owner refused, Admin removing Staff allowed; a member leaves; an Owner demotes themselves with a second Owner present, refused as the last Owner; `/organization/update-member-role`, `/remove-member`, `/leave`, `/list-members` still 404; E2E × 3; runbook updated.
**Done when:** matrix rows 807–808 and roster visibility are enforced as Q6 = A and the G3 spec revision read them.

### PR 6a: invitation storage, the switch and accepting (≈400 LOC; no producer)

**Guardrails:** AUTH-01 (per the G6 ruling), AUTH-02, AUTH-05, AUTH-06, AUTH-08, AUTH-12, TEN-08, TEN-09, TEN-10, TEN-11, UNI-02, UNI-05, UNI-09, UNI-15, UNI-16, UNI-19.
**Bob looks first at:** the claim sequence (lock, then `clock_timestamp()`), the wrapper order, that workspace and role come only from the locked row, the switch's production rule.

- **Task 16. Storage and switch.** `drizzle/0044_invitation_credential.sql`: `issuance_id uuid unique`, `token_hash bytea unique` (both null on any pre-existing Better Auth row, which can then never be accepted); `crm_app` UPDATE on `issuance_id`, `token_hash` (beside the existing `expires_at`, `status`); `member (organization_id, user_id)` unique (fails loudly if duplicates exist, UNI-15); manifest. `db/system/invitations.ts`: `resolveWorkspace(hash)` (read-only) and `claim(tx, hash, sessionEmail)` per §0.2. `lib/env.ts` and `lib/invitations/paths.ts`: `INVITATIONS_ENABLED` and the empty `VERIFIED_INVITATION_PATHS` (§0.4), set `on` in `docker/compose.dev.yml` (web, worker) and the Playwright `webServer` env, listed in `.env.example`; env tests: production with a non-loopback `APP_URL`, `on` and an unlisted key stops start; loopback `APP_URL` allows `on`; default `off`.
- **Task 17. Wrapper and page.** `lib/auth/invite-action.ts` (`inviteAction()`, §0.3) with its lint rule on `app/(auth)/invite/**`; `app/(auth)/invite/page.tsx` (tokenless; reads the cookie; sign-in prompt, details or neutral refusal) and its accept action; headers per §0.3; `entry-points.test.ts` rows; runbook and UNI-19 surface list updated. In this PR the cookie is set only by tests.

**Tests:** the §0.3 matrix rows that do not need the link page, on fixture rows: U1/U2/U3, A/B, forged fields, expired/cancelled/used/resent-old identical refusals, two parallel accepts → one member, accept racing resend and racing cancel (fixture updates standing in for 6e's actions; 20 parallel runs each), **the lock-wait-across-expiry test with both holder variants**, switch off → neutral refusal, headers, forced error leaves no token in captured output, limits.
**Done when:** the accept half of the §0.3 matrix is green and production start with a non-loopback `APP_URL` refuses `INVITATIONS_ENABLED=on`.

### PR 6b: the invite link and the cookie handoff (≈250 LOC)

**Guardrails:** AUTH-01 (per the G6 ruling), AUTH-05, AUTH-06, UNI-09, UNI-19, FE-32, A11Y-03.

- **Task 18.** `app/(auth)/invite/[token]/page.tsx` (static, no lookup, form `action="/invite/continue"`); `app/(auth)/invite/continue/route.ts` (§0.3 order: switch, `Origin`, form body, per-IP limit, token shape, cookie, 303); sign-in and sign-up honour `from=invite` (fixed return path, no open redirect); `next.config.ts` `logging.incomingRequests: { ignore: [/^\/invite\//] }` (§0.4); the §0.4 synthetic-token runbook script (including the synthetic email send) and checklist (no path is listed yet); runbook rules: self-host operators must not log `/invite/` addresses or must filter them, with the exact Caddy filter, also carried into the self-host guide when it is written (Q23 = A); on SaaS, Cloudflare HTTP request log products stay off or exclude `/invite/*`, rechecked on every Cloudflare settings change (Q24 = A).

**Tests:** the remaining §0.3 rows: GET changes nothing and shows no metadata; continue refuses missing or foreign `Origin` and non-form bodies; per-IP limit; U3 signs up through the handoff and accepts (fixture row); the token in exactly one request URL (Playwright request log, × 3 projects, JavaScript on and off); dev server output has no token; headers on every response.
**Done when:** the whole §0.3 matrix is green on fixture rows.

### PR 6c-1 and 6c-2: invitation email job and delivery ledger (6c-1 ≈330 LOC, Task 19; 6c-2 ≈200 LOC, Task 19a, Q9 = A)

**Guardrails:** EVT-01, EVT-03, EVT-05, TEN-09, TEN-10, UNI-05, UNI-09, UNI-16, FILE-05, FILE-06, AUTH-08.

- **Task 19.** `drizzle/0045_email_invitation_queue.sql` (`email.invitation.dead` first, then `email.invitation` with the options of 0016/0032; no grant change); `QUEUE_NAMES` and `HANDLERS` gain `email.invitation`, registered only when `INVITATIONS_ENABLED=on` in the worker; `jobs/invitation-email.ts` per §0.2 (Zod `{ workspaceId, invitationId, issuanceId }`; the owning-workspace, current-issuance, pending and expiry read; rebuild token; hash check; send; audit under `withWorkspace(workspaceId)`); token derivation in `lib/invitations/token.ts`; Resend adapter takes an optional idempotency key (`invitation:<issuanceId>`) and reads the provider's error name on a 409 (`concurrent_idempotent_requests` retries, `invalid_idempotent_request` ends the job as delivery unconfirmed). Template wording drafted by the builder and approved by Charlie before 6c-1 merges (Q16); single-pass substitution; the link is the only token-bearing value and is never logged. Runbook: queue, dead-letter redrive, and "Resend: open and click tracking off on the sending domain; the 30-day stored copy is accepted, no storage add-on (Q25 = A)".

**Tests:** jobs enqueued by a test fixture through `enqueueJob` (so the real `assertJobData` runs): **a job whose `workspaceId` is not the row's organization sends nothing and writes nothing in either workspace**; **a job for a superseded issuance sends nothing**; a job after cancel, acceptance or expiry sends nothing; a payload with an extra non-`Id` key or a non-uuid is refused by `enqueueJob`; retry between send and ack → Resend stand-in receives the same key and identical body, and the link in both is accepted by 6a/6b; concurrent-request 409 retried; different-payload 409 not retried; SMTP duplicate documented, same link; failed sends retry then dead-letter, the invitation stays pending and expires; switch off → handler not registered (`start.test.ts`); job output and logs contain no token or address; Mailpit receives the email, its link host equals `APP_URL`, and the link is accepted.
- **Task 19a (6c-2). Delivery ledger.** `drizzle/0046_email_delivery.sql` with RLS (Q9 = A, §0.2), `privileges.ts` and `isolation.test.ts`; the handler reads the row before sending and records `attempted`, `sent`, `failed` or `unconfirmed` under `withWorkspace(workspaceId)`; runbook updated.

**6c-2 tests:** the ledger in two workspaces (A cannot read or write B's rows); a retry that finds the row `sent` sends nothing; a different-payload 409 is recorded `unconfirmed`, never `sent`.

**Done when:** every lifecycle case in §0.2 that does not need a producer has a passing test.

### PR 6d: creating an invitation (≈300 LOC; first producer)

**Guardrails:** AUTH-01, AUTH-03, AUTH-06, AUTH-08, EVT-01, TEN-08, TEN-10, TEN-11, UNI-02, UNI-09, UNI-16.

- **Task 20.** `db/system/invitations.ts` `issue()` (new `issuance_id`, hash, `expires_at` per §0.2); `invitation.create` in `settings/team/actions.ts` (`minRole: "admin"`; role choices per Q6 = A: the Owner any role, an Admin Staff only; refuse: invitee already a member, an unexpired pending invitation for that email (resend instead, 6e; an expired one is set `canceled` in the same transaction and a new one issued), role not allowed for the inviter; per-workspace cap of 20 unexpired pending invitations and 10 sends per user per hour (Q15) with `consumeUnit`); enqueue in the same transaction; audit `invitation.created` (id, role, issuance id; email `[pii]`); the invite form on the team page, hidden when the switch is off.

**Tests:** create of B's invitation impossible (workspace from `ActionContext`); Staff refused; Admin inviting Staff allowed, Admin inviting an Admin or Owner refused; the 21st pending invitation and the 11th send in an hour refused (`RATE_LIMITED`); the enqueued job data equals `{ workspaceId: <A>, invitationId, issuanceId }` and passes `assertJobData`; a rolled-back create leaves no job; switch off → `FEATURE_OFF`, no row; Better Auth `/organization/invite-member` still 404; **E2E × 3: the first enabled invitation: Owner invites an Admin → Mailpit → link → continue → sign up → accept → the Admin sees the matrix enforced (CSV import allowed; bank details edit and role change refused, per the matrix and Q6 = A).**
**Done when:** "invited admin sees permission matrix enforced" passes.

### PR 6e: managing invitations (≈300 LOC)

**Guardrails:** AUTH-01, AUTH-03, AUTH-06, AUTH-08, EVT-01, TEN-08, TEN-10, TEN-11, UNI-09, UNI-16.

- **Task 21.** `db/system/invitations.ts` `resend()`, `cancel()`, `list()` per §0.2 (lock, then later statements; `list` labels "expired" from `clock_timestamp()`, display only); `invitation.resend|cancel` actions; pending list on the team page (Owner and Admin, Q6 = A) with delivery state from the ledger; audit `invitation.canceled|resent` (id, issuance ids; email `[pii]`).

**Tests:** cancel or resend of B's invitation refused; resend gives a new issuance whose link works and the old link refused; the old issuance's job (if still queued) sends nothing; resend of an expired-but-pending invitation works; resend waiting on a held lock gets a full 30-minute expiry from after the wait; accept racing the real resend and cancel actions (20 parallel runs each); Better Auth `/cancel-invitation`, `/list-invitations`, `/get-invitation` still 404; E2E × 3.
**Done when:** every lifecycle case in §0.2 has a passing test.

### PR 7: `require_2fa` switch and Phase 3 close (≈250 LOC)

**Guardrails:** AUTH-03, AUTH-09, UNI-10, UNI-16, A11Y-03.

- **Task 22. Switch.** On `settings/security` (Q17): `workspace.setRequire2fa` for switching on and off, `minRole: "owner"`, step-up both ways, no grace period, audit `workspace.require_2fa_changed`; the page lists Admins and Owners without 2FA before confirming.
- **Task 23. Tests.** Admin refused; Owner without step-up `STEP_UP_REQUIRED` (on and off); after switching on, an Admin without 2FA gets `TWO_FACTOR_REQUIRED` and lands on `/settings/security`; E2E × 3.
- **Task 24. Close.** §5 evidenced; DECISIONS "Phase 3 close"; CLAUDE.md Status; Build Progress artifact. The close records which deployment paths are in `VERIFIED_INVITATION_PATHS` (possibly none: then invitations are built but not yet on in production, and the close says so).

---

**Every PR that changes auth, roles or a queue (5, 6a–6e, 7)** updates its runbook in the same PR (UNI-16).

---

## 5. Done-when and verification map

| Done-when item | PR | Test |
|---|---|---|
| CRUD E2E (customers) | 2 | `e2e/customers.spec.ts` × 3 projects |
| CRUD E2E (contacts) | 3 | `e2e/customers.spec.ts` contacts block × 3 |
| CSV rejects invalid rows with a preview | 4a, 4b | `csv.test.ts`; `e2e/customer-import.spec.ts` |
| CSV commits valid rows atomically (and only the previewed set) | 4b | `import.test.ts` rollback, `CSV_STALE`, foreign/used/expired preview, lock-wait expiry, form-vs-import races; E2E count |
| Invited admin sees the matrix enforced | 5, 6a–6d | `e2e/invitations.spec.ts` invited-Admin case (PR 6d) |
| `crm_purge` grants: allowed A, denied B, no context 0 | 1 | `purge-grants.test.ts` (real role) |
| System-module two-workspace tests (spec 1275) | 5, 6a, 6c-1–6e | `members.test.ts`, `invite-action.test.ts`, `invitation-email.test.ts` (foreign-workspace job), `invitations.test.ts` |
| Search (deliverable), no term in URLs or logs | 2 | `e2e/customers.spec.ts` search case; Task 7a evidence |
| Archive rules (deliverable) | 2, 3 | `actions.test.ts` archive; archived-primary test; E2E show archived |
| Duplicate rules for forms and import (§0.5) | 1–4b | index tests (Q22 = A), parallel-create tests, import race tests |
| Audit redaction before and after (spec line 880) | 2, 3 | `audit.test.ts` customer and contact cases |
| Invitation lifecycle (single use, 30 min at the claim, resend, cancel, retries) | 6a–6e | `invite-action.test.ts` lock-wait and race cases, `invitation-email.test.ts`, `invitations.test.ts` |
| First-request logging safety (G6 (b)) | 6a, 6b | switch env tests; request-URL and output checks; §0.4 evidence before any path is listed |
| `require_2fa` switch (owner placement) | 7 | `security/actions.test.ts`; E2E |

---

## 6. Guardrail rule table (rule · PR · applies? · reason for n-a)

| Rule | PR | Applies | Note |
|---|---|---|---|
| TEN-02, TEN-04–TEN-07 | 1, 4b, 6c-2 | yes | new tenant tables (`customer`, `contact`, `import_preview`, `email_delivery`) |
| TEN-08 | 1, 3, 4b, 5, 6a, 6c-1–6e | yes | read and write, incl. Better Auth tables, a foreign-workspace job and the real `crm_purge` role |
| TEN-09, TEN-11 | all | yes | workspace from the session; on accept from the locked credential row only; in the job from `workspaceId` after proving it owns the row (§0.2) |
| TEN-10 | 1, 5, 6a–6e | yes | `member`/`invitation`/`session` only via `db/system` |
| TEN-12 | — | n-a | no bypass helper |
| AUTH-01 | 2–7 | yes | `action()` everywhere except `inviteAction()` and the anonymous `POST /invite/continue` route, which need the G6 (a) ruling in spec and `PROJECT.md` |
| AUTH-02, AUTH-03 | 2–7 | yes | server checks per action; matrix per G3 |
| AUTH-04 | — | n-a | sign-up from an invitation uses the existing password hashing; no change |
| AUTH-05 | 6a, 6b | yes | identical neutral refusals |
| AUTH-06 | 6a, 6b, 6d, 6e | yes | DB counters for send, lookup, continue and accept |
| AUTH-07 | — | n-a | no password, 2FA or email change here |
| AUTH-08 | 6a–6e | yes | single use, 30 min checked at the claim with `clock_timestamp()` after the lock, issuance-bound |
| AUTH-09 | 7 | yes | require_2fa switch |
| AUTH-10 | — | n-a | no OAuth (`PROJECT.md` §8) |
| AUTH-11, AUTH-13 | — | n-a | no middleware or sign-out change |
| AUTH-12 | 5, 6a | yes | role read per request; test after demotion and after accept |
| FILE-01 | 4b | yes, by exception | CSV is text and has no magic bytes: owner-accepted exception (Q26, `PROJECT.md` §9): valid UTF-8, size and row limits before parsing, exact template header row, file never stored (Tasks 10–12) |
| FILE-02 | 4b | yes | size limit server-side |
| FILE-03, FILE-04 | 4b | n-a | no file stored (parsed rows in `import_preview`) |
| FILE-05, FILE-06 | 6c-1 | yes | invitation email template |
| EVT-01, EVT-03, EVT-05 | 2, 4b, 6c-1–6e | yes | job in the same transaction; IDs-only payload `{ workspaceId, invitationId, issuanceId }` through `enqueueJob`; queue, DLQ and handler in one PR before the first producer |
| UNI-05 | 2, 6a–6e | yes | `customer.created` emitted (Q5 = A; left out if Bob calls it dead code); each invitation PR's new code has a production caller (§3 table); fixtures are test-only |
| UNI-16 | 5, 6a–6e, 7 | yes | runbook in the same PR |
| UNI-19 | 6a, 6b | yes | `/invite`, `/invite/<token>` and `/invite/continue` are new unauthenticated surface (G6) |
| EVT-04, EVT-07–EVT-12 | — | n-a | `PROJECT.md` §8 |
| REC-04 | 2, 3 | yes | archive only; no delete (Q4 = A, Q10) |
| REC-02, REC-03, REC-05–REC-12 | — | n-a | no finalized records in Phase 3 |
| MON-*, PAY-*, LINK-* | — | n-a | no money, payments or client links |
| UNI-09 | 2, 3, 4a, 4b, 6a–6e | yes | audit allow-list; POST search; token only in the first GET URL; dev logging ignore; §0.4 check before production use; no token or term in logs or job data |
| UNI-03 | 1–4b | yes | duplicate checks under one shared lock (§0.5); database invariants (Q22 = A) |
| UNI-02, UNI-06, UNI-10, UNI-15 | all | yes | limits in `limits.ts`; parser ladder; additive migrations |
| FE-01–FE-14, FE-20–FE-23, FE-31, FE-32, A11Y-01–A11Y-06 | 2–7 | yes | three Playwright projects, axe light and dark |

---

## 7. Questions for Charlie

Each has options, a recommendation and the reason; the option text stays as the record. Q1–Q21 are answered, each as recommended (Charlie, 2026-11-30, chat: "all recommended", with the Q1 and Q18 notes below); Q22–Q25 are answered (all A, Charlie, 2026-11-29); Q26 (yes) and Q27 (A) are answered (Charlie, 2026-11-30, chat: "q26: yes, q27: A").

1. **Q1 (G1). Which customer and contact columns may the purge read and later redact?** **Answered: A (Charlie, 2026-11-30).** Charlie asked: "past invoice still need to be remain for tax purposes right?" Yes, per the spec: a customer with any issued invoice, credit note, receipt or signed agreement is never redacted and keeps its row unchanged (archive only; spec line 887, the redaction policy at line 913), and issued financial documents are retained for the statutory period (spec line 888: "~7 years; verify", still to be confirmed with the accountant). Redaction applies only to customers with no issued documents. This plan claims nothing about tax law beyond the spec. The keys (`id`, `workspace_id`, and `customer_id` on contacts) are fixed by the spec. A: add every personal field: customer name, address lines, TIN, BRN, SST no.; contact name, email, phone, role. B: add none now and list them in the Phase 9 spec revision. **Recommend A**, written into the spec now: the Phase 3 migration must match the design target exactly. Audit privacy does not depend on this answer (§0.1).
2. **Q2. Customer fields.** **Answered: yes to all four (Charlie, 2026-11-30).** Required: name only? `po_required` default false? TIN/BRN/SST: length and character checks only? Limits: name 200, others 50, address lines as today? **Recommend all four**: the spec gives no values and loose checks avoid refusing real data.
3. **Q3. Search.** **Answered: A (Charlie, 2026-11-30).** A: customer name, contact name and contact email, on the customers page and the top-bar box. B: customer name only. **Recommend A**. Search is posted, not put in the address bar, so a client's email never lands in a URL or log; the cost is that a search cannot be bookmarked or shared as a link.
4. **Q4. May a customer with no issued documents be deleted?** **Answered: A (Charlie, 2026-11-30).** A: archive only. B: delete until the first issued document. **Recommend A**: Phase 3 cannot see issued documents yet, and archive keeps references safe (REC-04).
5. **Q5. Emit `customer.created` now?** **Answered: A (Charlie, 2026-11-30), including the question's own fallback: B if Bob calls it dead code (UNI-05).** A: yes, with no handler yet. B: wait for the first consumer. **Recommend A**: it is in the spec's Part 1 set; if Bob calls it dead code (UNI-05), B.
6. **Q6 (G3). Who manages whom, and who sees the team?** **Answered: A (Charlie, 2026-11-30); the spec wording fix (G3) is still needed.** A: the Owner invites any role and changes any role; an Admin invites and removes Staff only and changes no roles; Owner and Admin see the roster and pending invitations, Staff see the roster only. B: everything about members is Owner only; all members see the roster. **Recommend A**: it reads lines 807 and 808 together. Needs a spec wording fix either way.
7. **Q7. Better Auth endpoints or our own actions?** **Answered: A, and yes to both: a member may leave; an Owner may demote themselves while another Owner exists; never the last Owner (Charlie, 2026-11-30).** A: our own actions; Better Auth member and invitation paths stay 404. B: enable Better Auth paths with custom roles and hooks. **Recommend A**: the Better Auth paths take the workspace from the request body, let an Admin act on Admins, and skip `action()`'s checks. Also: may a member leave, and may an Owner demote themselves while another Owner exists? Recommend yes to both, never for the last Owner.
8. **Q8 (G2). Invitation credential.** **Answered: B (Charlie, 2026-11-30).** A: accept Better Auth's plain UUID (spec change). B: our own token, only its hash stored. **Recommend B**: it matches the spec, and a stored plain id is usable by anyone who reads the table or a log.
9. **Q9 (G4). Does the "delivery ledger before customer-facing email" rule cover invitations?** **Answered: A (Charlie, 2026-11-30).** A: yes, build the ledger first. B: no, send with the job and the provider's duplicate protection only. **Recommend A**: Phase 4 needs it anyway, and it lets the team page show "not delivered". Links stay safe either way. About 200 LOC, inside PR 6c (split in two if over 400).
10. **Q10. Contacts (needed before PR 1).** **Answered: yes to all (Charlie, 2026-11-30); removal archives, so the archived-contact check is built.** At most one primary per customer, set on the first contact? Role free text up to 50 characters? Removal archives rather than deletes, and archiving the primary leaves the customer with no primary until one is chosen? **Recommend yes to all**: no list is in the spec, and archive keeps future documents' references. The "an archived contact is never primary" database check exists only if removal archives; if removal deletes, there is no archived state and no check.
11. **Q11. CSV format.** **Answered: as recommended (Charlie, 2026-11-30).** One file, one row per contact; rows with the same customer name (ignoring case and spaces) belong to one customer; later rows may repeat the customer fields exactly or leave them blank, and a different value is an error for that customer; fixed English headers with a template file; TIN, BRN, SST and `po_required` may be set; the agreement pattern comes from the workspace default. **Recommend this**: it is the usual export shape of a client list.
12. **Q12. CSV limits.** **Answered: 1 MB and 2,000 rows (Charlie, 2026-11-30).** Recommend 1 MB and 2,000 rows. Values are the owner's.
13. **Q13. Duplicates.** **Answered: A (Charlie, 2026-11-30).** A: a customer name that already exists in the workspace errors that whole customer; an email repeated in the file errors every row with it; an email that already exists errors that contact; nothing is merged. B: merge into the existing customer. **Recommend A**: merging edits existing data from a file and needs its own rules.
14. **Q14. CSV upload handling.** **Answered: A for upload handling (Charlie, 2026-11-30).** The FILE-01 exception named at the end of the recommendation was not in the list Charlie answered; it was asked on its own and approved on 2026-11-30 (Q26). A: the file itself is not kept; the parsed rows the preview showed are kept in the database and are what the commit writes; they can be used for 15 minutes, are deleted on commit or on your next preview, and a daily cleanup removes abandoned ones (so up to about a day). B: ask the user to upload the same file again at commit and compare its fingerprint. **Recommend A**: the commit is then exactly what was shown, and it works without JavaScript. Record the FILE-01 exception (CSV has no magic bytes).
15. **Q15. Invitation limits.** **Answered: as recommended (Charlie, 2026-11-30).** Recommend 20 pending per workspace and 10 sends per user per hour; for opening and accepting invite links, 10 per minute per IP and 10 per hour per user. All in `limits.ts`.
16. **Q16. Accept flow and email wording.** **Answered: yes to both (Charlie, 2026-11-30).** The email wording is still to be drafted by the builder and approved by Charlie. Keep the spec's 30-minute expiry even though sign-up happens inside it, and offer resend? Accept that holding the link is the only email check at sign-up (someone given the link could create the invitee's account)? **Recommend yes to both.** The builder drafts the email; Charlie approves the wording.
17. **Q17. `require_2fa` switch.** **Answered: yes to all three (Charlie, 2026-11-30).** On Security settings; turning it off also Owner with step-up; no grace period. **Recommend all three.**
18. **Q18. Phase 3 target date.** **Answered: "just ASAP" (Charlie, 2026-11-30).** No date is set. "Late Nov" cannot be met. Charlie sets a new one.
19. **Q19. Currency default list.** **Answered: yes (Charlie, 2026-11-30).** Same list as workspace settings (MYR, SGD) until the multi-currency work. **Recommend yes.**
20. **Q20. What does an invite link show to someone not signed in?** **Answered: A (Charlie, 2026-11-30).** A: only "Sign in or create an account to see this invitation". B: also the workspace name and the inviter's name. **Recommend A**: a forwarded or leaked link then tells a stranger nothing; the invited person sees the details right after signing in.
21. **Q21. When someone already signed in to another workspace accepts, which workspace are they in afterwards?** **Answered: A (Charlie, 2026-11-30).** A: they switch to the new workspace (as Better Auth does). B: they stay where they were and the new workspace appears in the switcher. **Recommend A**: they clicked to join it; other open tabs of the old workspace are refused safely on their next save.
22. **Q22. Outside an import, may two customers have the same name, or two contacts the same email, in one workspace? (needed before PR 1)** **Answered: A (Charlie, 2026-11-29).** A: no, anywhere: the customer form, the contact form, unarchive and the import all refuse a name or email already used in the workspace, archived customers and contacts included (the message suggests unarchiving instead), and the database enforces it. B: the forms allow it with a notice ("a customer with this name already exists"); only the import refuses, as Q13 says. **Recommend A**: it matches Q13, so a form and an import never disagree, and the database can guarantee it. If the same person can really be a contact at two of your customers (a freelancer, a group company), say so: then choose A for customer names and B for contact emails.
23. **Q23. Self-host: who is responsible for the web server's logs?** **Answered: A (Charlie, 2026-11-29).** The invite link's first request carries the credential in its address. The self-host guide's Caddy setup logs nothing, and the app refuses to switch invitations on unless the setup has been checked. But a self-host operator can put a different, logging web server in front and the app cannot detect it. A: state in the self-host guide that the operator must not log `/invite/` addresses (or must filter them), and accept that as the operator's responsibility. B: do not offer invitations on self-host until a stronger design exists (for example, a typed code instead of a link). **Recommend A**: a self-host operator already controls the database and every secret, so their own logs add no new trust; the guide gives the exact Caddy filter.
24. **Q24. SaaS: Cloudflare sees every address, because the encrypted connection ends there.** **Answered: A (Charlie, 2026-11-29).** Its request logs (when a log product is switched on for the site) record full addresses, including invite links. A: accept Cloudflare as a processor that sees the address, keep its HTTP request log products off for the site (or exclude `/invite/` from them), and recheck this whenever Cloudflare settings change. B: also move the token out of the first request (needs a different design, for example a short code typed on a page). **Recommend A**: the link works for 30 minutes and once, only for a signed-in person with the invited email, and Cloudflare already handles session cookies on every request.
25. **Q25. Resend keeps a copy of every sent email for 30 days, including the invite link.** **Answered: A (Charlie, 2026-11-29).** Switching that off is a paid add-on ($50 a month) with eligibility rules, and click tracking (off by default) would rewrite the link through a tracking address. A: keep click and open tracking off on the sending domain (checked before invitations go live) and accept the 30-day copy: the link is useless after 30 minutes or after use. B: also buy the no-content-storage add-on when eligible. **Recommend A**: the stored link is dead long before the copy is deleted, and anyone who can read the Resend dashboard could already read every other email the app sends.
26. **Q26. May the CSV upload skip the file-type check by content (FILE-01)? (needed before PR 4b)** **Answered: yes, which is A (Charlie, 2026-11-30).** The upload rule (FILE-01) checks a file's type from its first bytes (its "magic bytes"). A CSV file is plain text and has no such bytes, so the check cannot work for it. A: record an exception for CSV: instead, the file must be valid UTF-8, within the size limit, and start with the exact template header row, and the file itself is never stored (Q14 = A). B: no exception; find another way to verify the file type before PR 4b. **Recommend A**: there is nothing to check by content in a text file, and the header check refuses anything that is not the template's format.
27. **Q27. Wording of the first invite page (needed before PR 6b).** **Answered: A (Charlie, 2026-11-30).** The page a link opens is the same for everyone, signed in or not, and looks nothing up. A: it says "Continue to see this invitation" with a button; signed-out visitors then see the Q20 sentence on the sign-in page. B: it shows the Q20 sentence itself, above the button, to everyone. **Recommend A**: signed-in people see this page too.

---

## 8. Gates and stop-and-ask points

- Before PR 1: milestone stop (`builder.md` §8); the spec PR (G1 columns as Q1 = A, G3 matrix and roster as Q6 = A and Q7 = A, the CSV upload beside the magic-byte rule at line 864 (Q26), revision 13 label) approved.
- Before PR 6a: the G6 spec revision (including the §0.4 logging rule) and the AUTH-01 ruling for `inviteAction()` and `POST /invite/continue` in `PROJECT.md`, reviewed by Bob and confirmed by Charlie. Before PR 6c-1 merges: the invitation email wording approved by Charlie (Q16).
- Before any entry in `VERIFIED_INVITATION_PATHS` (production use of invitations): the §0.4 evidence for that path, reviewed by Bob and confirmed by Charlie; the Q23 (self-host) or Q24 (SaaS) rule in place (both answered: A).
- Any PR over 400 LOC: split at the task line shown and ask.
- Any Better Auth path beyond the enabled list found reachable: stop.
- Task 7a finds a production database or edge setting that logs terms or values: stop and report before merge.
- Phase 3 gate: §5 green on three Playwright projects in CI; Charlie confirms close.

---

## 9. Risks (Bob reviews these first)

- **R1. Better Auth paths reachable by mistake.** Mitigation: Q7 = A (our own actions); a test that every member and invitation path answers 404.
- **R2. Last-owner race.** Mitigation: owner rows `FOR UPDATE`; concurrency test.
- **R3. Credential and delivery disagree.** A send succeeds but is not recorded, or a resend races the job. Mitigation: derived per-issuance token (a retry sends the same working link); the job's owning-workspace and current-issuance read; row-locked claim on accept; provider idempotency key on Resend. Delivery ledger (Q9 = A). Residual: SMTP may send a duplicate with the same link; a job racing a resend may deliver a dead link while the new job delivers the working one.
- **R4. `AUTH_SECRET` now also derives invitation tokens.** Rotation kills pending invitations; a leak lets someone mint links (accept still needs a session with the invited email). Runbook rotation note (UNI-16).
- **R5. Token exposure in the first request.** The first GET carries the token in the path, like client links. Mitigation: one credential-bearing URL only (continue and accept post to fixed tokenless paths), `strict-origin`, `no-store`, dev logging ignore, no production request log, the switch that refuses unverified paths, §0.4 checks. Residual: Cloudflare sees the URL (Q24); a self-host operator's own proxy (Q23); Resend's 30-day copy (Q25). Charlie accepted all three on 2026-11-29.
- **R6. Expiry passed during a lock wait.** Mitigation: lock first, `clock_timestamp()` in a later statement, at the accept claim and the preview commit; lock-wait tests.
- **R7. CSV size, formula injection, a changed workspace and concurrent form writes.** Limits before parse; cells escaped; `CSV_STALE` refusal; one shared advisory lock for every create, update, unarchive and import (§0.5); unique indexes (Q22 = A). Residual: the lock serializes customer writes per workspace (small agencies: negligible).
- **R8. Stale active workspace after removal.** `requireWorkspaceMember` refuses (`action.ts:91-92`); pages redirect. Tested.
- **R9. Search leaking.** Across workspaces: `withWorkspace` and the isolation test. Into logs: POST only, the E2E check and Task 7a; a unique-violation `DETAIL` is avoided by checking first.
- **R10. Spec Playwright project names.** Spec line 1300 names `chromium` and `mobile-chrome`; the repo runs three projects. The spec PR should record that.

---

## 10. Facts the drafter could not verify

- Which Cloudflare log, analytics or security-event views are enabled for the SaaS zone and keep request paths, on which plan; whether Logpush filters can exclude a path; what `cloudflared` logs at its default level. §0.4 checks this on the live path.
- What the production PostgreSQL servers (managed or self-host) set for the logging settings in Task 7a, and whether `log_min_error_statement` output ever includes bound values (the PostgreSQL 17 page leaves the scope of `log_parameter_max_length` partly unclear).
- What Resend keeps when content storage is switched off, and whether a key is kept after a failed first request; Resend behaviour is from its public docs (read 2026-11-29), not tested against the live API; SMTP adapter internals (`smtp.ts`) not read.
- The exact form `action` and fetch URL Next 16.4.6 uses for a server action posted without JavaScript; the plan relies on the reviewer's statement that it is the current page URL and avoids depending on it by using a fixed route.
- Whether every browser in the support list keeps a `__Secure-` cookie set over `http://localhost` in E2E (Chromium does; the projects are Chromium-based).
- Whether `additionalFields` on `invitation` regenerate cleanly with `auth:generate`, or plain columns outside Better Auth's schema are needed.
- `has-permission.mjs` and `organization.mjs` were not read line by line; Q7 = A avoids them.
- LOC estimates are from Phase 2 PR sizes; whether a CSV parser dependency is needed (UNI-06).
- Whether CI time holds with the new E2E specs: since PR #80 each screen size runs as its own job (limit 40 minutes, `ci.yml`), and each took about 22 to 24 minutes on PR #83.

---

## 11. Self-check (plan level)

- [x] Every done-when item maps to a PR and a test (§5).
- [x] Gates and needed spec revisions at the top (§0: G1, G3 and G6 need the spec PR; G2, G4 and G5 are closed by Q8 = B, Q9 = A and Q18; G6 (b) also gates production use).
- [x] Owner answers Q1–Q27 folded in from the recorded messages; no answer invented; the Q16 email wording left open; proposals still needing the spec revision, the AUTH-01 ruling or Bob (§0.2–§0.5) stay labelled.
- [x] No owner approval claimed beyond repository records.
- [x] Library and provider behaviour cited with file:line, version or URL (Better Auth 1.7.14, pg-boss 12.35.0, Next 16.4.6, PostgreSQL 17, Resend, Caddy, Cloudflare docs).
- [x] Job data matches `jobs/enqueue.ts` (`workspaceId`, `*Id` keys, uuid values); queue, dead-letter queue and handler land together before the first producer.
- [x] Each invitation merge is coherent and its behaviour stated (§3 table); every expiry check locks first or is named non-authoritative (§0.2).
- [x] One write-serialization contract for forms and import, with outcomes (§0.5).
- [x] Each PR ≤ about 400 LOC estimate, with split points (4a/4b, 6a–6e, 6c-1/6c-2, PR 1 and 4b fallbacks).
- [x] Two-workspace, concurrency and three-screen browser tests named per PR.
- [ ] Bob: review §0.2–§0.5 as proposals for the G6 spec revision.
