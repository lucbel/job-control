import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { FIXTURES, signUpAndVerify } from "./helpers";

test.describe("public CV", () => {
  test("upload, preview, publish, change the address, replace and delete", async ({ page, browser }) => {
    const name = `Ana María ${Date.now()}`;
    await signUpAndVerify(page, undefined, name);
    await page.getByRole("link", { name: "My CV" }).first().click();
    await page.waitForURL(/\/my-cv$/);

    // Only PDFs are accepted.
    await page.setInputFiles("#cv-file", path.join(FIXTURES, "fake.pdf"));
    await page.click('button:has-text("Upload")');
    await expect(page.getByText("Only PDF files are allowed.")).toBeVisible();

    await page.setInputFiles("#cv-file", path.join(FIXTURES, "cv.pdf"));
    await page.click('button:has-text("Upload")');
    await expect(page.getByText("Current file: cv.pdf")).toBeVisible();
    await expect(page.getByText("Not published")).toBeVisible();
    const slug = await page.inputValue("#slug");
    expect(slug).toMatch(/^ana-maria-\d+$/);

    // Not published: the owner sees a preview, anyone else gets 404.
    await page.goto(`/cv/${slug}`);
    await expect(page.getByText("Preview: this page is not published")).toBeVisible();
    const anon = await (await browser.newContext()).newPage();
    expect((await anon.goto(`/cv/${slug}`))!.status()).toBe(404);
    expect((await anon.request.get(`/cv/${slug}/pdf`)).status()).toBe(404);

    // Publish under a new address.
    const newSlug = `ana-${Date.now()}`;
    await page.goto("/my-cv");
    await page.fill("#slug", newSlug);
    await page.check('input[name="published"]');
    await page.click('button:has-text("Save")');
    await expect(page.getByText("Published: anyone with the link")).toBeVisible();
    await expect(page.getByTestId("cv-url")).toHaveText(new RegExp(`/cv/${newSlug}$`));

    // Public without logging in: page, embedded PDF and download.
    expect((await anon.goto(`/cv/${newSlug}`))!.status()).toBe(200);
    await expect(anon.getByRole("heading", { name })).toBeVisible();
    await expect(anon.locator("iframe")).toHaveAttribute("src", new RegExp(`^/cv/${newSlug}/pdf`));
    const inline = await anon.request.get(`/cv/${newSlug}/pdf`);
    expect(inline.status()).toBe(200);
    expect(inline.headers()["content-type"]).toBe("application/pdf");
    expect(inline.headers()["content-disposition"]).toMatch(/^inline/);
    expect((await inline.body()).subarray(0, 4).toString()).toBe("%PDF");
    const download = await anon.request.get(`/cv/${newSlug}/pdf?download=1`);
    expect(download.headers()["content-disposition"]).toMatch(/^attachment/);
    expect((await anon.goto(`/cv/${slug}`))!.status()).toBe(404);

    // Another user cannot take the same address.
    const other = await (await browser.newContext()).newPage();
    await signUpAndVerify(other);
    await other.goto("/my-cv");
    await other.setInputFiles("#cv-file", path.join(FIXTURES, "cv.pdf"));
    await other.click('button:has-text("Upload")');
    await expect(other.locator("#slug")).toBeVisible();
    await other.fill("#slug", newSlug);
    await other.click('button:has-text("Save")');
    await expect(other.getByText("This address is already taken.").first()).toBeVisible();

    // Replace the file, then delete the CV.
    await page.setInputFiles("#cv-file", { name: "cv-2026.pdf", mimeType: "application/pdf", buffer: fs.readFileSync(path.join(FIXTURES, "cv.pdf")) });
    await page.click('button:has-text("Replace")');
    await expect(page.getByText("Current file: cv-2026.pdf")).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page.click('button:has-text("Delete CV")');
    await expect(page.getByRole("heading", { name: "Upload your CV", exact: true })).toBeVisible();
    await expect(page.getByText("Current file:")).toHaveCount(0);
    expect((await anon.goto(`/cv/${newSlug}`))!.status()).toBe(404);
  });
});
