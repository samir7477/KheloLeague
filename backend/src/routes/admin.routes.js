import { Router } from "express";
import {
  deleteEvent,
  getEvents,
  getReports,
  getStats,
  getUsers,
  updateEventApproval,
  updateReport,
  updateUser,
} from "../controllers/admin.controller.js";
import { authorize, protect } from "../middleware/auth.middleware.js";
import { USER_ROLES } from "../models/User.js";

const router = Router();

router.use(protect, authorize(USER_ROLES.ADMIN));

router.get("/stats", getStats);

router.get("/events", getEvents);
router.patch("/events/:id/approval", updateEventApproval);
router.delete("/events/:id", deleteEvent);

router.get("/users", getUsers);
router.patch("/users/:id", updateUser);

router.get("/reports", getReports);
router.patch("/reports/:id", updateReport);

export default router;
