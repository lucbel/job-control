import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, PageHeader, Tag } from "@/components/ui";
import { listUpcomingInterviews } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { interviewFormatLabels, interviewTypeLabels } from "@/lib/labels";
import { requireUser } from "@/lib/session";
import { getTimeZone } from "@/lib/tz";

export const metadata: Metadata = { title: "Interview calendar" };

function weekLabel(d: Date, tz: string) {
  // Monday of the week, in the user's time zone.
  const local = new Date(d.toLocaleString("en-US", { timeZone: tz }));
  const day = (local.getDay() + 6) % 7;
  local.setDate(local.getDate() - day);
  return `Week of ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(local)}`;
}

export default async function CalendarPage() {
  const user = await requireUser();
  const tz = await getTimeZone();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const rows = await listUpcomingInterviews(user.id, startOfToday);

  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    const key = weekLabel(r.interview.scheduledAt, tz);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  return (
    <>
      <PageHeader title="Interview calendar">Upcoming interviews across all your processes.</PageHeader>
      {rows.length === 0 ? (
        <EmptyState>No upcoming interviews.</EmptyState>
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
                          <p className="font-medium text-slate-900">{formatDateTime(i.scheduledAt, tz)}</p>
                          <p className="text-sm text-slate-600">
                            {companyName} · {processTitle}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <Tag>{interviewTypeLabels[i.type]}</Tag>
                          <Tag>{interviewFormatLabels[i.format]}</Tag>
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
