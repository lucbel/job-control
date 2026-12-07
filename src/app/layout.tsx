import type { Metadata, Viewport } from "next";
import { TimeZoneCookie } from "@/components/time-zone-cookie";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "job-control", template: "%s · job-control" },
  description: "Track job offers and hiring processes from application to contract.",
  applicationName: "job-control",
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">
        <TimeZoneCookie />
        {children}
      </body>
    </html>
  );
}
