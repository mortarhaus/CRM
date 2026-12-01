import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StepUpPrompt } from "@/components/step-up-prompt";
import { requiresTwoFactor } from "@/db/settings/workspace-settings";
import { listAdminsWithoutTwoFactor } from "@/db/system";
import { withWorkspace } from "@/db/workspace";
import { ActionRefusedError, requireWorkspaceMember } from "@/lib/auth/action";
import {
  REQUIRE_2FA_ENROL,
  REQUIRE_2FA_HEADING,
  REQUIRE_2FA_INTRO,
  REQUIRE_2FA_IS_OFF,
  REQUIRE_2FA_IS_ON,
  REQUIRE_2FA_MISSING_HEADING,
  REQUIRE_2FA_MISSING_HINT,
  REQUIRE_2FA_MISSING_NONE,
  STEP_UP_CONFIRMED,
} from "@/lib/auth/messages";
import { getCurrentSession } from "@/lib/auth/session";
import { hasFreshStepUp } from "@/lib/auth/step-up";
import { Require2faForm } from "./require-2fa-form";
import { confirmStepUp, setRequire2fa } from "./require-2fa-actions";
import { TwoFactorSetup } from "./two-factor-setup";

export const metadata: Metadata = { title: "Security · CRM" };

// The require_2fa switch is for the workspace's Owner only (plan Task 22); the action checks the role and step-up
// again (AUTH-02). Any refusal hides the section and never redirects: this page is where a refused Admin or Owner
// without 2FA is sent to enrol, so it must render for them.
async function loadRequire2fa() {
  try {
    const member = await requireWorkspaceMember("owner");
    const state = await withWorkspace(member.workspaceId, async (tx) => ({
      require2fa: await requiresTwoFactor(tx),
      steppedUp: await hasFreshStepUp(tx, { id: member.sessionId }),
    }));
    // The list is shown only to an enrolled Owner while the switch is off; otherwise it is not read at all.
    const listed = member.twoFactorEnabled && !state.require2fa;
    const withoutTwoFactor = listed ? await listAdminsWithoutTwoFactor(member.workspaceId) : [];
    return { ...state, withoutTwoFactor, workspaceId: member.workspaceId, twoFactorEnabled: member.twoFactorEnabled };
  } catch (error) {
    if (error instanceof ActionRefusedError) return null;
    throw error;
  }
}

export default async function SecurityPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/sign-in");
  const switchState = await loadRequire2fa();

  return (
    <>
      <h1 className="text-2xl font-semibold">Security</h1>
      <section aria-labelledby="two-factor-heading" className="flex max-w-xl flex-col gap-4">
        <h2 id="two-factor-heading" className="text-lg font-semibold">
          Two-factor authentication
        </h2>
        <TwoFactorSetup initiallyEnabled={session.user.twoFactorEnabled === true} />
      </section>
      {switchState && (
        <section aria-labelledby="require-2fa-heading" className="flex max-w-xl flex-col gap-4 border-t border-border pt-6">
          <h2 id="require-2fa-heading" className="text-lg font-semibold">
            {REQUIRE_2FA_HEADING}
          </h2>
          <p className="text-sm text-muted-foreground">{REQUIRE_2FA_INTRO}</p>
          <p className="text-sm font-medium">{switchState.require2fa ? REQUIRE_2FA_IS_ON : REQUIRE_2FA_IS_OFF}</p>
          {!switchState.twoFactorEnabled ? (
            <p className="text-sm">{REQUIRE_2FA_ENROL}</p>
          ) : (
            <>
              {!switchState.require2fa && (
                <div className="flex flex-col gap-2">
                  <h3 id="require-2fa-missing-heading" className="font-medium">
                    {REQUIRE_2FA_MISSING_HEADING}
                  </h3>
                  {switchState.withoutTwoFactor.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{REQUIRE_2FA_MISSING_NONE}</p>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">{REQUIRE_2FA_MISSING_HINT}</p>
                      <ul aria-labelledby="require-2fa-missing-heading" className="flex flex-col gap-1 text-sm">
                        {switchState.withoutTwoFactor.map((person) => (
                          <li key={person.email} className="break-words">
                            {person.name} ({person.email})
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
              {/* Keyed by workspace (as every bound form): a workspace switch starts fresh forms. */}
              {switchState.steppedUp ? (
                <p role="status" className="text-sm">
                  {STEP_UP_CONFIRMED}
                </p>
              ) : (
                <StepUpPrompt
                  key={`step-up:${switchState.workspaceId}`}
                  action={confirmStepUp}
                  workspaceId={switchState.workspaceId}
                  headingLevel={3}
                />
              )}
              <Require2faForm
                key={`require-2fa:${switchState.workspaceId}`}
                action={setRequire2fa}
                require2fa={switchState.require2fa}
                steppedUp={switchState.steppedUp}
                workspaceId={switchState.workspaceId}
              />
            </>
          )}
        </section>
      )}
    </>
  );
}
