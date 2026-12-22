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
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, "Email is required."],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required."],
      unique: true,
      trim: true,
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
  },
  {
    timestamps: true,
    toJSON: {
      transform: (document, returned) => {
        delete returned.passwordHash;
        delete returned.__v;
        return returned;
      },
    },
  },
);

export default mongoose.models.User || mongoose.model("User", userSchema);
