import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

export const UPLOAD_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./data/uploads");
export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024;
export const USER_QUOTA_BYTES = Number(process.env.USER_QUOTA_MB ?? 100) * 1024 * 1024;

function safeUserDir(userId: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(userId)) throw new Error("Invalid user id");
  return path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, userId);
}

function resolveStored(storagePath: string) {
  const full = path.resolve(/*turbopackIgnore: true*/ UPLOAD_DIR, storagePath);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) throw new Error("Invalid storage path");
  return full;
}

/** Saves bytes under <UPLOAD_DIR>/<userId>/<uuid> and returns the relative storage path. */
export async function saveFile(userId: string, data: Uint8Array) {
  const dir = safeUserDir(userId);
  await mkdir(dir, { recursive: true });
  const name = randomUUID();
  await writeFile(path.join(dir, name), data, { mode: 0o600 });
  return path.join(userId, name);
}

export function readStoredFile(storagePath: string) {
  return readFile(resolveStored(storagePath));
}

export async function deleteStoredFile(storagePath: string) {
  await rm(resolveStored(storagePath), { force: true });
}

export async function deleteUserFiles(userId: string) {
  await rm(safeUserDir(userId), { recursive: true, force: true });
}
