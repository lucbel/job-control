import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { createProcess, FIXTURES, signUpAndVerify } from "./helpers";

test.describe("documents", () => {
  test("upload, content check, download, and no access for other users", async ({ page, browser }) => {
    await signUpAndVerify(page);
    const url = await createProcess(page, { title: "Backend Engineer", company: "Acme" });

    await page.goto(`${url}?tab=documents`);
    await page.selectOption("#kind", "cv");
    await page.setInputFiles("#file", path.join(FIXTURES, "cv.pdf"));
    await page.click('button:has-text("Upload")');
    await expect(page.getByText("cv.pdf")).toBeVisible();

    await page.setInputFiles("#file", path.join(FIXTURES, "fake.pdf"));
    await page.click('button:has-text("Upload")');
    await expect(page.getByText("Only PDF, DOC")).toBeVisible();

    const href = (await page.getAttribute('a:has-text("cv.pdf")', "href"))!;
    const own = await page.request.get(href);
    expect(own.status()).toBe(200);
    expect((await own.body()).subarray(0, 4).toString()).toBe("%PDF");
    expect(own.headers()["x-content-type-options"]).toBe("nosniff");

    // Another user gets 404 for the file and cannot upload to the process.
    const other = await (await browser.newContext()).newPage();
    await signUpAndVerify(other);
    expect((await other.request.get(href)).status()).toBe(404);
    const processId = url.split("/").pop();
    const upload = await other.request.post(`/api/processes/${processId}/attachments`, {
      multipart: { kind: "cv", file: { name: "x.pdf", mimeType: "application/pdf", buffer: fs.readFileSync(path.join(FIXTURES, "cv.pdf")) } },
    });
    expect(upload.status()).toBe(404);
  });
});
