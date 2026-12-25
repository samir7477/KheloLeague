import mongoose from "mongoose";

export const EVENT_APPROVAL_STATUSES = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
});

const eventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required."],
    },
    title: {
      type: String,
      required: [true, "Title is required."],
      trim: true,
      minlength: [3, "Title must be at least 3 characters."],
      maxlength: [120, "Title must be 120 characters or fewer."],
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
      minlength: [5, "Description must be at least 5 characters."],
      maxlength: [5000, "Description must be 5000 characters or fewer."],
    },
    eventDate: {
      type: Date,
      required: [true, "Event date is required."],
    },
    startTime: {
      type: String,
      default: null,
      trim: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Start time must use HH:mm (24-hour) format."],
    },
    venueName: {
      type: String,
      required: [true, "Venue name is required."],
      trim: true,
      minlength: [2, "Venue name must be at least 2 characters."],
      maxlength: [150, "Venue name must be 150 characters or fewer."],
    },
    villageTownCity: {
      type: String,
      required: [true, "Village, town, or city is required."],
      trim: true,
      minlength: [2, "Village, town, or city must be at least 2 characters."],
      maxlength: [120, "Village, town, or city must be 120 characters or fewer."],
    },
    district: {
      type: String,
      required: [true, "District is required."],
      trim: true,
      minlength: [2, "District must be at least 2 characters."],
      maxlength: [120, "District must be 120 characters or fewer."],
    },
    state: {
      type: String,
      required: [true, "State is required."],
      trim: true,
      minlength: [2, "State must be at least 2 characters."],
      maxlength: [120, "State must be 120 characters or fewer."],
    },
    posterUrl: {
      type: String,
      trim: true,
      default: null,
      maxlength: [2048, "Poster URL must be 2048 characters or fewer."],
    },
    posterPublicId: {
      type: String,
      trim: true,
      default: null,
      maxlength: [255, "Poster reference must be 255 characters or fewer."],
    },
    mapLocation: {
      type: String,
      trim: true,
      default: null,
      maxlength: [500, "Map location must be 500 characters or fewer."],
    },
    entryFee: {
      type: Number,
      default: null,
      min: [0, "Entry fee cannot be negative."],
      max: [100000000, "Entry fee is too large."],
    },
    organiserName: {
      type: String,
      required: [true, "Organiser name is required."],
      trim: true,
      minlength: [2, "Organiser name must be at least 2 characters."],
      maxlength: [120, "Organiser name must be 120 characters or fewer."],
    },
    contactNumber: {
      type: String,
      required: [true, "Contact number is required."],
      trim: true,
      maxlength: [20, "Contact number must be 20 characters or fewer."],
    },
    approvalStatus: {
      type: String,
      enum: {
        values: Object.values(EVENT_APPROVAL_STATUSES),
        message: "Approval status must be pending, approved, or rejected.",
      },
      default: EVENT_APPROVAL_STATUSES.PENDING,
      required: true,
    },
  },
  {
    timestamps: true,
    autoIndex: false,
  },
);

// Public listing and location/date filtering.
eventSchema.index({ approvalStatus: 1, eventDate: 1 });
eventSchema.index({ approvalStatus: 1, state: 1, district: 1 });
// A user's own events dashboard.
eventSchema.index({ userId: 1, createdAt: -1 });
eventSchema.index({ userId: 1, eventDate: 1 });
// Automatic expired-event cleanup scans by event date.
eventSchema.index({ eventDate: 1 });
eventSchema.index({ posterPublicId: 1 });
// Keyword searches across the primary searchable text fields.
eventSchema.index(
  {
    title: "text",
    description: "text",
    venueName: "text",
    villageTownCity: "text",
    district: "text",
    state: "text",
  },
  { name: "event_search_text" },
);

export default mongoose.models.Event || mongoose.model("Event", eventSchema);
