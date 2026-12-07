"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { requireAdmin } from "@/lib/session";

export async function banUser(userId: string) {
  const me = await requireAdmin();
  if (me.id === userId) return;
  await auth.api.banUser({ body: { userId, banReason: "Blocked by administrator" }, headers: await headers() });
  revalidatePath("/admin");
}

export async function unbanUser(userId: string) {
  await requireAdmin();
  await auth.api.unbanUser({ body: { userId }, headers: await headers() });
  revalidatePath("/admin");
}

export async function removeUser(userId: string) {
  const me = await requireAdmin();
  if (me.id === userId) return;
  // Files are removed by the deleteUser afterDelete hook only for self-deletion, so clean up here too.
  const { deleteUserFiles } = await import("@/lib/storage");
  await auth.api.removeUser({ body: { userId }, headers: await headers() });
  await deleteUserFiles(userId);
  revalidatePath("/admin");
}
