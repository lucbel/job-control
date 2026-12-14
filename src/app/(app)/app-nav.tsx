"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { cx } from "@/components/ui";
import { authClient } from "@/lib/auth-client";

const items = [
  { href: "/processes", label: "processes" as const, icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/calendar", label: "calendar" as const, icon: "M7 3v3m10-3v3M4 9h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" },
  { href: "/companies", label: "companies" as const, icon: "M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16M14 10h5a1 1 0 0 1 1 1v10M8 8h2m-2 4h2m-2 4h2M3 21h18" },
  { href: "/my-cv", label: "myCv" as const, icon: "M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5zm0 0v5h5M9 13h6m-6 4h4" },
  { href: "/settings", label: "settings" as const, icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export function AppNav({ userName, isAdmin }: { userName: string; isAdmin: boolean }) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const links = isAdmin ? [...items, { href: "/admin", label: "admin" as const, icon: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" }] : items;
  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <Link href="/processes" className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold">
          <img src="/icon.svg" alt="" className="h-7 w-7" />
          job-control
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cx(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium",
                active(l.href) ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-100",
              )}
            >
              <Icon d={l.icon} />
              {t(l.label)}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-3 text-sm">
          <p className="truncate px-3 text-slate-600">{userName}</p>
          <button onClick={signOut} className="mt-1 w-full rounded-md px-3 py-2 text-left text-slate-700 hover:bg-slate-100">
            {tc("logOut")}
          </button>
        </div>
      </aside>

      {/* Mobile bottom bar */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={cx(
              "flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
              active(l.href) ? "text-blue-700" : "text-slate-600",
            )}
          >
            <Icon d={l.icon} />
            {t(l.label)}
          </Link>
        ))}
      </nav>
    </>
  );
}
