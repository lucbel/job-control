import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { attachment, jobProcess } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getProcess, storageUsedBytes } from "@/lib/data";
import { MAX_UPLOAD_BYTES, USER_QUOTA_BYTES, deleteStoredFile, saveFile } from "@/lib/storage";
import { detectAllowedType } from "@/lib/upload-check";
import { attachmentKindSchema } from "@/lib/validation";
import { eq } from "drizzle-orm";

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: Request, ctx: RouteContext<"/api/processes/[id]/attachments">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return fail(401, "Log in again.");
  const userId = session.user.id;
  const { id } = await ctx.params;
  const proc = await getProcess(userId, id);
  if (!proc) return fail(404, "Process not found.");

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) return fail(413, `The file is larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "Invalid upload.");
  }
  const file = form.get("file");
  const kind = attachmentKindSchema.safeParse(form.get("kind"));
  if (!(file instanceof File) || file.size === 0) return fail(400, "Choose a file.");
  if (!kind.success) return fail(400, "Choose the document type.");
  if (file.size > MAX_UPLOAD_BYTES) return fail(413, `The file is larger than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);

  const used = await storageUsedBytes(userId);
  if (used + file.size > USER_QUOTA_BYTES) {
    return fail(413, `Not enough space: you can store up to ${USER_QUOTA_BYTES / 1024 / 1024} MB of documents.`);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = await detectAllowedType(file.name, bytes);
  if (!mimeType) return fail(415, "Only PDF, DOC, DOCX, TXT, PNG and JPG files are allowed.");

  const originalName = file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 255) || "document";
  const storagePath = await saveFile(userId, bytes);
  try {
    const [row] = await db
      .insert(attachment)
      .values({ userId, processId: id, kind: kind.data, originalName, mimeType, sizeBytes: bytes.byteLength, storagePath })
      .returning({ id: attachment.id });
    await db.update(jobProcess).set({ lastActivityAt: new Date() }).where(eq(jobProcess.id, id));
    revalidatePath(`/processes/${id}`);
    return NextResponse.json({ id: row.id }, { status: 201 });
  } catch (e) {
    await deleteStoredFile(storagePath);
    throw e;
  }
}
