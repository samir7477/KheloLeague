import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import {
  deleteEvent,
  getEvents,
  getReports,
  getStats,
  getUsers,
  updateEventPublishingStatus,
  updateReport,
  updateUser,
} from "../controllers/admin.controller.js";
import { authorize, protect } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.js";

const router = Router();

const adminActionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === "test",
  message: { success: false, message: "Too many admin requests. Please try again later." },
});
const adminWriteLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.nodeEnv === "test",
  message: { success: false, message: "Too many admin actions. Please try again later." },
});

router.use(protect, authorize(USER_ROLES.ADMIN));
router.use(adminActionLimit);

router.get("/stats", getStats);

router.get("/events", getEvents);
router.patch(
  "/events/:id/publishing-status",
  adminWriteLimit,
  updateEventPublishingStatus,
);
router.delete("/events/:id", adminWriteLimit, deleteEvent);

router.get("/users", getUsers);
router.patch("/users/:id", adminWriteLimit, updateUser);

router.get("/reports", getReports);
router.patch("/reports/:id", adminWriteLimit, updateReport);

export default router;
