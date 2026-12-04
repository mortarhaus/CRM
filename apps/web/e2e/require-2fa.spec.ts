import type { Page } from "@playwright/test";
import type { TOTP } from "otpauth";
import {
  REQUIRE_2FA_ENROL,
  REQUIRE_2FA_HEADING,
  REQUIRE_2FA_IS_OFF,
  REQUIRE_2FA_IS_ON,
  REQUIRE_2FA_MISSING_HEADING,
  REQUIRE_2FA_TURN_OFF,
  REQUIRE_2FA_TURN_ON,
  REQUIRE_2FA_TURNED_OFF,
  REQUIRE_2FA_TURNED_ON,
  STEP_UP_CONFIRMED,
  STEP_UP_HEADING,
  STEP_UP_NEEDED,
} from "../src/lib/auth/messages";
import { totpFromUri } from "../src/test/totp";
import { expectAccessible, tabTo } from "./a11y";
import { expect, test, testClientIp } from "./fixtures";
import { addMembership, createWorkspace, PASSWORD, respectRateLimit, signIn, signUp, submitTotpCode, switchTo, uniqueEmail } from "./helpers";

// Phase 3 plan Task 23: the workspace's require_2fa switch on /settings/security in a real browser, at every project
// width (playwright.config.ts). Owner only, with step-up both ways; once on, an Admin without 2FA is sent to Security.

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  await respectRateLimit(page);
  pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

// Step-up refuses a code used before (one use per code), so each check waits for a code no earlier step has used.
async function freshCode(page: Page, totp: TOTP, used: Set<string>): Promise<string> {
  for (;;) {
    const code = totp.generate();
    if (!used.has(code)) {
      used.add(code);
      return code;
    }
    await page.waitForTimeout(1_000);
  }
}

const section = (page: Page) => page.getByRole("region", { name: REQUIRE_2FA_HEADING });
const codeField = (page: Page) => page.getByLabel("Authentication code");

// Signs up an Admin (no 2FA) and an Owner, who creates the workspace the Admin joins; the Owner ends on Security.
async function ownerWithAdmin(page: Page, workspace: string): Promise<{ ownerEmail: string; adminEmail: string }> {
  const adminEmail = uniqueEmail();
  await signUp(page, adminEmail, PASSWORD, "Ada Admin");
  const ownerEmail = uniqueEmail();
  await signUp(page, ownerEmail, PASSWORD, "Omar Owner");
  await signIn(page, ownerEmail);
  await expect(page).toHaveURL(/\/workspaces$/);
  await createWorkspace(page, workspace);
  await addMembership(adminEmail, ownerEmail, "admin");
  await page.goto("/settings/security");
  return { ownerEmail, adminEmail };
}

// Enrols the signed-in user on /settings/security (works with and without JavaScript).
async function enrol(page: Page, used: Set<string>): Promise<TOTP> {
  await page.getByLabel("Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Set up two-factor authentication" }).click();
  const totp = totpFromUri((await page.getByTestId("totp-uri").textContent())?.trim() ?? "");
  await submitTotpCode(page, await freshCode(page, totp, used));
  await expect(page.getByRole("status")).toHaveText("Two-factor authentication is on.");
  return totp;
}

