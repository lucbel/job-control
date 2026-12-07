import { fileTypeFromBuffer } from "file-type";

const ALLOWED: Record<string, { ext: string[]; mime: string }> = {
  pdf: { ext: ["pdf"], mime: "application/pdf" },
  png: { ext: ["png"], mime: "image/png" },
  jpg: { ext: ["jpg", "jpeg"], mime: "image/jpeg" },
  docx: { ext: ["docx"], mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  doc: { ext: ["doc"], mime: "application/msword" },
  txt: { ext: ["txt"], mime: "text/plain; charset=utf-8" },
};

/**
 * Checks the real content of an upload (magic bytes), not only its extension.
 * Returns the MIME type to store, or null when the file is not allowed.
 */
export async function detectAllowedType(name: string, bytes: Uint8Array): Promise<string | null> {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const detected = await fileTypeFromBuffer(bytes);

  if (!detected) {
    // Plain text has no signature: accept only .txt files that are valid UTF-8 without NUL bytes.
    if (ext !== "txt" || bytes.includes(0)) return null;
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return ALLOWED.txt.mime;
    } catch {
      return null;
    }
  }

  switch (detected.ext) {
    case "pdf":
    case "png":
      return ALLOWED[detected.ext].mime;
    case "jpg":
      return ALLOWED.jpg.mime;
    case "docx":
      return ALLOWED.docx.mime;
    case "cfb":
      // Legacy Word documents are OLE compound files; only accept them with a .doc name.
      return ext === "doc" ? ALLOWED.doc.mime : null;
    default:
      return null;
  }
}
