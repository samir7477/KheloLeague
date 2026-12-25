import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env.js";
import ApiError from "../utils/ApiError.js";

export const CLOUDINARY_FOLDER = "khelo-league";
export const CLOUDINARY_RESOURCE_TYPE = "image";

const MANAGED_PUBLIC_ID_PATTERN = /^khelo-league\/[A-Za-z0-9_-]{1,240}$/;

let configuredCloudName = null;
let configuredApiKey = null;
let configuredApiSecret = null;

export function isCloudinaryConfigured() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
}

function getCloudinaryClient() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new ApiError(
      503,
      "Image uploads are not configured. Please try again later.",
    );
  }

  if (
    configuredCloudName !== cloudName ||
    configuredApiKey !== apiKey ||
    configuredApiSecret !== apiSecret
  ) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    configuredCloudName = cloudName;
    configuredApiKey = apiKey;
    configuredApiSecret = apiSecret;
  }

  return cloudinary;
}

export function isManagedPublicId(publicId) {
  return typeof publicId === "string" && MANAGED_PUBLIC_ID_PATTERN.test(publicId);
}

export function createImagePublicId(kind) {
  const safeKind = String(kind ?? "image")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return `${safeKind || "image"}-${randomUUID()}`;
}

/**
 * Uploads an image buffer to Cloudinary in the shared project folder. The
 * format is preserved from the uploaded bytes; only lossy quality optimization
 * is applied so JPG and PNG files are not converted to another format.
 */
export async function uploadImageBuffer(buffer, { kind }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(400, "Choose a JPG, JPEG, or PNG image to upload.");
  }

  const client = getCloudinaryClient();
  const publicId = createImagePublicId(kind);

  const options = {
    resource_type: CLOUDINARY_RESOURCE_TYPE,
    folder: CLOUDINARY_FOLDER,
    public_id: publicId,
    overwrite: false,
    unique_filename: false,
    use_filename: false,
    quality: "auto:good",
  };

  let result;
  try {
    result = await new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        if (error) reject(error);
        else resolve(value);
      };

      const uploadStream = client.uploader.upload_stream(options, (error, response) => {
        finish(error, response);
      });

      uploadStream.on("error", (error) => finish(error));
      uploadStream.end(buffer);
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      502,
      "Unable to upload the image right now. Please try again.",
    );
  }

  if (
    !result ||
    typeof result.secure_url !== "string" ||
    !result.secure_url.startsWith("https://") ||
    !isManagedPublicId(result.public_id)
  ) {
    throw new ApiError(
      502,
      "The image upload service returned an invalid response. Please try again.",
    );
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width ?? null,
    height: result.height ?? null,
    format: result.format ?? null,
  };
}

/**
 * Permanently deletes an image that belongs to the managed Cloudinary folder.
 * Callers must verify the image is no longer referenced before calling this.
 */
export async function deleteCloudinaryImage(publicId) {
  if (!isManagedPublicId(publicId)) {
    return { result: "skipped" };
  }

  const client = getCloudinaryClient();

  try {
    const result = await client.uploader.destroy(publicId, {
      resource_type: CLOUDINARY_RESOURCE_TYPE,
      invalidate: true,
    });

    if (result?.result !== "ok" && result?.result !== "not found") {
      throw new Error("Unexpected Cloudinary destroy response.");
    }

    return result;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "Unable to remove the stored image.");
  }
}
