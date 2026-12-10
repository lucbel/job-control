import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHeader } from "@/components/ui";
import { storageUsedBytes } from "@/lib/data";
import { formatBytes } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { USER_QUOTA_BYTES } from "@/lib/storage";
import { saveSettings } from "./actions";
import { AccountActions, ChangePasswordForm, DeleteAccount, SettingsForm } from "./settings-client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("settings"))("title") };
}

export default async function SettingsPage() {
  const user = await requireUser();
  const [used, t, locale] = await Promise.all([storageUsedBytes(user.id), getTranslations("settings"), getLocale()]);
  const u = user as typeof user & { defaultCurrency?: string; billableDaysPerYear?: number };
  return (
    <>
      <PageHeader title={t("title")}>{user.email}</PageHeader>
      <div className="space-y-6">
        <Card>
          <h2 className="mb-4 text-base font-semibold">{t("profile")}</h2>
          <SettingsForm
            action={saveSettings}
            initial={{
              name: user.name,
              locale,
              defaultCurrency: u.defaultCurrency ?? "EUR",
              billableDaysPerYear: String(u.billableDaysPerYear ?? 220),
            }}
          />
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-semibold">{t("passwordTitle")}</h2>
          <ChangePasswordForm />
        </Card>

        <Card>
          <h2 className="mb-1 text-base font-semibold">{t("dataTitle")}</h2>
          <p className="mb-3 text-sm text-slate-600">
            {t("dataText", { used: formatBytes(used, locale), quota: formatBytes(USER_QUOTA_BYTES, locale) })}
          </p>
          <div className="flex flex-wrap gap-2">
            {(["processes", "interviews", "feedback", "contacts", "history"] as const).map((type) => (
              <a
                key={type}
                href={`/api/export?type=${type}`}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {type}.csv
              </a>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold">{t("sessionsTitle")}</h2>
          <AccountActions />
        </Card>

        <Card className="border-red-200">
          <h2 className="mb-1 text-base font-semibold">{t("deleteTitle")}</h2>
          <p className="mb-3 text-sm text-slate-600">{t("deleteText")}</p>
          <DeleteAccount />
        </Card>
      </div>
    </>
  );
}
