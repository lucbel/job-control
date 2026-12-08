import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { listCompanies } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { createProcess } from "../actions";
import { ProcessForm } from "../process-form";

export const metadata: Metadata = { title: "New process" };

export default async function NewProcessPage() {
  const user = await requireUser();
  const companies = await listCompanies(user.id);
  return (
    <>
      <PageHeader title="New process" />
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
          dailyRate: "",
          annualGrossSalary: "",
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
