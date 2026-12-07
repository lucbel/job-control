import type { Metadata } from "next";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { listCompanies } from "@/lib/data";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage() {
  const user = await requireUser();
  const rows = await listCompanies(user.id);
  return (
    <>
      <PageHeader title="Companies">Companies are created automatically when you add a process.</PageHeader>
      {rows.length === 0 ? (
        <EmptyState>No companies yet.</EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ company: c, processCount, contactCount }) => (
            <li key={c.id}>
              <Card className="h-full">
                <p className="font-medium text-slate-900">{c.name}</p>
                <p className="text-sm text-slate-600">
                  {processCount} process{processCount === 1 ? "" : "es"} · {contactCount} contact{contactCount === 1 ? "" : "s"}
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
