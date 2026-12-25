// Compatibility re-exports for older imports. Poster storage now lives in
// `image-storage.service.js` and uploads to Cloudinary.
export {
  EVENT_POSTER_DIRECTORY,
  MAX_POSTER_BYTES,
  UPLOADS_ROOT,
  saveEventPoster,
} from "./image-storage.service.js";
