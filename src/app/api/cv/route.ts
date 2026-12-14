import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { db } from "@/db";
import { publicCv } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getOwnCv, suggestSlug } from "@/lib/cv";
import { storageUsedBytes } from "@/lib/data";
import { MAX_UPLOAD_BYTES, USER_QUOTA_BYTES, deleteStoredFile, saveFile } from "@/lib/storage";
import { detectAllowedType } from "@/lib/upload-check";

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Uploads the user's CV (PDF only), replacing the previous one. The first upload picks a slug from the user's name. */
export async function POST(request: Request) {
  const t = await getTranslations("cv");
  const td = await getTranslations("documents");
  const maxMb = MAX_UPLOAD_BYTES / 1024 / 1024;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, td("logInAgain"));
  const userId = session.user.id;

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) return fail(413, td("tooLarge", { max: maxMb }));

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, td("invalidUpload"));
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail(400, td("chooseFile"));
  if (file.size > MAX_UPLOAD_BYTES) return fail(413, td("tooLarge", { max: maxMb }));

  const existing = await getOwnCv(userId);
  const used = (await storageUsedBytes(userId)) - (existing?.sizeBytes ?? 0);
  if (used + file.size > USER_QUOTA_BYTES) {
    return fail(413, td("quota", { max: USER_QUOTA_BYTES / 1024 / 1024 }));
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if ((await detectAllowedType(file.name, bytes)) !== "application/pdf") return fail(415, t("pdfOnly"));

  const originalName = file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 255) || "cv.pdf";
  const storagePath = await saveFile(userId, bytes);
  const fileFields = { originalName, mimeType: "application/pdf", sizeBytes: bytes.byteLength, storagePath };
  try {
    if (existing) {
      await db.update(publicCv).set(fileFields).where(eq(publicCv.userId, userId));
    } else {
      const slug = await suggestSlug(session.user.name, userId);
      await db.insert(publicCv).values({ userId, slug, published: false, ...fileFields });
    }
  } catch (e) {
    await deleteStoredFile(storagePath);
    throw e;
  }
  if (existing) await deleteStoredFile(existing.storagePath);
  revalidatePath("/my-cv");
  return NextResponse.json({ ok: true }, { status: 201 });
}
