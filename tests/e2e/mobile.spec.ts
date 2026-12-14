import { expect, test } from "@playwright/test";
import { createProcess, signUpAndVerify } from "./helpers";

test("works on a phone: bottom navigation and no sideways scrolling", async ({ page }) => {
  await signUpAndVerify(page);
  const url = await createProcess(page, { title: "Backend Engineer", company: "Acme", pay: "55000" });
  for (const path of ["/processes", url, "/processes/new", "/calendar", "/my-cv", "/settings"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
  }
  await page.goto("/processes");
  await expect(page.locator("main")).toContainText("Backend Engineer");
  await page.getByRole("link", { name: "Calendar" }).last().click();
  await page.waitForURL(/\/calendar/);
});
