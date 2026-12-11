import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui";
import { getProcess, listCompanies } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { updateProcess } from "../../actions";
import { ProcessForm } from "../../process-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("processForm"))("editTitle") };
}

const s = (v: string | number | null) => (v === null ? "" : String(v));

export default async function EditProcessPage({ params }: PageProps<"/processes/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const [row, companies, t] = await Promise.all([getProcess(user.id, id), listCompanies(user.id), getTranslations("processForm")]);
  if (!row) notFound();
  const p = row.process;
  return (
    <>
      <PageHeader title={t("editTitle")}>
        <Link href={`/processes/${p.id}`} className="text-blue-700 hover:underline">
          {t("backTo", { title: p.title })}
        </Link>
      </PageHeader>
      <ProcessForm
        action={updateProcess.bind(null, p.id)}
        isNew={false}
        companies={companies.map((c) => ({ id: c.company.id, name: c.company.name }))}
        initial={{
          title: p.title,
          companyId: row.company.id,
          offerUrl: s(p.offerUrl),
          source: s(p.source),
          status: p.status,
          contractType: p.contractType,
          contractTimeType: p.contractTimeType,
          wfhPolicy: p.wfhPolicy,
          onSiteDaysPerWeek: s(p.onSiteDaysPerWeek),
          location: s(p.location),
          dailyRateMin: s(p.dailyRateMin),
          dailyRateMax: s(p.dailyRateMax),
          annualGrossSalaryMin: s(p.annualGrossSalaryMin),
          annualGrossSalaryMax: s(p.annualGrossSalaryMax),
          currency: p.currency,
          contractStartDate: s(p.contractStartDate),
          contractEndDate: s(p.contractEndDate),
          appliedAt: s(p.appliedAt),
          deadline: s(p.deadline),
          priority: s(p.priority),
          interest: s(p.interest),
          description: s(p.description),
          notes: s(p.notes),
        }}
      />
    </>
  );
}
