import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, createProcess, signUpAndVerify } from "./helpers";

test.describe("isolation, settings, export and admin", () => {
  test("users only see their own processes", async ({ page, browser }) => {
    await signUpAndVerify(page);
    const url = await createProcess(page, { title: "Secret role", company: "Acme" });
    const other = await (await browser.newContext()).newPage();
    await signUpAndVerify(other);
    await expect(other.locator("main")).not.toContainText("Secret role");
    expect((await other.goto(url))!.status()).toBe(404);
    expect((await other.goto(`${url}/edit`))!.status()).toBe(404);
    const csv = await other.request.get("/api/export?type=processes");
    expect(await csv.text()).not.toContain("Secret role");
  });

  test("settings change the annual equivalent", async ({ page }) => {
    await signUpAndVerify(page);
    await page.goto("/settings");
    await page.fill("#billableDaysPerYear", "200");
    await page.click('button:has-text("Save")');
    await expect(page.getByText("Saved")).toBeVisible();
    await createProcess(page, { title: "React Dev", company: "Globex", contractType: "freelance", pay: "450" });
    await expect(page.locator("main")).toContainText("€90,000"); // 450 × 200
  });

  test("CSV export of processes", async ({ page }) => {
    await signUpAndVerify(page);
    await createProcess(page, { title: "Backend Engineer", company: "Acme", pay: "50000", payMax: "60000" });
    const res = await page.request.get("/api/export?type=processes");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const csv = await res.text();
    expect(csv).toContain("Backend Engineer");
    expect(csv).toContain("daily_rate_min,daily_rate_max,annual_gross_salary_min,annual_gross_salary_max");
    expect(csv).toContain(",50000.00,60000.00,");
  });

  test("admin page: only for admins, lists users", async ({ page, browser }) => {
    const user = await (await browser.newContext()).newPage();
    const userEmail = await signUpAndVerify(user);
    expect((await user.goto("/admin"))!.status()).toBe(404);

    await signUpAndVerify(page, ADMIN_EMAIL, "Admin");
    await expect(page.getByRole("link", { name: "Admin" }).first()).toBeVisible();
    await page.goto("/admin");
    await expect(page.locator("main")).toContainText(ADMIN_EMAIL);
    await expect(page.locator("main")).toContainText(userEmail);
  });
});
