import PosterUpload from "../models/PosterUpload.js";
import ApiError from "../utils/ApiError.js";

/**
 * Records a Cloudinary poster upload for the authenticated user so later event
 * create/update requests can prove the poster reference belongs to them.
 */
export async function recordPosterUpload({ userId, publicId, url }) {
  if (!userId) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  return PosterUpload.create({
    userId,
    publicId,
    url,
  });
}

async function findPosterUpload(publicId) {
  const query = PosterUpload.findOne({ publicId });
  if (query && typeof query.lean === "function") {
    return query.lean();
  }
  return query;
}

/**
 * Verifies that a poster URL/public id pair belongs to a poster upload
 * completed through the backend by the given user. Throws 403 for unknown or
 * other users' uploads and 400 when the URL and public id do not match.
 */
export async function assertPosterUploadOwnedByUser({ userId, publicId, url }) {
  if (!userId) {
    throw new ApiError(401, "Authentication required. Please log in.");
  }

  if (
    typeof publicId !== "string" ||
    !publicId ||
    typeof url !== "string" ||
    !url
  ) {
    throw new ApiError(
      400,
      "A valid uploaded poster URL and reference are required.",
    );
  }

  const upload = await findPosterUpload(publicId);

  if (!upload) {
    throw new ApiError(
      403,
      "This poster upload is not authorized. Upload the poster from your account before saving it.",
    );
  }

  const ownerId = upload.userId?._id ?? upload.userId ?? upload.user?._id;
  if (String(ownerId ?? "") !== String(userId)) {
    throw new ApiError(
      403,
      "You can only use posters uploaded from your own account.",
    );
  }

  if (upload.publicId !== publicId || upload.url !== url) {
    throw new ApiError(
      400,
      "Poster URL must match the uploaded poster reference.",
    );
  }

  return upload;
}
