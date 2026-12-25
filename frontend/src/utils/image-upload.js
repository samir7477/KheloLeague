export const IMAGE_UPLOAD_TYPES = Object.freeze([
  "image/jpeg",
  "image/jpg",
  "image/png",
]);
export const IMAGE_UPLOAD_ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png";
export const MAX_IMAGE_SIZE_MB = 2;
export const MAX_IMAGE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
export const MAX_IMAGE_SIZE_LABEL = `${MAX_IMAGE_SIZE_MB} MB`;

/**
 * Client-side image validation shared by event posters and profile pictures.
 * The backend repeats these checks using real file bytes.
 */
export function validateImageFile(file, label = "Image") {
  if (!file) return `Choose a JPG, JPEG, or PNG ${label.toLowerCase()} to upload.`;

  const type = String(file.type ?? "").toLowerCase();
  if (!IMAGE_UPLOAD_TYPES.includes(type)) {
    return `${label} must be a JPG, JPEG, or PNG image.`;
  }

  if (file.size === 0) {
    return `${label} cannot be an empty file.`;
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return `${label} must be ${MAX_IMAGE_SIZE_LABEL} or smaller.`;
  }

  return "";
}
