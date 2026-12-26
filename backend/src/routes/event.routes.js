import { Router, raw } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import {
  createEvent,
  deleteEvent,
  getEvent,
  listCurrentUserEvents,
  listPublishedEvents,
  reportEvent,
  updateEvent,
  uploadPoster,
} from "../controllers/event.controller.js";
import { optionalAuth, protect } from "../middleware/auth.middleware.js";

const router = Router();

function createLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.nodeEnv === "test",
    message: { success: false, message },
  });
}

const eventCreationLimit = createLimiter(
  60 * 60 * 1000,
  10,
  "Too many event posts. Please try again later.",
);
const posterUploadLimit = createLimiter(
  60 * 60 * 1000,
  30,
  "Too many poster uploads. Please try again later.",
);
const eventReportLimit = createLimiter(
  60 * 60 * 1000,
  20,
  "Too many reports submitted. Please try again later.",
);

router.get("/", listPublishedEvents);
router.get("/my-events", protect, listCurrentUserEvents);
router.get("/mine", protect, listCurrentUserEvents);
router.post(
  "/poster",
  protect,
  posterUploadLimit,
  raw({
    type: () => true,
    limit: "2mb",
  }),
  uploadPoster,
);
router.post("/", protect, eventCreationLimit, createEvent);
router.get("/:id", optionalAuth, getEvent);
router.post("/:id/report", protect, eventReportLimit, reportEvent);
router.patch("/:id", protect, updateEvent);
router.put("/:id", protect, updateEvent);
router.delete("/:id", protect, deleteEvent);

export default router;
