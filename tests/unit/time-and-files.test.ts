import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
const { dateToLocalInput, localInputToDate } = await import("@/lib/tz");
const { detectAllowedType } = await import("@/lib/upload-check");

describe("time zones", () => {
  it("converts a local Madrid time to UTC and back (winter and summer)", () => {
    expect(localInputToDate("2026-12-15T10:30", "Europe/Madrid")?.toISOString()).toBe("2026-12-15T09:30:00.000Z");
    expect(localInputToDate("2026-07-15T10:30", "Europe/Madrid")?.toISOString()).toBe("2026-07-15T08:30:00.000Z");
    expect(dateToLocalInput(new Date("2026-12-15T09:30:00Z"), "Europe/Madrid")).toBe("2026-12-15T10:30");
    expect(localInputToDate("15/12/2026 10:30", "Europe/Madrid")).toBeNull();
  });
});

describe("upload content check", () => {
  const pdf = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n");
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);

  it("accepts real PDFs, images and UTF-8 text", async () => {
    expect(await detectAllowedType("cv.pdf", pdf)).toBe("application/pdf");
    expect(await detectAllowedType("photo.png", png)).toBe("image/png");
    expect(await detectAllowedType("notes.txt", new TextEncoder().encode("Hola, qué tal"))).toMatch(/^text\/plain/);
  });

  it("stores the type found in the content, not the one in the name", async () => {
    expect(await detectAllowedType("cv.pdf", png)).toBe("image/png");
  });

  it("rejects disallowed or disguised files", async () => {
    expect(await detectAllowedType("cv.pdf", new TextEncoder().encode("not a pdf"))).toBeNull();
    expect(await detectAllowedType("run.exe", Uint8Array.from([0x4d, 0x5a, 0x90, 0]))).toBeNull();
    expect(await detectAllowedType("notes.txt", Uint8Array.from([0x41, 0, 0x42]))).toBeNull();
  });
});
