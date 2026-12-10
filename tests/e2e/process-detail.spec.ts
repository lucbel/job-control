import { expect, test } from "@playwright/test";
import { createProcess, signUpAndVerify } from "./helpers";

test.describe("inside a process", () => {
  let url: string;

  test.beforeEach(async ({ page }) => {
    await signUpAndVerify(page);
    url = await createProcess(page, { title: "Backend Engineer", company: "Acme", pay: "55000" });
  });

  test("interview in local time, suggestion to move to Interviewing", async ({ page }) => {
    await page.goto(`${url}?tab=interviews`);
    await page.fill("#scheduledAt", "2030-01-15T10:30");
    await page.selectOption("#type", "technical");
    await page.fill("#interviewers", "Jane Doe");
    await page.click('button:has-text("Add interview")');
    await expect(page.getByText("Move this process to")).toBeVisible();
    await expect(page.locator("main")).toContainText("15 Jan");
    await expect(page.locator("main")).toContainText("10:30");
    await page.click('button:has-text("Move to Interviewing")');
    await expect(page.locator("main")).toContainText("Interviewing");

    await page.goto("/calendar");
    await expect(page.locator("main")).toContainText("Acme");
  });

  test("change status with a comment, recorded in history", async ({ page }) => {
    await page.goto(url);
    await page.click('button:has-text("Change status")');
    await page.selectOption("dialog #status", "technical_test");
    await page.fill("dialog #comment", "Take-home sent");
    await page.click('dialog button:has-text("Save")');
    // The dialog closes once the change is saved. Checking only the page text is not enough: the
    // dialog's status list always contains "Technical test", so the history could be opened too early.
    await expect(page.locator("dialog")).toBeHidden();
    await expect(page.locator("h1 + span")).toHaveText("Technical test");
    await page.goto(`${url}?tab=history`);
    await expect(page.locator("main")).toContainText("Applied → Technical test");
    await expect(page.locator("main")).toContainText("Technical test");
    await expect(page.locator("main")).toContainText("Take-home sent");
  });

  test("feedback is added and the form is cleared", async ({ page }) => {
    await page.goto(`${url}?tab=feedback`);
    await page.fill("#body", "Good technical depth.");
    await page.selectOption("#rating", "4");
    await page.click('button:has-text("Add feedback")');
    await expect(page.getByText("Good technical depth.")).toBeVisible();
    await expect(page.locator("#body")).toHaveValue("");
    await page.goto(`${url}?tab=history`);
    await expect(page.locator("main")).toContainText("Feedback: Company");
  });

  test("contact is added to the process", async ({ page }) => {
    await page.goto(`${url}?tab=contacts`);
    await page.fill("#c-name", "Laura Recruiter");
    await page.fill("#c-email", "laura@acme.test");
    await page.fill("#c-processRole", "Recruiter");
    await page.click('button:has-text("Add contact")');
    await expect(page.getByText("laura@acme.test")).toBeVisible();
    await page.goto("/companies");
    await expect(page.locator("main")).toContainText("1 contact");
  });
});
