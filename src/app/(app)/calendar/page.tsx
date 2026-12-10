import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { Card, EmptyState, PageHeader, Tag } from "@/components/ui";
import { listUpcomingInterviews } from "@/lib/data";
import { formatDateTime, formatLongDate } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { getTimeZone } from "@/lib/tz";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("calendar"))("title") };
}

/** Monday of the week of `d`, in the user's time zone. */
function weekStart(d: Date, tz: string) {
  const local = new Date(d.toLocaleString("en-US", { timeZone: tz }));
  const day = (local.getDay() + 6) % 7;
  local.setDate(local.getDate() - day);
  return local;
}

export default async function CalendarPage() {
  const user = await requireUser();
  const [tz, t, locale, { enums }] = await Promise.all([getTimeZone(), getTranslations("calendar"), getLocale(), getMessages()]);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const rows = await listUpcomingInterviews(user.id, startOfToday);

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const key = t("weekOf", { date: formatLongDate(weekStart(r.interview.scheduledAt, tz), locale) });
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  return (
    <>
      <PageHeader title={t("title")}>{t("intro")}</PageHeader>
      {rows.length === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <div className="space-y-8">
          {[...groups.entries()].map(([week, items]) => (
            <section key={week}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{week}</h2>
              <ul className="space-y-3">
                {items.map(({ interview: i, processTitle, companyName, processId }) => (
                  <li key={i.id}>
                    <Link href={`/processes/${processId}?tab=interviews`}>
                      <Card className="flex flex-wrap items-center justify-between gap-3 hover:border-blue-300">
                        <div>
                          <p className="font-medium text-slate-900">{formatDateTime(i.scheduledAt, tz, locale)}</p>
                          <p className="text-sm text-slate-600">
                            {companyName} · {processTitle}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <Tag>{enums.interviewType[i.type]}</Tag>
                          <Tag>{enums.interviewFormat[i.format]}</Tag>
                        </div>
                      </Card>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
