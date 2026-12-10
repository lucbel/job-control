import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { listCompanies } from "@/lib/data";
import { requireUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("companies"))("title") };
}

export default async function CompaniesPage() {
  const user = await requireUser();
  const [rows, t] = await Promise.all([listCompanies(user.id), getTranslations("companies")]);
  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      {rows.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ company: c, processCount, contactCount }) => (
            <li key={c.id}>
              <Card className="h-full">
                <p className="font-medium text-slate-900">{c.name}</p>
                <p className="text-sm text-slate-600">
                  {t("counts", { processes: processCount, contacts: contactCount })}
                </p>
                {c.website && (
                  <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="text-sm text-blue-700 hover:underline">
                    {c.website}
                  </a>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
