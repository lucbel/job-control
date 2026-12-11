import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui";
import { listCompanies } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { createProcess } from "../actions";
import { ProcessForm } from "../process-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("processForm"))("newTitle") };
}

export default async function NewProcessPage() {
  const user = await requireUser();
  const [companies, t] = await Promise.all([listCompanies(user.id), getTranslations("processForm")]);
  return (
    <>
      <PageHeader title={t("newTitle")} />
      <ProcessForm
        action={createProcess}
        isNew
        companies={companies.map((c) => ({ id: c.company.id, name: c.company.name }))}
        initial={{
          title: "",
          companyId: "",
          offerUrl: "",
          source: "",
          status: "applied",
          contractType: "contract",
          contractTimeType: "full_time",
          wfhPolicy: "remote",
          onSiteDaysPerWeek: "",
          location: "",
          dailyRateMin: "",
          dailyRateMax: "",
          annualGrossSalaryMin: "",
          annualGrossSalaryMax: "",
          currency: (user as { defaultCurrency?: string }).defaultCurrency ?? "EUR",
          contractStartDate: "",
          contractEndDate: "",
          appliedAt: new Date().toISOString().slice(0, 10),
          deadline: "",
          priority: "",
          interest: "",
          description: "",
          notes: "",
        }}
      />
    </>
  );
}
