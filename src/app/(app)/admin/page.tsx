import type { Metadata } from "next";
import { desc, gte, sql } from "drizzle-orm";
import { ConfirmButton, SubmitButton } from "@/components/form";
import { Card, PageHeader, Tag } from "@/components/ui";
import { db } from "@/db";
import { jobProcess, user as userTable } from "@/db/schema";
import { formatDate } from "@/lib/format";
import { registrationOpen } from "@/lib/auth";
import { requireAdmin } from "@/lib/session";
import { banUser, removeUser, unbanUser } from "./actions";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const me = await requireAdmin();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [users, [{ recent }]] = await Promise.all([
    db
      .select({
        u: userTable,
        processes: sql<number>`(select count(*)::int from "job_process" jp where jp.user_id = "user"."id")`,
      })
      .from(userTable)
      .orderBy(desc(userTable.createdAt))
      .limit(500),
    db.select({ recent: sql<number>`count(*)::int` }).from(userTable).where(gte(userTable.createdAt, since)),
  ]);

  return (
    <>
      <PageHeader title="Admin">
        {users.length} users · {recent} new in the last 7 days · registration is {registrationOpen() ? "open" : "closed"} (set
        REGISTRATION_MODE to change it)
      </PageHeader>
      <Card className="overflow-x-auto p-0 sm:p-0">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Signed up</th>
              <th className="px-4 py-3 font-medium">Processes</th>
              <th className="px-4 py-3 font-medium">State</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map(({ u, processes }) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{u.name}</p>
                  <p className="text-slate-600">{u.email}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-3 text-slate-700">{processes}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {u.role === "admin" && <Tag>Admin</Tag>}
                    {!u.emailVerified && <Tag>Unverified</Tag>}
                    {u.banned && <Tag>Blocked</Tag>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {u.id !== me.id && (
                    <div className="flex justify-end gap-2">
                      {u.banned ? (
                        <form action={unbanUser.bind(null, u.id)}>
                          <SubmitButton variant="secondary" pendingText="…">Unblock</SubmitButton>
                        </form>
                      ) : (
                        <form action={banUser.bind(null, u.id)}>
                          <ConfirmButton variant="secondary" message={`Block ${u.email}? They will be logged out.`}>
                            Block
                          </ConfirmButton>
                        </form>
                      )}
                      <form action={removeUser.bind(null, u.id)}>
                        <ConfirmButton message={`Delete ${u.email} and all their data? This cannot be undone.`}>Delete</ConfirmButton>
                      </form>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
