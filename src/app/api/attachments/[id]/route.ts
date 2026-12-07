import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { attachment } from "@/db/schema";
import { auth } from "@/lib/auth";
import { isUuid } from "@/lib/data";
import { readStoredFile } from "@/lib/storage";

const INLINE = new Set(["application/pdf", "image/png", "image/jpeg"]);

export async function GET(_request: Request, ctx: RouteContext<"/api/attachments/[id]">) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return new Response("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });

  // Only the owner can download a file: the query filters by the session's user id.
  const [row] = await db
    .select()
    .from(attachment)
    .where(and(eq(attachment.id, id), eq(attachment.userId, session.user.id)));
  if (!row) return new Response("Not found", { status: 404 });

  let data: Buffer;
  try {
    data = await readStoredFile(row.storagePath);
  } catch {
    return new Response("File missing", { status: 410 });
  }
  const disposition = INLINE.has(row.mimeType) ? "inline" : "attachment";
  const asciiName = row.originalName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": row.mimeType,
      "Content-Length": String(data.byteLength),
      "Content-Disposition": `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(row.originalName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
}
