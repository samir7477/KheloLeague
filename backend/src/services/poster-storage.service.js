import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ApiError from "../utils/ApiError.js";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));

export const UPLOADS_ROOT = path.resolve(moduleDirectory, "../../uploads");
export const EVENT_POSTER_DIRECTORY = path.join(UPLOADS_ROOT, "events");
export const MAX_POSTER_BYTES = 5 * 1024 * 1024;

function startsWithBytes(buffer, signature) {
  return (
    buffer.length >= signature.length &&
    signature.every((byte, index) => buffer[index] === byte)
  );
}

function detectImageType(buffer) {
  if (startsWithBytes(buffer, [0xff, 0xd8, 0xff])) {
    return { mime: "image/jpeg", extension: "jpg" };
  }

  if (
    startsWithBytes(buffer, [
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ])
  ) {
    return { mime: "image/png", extension: "png" };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", extension: "webp" };
  }

  return null;
}

/**
 * Validates and stores an uploaded event poster using its detected image
 * signature. The returned URL is relative to the backend origin.
 */
export async function saveEventPoster(buffer, declaredType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(400, "Choose a JPG, PNG, or WebP image to upload.");
  }

  if (buffer.length > MAX_POSTER_BYTES) {
    throw new ApiError(413, "Poster image is too large. Maximum size is 5 MB.");
  }

  const declared = String(declaredType ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const declaredAllowed = ["image/jpeg", "image/png", "image/webp"].includes(
    declared,
  );

  const detected = detectImageType(buffer);
  if (!detected) {
    throw new ApiError(
      415,
      "Unsupported poster file. Upload a JPG, PNG, or WebP image.",
    );
  }
  if (declared && !declaredAllowed) {
    throw new ApiError(
      415,
      "Unsupported poster file. Upload a JPG, PNG, or WebP image.",
    );
  }

  await mkdir(EVENT_POSTER_DIRECTORY, { recursive: true });

  const fileName = `${randomUUID()}.${detected.extension}`;
  const filePath = path.join(EVENT_POSTER_DIRECTORY, fileName);
  await writeFile(filePath, buffer, { flag: "wx" });

  return {
    fileName,
    filePath,
    mime: detected.mime,
    url: `/uploads/events/${fileName}`,
  };
}
