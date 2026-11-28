# Handoff — 2026-11-29 · PR 84 Round 1 fixed and pushed (`5c3334c`), CI passed; ready for `review 84`

> In-flight state only. Never committed. Updated after every decision, owner answer, verification,
> commit and PR change (roles/builder.md §11), not only at session end. Redact per START.md.

<!-- Fixed sections 0–10. Don't add, rename or renumber sections. -->

## 0. Active target
- Active spec path: `docs/superpowers/specs/2026-09-27-core-sales-design.md`. On main: v4.7 rev 13, hash `bf633eb3850c101134e682d4cea21dcc19cd93af`, approved by Charlie 2026-11-28 (Status text still says draft). Spec and reconcile gates pass.
- Active plan (draft, PR 84): `docs/superpowers/plans/2026-11-28-phase-3-customers-team.md`. Build worktree `.agent/worktrees/build-docs-phase-3-plan`. Log worktree: `.agent/worktrees/agent-logs`.

## 1. Current PR / branch
- PR 84 https://github.com/mortarhaus/CRM/pull/84, branch `docs/phase-3-plan`, base `83cea46`, head `5c3334c67853f35cd4035668ade496690f415919` (commits `5fd4f78`, `6e15f54`, `5c3334c` Review R1 fix). Documents only: plan, DECISIONS entry, CLAUDE.md status line. CI run 46202802151 passed 2026-11-29 on `5c3334c` (checks, audit, secret scan, changed files; image and E2E skipped, documents only); PR body rewritten for Round 2 (findings table, G6, rows), UNI-07 and UNI-13 cite that run.
- Repo `mortarhaus/CRM` made PUBLIC 2026-11-28 for PR 84; make private in `merged 84`.
- Last merged: PR 83 2026-11-28T13:25:33Z, merge `83cea4691808c047151974f688a9f5719d3086a6`, no gate breach, log on agent-logs (`e9914b3`). Log gate clear.
- GitHub order: push first, then make public.

