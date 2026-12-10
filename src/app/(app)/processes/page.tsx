import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { CONTRACT_TIME_TYPES, CONTRACT_TYPES, PROCESS_STATUSES, WFH_POLICIES } from "@/db/schema";
import { EmptyState, LinkButton, PageHeader, Select, StatusBadge, Tag, Input, Button, cx } from "@/components/ui";
import { listProcesses, type ProcessFilters } from "@/lib/data";
import { compensationSummary, formatDateTime } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getTimeZone } from "@/lib/tz";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("processes"))("title") };
}

const pick = <T extends readonly string[]>(v: unknown, allowed: T): T[number] | undefined =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T[number]) : undefined;

export default async function ProcessesPage({ searchParams }: PageProps<"/processes">) {
  const user = await requireUser();
  const sp = await searchParams;
  const filters: ProcessFilters = {
    q: typeof sp.q === "string" && sp.q.trim() ? sp.q.trim().slice(0, 100) : undefined,
    status: pick(sp.status, PROCESS_STATUSES),
    contractType: pick(sp.contractType, CONTRACT_TYPES),
    contractTimeType: pick(sp.contractTimeType, CONTRACT_TIME_TYPES),
    wfhPolicy: pick(sp.wfhPolicy, WFH_POLICIES),
    view: pick(sp.view, ["active", "closed", "all"] as const) ?? "active",
  };
  const [rows, tz, t, tf, tc, locale, { enums }] = await Promise.all([
    listProcesses(user.id, filters),
    getTimeZone(),
    getTranslations("processes"),
    getTranslations("format"),
    getTranslations("common"),
    getLocale(),
    getMessages(),
  ]);
  const pay = (p: Parameters<typeof compensationSummary>[0]) => compensationSummary(p, locale, tf);

  const viewHref = (view: string) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v && k !== "view") p.set(k, v);
    if (view !== "active") p.set("view", view);
    const s = p.toString();
    return `/processes${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHeader title={t("title")} actions={<LinkButton href="/processes/new">{t("newProcess")}</LinkButton>}>
        {t(`count.${filters.view ?? "active"}`, { count: rows.length })}
      </PageHeader>

      <div className="mb-4 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm sm:w-fit">
        {(["active", "closed", "all"] as const).map((v) => (
          <Link
            key={v}
            href={viewHref(v)}
            className={cx(
              "flex-1 rounded-md px-3 py-1.5 text-center font-medium sm:flex-none",
              filters.view === v ? "bg-white shadow-sm" : "text-slate-600 hover:text-slate-900",
            )}
          >
            {t(`view.${v}`)}
          </Link>
        ))}
      </div>

      <form className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" method="get">
        {filters.view !== "active" && <input type="hidden" name="view" value={filters.view} />}
        <Input
          name="q"
          defaultValue={filters.q}
          placeholder={t("searchPlaceholder")}
          aria-label={t("search")}
          className="col-span-2 sm:col-span-3 lg:col-span-2"
        />
        <Select name="status" aria-label={t("status")} defaultValue={filters.status ?? ""} options={enums.status} placeholder={t("anyStatus")} />
        <Select name="wfhPolicy" aria-label={t("wfhPolicy")} defaultValue={filters.wfhPolicy ?? ""} options={enums.wfhPolicy} placeholder={t("anyWfh")} />
        <Select name="contractType" aria-label={t("contractType")} defaultValue={filters.contractType ?? ""} options={enums.contractType} placeholder={t("anyContract")} />
        <Select name="contractTimeType" aria-label={t("contractTime")} defaultValue={filters.contractTimeType ?? ""} options={enums.contractTimeType} placeholder={t("anyContractTime")} />
        <div className="col-span-2 flex gap-2 sm:col-span-3 lg:col-span-6">
          <Button type="submit" variant="secondary">{t("filter")}</Button>
          <LinkButton href={filters.view === "active" ? "/processes" : `/processes?view=${filters.view}`} variant="ghost">
            {t("clear")}
          </LinkButton>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState>
          {filters.view === "active" && !filters.q && !filters.status ? (
            t.rich("emptyFirst", {
              link: (chunks) => (
                <Link href="/processes/new" className="text-blue-700 hover:underline">
                  {chunks}
                </Link>
              ),
            })
          ) : (
            t("emptyFiltered")
          )}
        </EmptyState>
      ) : (
        <>
          {/* Cards on mobile */}
          <ul className="space-y-3 md:hidden">
            {rows.map(({ process: p, companyName, nextInterviewAt }) => (
              <li key={p.id}>
                <Link href={`/processes/${p.id}`} className="block rounded-lg border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">{p.title}</p>
                      <p className="truncate text-sm text-slate-600">{companyName}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Tag>{enums.wfhPolicy[p.wfhPolicy]}</Tag>
                    <Tag>{enums.contractType[p.contractType]}</Tag>
                    {pay(p) && <Tag>{pay(p)}</Tag>}
                  </div>
                  {nextInterviewAt && (
                    <p className="mt-2 text-xs text-violet-700">{t("nextInterview", { date: formatDateTime(nextInterviewAt, tz, locale) })}</p>
                  )}
                </Link>
              </li>
            ))}
          </ul>

          {/* Table on desktop */}
          <div className="hidden overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">{t("columns.position")}</th>
                  <th className="px-4 py-3 font-medium">{t("columns.status")}</th>
                  <th className="px-4 py-3 font-medium">{t("columns.conditions")}</th>
                  <th className="px-4 py-3 font-medium">{t("columns.pay")}</th>
                  <th className="px-4 py-3 font-medium">{t("columns.nextInterview")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ process: p, companyName, nextInterviewAt }) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link href={`/processes/${p.id}`} className="font-medium text-slate-900 hover:text-blue-700">
                        {p.title}
                      </Link>
                      <p className="text-slate-600">{companyName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                      {p.archived && <span className="ml-1 text-xs text-slate-500">{tc("archived")}</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {enums.wfhPolicy[p.wfhPolicy]} · {enums.contractType[p.contractType]} ·{" "}
                      {enums.contractTimeType[p.contractTimeType]}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700">{pay(p) ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-700">{nextInterviewAt ? formatDateTime(nextInterviewAt, tz, locale) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
