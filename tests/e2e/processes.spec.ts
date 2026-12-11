import { expect, test } from "@playwright/test";
import { createProcess, signUpAndVerify } from "./helpers";

test.describe("processes", () => {
  test.beforeEach(async ({ page }) => {
    await signUpAndVerify(page);
  });

  test("validation errors keep what was typed", async ({ page }) => {
    await page.goto("/processes/new");
    await expect(page.locator("#newCompanyName")).toBeVisible(); // no companies yet
    await page.fill("#title", "Backend Engineer");
    await page.fill("#newCompanyName", "Acme");
    await page.fill("#offerUrl", "not a url");
    await page.evaluate(() => document.querySelector("#offerUrl")!.setAttribute("type", "text"));
    await page.click('button[type="submit"]');
    await expect(page.getByText("Please fix the highlighted fields")).toBeVisible();
    await expect(page.locator("#title")).toHaveValue("Backend Engineer");
    await expect(page.locator("#newCompanyName")).toHaveValue("Acme");
  });

  test("contract process with annual salary and hybrid days", async ({ page }) => {
    await createProcess(page, { title: "Backend Engineer", company: "Acme", pay: "55000", wfh: "hybrid", onSiteDays: "2" });
    const main = page.locator("main");
    await expect(main).toContainText("Backend Engineer");
    await expect(main).toContainText("€55,000/year");
    await expect(main).toContainText("2 days on-site");
  });

  test("freelance process with daily rate and annual equivalent", async ({ page }) => {
    await createProcess(page, { title: "React Dev", company: "Globex", contractType: "freelance", pay: "450" });
    await expect(page.locator("main")).toContainText("€450/day");
    await expect(page.locator("main")).toContainText("€99,000"); // 450 × 220 billable days
  });

  test("salary range: shown as min–max in the list and detail, kept when editing", async ({ page }) => {
    await createProcess(page, { title: "Data Engineer", company: "Hooli", pay: "50000", payMax: "60000" });
    await expect(page.locator("main")).toContainText("€50,000 – €60,000/year");
    await page.goto("/processes");
    await expect(page.locator("main")).toContainText("€50,000 – €60,000/year");

    await page.goto("/processes");
    await page.getByRole("link", { name: /Data Engineer/ }).first().click();
    await page.getByRole("link", { name: "Edit" }).first().click();
    await expect(page.locator("#annualGrossSalaryMin")).toHaveValue("50000.00");
    await expect(page.locator("#annualGrossSalaryMax")).toHaveValue("60000.00");
    await page.fill("#annualGrossSalaryMax", "45000");
    await page.click('button[type="submit"]');
    await expect(page.getByText("The maximum must not be lower than the minimum.")).toBeVisible();
    await page.fill("#annualGrossSalaryMax", "65000");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/processes\/[0-9a-f-]{36}$/);
    await expect(page.locator("main")).toContainText("€50,000 – €65,000/year");
  });

  test("freelance daily rate range gives an annual equivalent range", async ({ page }) => {
    await createProcess(page, { title: "Vue Dev", company: "Pied Piper", contractType: "freelance", pay: "400", payMax: "500" });
    await expect(page.locator("main")).toContainText("€400 – €500/day");
    await expect(page.locator("main")).toContainText("€88,000 – €110,000"); // × 220 billable days
  });

  test("new company from the form, then reuse it from the list", async ({ page }) => {
    await createProcess(page, { title: "Role A", company: "Initech" });
    await page.goto("/processes/new");
    await expect(page.locator("#newCompanyName")).toBeHidden();
    await createProcess(page, { title: "Role B", company: "Initech", newCompany: false });
    await page.goto("/companies");
    const main = page.locator("main");
    await expect(main).toContainText("2 processes");
    expect((await main.textContent())!.match(/Initech/g)).toHaveLength(1);
  });

  test("typing an existing company name as new reuses it", async ({ page }) => {
    await createProcess(page, { title: "Role A", company: "Umbrella" });
    await createProcess(page, { title: "Role B", company: "umbrella" });
    await page.goto("/companies");
    await expect(page.locator("main")).toContainText("2 processes");
  });

  test("list, filters and search", async ({ page }) => {
    await createProcess(page, { title: "Backend Engineer", company: "Acme", pay: "55000" });
    await createProcess(page, { title: "React Dev", company: "Globex", contractType: "freelance", pay: "450", wfh: "remote" });
    await page.goto("/processes");
    await expect(page.locator("main")).toContainText("Backend Engineer");
    await expect(page.locator("main")).toContainText("React Dev");

    await page.goto("/processes?contractType=freelance");
    await expect(page.locator("main")).toContainText("React Dev");
    await expect(page.locator("main")).not.toContainText("Backend Engineer");

    await page.goto("/processes?q=acme");
    await expect(page.locator("main")).toContainText("Backend Engineer");
    await expect(page.locator("main")).not.toContainText("React Dev");
  });

  test("edit a process", async ({ page }) => {
    const url = await createProcess(page, { title: "Old title", company: "Acme" });
    await page.goto(`${url}/edit`);
    await page.fill("#title", "New title");
    await page.click('button[type="submit"]');
    await page.waitForURL(url);
    await expect(page.locator("h1")).toContainText("New title");
  });

  test("archive moves a process out of the active list", async ({ page }) => {
    const url = await createProcess(page, { title: "To archive", company: "Acme" });
    await page.getByRole("button", { name: "Archive" }).click();
    await expect(page.getByText("Archived").first()).toBeVisible();
    await page.goto("/processes");
    await expect(page.locator("main")).not.toContainText("To archive");
    await page.goto("/processes?view=closed");
    await expect(page.locator("main")).toContainText("To archive");
    expect(url).toBeTruthy();
  });

  test("final status (rejected) closes the process", async ({ page }) => {
    await createProcess(page, { title: "Will be rejected", company: "Acme", status: "rejected" });
    await page.goto("/processes");
    await expect(page.locator("main")).not.toContainText("Will be rejected");
    await page.goto("/processes?view=closed");
    await expect(page.locator("main")).toContainText("Will be rejected");
  });

  test("delete a process", async ({ page }) => {
    await createProcess(page, { title: "To delete", company: "Acme" });
    page.on("dialog", (d) => d.accept());
    await page.click('button:has-text("Delete process")');
    await page.waitForURL(/\/processes$/);
    await expect(page.locator("main")).not.toContainText("To delete");
  });
});
