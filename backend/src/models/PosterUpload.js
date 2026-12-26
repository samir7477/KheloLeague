import mongoose from "mongoose";

const posterUploadSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    publicId: {
      type: String,
      required: true,
      trim: true,
      maxlength: [255, "Poster reference must be 255 characters or fewer."],
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2048, "Poster URL must be 2048 characters or fewer."],
    },
  },
  {
    timestamps: true,
    autoIndex: false,
  },
);

// Each Cloudinary upload can only have one recorded owner.
posterUploadSchema.index({ publicId: 1 }, { unique: true });
posterUploadSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.PosterUpload ||
  mongoose.model("PosterUpload", posterUploadSchema);