test("the Owner turns it on after step-up, an Admin without 2FA is sent to Security, and the Owner turns it off", async ({
  page,
  browser,
}, testInfo) => {
  const { adminEmail } = await ownerWithAdmin(page, "Locked Studio");

  // Before enrolling, the Owner sees the state and is told to enrol first; there is no switch.
  await expect(section(page)).toContainText(REQUIRE_2FA_IS_OFF);
  await expect(section(page)).toContainText(REQUIRE_2FA_ENROL);
  await expect(page.getByRole("button", { name: REQUIRE_2FA_TURN_ON })).toHaveCount(0);

  const used = new Set<string>();
  const totp = await enrol(page, used);
  await expect(section(page).getByRole("list", { name: REQUIRE_2FA_MISSING_HEADING }).getByRole("listitem")).toHaveText([
    `Ada Admin (${adminEmail})`,
  ]);
  // FE-06: inside the switch's section (h2) the step-up prompt is an h3, not a second h2.
  await expect(section(page).getByRole("heading", { level: 3, name: STEP_UP_HEADING })).toBeVisible();
  await expect(section(page).getByRole("heading", { level: 2, name: STEP_UP_HEADING })).toHaveCount(0);
  await expectAccessible(page, "/settings/security, require_2fa off, step-up prompt");

  // Without step-up the switch is refused and focus moves to the code field.
  const turnOn = page.getByRole("button", { name: REQUIRE_2FA_TURN_ON });
  await turnOn.click();
  await expect(section(page).getByRole("alert")).toHaveText(STEP_UP_NEEDED);
  await expect(turnOn).toHaveAccessibleDescription(STEP_UP_NEEDED);
  await expect(codeField(page)).toBeFocused();
  await expect(section(page)).toContainText(REQUIRE_2FA_IS_OFF);
  await expectAccessible(page, "/settings/security, require_2fa refused for step-up");

  // Keyboard only from here: the code, then Tab to the switch.
  await page.keyboard.type(await freshCode(page, totp, used));
  await page.keyboard.press("Enter");
  await expect(section(page).getByRole("status").first()).toHaveText(STEP_UP_CONFIRMED);
  await tabTo(page, turnOn);
  await page.keyboard.press("Enter");
  await expect(section(page).locator("form").getByRole("status")).toHaveText(REQUIRE_2FA_TURNED_ON);
  await expect(section(page)).toContainText(REQUIRE_2FA_IS_ON);
  await expect(page.getByRole("button", { name: REQUIRE_2FA_TURN_OFF })).toBeVisible();
  await expectAccessible(page, "/settings/security, require_2fa on");

  // The Admin, in a browser of their own, is sent to Security from any admin page and sees no switch.
  const adminContext = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: testInfo.project.use.viewport,
    extraHTTPHeaders: { "x-forwarded-for": testClientIp() },
  });
  const adminPage = await adminContext.newPage();
  await signIn(adminPage, adminEmail);
  await expect(adminPage).toHaveURL(/\/workspaces$/);
  await switchTo(adminPage, "Locked Studio");
  await adminPage.goto("/settings/general");
  await expect(adminPage).toHaveURL(/\/settings\/security$/);
  await expect(adminPage.getByLabel("Current password")).toBeVisible();
  await expect(section(adminPage)).toHaveCount(0);

  // The Owner's step-up is still fresh: turning it off needs no new code.
  await page.getByRole("button", { name: REQUIRE_2FA_TURN_OFF }).click();
  await expect(section(page).locator("form").getByRole("status")).toHaveText(REQUIRE_2FA_TURNED_OFF);
  await expect(section(page)).toContainText(REQUIRE_2FA_IS_OFF);

  await adminPage.goto("/settings/general");
  await expect(adminPage).toHaveURL(/\/settings\/general$/);
  await adminContext.close();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("step-up, then on and off, each post rendering the page again", async ({ page }) => {
    await ownerWithAdmin(page, "Plain Studio");
    const used = new Set<string>();
    const totp = await enrol(page, used);

    await page.getByRole("button", { name: REQUIRE_2FA_TURN_ON }).click();
    await expect(page).toHaveURL(/\/settings\/security$/);
    await expect(section(page).getByRole("alert")).toHaveText(STEP_UP_NEEDED);
    await expect(section(page)).toContainText(REQUIRE_2FA_IS_OFF);

    await codeField(page).fill(await freshCode(page, totp, used));
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(section(page).getByRole("status").first()).toHaveText(STEP_UP_CONFIRMED);

    await page.getByRole("button", { name: REQUIRE_2FA_TURN_ON }).click();
    await expect(section(page).locator("form").getByRole("status")).toHaveText(REQUIRE_2FA_TURNED_ON);
    await expect(section(page)).toContainText(REQUIRE_2FA_IS_ON);

    await page.getByRole("button", { name: REQUIRE_2FA_TURN_OFF }).click();
    await expect(section(page).locator("form").getByRole("status")).toHaveText(REQUIRE_2FA_TURNED_OFF);
    await expect(section(page)).toContainText(REQUIRE_2FA_IS_OFF);
  });
});
