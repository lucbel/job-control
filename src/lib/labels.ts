import type { PROCESS_STATUSES } from "@/db/schema";
import type en from "../../messages/en.json";

/**
 * Labels of the enum values (statuses, contract types…) live in the translations, under "enums".
 * Server components: `const { enums } = await getMessages()`; client components: `useMessages().enums`.
 */
export type EnumLabels = (typeof en)["enums"];

type Labels<T extends readonly string[]> = Record<T[number], string>;

export const statusColors: Labels<typeof PROCESS_STATUSES> = {
  saved: "bg-slate-100 text-slate-700",
  applied: "bg-blue-100 text-blue-800",
  in_review: "bg-indigo-100 text-indigo-800",
  interviewing: "bg-violet-100 text-violet-800",
  technical_test: "bg-amber-100 text-amber-800",
  offer_received: "bg-emerald-100 text-emerald-800",
  negotiating: "bg-teal-100 text-teal-800",
  hired: "bg-green-600 text-white",
  rejected: "bg-red-100 text-red-800",
  withdrawn: "bg-zinc-200 text-zinc-700",
  offer_closed: "bg-zinc-200 text-zinc-700",
};
