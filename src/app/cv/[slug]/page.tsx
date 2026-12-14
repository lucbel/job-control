import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui";
import { getCvBySlug } from "@/lib/cv";
import { getSession } from "@/lib/session";
import { CV_SLUG_PATTERN } from "@/lib/validation";

type Props = { params: Promise<{ slug: string }> };

/** The CV for this request: published ones for everyone, unpublished ones only for their owner (as a preview). */
const loadCv = cache(async (slug: string) => {
  if (!CV_SLUG_PATTERN.test(slug)) return null;
  const row = await getCvBySlug(slug);
  if (!row) return null;
  if (row.cv.published) return { ...row, preview: false };
  const session = await getSession();
  return session?.user.id === row.cv.userId ? { ...row, preview: true } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const row = await loadCv((await params).slug);
  if (!row) return {};
  const t = await getTranslations("cv");
  const title = t("publicTitle", { name: row.ownerName });
  return {
    title: { absolute: title },
    description: t("publicDescription", { name: row.ownerName }),
    openGraph: { title, type: "profile" },
    robots: row.preview ? { index: false, follow: false } : undefined,
  };
}

export default async function PublicCvPage({ params }: Props) {
  const { slug } = await params;
  const row = await loadCv(slug);
  if (!row) notFound();
  const t = await getTranslations("cv");
  const pdf = `/cv/${slug}/pdf`;
  const version = row.cv.updatedAt.getTime();

  return (
    <div className="flex min-h-dvh flex-col bg-slate-100">
      {row.preview && (
        <p className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          {t("previewBanner")}{" "}
          <Link href="/my-cv" className="font-medium underline">
            {t("previewManage")}
          </Link>
        </p>
      )}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{row.ownerName}</h1>
            <p className="text-sm text-slate-600">{t("curriculum")}</p>
          </div>
          {/* On phones the same buttons are in the card below. */}
          <div className="hidden flex-wrap gap-2 md:flex">
            <a href={`${pdf}?v=${version}`} target="_blank" rel="noopener" className={buttonVariants.secondary}>
              {t("open")}
            </a>
            <a href={`${pdf}?download=1&v=${version}`} className={buttonVariants.primary}>
              {t("download")}
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-0 sm:px-6 sm:py-6">
        {/* Desktop: the PDF embedded in the page. */}
        <iframe
          src={`${pdf}?v=${version}#view=FitH`}
          title={t("publicTitle", { name: row.ownerName })}
          className="hidden min-h-[75dvh] w-full flex-1 border-0 bg-white shadow-sm md:block md:rounded-lg"
        />
        {/* Phones and tablets often cannot show a PDF inside a page: offer to open it instead. */}
        <div className="m-4 rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm md:hidden">
          <svg viewBox="0 0 24 24" className="mx-auto mb-3 h-12 w-12 text-blue-600" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5zm0 0v5h5M9 13h6m-6 4h6" />
          </svg>
          <p className="mb-4 text-sm text-slate-600">{t("mobileHint")}</p>
          <div className="flex flex-col gap-2">
            <a href={`${pdf}?v=${version}`} target="_blank" rel="noopener" className={buttonVariants.primary}>
              {t("open")}
            </a>
            <a href={`${pdf}?download=1&v=${version}`} className={buttonVariants.secondary}>
              {t("download")}
            </a>
          </div>
        </div>
      </main>

      <footer className="px-4 py-4 text-center text-xs text-slate-500">
        {t("updated", { date: row.cv.updatedAt })} · <Link href="/" className="hover:underline">job-control</Link>
      </footer>
    </div>
  );
}
