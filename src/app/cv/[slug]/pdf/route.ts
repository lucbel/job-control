import { getCvBySlug } from "@/lib/cv";
import { getSession } from "@/lib/session";
import { readStoredFile } from "@/lib/storage";
import { CV_SLUG_PATTERN } from "@/lib/validation";

/** The CV's PDF: public once published; before that only its owner can open it. ?download=1 saves it instead. */
export async function GET(request: Request, ctx: RouteContext<"/cv/[slug]/pdf">) {
  const { slug } = await ctx.params;
  if (!CV_SLUG_PATTERN.test(slug)) return new Response("Not found", { status: 404 });
  const row = await getCvBySlug(slug);
  if (!row) return new Response("Not found", { status: 404 });
  if (!row.cv.published) {
    const session = await getSession();
    if (session?.user.id !== row.cv.userId) return new Response("Not found", { status: 404 });
  }

  let data: Buffer;
  try {
    data = await readStoredFile(row.cv.storagePath);
  } catch {
    return new Response("File missing", { status: 410 });
  }
  const download = new URL(request.url).searchParams.has("download");
  const name = row.cv.originalName;
  const asciiName = name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(data.byteLength),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      // Revalidate every time, so a replaced or unpublished CV is not served from a cache.
      "Cache-Control": row.cv.published ? "public, no-cache" : "private, no-store",
      "Last-Modified": row.cv.updatedAt.toUTCString(),
      "X-Content-Type-Options": "nosniff",
      // Only this app's own CV page may embed it. (A CSP sandbox would stop browsers' PDF viewers.)
      "Content-Security-Policy": "frame-ancestors 'self'",
      "X-Frame-Options": "SAMEORIGIN",
      "X-Robots-Tag": "noindex",
    },
  });
}
