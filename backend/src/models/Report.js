import mongoose from "mongoose";

export const REPORT_STATUSES = Object.freeze({
  OPEN: "open",
  REVIEWED: "reviewed",
  DISMISSED: "dismissed",
});

const reportSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: [true, "Event is required."],
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Reporter is required."],
    },
    reason: {
      type: String,
      required: [true, "Report reason is required."],
      trim: true,
      minlength: [3, "Report reason must be at least 3 characters."],
      maxlength: [200, "Report reason must be 200 characters or fewer."],
    },
    details: {
      type: String,
      trim: true,
      default: null,
      maxlength: [1000, "Report details must be 1000 characters or fewer."],
    },
    status: {
      type: String,
      enum: {
        values: Object.values(REPORT_STATUSES),
        message: "Report status must be open, reviewed, or dismissed.",
      },
      default: REPORT_STATUSES.OPEN,
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    autoIndex: false,
  },
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ eventId: 1, status: 1, createdAt: -1 });
reportSchema.index({ reporterId: 1, createdAt: -1 });
reportSchema.index({ eventId: 1, reporterId: 1, status: 1 });
reportSchema.index(
  { eventId: 1, reporterId: 1 },
  {
    name: "one_open_report_per_reporter_event",
    unique: true,
    partialFilterExpression: { status: REPORT_STATUSES.OPEN },
  },
);

export default mongoose.models.Report || mongoose.model("Report", reportSchema);
