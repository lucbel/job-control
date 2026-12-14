import type { Metadata } from "next";
import { headers } from "next/headers";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ConfirmButton } from "@/components/form";
import { Card, PageHeader } from "@/components/ui";
import { getOwnCv } from "@/lib/cv";
import { formatBytes } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { MAX_UPLOAD_BYTES } from "@/lib/storage";
import { deleteCv, saveCvSettings } from "./actions";
import { CvSettingsForm, CvUploadForm } from "./client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("cv"))("title") };
}

/** The address people see, e.g. https://job-control.moifi.com. */
async function siteOrigin() {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function MyCvPage() {
  const user = await requireUser();
  const [cv, t, locale, format, origin] = await Promise.all([
    getOwnCv(user.id),
    getTranslations("cv"),
    getLocale(),
    getFormatter(),
    siteOrigin(),
  ]);
  const maxMb = MAX_UPLOAD_BYTES / 1024 / 1024;

  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      <div className="space-y-6">
        <Card>
          <h2 className="mb-1 text-base font-semibold">{cv ? t("replaceTitle") : t("uploadTitle")}</h2>
          {cv && (
            <p className="mb-4 text-sm text-slate-600">
              {t("current", {
                name: cv.originalName,
                size: formatBytes(cv.sizeBytes, locale),
                date: format.dateTime(cv.updatedAt, { dateStyle: "medium", timeStyle: "short" }),
              })}
            </p>
          )}
          <CvUploadForm maxMb={maxMb} hasCv={!!cv} />
        </Card>

        {cv && (
          <Card>
            <h2 className="mb-4 text-base font-semibold">{t("pageTitle")}</h2>
            <CvSettingsForm action={saveCvSettings} origin={origin} initial={{ slug: cv.slug, published: cv.published }} />
          </Card>
        )}

        {cv && (
          <Card className="border-red-200">
            <h2 className="mb-1 text-base font-semibold">{t("deleteTitle")}</h2>
            <p className="mb-3 text-sm text-slate-600">{t("deleteText")}</p>
            <form action={deleteCv}>
              <ConfirmButton message={t("deleteConfirm")}>{t("deleteButton")}</ConfirmButton>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
