"use server";

import { z } from "zod";
import { getSettings, REQUIRE_2FA_AUDIT_ACTION, updateSettings } from "@/db/settings/workspace-settings";
import { ActionRefusedError, action } from "@/lib/auth/action";
import { requireStepUp, STEP_UP_ACTION } from "@/lib/auth/step-up";

// The step-up prompt of this page: verifyStepUp (lib/auth/step-up.ts), with the code read from the form.
export const confirmStepUp = action({ ...STEP_UP_ACTION, fromForm: (form) => ({ code: form.get("code") }) });

// The workspace's require_2fa switch (plan Task 22, Q17): Owner only, with step-up both ways, no grace period. The form
// posts the value it asks for, not a toggle, so a stale or repeated post never flips it back; the row is locked, and
// a post that asks for the value already stored writes nothing and is not audited.
export const setRequire2fa = action({
  name: "workspace.setRequire2fa",
  minRole: "owner",
  input: z.strictObject({ require2fa: z.enum(["on", "off"]).transform((value) => value === "on") }),
  fromForm: (form) => ({ require2fa: form.get("require2fa") }),
  idempotent: false,
  // An Owner without 2FA would be the first one locked out by the switch, and cannot step up anyway.
  beforeTransaction: async (member) => {
    if (!member.twoFactorEnabled) throw new ActionRefusedError("TWO_FACTOR_REQUIRED");
  },
  handler: async (ctx, { require2fa }) => {
    await requireStepUp(ctx.tx, { id: ctx.sessionId });
    const before = await getSettings(ctx.tx, { forUpdate: true });
    if (before.require2fa === require2fa) return { version: before.version, require2fa };
    const after = await updateSettings(ctx.tx, { require2fa }, before.version, ctx.userId, REQUIRE_2FA_AUDIT_ACTION);
    return { version: after.version, require2fa: after.require2fa };
  },
});
