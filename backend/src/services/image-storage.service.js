import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Event from "../models/Event.js";
import User from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import {
  deleteCloudinaryImage,
  isManagedPublicId,
  uploadImageBuffer,
} from "./cloudinary.service.js";
import { recordPosterUpload } from "./poster-authorization.service.js";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));

// Kept for serving legacy local posters that were uploaded before Cloudinary.
export const UPLOADS_ROOT = path.resolve(moduleDirectory, "../../uploads");
export const EVENT_POSTER_DIRECTORY = path.join(UPLOADS_ROOT, "events");
const LEGACY_EVENT_POSTER_PREFIX = "/uploads/events/";

export const MAX_IMAGE_SIZE_MB = 2;
export const MAX_IMAGE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
export const MAX_POSTER_BYTES = MAX_IMAGE_BYTES;

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze(["image/jpeg", "image/png"]);

const UNSUPPORTED_IMAGE_MESSAGE =
  "Unsupported image format. Upload a JPG, JPEG, or PNG image.";
const OVERSIZED_IMAGE_MESSAGE = "Image is too large. Maximum size is 2 MB.";
const DECLARED_MIME_MESSAGE =
  "Image content does not match its file type. Upload a JPG, JPEG, or PNG image.";

function startsWithBytes(buffer, signature) {
  return (
    buffer.length >= signature.length &&
    signature.every((byte, index) => buffer[index] === byte)
  );
}

/**
 * Detects the real image type from its magic bytes. Client-supplied names and
 * MIME types are never trusted for this decision.
 */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;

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

  return null;
}

function normalizeDeclaredType(declaredType) {
  return String(declaredType ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
}

function isAllowedDeclaredType(declared) {
  if (!declared || declared === "application/octet-stream") return true;
  return (
    declared === "image/jpeg" ||
    declared === "image/jpg" ||
    declared === "image/png"
  );
}

/**
 * Validates an uploaded image using both its actual magic bytes and declared
 * MIME type. Only JPG/JPEG and PNG images up to exactly 2 MB are accepted.
 */
export function validateImageUpload(buffer, declaredType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(400, "Choose a JPG, JPEG, or PNG image to upload.");
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ApiError(400, OVERSIZED_IMAGE_MESSAGE);
  }

  const declared = normalizeDeclaredType(declaredType);
  if (!isAllowedDeclaredType(declared)) {
    throw new ApiError(400, UNSUPPORTED_IMAGE_MESSAGE);
  }

  const detected = detectImageType(buffer);
  if (!detected) {
    throw new ApiError(400, UNSUPPORTED_IMAGE_MESSAGE);
  }

  if (
    (declared === "image/jpeg" || declared === "image/jpg") &&
    detected.mime !== "image/jpeg"
  ) {
    throw new ApiError(400, DECLARED_MIME_MESSAGE);
  }

  if (declared === "image/png" && detected.mime !== "image/png") {
    throw new ApiError(400, DECLARED_MIME_MESSAGE);
  }

  return detected;
}

export async function saveEventPoster(buffer, declaredType, ownerId) {
  if (!ownerId) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  const detected = validateImageUpload(buffer, declaredType);
  const uploaded = await uploadImageBuffer(buffer, { kind: "event-poster" });

  try {
    await recordPosterUpload({
      userId: ownerId,
      publicId: uploaded.publicId,
      url: uploaded.url,
    });
  } catch (error) {
    // The upload was never attached to an event, so remove the orphaned asset.
    try {
      await deleteCloudinaryImage(uploaded.publicId);
    } catch {
      // Cleanup is best-effort; the original failure is returned below.
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      502,
      "Unable to save the poster upload. Please try again.",
    );
  }

  return {
    mime: detected.mime,
    url: uploaded.url,
    publicId: uploaded.publicId,
  };
}

export async function saveProfileImage(buffer, declaredType) {
  const detected = validateImageUpload(buffer, declaredType);
  const uploaded = await uploadImageBuffer(buffer, { kind: "profile-picture" });

  return {
    mime: detected.mime,
    url: uploaded.url,
    publicId: uploaded.publicId,
  };
}

/**
 * Deletes a Cloudinary image only when it belongs to this app's folder and no
 * event or user record references it. Returns a detailed outcome so callers
 * can distinguish a skipped/referenced image from a failed storage deletion.
 */
