import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { captcha } from "better-auth/plugins/captcha";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/schema";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { linkEmail, mailTranslator, sendMail } from "@/lib/email";
import { deleteUserFiles } from "@/lib/storage";

export const registrationOpen = () => (process.env.REGISTRATION_MODE ?? "open") !== "closed";
/**
 * Email verification on sign-up. EMAIL_VERIFICATION=on|off; defaults to on in production and off in
 * development, where new accounts are verified and signed in straight away and no email is sent.
 */
export const emailVerificationEnabled = () => {
  const v = process.env.EMAIL_VERIFICATION?.trim().toLowerCase();
  if (v === "on" || v === "off") return v === "on";
  return process.env.NODE_ENV === "production";
};
export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

/** The user's language for emails (their setting, or English). */
const userLocale = (u: object) => {
  const locale = (u as { locale?: unknown }).locale;
  return isLocale(locale) ? locale : DEFAULT_LOCALE;
};

const adminEmail = () => process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;

export const auth = betterAuth({
  appName: "job-control",
  baseURL: process.env.BETTER_AUTH_URL,
  // `next build` imports this module without runtime secrets; the placeholder is never used to serve requests.
  secret:
    process.env.BETTER_AUTH_SECRET ??
    (process.env.NEXT_PHASE === "phase-production-build" ? "build-time-placeholder-secret-0123456789" : undefined),
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: emailVerificationEnabled(),
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      const t = mailTranslator(userLocale(user));
      const { text, html } = linkEmail(t("resetIntro"), url, t("resetOutro"));
      await sendMail({ to: user.email, subject: t("resetSubject"), text, html });
    },
  },
  emailVerification: {
    sendOnSignUp: emailVerificationEnabled(),
    sendOnSignIn: emailVerificationEnabled(),
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      const t = mailTranslator(userLocale(user));
      const { text, html } = linkEmail(t("verifyIntro"), url, t("verifyOutro"));
      await sendMail({ to: user.email, subject: t("verifySubject"), text, html });
    },
  },
  user: {
    additionalFields: {
      defaultCurrency: { type: "string", required: false, defaultValue: "EUR", input: false },
      billableDaysPerYear: { type: "number", required: false, defaultValue: 220, input: false },
      termsAcceptedAt: { type: "date", required: false, input: false },
      // Sent by the sign-up form (the language the page was shown in); changed later in Settings.
      locale: { type: "string", required: false, input: true },
    },
    deleteUser: {
      enabled: true,
      afterDelete: async (deleted) => {
        await deleteUserFiles(deleted.id);
      },
    },
    validateUserInfo: async ({ source }) => {
      if (source.action === "create-user" && source.method === "email-password" && !registrationOpen()) {
        return { error: "registration_closed", errorDescription: "Registration is currently closed." };
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    // AUTH_RATE_LIMIT=off is only for the end-to-end tests, which sign up many users quickly.
    enabled: process.env.NODE_ENV === "production" && process.env.AUTH_RATE_LIMIT !== "off",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 60, max: 5 },
      "/request-password-reset": { window: 60 * 15, max: 3 },
      "/send-verification-email": { window: 60 * 15, max: 3 },
    },
  },
  advanced: {
    // Nginx sets X-Real-IP to the client address; X-Forwarded-For can be spoofed by clients.
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (newUser) => {
          const isAdmin = adminEmail() !== null && newUser.email.toLowerCase() === adminEmail();
          return {
            data: {
              ...newUser,
              role: isAdmin ? "admin" : "user",
              termsAcceptedAt: new Date(),
              locale: isLocale(newUser.locale) ? newUser.locale : null,
              // Without verification the account is trusted as is (and is not removed as "unverified").
              ...(emailVerificationEnabled() ? {} : { emailVerified: true }),
            },
          };
        },
      },
    },
  },
  plugins: [
    admin({ defaultRole: "user", adminRoles: ["admin"] }),
    ...(turnstileEnabled()
      ? [
          captcha({
            provider: "cloudflare-turnstile",
            secretKey: process.env.TURNSTILE_SECRET_KEY!,
            endpoints: ["/sign-up/email", "/sign-in/email", "/request-password-reset"],
          }),
        ]
      : []),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
