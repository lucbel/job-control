import { expect, test } from "@playwright/test";
import { fillSignUp, linkFromEmail, logIn, PASSWORD, signUpAndVerify, uniqueEmail } from "./helpers";

test.describe("accounts", () => {
  test("sign up requires email verification before logging in", async ({ page }) => {
    const email = uniqueEmail("signup");
    await fillSignUp(page, "New User", email);
    await expect(page.getByText("Check your email")).toBeVisible();

    await logIn(page, email);
    await expect(page.getByRole("alert")).toBeVisible();
    expect(page.url()).toContain("/login");

    await page.goto(await linkFromEmail(email, /http\S+\/api\/auth\/verify-email\S+/));
    await page.waitForURL(/\/processes/);
    await expect(page.getByText("No active processes yet")).toBeVisible();
  });

  test("sign up form checks the passwords match", async ({ page }) => {
    await page.goto("/signup");
    await page.fill("#name", "X");
    await page.fill("#email", uniqueEmail());
    await page.fill("#password", PASSWORD);
    await page.fill("#confirm", PASSWORD + "x");
    await page.check('input[name="terms"]');
    await page.click('button[type="submit"]');
    await expect(page.getByText("The passwords do not match.")).toBeVisible();
  });

  test("wrong password is rejected", async ({ page, context }) => {
    const email = await signUpAndVerify(page);
    await context.clearCookies();
    await logIn(page, email, "wrong-password-123");
    await expect(page.getByRole("alert")).toBeVisible();
    expect(page.url()).toContain("/login");
  });

  test("signed-out users are sent to the login page", async ({ page }) => {
    await page.goto("/processes");
    await page.waitForURL(/\/login/);
    await page.goto("/settings");
    await page.waitForURL(/\/login/);
  });

  test("password reset by email", async ({ page, context }) => {
    const email = await signUpAndVerify(page);
    await context.clearCookies();
    await page.goto("/forgot-password");
    await page.fill("#email", email);
    await page.click('button[type="submit"]');
    await expect(page.getByText("Check your email")).toBeVisible();

    await page.goto(await linkFromEmail(email, /http\S+\/api\/auth\/reset-password\S+/));
    await page.waitForURL(/reset-password\?token=/);
    await page.fill("#password", "brand-new-password-1");
    await page.fill("#confirm", "brand-new-password-1");
    await page.click('button[type="submit"]');
    await expect(page.getByText("Password changed")).toBeVisible();

    await logIn(page, email, "brand-new-password-1");
    await page.waitForURL(/\/processes/);
  });

  test("log out", async ({ page }) => {
    await signUpAndVerify(page);
    await page.getByRole("button", { name: "Log out" }).first().click();
    await page.waitForURL(/\/login/);
    await page.goto("/processes");
    await page.waitForURL(/\/login/);
  });

  test("delete account", async ({ page, context }) => {
    const email = await signUpAndVerify(page);
    await page.goto("/settings");
    page.on("dialog", (d) => d.accept());
    await page.fill("#delete-password", PASSWORD);
    await page.click('button:has-text("Delete my account")');
    await page.waitForURL(/\/login/);
    await context.clearCookies();
    await logIn(page, email);
    await expect(page.getByRole("alert")).toBeVisible();
  });
});