## 2. Milestones
- Done: Phase 0; Phase 1; Phase 2 (closed 2026-11-26 by PR 79; DECISIONS "2026-11-26 — Phase 2 close" holds evidence and carried items).
- Done: E2E job split (PR 80). Spec PR 81 (rev 13) and setup reconcile PR 82 merged 2026-11-28. Bank settings follow-up merged 2026-11-28 (PR 83). Next: the Phase 3 plan (customers and team).
- Progress artifact (https://claude.ai/artifact/6de91JGVRQedUZ9YB3z3UQ): updated after PR 83 (version 18, logo decision removed); source in this session's scratchpad `crm-progress.html` (scratchpad can be cleared: rebuild by reading the artifact with path index.html). Republish after every merged PR.

## 3. Git state
Main checkout: `main` at `83cea46`, equal to `origin/main` (fast-forwarded 2026-11-28 at `build`), untracked (not mine):
| Path | Status | Content hash |
|---|---|---|
| `.playwright-mcp/` | untracked, not mine | directory |
| `docker/sync-export.sh` | untracked, not mine | `51dcde23b372ecaaf041cea716ec3f95fa70226a` |
| `docker/sync-import.sh` | untracked, not mine | `9f2c1205bbf77be1c82eded28974f9f3f1d648b8` |

## 4. Just finished
2026-11-29 `fix` complete: all five Round 1 findings addressed in `5c3334c` (plan 413 lines): gate G6 + section 0.3 admission proposal (`inviteAction()`, anonymous cookie-only `invite.continue`), section 0.2 token/delivery lifecycle (proposal, assumes Q8 B), section 0.1 audit allow-list + posted search, CSV grouping + server preview (PR 4a/4b), Q10 before PR 1 + fixed purge keys; new questions Q20, Q21; Q6, Q14, Q15 extended. Builder corrected four points in the sub-agent's revision after checking code and the Resend idempotency page: `__Host-` cookie with a path and set during render; provider 409 treated as sent; `next dev` logs server function arguments (`logging.serverFunctions` off in PR 2); preview cleanup (extend `idempotency.cleanup`). Checks run: `git diff --check`, secret pattern scan, spec hash unchanged; no local code checks (documents only). Not verified: see plan section 10. The corrections were not re-reviewed by the sub-agent.
2026-11-29 `fix`: PR 84 Round 1 (head `6e15f54`) archived on agent-logs (`73f2f6b`, blob `acdfe536`). Preflight: build worktree clean at `6e15f54`, branch `docs/phase-3-plan`. Findings: [P1] pre-membership invitation boundary needs a spec gate; [P1] token and delivery lifecycle across retries and resend; [P1] audit redaction and search-term privacy independent of purge grants; [P2, before merge] CSV preview/commit agreement and grouped contacts; [P2, before merge] schema choices before PR 1, fixed purge key columns. Same sub-agent resumed; edits a scratchpad copy `phase3/fix/` and drafts PR self-check rows. Owner questions still unanswered.
2026-11-28 PR 84 opened. Sub-agent draft read in full by Andy; spot-checked spec lines, DECISIONS entries, code lines and Better Auth 1.7.14 `crud-invites.mjs` lines (after `pnpm install` in the build worktree). Corrected: dropped the bank-work question (already merged, PR 83), CI time note, composite-key line numbers, node_modules notes; added UNI-16 and UNI-19. Not run: typecheck, lint, test, build (documents only).
2026-11-28 owner answers (question dialog). Next work: "Write Phase 3 plan (Recommended)". Model: "Opus sub-agent (Recommended)". Record both in DECISIONS in the plan PR. Sub-agent launched; draft goes to this session's scratchpad `phase3/2026-11-28-phase-3-customers-team.md`.
2026-11-28 `build`: startup checks passed (spec gate: Round 32 Approved with conditions on `bf633eb3`; reconcile gate matches; review archive in step; log gate clear; handoff copy matched). Phase 3 plan is the next step; it is the first PR of a milestone (builder s8) and deep tier, session model Sonnet 5.5. Asked Charlie before starting.
2026-11-28, Charlie: "yes, cleanup the worktree" (asked about PR 81's old folder). Checked: host MERGED, tip `733aae4` equals the PR head and is on origin/main, clean; removed worktree `build-docs-spec-bank-audit-qr-view` and local branch `docs/spec-bank-audit-qr-view`. Remote branch kept.
2026-11-28 `merged 83`: merge proven (host MERGED by charliekhc, `83cea46` on origin/main, tree equals `8a65f4c`), receipt 50 s before the merge, log pushed (`e9914b3`), worktree and branch removed, progress artifact republished (version 18).
2026-11-28 `approved 83`: Round 2 Approved, head `8a65f4c`, PR open; review archived (commit `5afec23`, blob `4945ac4`) and receipt written 2026-11-28T13:24:43Z (receipt commit `8cf9ac7`).
2026-11-28 R1 fixes: sub-agent ran bank-details E2E 15/15 and two mutation checks; Andy read the diff, reran typecheck, lint, test (83 files, 1543 passed, 1 skipped) and build: exit 0. Committed, pushed, PR body updated.
2026-11-28 `fix`: PR 83 Round 1 (Revision required, head `ad07b73`) archived on agent-logs (`5a5e723`, blob `54f59b66`). Preflight: build worktree clean at `ad07b73`. Findings: [P1] no TEN-08 self-check row (add a same-id lookup from the second workspace to the audit test); [P2, before merge] the email job still reads the whole settings row, limit it to country, time zone, date format; [P2, before merge] denied Bank views must assert the saved values are absent. Next: check the sub-agent's diff, commit, push, update PR body, watch CI.
2026-11-28 PR 83 opened. Owner answers before opening (asked by question dialog): new Admin-view wording, three messages: "Use all three (Recommended)"; add `undici` 8.12.3 as a test-only dependency: "Add it (Recommended)". Both recorded in DECISIONS (`ad07b73`). Andy reran lint and typecheck after that commit: ok.
2026-11-28: Opus 5.5 sub-agent build finished; Andy read the diff, reran typecheck, lint, test (83 files, 1541 passed, 1 skipped) and build: all exit 0. Committed locally, HEAD 63d97dd, working tree clean (pushed afterwards, see above). Commit 3 (undici dev dependency + stale-entry test + one PROJECT.md line) is last so it can be dropped. Both ASKs then answered (above). E2E: sub-agent ran it (see PR body, scratchpad bank-pr-body.md); Andy did not rerun it.
2026-11-28 `build`: startup checks passed (log gate clear, reviews archived, handoff copy matched); main fast-forwarded; build worktree created. Owner message, verbatim: "run as subagent for opus" / "yes" / "build". Opus 5.5 sub-agent implements; Andy (Sonnet 5.5) checks, commits, pushes and opens the PR. The bomy_* containers hold ports 5432, 6379, 9000-9001: leave them running.
2026-11-28 `merged 82`: merge proven (host MERGED, `3a50c26` on origin/main, tree equals `c51ee12`), receipt before the merge, log pushed (`f07215a`), progress artifact republished (version 17, `1795844314-38bc`).
2026-11-28 `approved 82`: Round 2 Approved with conditions, head `c51ee12`, PR open; review archived and receipt written on agent-logs (review commit `f50d750`, receipt commit `c3746c7`, 2026-11-28T05:35:03Z, review blob `edcbcd8`).
2026-11-28 commit `c51ee12de8939fa3036f22d256f93f90c8f22e5d` pushed (PROJECT.md section 8, R1 P2). R1 P1 is a PR body change, drafted at scratchpad `fix-pr-body.md`, not yet applied (apply after CI with the new head and run id). Build worktree clean. Open owner question from the draft: `/files/logo` has no FILE-04 alternative recorded in PROJECT.md section 9.
2026-11-28 `fix`: PR 82 review Round 1 (Revision required, head `8b87dba`) archived on agent-logs (`7146d58`, blob `e2af7d57`). Findings: [P1] no AUTH-03 self-check row (PR body); [P2, before merge] PROJECT.md section 8 storage summary omits the same-origin logo preview. Preflight: build worktree clean at `8b87dba`. Same Opus 5.5 sub-agent drafting in the session scratchpad (`fix-pr-body.md`, `fix-PROJECT.md`); next: check, commit, push, update PR body, watch CI.
2026-11-28 PR 82 opened; CI passed on `8b87dba`; PR body UNI-07 and UNI-13 rows filled. Opus draft checked by Sonnet 5.5, with two wording changes (CLAUDE.md next step; DECISIONS builder note on spec line 100). Local typecheck, lint, test and build not run (docs only).
2026-11-28 `setup` started. Owner answer on the model (asked: switch to Opus, or continue on Sonnet 5.5): "subagent on opus". Worktree `.agent/worktrees/build-chore-setup-reconcile-v4-7-rev13`, branch `chore/setup-reconcile-v4-7-rev13` from `826f70d` (no upstream set), nothing changed in it yet. Opus 5.5 sub-agent drafting in this session's scratchpad `reconcile/` (copies of PROJECT.md, CLAUDE.md, DECISIONS.md); next: review its diff, apply, check, commit, PR. Log gate clear (no merged PR after #3 without a log).
2026-11-28 `merged 81`. Merge proven (host state MERGED, merge `826f70d` on origin/main, parents `b0dbc52` + `733aae4`, tree equals the reviewed head); receipt before the merge; log pushed to agent-logs (`2d193cf`); progress artifact republished (version 16). A stale `CLAUDE.md` inside the agent-logs worktree (spec v4.5 era) is old branch content, not current project rules.

## 5. Next step (file-level)
0. NOW: Bob `review 84` on head `5c3334c` (project deep tier suggested by Round 1). Charlie's plan section 7 answers still pending (asked 2026-11-28 22:30 for Q1-Q19; Q20, Q21 new and Q6, Q14, Q15 changed on 2026-11-29). After answers: record in DECISIONS and plan section 7. Before PR 1: spec PR (G1, G3, G6, rev 13 label, new tables), Q2, Q10, builder s8 ask.
1. Done 2026-11-28: repo private; handoff copy refreshed.
2. Done 2026-11-28: main checkout fast-forwarded to `83cea46`.
3. Phase 3 plan (customers and team; require_2fa switch: Owner only, step-up; first PR of a milestone, builder s8 ask; deep tier).
4. Small follow-up PR: Owner saves bank details then uploads a QR without reloading, refused as stale (existing behaviour).
5. Next docs change or setup: CLAUDE.md "Still to build" line is stale. Next spec PR: rev 13 Status label and "needs no audit code change" (spec line 100).
6. With the next CI change: PR 80 R1 P3 (Compose logs on smoke failure); skipped E2E matrix job shows raw name.

## 6. Open ASK items, blockers, and owner answers
- ANSWERED 2026-11-28: logo preview accepted as a FILE-04 exception ("yes"); recorded in PROJECT.md section 9 and DECISIONS in PR 83 (`f78d05c`).
- Found during the PR 83 build, not changed (not yet raised as work): (a) the stale-version bug (section 5 item 4). (b) root `.env` DB credentials do not match the dev compose stack (E2E used the committed dev-only URLs as process env). (c) container `tt-1d3-pg` is running, not started by this project's build; left alone.
- ASK before the Phase 7 plan: confirm the client link 30-day default (spec Current gates (e)).
- Superseded 2026-11-27 (Charlie chose "1" on Round 31): the full-account-number points told to Charlie no longer apply. Still open: he may correct the builder reading that the QR stays recorded as its storage key.
- Bob ruled in spec Round 32 (see section 7).
- Tell Charlie (rev 13 report): a number saved by mistake still leaves up to its last 4 characters permanently, so the option text "Both problems go away" was slightly too strong.
- All answers up to 2026-11-26 ("1 yes, 2 yes") are recorded in docs/DECISIONS.md (merged with PR 78 and PR 79). Later PRs implement the 2026-11-25 ones (numbering time-zone warning; payment page digits-only, Owner clear/remove, Admin QR view after a spec revision; currency list widening), each with a spec check first.
- Open owner asks: DuitNow/PayNow ID text field; spaces or hyphens in account numbers (remove or refuse); deleted-user wording; meaning of "add 2 decimals 0.00" and "drop down list from the settings"; PR 74 money limits and text lengths; no-JS 409 policy; header greeting wording; Urbanist font source; outdated-browser notice wording; CRM sender name wording.
- Cloudflare token not saved yet (`.agent/cloudflare.env`, DNS edit on mortarhaus.com only, never in chat); then add the domain in Resend.
- Raise with Bob: Next dev mode logs arguments of the 2FA actions, incl. setup keys of throwaway e2e accounts (dev only).

## 7. Open review findings (P0/P1) and verdict
PR 84 Round 1 (2026-11-28, Revision required, head `6e15f54`): three P1 and two P2 before merge; fixed in `5c3334c`, awaiting Round 2. PR 83 merged with Round 2 Approved.
PR 83 Round 2 (2026-11-28, Approved, head `8a65f4c`): Round 1 findings resolved, no new ones, no deferred conditions (the PR 81 Unicode condition is satisfied).
PR 83 Round 1 (2026-11-28, Revision required, head `ad07b73`): [P1] TEN-08 self-check; [P2, before merge] notification settings projection; [P2, before merge] denial assertions. All three fixed and pushed in `8a65f4c`; CI run 46145946571 passed all eight jobs, PR body updated; waiting for Round 2.
PR 82 Round 2 (2026-11-28, Approved with conditions, head `c51ee12`): R1 P1 and P2 resolved, no new findings; carried condition: the PR 81 Unicode audit mask, to the Bank settings Admin-view and QR revalidation implementation PR.
PR 82 Round 1 (2026-11-28, Revision required): [P1] record the authorization check (AUTH-03 row) for the QR alternative; [P2, before merge] storage summary and the logo preview. Both fixed at `c51ee12` (P1 in the PR body), resolved in Round 2.
PR 81 Round 3 (2026-11-28, Approved with conditions, head `733aae4`): R1 P1 resolved; Unicode audit-mask P2 deferred. Nothing blocking from review.
PR 81 Round 1 (2026-11-27, Revision required, head `733aae4`): [P1] missing self-check rows: resolved (R2). [P2, deferred] Unicode audit mask, to the Bank settings Admin-view and QR revalidation implementation PR.
Spec Round 32 (2026-11-27, Approved with conditions, rev 13 `bf633eb3`): same P2 deferred. Rulings: no new `[pii]` exception; QR preview stays scoped FILE-04 alternative; stale-copy test method chosen in the code PR (stale response + unreachable origin + header assert).
Spec Round 31 (resolved by R32): [P1] limit the audit exception to receiving account numbers (free-text field; unverified/legacy values); [P1] set retention and access boundaries before keeping full history (readers, export, notification projection, logs, backups, privacy review). QR cache finding resolved.
Spec Round 30 (2026-11-27, Revision required, on rev 11): [P1] cache policy, [P2] four-digit case — resolved by later rounds.
None blocking elsewhere. PR 80 Approved (R2), one optional P3 open: an auth smoke failure after the stack starts shows no Compose logs (ci.yml image job). PR 79 Approved (R2). Builder suggestion, not decided: weigh the QR route's cache at the Phase 4 FILE-03 review. Residuals: catalog form action state may carry to another service across Edit links (source reading only); two unexplained CATALOG_FAILED results in flaky local runs; new catalog browser tests desktop Chromium only; PR 77 no stale-workspace no-JS e2e, no test races two first template saves, cold-dev-server accessibility.spec failures unverified. Older optional P3s: PR 73 non-ASCII upper-casing in shortCode; PR 74 DB currency list vs code table test, edit link for a missing service, long name at 320 px e2e; PR 72 clock option, preview timing, time zone pause.

## 8. Decisions made this session, not yet in the decisions log
None (all in PR 83's DECISIONS entries).

## 9. Files touched but not committed
None.
