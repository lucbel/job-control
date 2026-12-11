import { expect, test } from "@playwright/test";
import { fillSignUp, lastEmailTo, linkFromEmail, logIn, uniqueEmail } from "./helpers";

test.describe("languages", () => {
  test.describe("browser in Spanish", () => {
    test.use({ locale: "es-ES" });

    test("pages follow the browser language", async ({ page }) => {
      await page.goto("/login");
      await expect(page.locator("html")).toHaveAttribute("lang", "es");
      await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
      await expect(page.getByLabel("Contraseña")).toBeVisible();
      await expect(page).toHaveTitle(/Iniciar sesión/);
    });
  });

  test.describe("browser in an unsupported language", () => {
    test.use({ locale: "de-DE" });

    test("falls back to English", async ({ page }) => {
      await page.goto("/login");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    });
  });

  test("the language picker on the login page changes and remembers the language", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    await page.getByLabel("Language").selectOption("fr");
    await expect(page.getByRole("heading", { name: "Se connecter" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Se connecter" })).toBeVisible();
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Créer un compte" })).toBeVisible();
  });

  test.describe("user in French", () => {
    test.use({ locale: "fr-FR" });

    test("sign-up email, app and settings use the user's language", async ({ page, browser }) => {
      const email = uniqueEmail("fr");
      await fillSignUp(page, "Camille", email);
      await expect(page.getByText("Consultez vos e-mails")).toBeVisible();

      // The verification email is in the language the user signed up in.
      const mail = await lastEmailTo(email);
      expect(mail.subject).toBe("Confirmez votre compte job-control");
      expect(mail.text).toContain("Bienvenue sur job-control");

      await page.goto(await linkFromEmail(email, /http\S+\/api\/auth\/verify-email\S+/));
      await page.waitForURL(/\/processes/);
      await expect(page.getByRole("heading", { name: "Processus" })).toBeVisible();
      await expect(page.getByText("Aucun processus actif pour l’instant.")).toBeVisible();

      // Labels, enums and money follow the language.
      await page.goto("/processes/new");
      await page.fill("#title", "Développeuse backend");
      await page.fill("#newCompanyName", "Société Exemple");
      await page.selectOption("#contractType", "freelance");
      await page.fill("#dailyRateMin", "550");
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/processes\/[0-9a-f-]{36}$/);
      await expect(page.getByText("Candidature envoyée").first()).toBeVisible();
      await expect(page.getByText(/550\s€\/jour/).first()).toBeVisible();

      // Change to Spanish in Settings: saved for the account.
      await page.goto("/settings");
      await page.selectOption("#locale", "es");
      await page.getByRole("button", { name: "Enregistrer" }).first().click();
      await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Procesos" }).first()).toBeVisible();

      // On another device with an English browser, the account's language wins after logging in.
      const other = await browser.newContext({ locale: "en-GB", timezoneId: "Europe/Madrid" });
      const page2 = await other.newPage();
      await logIn(page2, email);
      await page2.waitForURL(/\/processes/);
      await expect(page2.getByRole("heading", { name: "Procesos" })).toBeVisible();
      await expect(page2.locator("html")).toHaveAttribute("lang", "es");
      await other.close();
    });
  });

  test.describe("password reset email", () => {
    test.use({ locale: "es-ES" });

    test("is sent in the account's language", async ({ page }) => {
      const email = uniqueEmail("es");
      await fillSignUp(page, "Lucía", email);
      await expect(page.getByText("Revisa tu correo")).toBeVisible();
      await page.goto("/forgot-password");
      await page.fill("#email", email);
      await page.click('button[type="submit"]');
      await expect(page.getByText(/Si existe una cuenta/)).toBeVisible();
      const mail = await lastEmailTo(email);
      expect(mail.subject).toBe("Restablece tu contraseña de job-control");
    });
  });
});
