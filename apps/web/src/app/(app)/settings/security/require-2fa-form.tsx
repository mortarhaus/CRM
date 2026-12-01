"use client";

import { redirect } from "next/navigation";
import { useActionState, useState } from "react";
import { RenderedWorkspace } from "@/components/rendered-workspace";
import { SubmitFailureBoundary } from "@/components/submit-failure-boundary";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/auth/action";
import {
  REQUIRE_2FA_ENROL,
  REQUIRE_2FA_FAILED,
  REQUIRE_2FA_FORBIDDEN,
  REQUIRE_2FA_SAVING,
  REQUIRE_2FA_TURN_OFF,
  REQUIRE_2FA_TURN_ON,
  REQUIRE_2FA_TURNED_OFF,
  REQUIRE_2FA_TURNED_ON,
  WORKSPACE_CHANGED_MESSAGE,
} from "@/lib/auth/messages";
import { stepUpRefusal } from "../payment/save-follow-up";
import { useSaveFollowUp, useStepUpRefusal } from "../payment/use-save-follow-up";

type SwitchResult = ActionResult<{ version: number; require2fa: boolean }>;

interface SwitchProps {
  // setRequire2fa: called as (previous state, form data); it reads the asked-for value from the form (fromForm).
  action: (previous: SwitchResult | null, form: FormData) => Promise<SwitchResult>;
  // The stored value when the page was rendered: the button asks for the other one.
  require2fa: boolean;
  // The page showed "Confirmed" (step-up fresh when it was rendered).
  steppedUp: boolean;
  // The workspace the page was rendered for (RenderedWorkspace).
  workspaceId: string;
}

const MESSAGES: Partial<Record<Exclude<SwitchResult, { ok: true }>["status"], string>> = {
  FORBIDDEN: REQUIRE_2FA_FORBIDDEN,
  TWO_FACTOR_REQUIRED: REQUIRE_2FA_ENROL,
  WORKSPACE_CHANGED: WORKSPACE_CHANGED_MESSAGE,
};

const ERROR_ID = "require-2fa-error";

function SwitchFields({ action, require2fa, steppedUp, workspaceId, unreachable }: SwitchProps & { unreachable: boolean }) {
  const [result, formAction, pending] = useActionState<SwitchResult | null, FormData>(action, null);
  const [confirmedAtSubmit, setConfirmedAtSubmit] = useState(false);
  const button = useSaveFollowUp(result, unreachable);
  const stepUpRefused = useStepUpRefusal(result, steppedUp);

  if (result?.ok === false && result.status === "UNAUTHENTICATED") redirect("/sign-in");
  const error = stepUpRefused
    ? stepUpRefusal(confirmedAtSubmit)
    : result?.ok === false && result.status !== "STEP_UP_REQUIRED"
      ? (MESSAGES[result.status] ?? REQUIRE_2FA_FAILED)
      : unreachable
        ? REQUIRE_2FA_FAILED
        : null;

  return (
    <form action={formAction} onSubmit={() => setConfirmedAtSubmit(steppedUp)} className="flex flex-col gap-4">
      <RenderedWorkspace id={workspaceId} />
      <input type="hidden" name="require2fa" value={require2fa ? "off" : "on"} />
      {error && (
        <p id={ERROR_ID} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {result?.ok && (
        <p role="status" className="text-sm">
          {result.data.require2fa ? REQUIRE_2FA_TURNED_ON : REQUIRE_2FA_TURNED_OFF}
        </p>
      )}
      <Button
        ref={button}
        type="submit"
        disabled={pending}
        aria-describedby={error ? ERROR_ID : undefined}
        variant={require2fa ? "outline" : "default"}
        className="self-start"
      >
        {pending ? REQUIRE_2FA_SAVING : require2fa ? REQUIRE_2FA_TURN_OFF : REQUIRE_2FA_TURN_ON}
      </Button>
    </form>
  );
}

export function Require2faForm(props: SwitchProps) {
  return <SubmitFailureBoundary>{(unreachable) => <SwitchFields {...props} unreachable={unreachable} />}</SubmitFailureBoundary>;
}
