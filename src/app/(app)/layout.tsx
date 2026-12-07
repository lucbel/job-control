import { requireUser } from "@/lib/session";
import { AppNav } from "./app-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh md:flex">
      <AppNav userName={user.name} isAdmin={user.role === "admin"} />
      <main className="flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-10 lg:px-10">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
