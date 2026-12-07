import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { storageUsedBytes } from "@/lib/data";
import { formatBytes } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { USER_QUOTA_BYTES } from "@/lib/storage";
import { saveSettings } from "./actions";
import { AccountActions, ChangePasswordForm, DeleteAccount, SettingsForm } from "./settings-client";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const used = await storageUsedBytes(user.id);
  const u = user as typeof user & { defaultCurrency?: string; billableDaysPerYear?: number };
  return (
    <>
      <PageHeader title="Settings">{user.email}</PageHeader>
      <div className="space-y-6">
        <Card>
          <h2 className="mb-4 text-base font-semibold">Profile and preferences</h2>
          <SettingsForm
            action={saveSettings}
            initial={{ name: user.name, defaultCurrency: u.defaultCurrency ?? "EUR", billableDaysPerYear: String(u.billableDaysPerYear ?? 220) }}
          />
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-semibold">Password</h2>
          <ChangePasswordForm />
        </Card>

        <Card>
          <h2 className="mb-1 text-base font-semibold">Your data</h2>
          <p className="mb-3 text-sm text-slate-600">
            Documents: {formatBytes(used)} of {formatBytes(USER_QUOTA_BYTES)} used. Download your data as CSV:
          </p>
          <div className="flex flex-wrap gap-2">
            {(["processes", "interviews", "feedback", "contacts", "history"] as const).map((t) => (
              <a
                key={t}
                href={`/api/export?type=${t}`}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium capitalize text-slate-800 hover:bg-slate-50"
              >
                {t}.csv
              </a>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold">Sessions</h2>
          <AccountActions />
        </Card>

        <Card className="border-red-200">
          <h2 className="mb-1 text-base font-semibold">Delete account</h2>
          <p className="mb-3 text-sm text-slate-600">
            Permanently deletes your account, all your processes and every document you uploaded. This cannot be undone.
          </p>
          <DeleteAccount />
        </Card>
      </div>
    </>
  );
}
