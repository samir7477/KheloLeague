import { Router, raw } from "express";
import {
  createEvent,
  deleteEvent,
  getEvent,
  listApprovedEvents,
  listCurrentUserEvents,
  reportEvent,
  updateEvent,
  uploadPoster,
} from "../controllers/event.controller.js";
import { optionalAuth, protect } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", listApprovedEvents);
router.get("/my-events", protect, listCurrentUserEvents);
router.get("/mine", protect, listCurrentUserEvents);
router.post(
  "/poster",
  protect,
  raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "5mb",
  }),
  uploadPoster,
);
router.post("/", protect, createEvent);
router.get("/:id", optionalAuth, getEvent);
router.post("/:id/report", protect, reportEvent);
router.patch("/:id", protect, updateEvent);
router.put("/:id", protect, updateEvent);
router.delete("/:id", protect, deleteEvent);

export default router;
