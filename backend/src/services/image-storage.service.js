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

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));

// Kept for serving legacy local posters that were uploaded before Cloudinary.
export const UPLOADS_ROOT = path.resolve(moduleDirectory, "../../uploads");
export const EVENT_POSTER_DIRECTORY = path.join(UPLOADS_ROOT, "events");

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

export async function saveEventPoster(buffer, declaredType) {
  const detected = validateImageUpload(buffer, declaredType);
  const uploaded = await uploadImageBuffer(buffer, { kind: "event-poster" });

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
 * event or user record references it. Cleanup failures are non-fatal so a
 * successful database operation is never reported as failed.
 */
export async function cleanupUnreferencedImage(publicId) {
  if (!isManagedPublicId(publicId)) return false;

  try {
    const [eventReference, userReference] = await Promise.all([
      Event.exists({ posterPublicId: publicId }),
      User.exists({ profileImagePublicId: publicId }),
    ]);

    if (eventReference || userReference) return false;

    await deleteCloudinaryImage(publicId);
    return true;
  } catch {
    return false;
  }
}
