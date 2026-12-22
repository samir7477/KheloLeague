import bcrypt from "bcryptjs";
import User, { USER_ROLES } from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { signAuthToken } from "../utils/auth-token.js";
import { toPublicUser } from "../utils/public-user.js";
import {
  validateLoginInput,
  validateProfileInput,
  validateRegistrationInput,
} from "../utils/validators.js";

const SALT_ROUNDS = 12;

function throwValidationError(errors) {
  if (Object.keys(errors).length > 0) {
    throw new ApiError(422, "Please fix the highlighted fields.", errors);
  }
}

export async function registerUser(input = {}) {
  const { values, errors } = validateRegistrationInput(input);
  throwValidationError(errors);

  const existingUser = await User.findOne({
    $or: [{ email: values.email }, { phone: values.phone }],
  })
    .select("email phone")
    .lean();

  if (existingUser) {
    const fieldErrors = {};

    if (existingUser.email === values.email) {
      fieldErrors.email = "An account with this email already exists.";
    }
    if (existingUser.phone === values.phone) {
      fieldErrors.phone = "An account with this phone number already exists.";
    }

    throw new ApiError(
      409,
      "An account with these details already exists.",
      fieldErrors,
    );
  }

  const passwordHash = await bcrypt.hash(values.password, SALT_ROUNDS);

  // Role is always assigned server-side; client input can never set admin.
  const user = await User.create({
    fullName: values.fullName,
    email: values.email,
    phone: values.phone,
    passwordHash,
    role: USER_ROLES.USER,
  });

  return {
    user: toPublicUser(user),
    token: signAuthToken(user),
  };
}

export async function loginUser(input = {}) {
  const { values, errors } = validateLoginInput(input);
  throwValidationError(errors);

  const user = await User.findOne({ email: values.email }).select("+passwordHash");

  const passwordMatches = user
    ? await bcrypt.compare(values.password, user.passwordHash)
    : false;

  if (!user || !passwordMatches) {
    throw new ApiError(401, "Invalid email or password.");
  }

  return {
    user: toPublicUser(user),
    token: signAuthToken(user),
  };
}

export async function updateUserProfile(user, input = {}) {
  const { values, errors } = validateProfileInput(input);
  throwValidationError(errors);

  if (values.phone !== user.phone) {
    const phoneTaken = await User.exists({
      phone: values.phone,
      _id: { $ne: user._id },
    });

    if (phoneTaken) {
      throw new ApiError(409, "An account with this phone number already exists.", {
        phone: "An account with this phone number already exists.",
      });
    }
  }

  user.fullName = values.fullName;
  user.phone = values.phone;
  await user.save();

  return toPublicUser(user);
}
