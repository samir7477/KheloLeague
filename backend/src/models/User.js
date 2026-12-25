import mongoose from "mongoose";

export const USER_ROLES = Object.freeze({
  USER: "User",
  ADMIN: "Admin",
});

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required."],
      trim: true,
      minlength: [2, "Full name must be at least 2 characters."],
      maxlength: [80, "Full name must be 80 characters or fewer."],
    },
    // Registration requires an email address. It stays optional in the schema
    // so legacy accounts without one continue to load and sign in.
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    // Optional profile and login identifier. It is not used for verification.
    phone: {
      type: String,
      trim: true,
      maxlength: 16,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.USER,
      required: true,
    },
    emailVerified: { type: Boolean, default: false },
    accountStatus: {
      type: String,
      enum: ["pending", "active", "suspended"],
      default: "active",
    },
    // Kept as a string for backwards compatibility with legacy records.
    verifiedVia: {
      type: String,
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    profileImageUrl: {
      type: String,
      trim: true,
      default: null,
      maxlength: [2048, "Profile image URL must be 2048 characters or fewer."],
    },
    profileImagePublicId: {
      type: String,
      trim: true,
      default: null,
      maxlength: [255, "Profile image reference must be 255 characters or fewer."],
    },
  },
  {
    timestamps: true,
    autoIndex: false,
    toJSON: {
      transform: (document, returned) => {
        delete returned.passwordHash;
        delete returned.__v;
        return returned;
      },
    },
  },
);

userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: "string" } } },
);
userSchema.index(
  { phone: 1 },
  { unique: true, partialFilterExpression: { phone: { $type: "string" } } },
);
userSchema.index({ accountStatus: 1 });
userSchema.index({ profileImagePublicId: 1 });

export default mongoose.models.User || mongoose.model("User", userSchema);