async function cleanupUnreferencedImageWithResult(publicId) {
  if (!isManagedPublicId(publicId)) {
    return { cleaned: false, failed: false, status: "skipped" };
  }

  try {
    const [eventReference, userReference] = await Promise.all([
      Event.exists({ posterPublicId: publicId }),
      User.exists({ profileImagePublicId: publicId }),
    ]);

    if (eventReference || userReference) {
      return { cleaned: false, failed: false, status: "referenced" };
    }

    const destroyed = await deleteCloudinaryImage(publicId);
    if (destroyed?.result === "not found") {
      return { cleaned: true, failed: false, status: "already_missing" };
    }
    return { cleaned: true, failed: false, status: "deleted" };
  } catch {
    return { cleaned: false, failed: true, status: "failed" };
  }
}

/**
 * Deletes a Cloudinary image only when it belongs to this app's folder and no
 * event or user record references it. Cleanup failures are non-fatal so a
 * successful database operation is never reported as failed.
 */
export async function cleanupUnreferencedImage(publicId) {
  const result = await cleanupUnreferencedImageWithResult(publicId);
  return result.cleaned;
}

function resolveLegacyEventPosterPath(posterUrl) {
  if (typeof posterUrl !== "string") return null;

  const trimmed = posterUrl.trim();
  if (!trimmed.startsWith(LEGACY_EVENT_POSTER_PREFIX)) return null;

  const rawRelative = trimmed
    .slice(LEGACY_EVENT_POSTER_PREFIX.length)
    .split(/[?#]/, 1)[0];
  if (!rawRelative) return null;

  let relative;
  try {
    relative = decodeURIComponent(rawRelative);
  } catch {
    return null;
  }

  if (!relative || relative.includes("\0")) return null;
  const normalizedRelative = relative.replace(/\\/g, "/");
  if (normalizedRelative.startsWith("/")) return null;

  const fullPath = path.resolve(EVENT_POSTER_DIRECTORY, normalizedRelative);
  const relativeToPosterDirectory = path.relative(
    EVENT_POSTER_DIRECTORY,
    fullPath,
  );

  if (
    !relativeToPosterDirectory ||
    relativeToPosterDirectory.startsWith("..") ||
    path.isAbsolute(relativeToPosterDirectory)
  ) {
    return null;
  }

  return fullPath;
}

async function cleanupLegacyEventPosterWithResult(posterUrl) {
  const localPath = resolveLegacyEventPosterPath(posterUrl);
  if (!localPath) {
    return { cleaned: false, failed: false, status: "skipped" };
  }

  try {
    const normalizedUrl = posterUrl.trim();
    const stillReferenced = await Event.exists({ posterUrl: normalizedUrl });
    if (stillReferenced) {
      return { cleaned: false, failed: false, status: "referenced" };
    }

    await fs.unlink(localPath);
    return { cleaned: true, failed: false, status: "deleted" };
  } catch (error) {
    // A missing file is already clean; other filesystem failures are reported.
    if (error?.code === "ENOENT") {
      return { cleaned: false, failed: false, status: "already_missing" };
    }
    return { cleaned: false, failed: true, status: "failed" };
  }
}

/**
 * Cleans up an event's associated poster after the event document is removed
 * and reports whether cleanup was skipped, successful, or failed. Cloudinary
 * assets are deleted only when unreferenced; legacy local uploads are unlinked
 * safely and missing files are treated as already cleaned.
 */
export async function cleanupUnreferencedEventPosterWithResult({
  posterPublicId = null,
  posterUrl = null,
} = {}) {
  const results = [];

  if (posterPublicId) {
    results.push(await cleanupUnreferencedImageWithResult(posterPublicId));
  }

  if (resolveLegacyEventPosterPath(posterUrl)) {
    results.push(await cleanupLegacyEventPosterWithResult(posterUrl));
  }

  const failed = results.some((result) => result.failed);
  const cleaned = results.some((result) => result.cleaned);
  let status = "skipped";

  if (failed) status = "failed";
  else if (cleaned) status = "deleted";
  else if (results.some((result) => result.status === "referenced")) {
    status = "referenced";
  } else if (results.some((result) => result.status === "already_missing")) {
    status = "already_missing";
  }

  return { cleaned, failed, status, results };
}

/**
 * Convenience wrapper used by event update/delete flows and existing callers
 * that only need to know whether a poster cleanup succeeded.
 */
export async function cleanupUnreferencedEventPoster(options = {}) {
  const result = await cleanupUnreferencedEventPosterWithResult(options);
  return result.cleaned;
}
