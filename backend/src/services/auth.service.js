import bcrypt from "bcryptjs";
import User, { USER_ROLES } from "../models/User.js";
import ApiError from "../utils/ApiError.js";
import { signAuthToken, signVerificationToken } from "../utils/auth-token.js";
import { toPublicUser } from "../utils/public-user.js";
import {
  validateLoginInput,
  validateProfileInput,
  validateRegistrationInput,
} from "../utils/validators.js";
import { startOtpVerification } from "./otp.service.js";
import {
  cleanupUnreferencedImage,
  saveProfileImage,
} from "./image-storage.service.js";

const SALT_ROUNDS = 12;

function throwValidationError(errors) {
  if (Object.keys(errors).length > 0) {
    throw new ApiError(422, "Please fix the highlighted fields.", errors);
  }
}

async function beginRegistrationVerification(user, resumed) {
  let delivery = {
    delivered: false,
    reason: null,
    message: null,
    failedChannels: [],
  };

  if (user.accountStatus === "pending") {
    if (user.emailVerified) {
      const activated = await User.updateOne(
        {
          _id: user._id,
          accountStatus: "pending",
          emailVerified: true,
        },
        {
          $set: {
            accountStatus: "active",
            verifiedVia: "Email",
            verifiedAt: user.verifiedAt ?? new Date(),
          },
        },
      );
      if (activated.matchedCount === 1) user.accountStatus = "active";
    } else if (user.email) {
      delivery = await startOtpVerification(user);
    }
  }

  return {
    user,
    verificationToken: signVerificationToken(user),
    delivery,
    resumed,
  };
}

export async function registerUser(input = {}) {
  const { values, errors } = validateRegistrationInput(input);
  throwValidationError(errors);

  const existingUser = await User.findOne({ email: values.email }).select("+passwordHash");

  if (existingUser) {
    const sameEmail = (existingUser.email || undefined) === (values.email || undefined);
    const samePassword = existingUser.passwordHash
      ? await bcrypt.compare(values.password, existingUser.passwordHash)
      : false;

    if (existingUser.accountStatus === "pending" && sameEmail && samePassword) {
      return beginRegistrationVerification(existingUser, true);
    }

    throw new ApiError(
      409,
      "We could not create an account with those details. Log in if you already have an account.",
    );
  }

  const passwordHash = await bcrypt.hash(values.password, SALT_ROUNDS);

  let user;
  try {
    user = await User.create({
      fullName: values.fullName,
      email: values.email,
      passwordHash,
      role: USER_ROLES.USER,
      emailVerified: false,
      accountStatus: "pending",
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(
        409,
        "We could not create an account with those details. Log in if you already have an account.",
      );
    }
    throw error;
  }

  return beginRegistrationVerification(user, false);
}

export async function loginUser(input = {}) {
  const { values, errors } = validateLoginInput(input);
  throwValidationError(errors);

  const query = values.isEmail ? { email: values.email } : { phone: values.phone };
  const user = await User.findOne(query).select("+passwordHash");

  const passwordMatches = user
    ? await bcrypt.compare(values.password, user.passwordHash)
    : false;

  if (!user || !passwordMatches) {
    throw new ApiError(401, "Invalid email, mobile number, or password.");
  }

  if (user.accountStatus === "suspended") {
    throw new ApiError(403, "This account is suspended. Contact support for help.");
  }

  if (user.accountStatus === "pending") {
    if (!user.emailVerified) {
      throw new ApiError(403, "Verify your email address before signing in.");
    }

    const now = new Date();
    const activated = await User.updateOne(
      {
        _id: user._id,
        accountStatus: "pending",
        emailVerified: true,
      },
      {
        $set: {
          accountStatus: "active",
          verifiedVia: "Email",
          verifiedAt: user.verifiedAt ?? now,
        },
      },
    );

    if (activated.matchedCount !== 1) {
      const current = await User.findById(user._id).select("accountStatus");
      if (current?.accountStatus === "suspended") {
        throw new ApiError(403, "This account is suspended. Contact support for help.");
      }
      if (current?.accountStatus !== "active") {
        throw new ApiError(403, "Verify your email address before signing in.");
      }
    }

    user.accountStatus = "active";
    user.verifiedVia = "Email";
    if (!user.verifiedAt) user.verifiedAt = now;
  }

  return {
    user: toPublicUser(user),
    token: signAuthToken(user),
  };
}

export async function updateUserProfile(user, input = {}) {
  const { values, errors } = validateProfileInput(input);
  throwValidationError(errors);

  const previousPhone = user.phone || undefined;
  const nextPhone = values.phone || undefined;

  if (nextPhone && nextPhone !== previousPhone) {
    const phoneTaken = await User.exists({
      phone: nextPhone,
      _id: { $ne: user._id },
    });

    if (phoneTaken) {
      throw new ApiError(409, "An account with this phone number already exists.", {
        phone: "An account with this phone number already exists.",
      });
    }
  }

  const updates = { fullName: values.fullName };
  const unset = {};

  if (nextPhone !== previousPhone) {
    if (nextPhone) updates.phone = nextPhone;
    else unset.phone = "";
  }

  const update = {};
  if (Object.keys(updates).length > 0) update.$set = updates;
  if (Object.keys(unset).length > 0) update.$unset = unset;

  const updatedUser = await User.findByIdAndUpdate(
    user._id,
    update,
    { returnDocument: "after", runValidators: true },
  );

  if (!updatedUser) {
    throw new ApiError(404, "User profile not found.");
  }

  return toPublicUser(updatedUser);
}

export async function updateUserProfileImage(user, buffer, declaredType) {
  const previousPublicId =
    typeof user.profileImagePublicId === "string" && user.profileImagePublicId
      ? user.profileImagePublicId
      : null;

  const image = await saveProfileImage(buffer, declaredType);

  let updatedUser;
  try {
    updatedUser = await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          profileImageUrl: image.url,
          profileImagePublicId: image.publicId,
        },
      },
      { returnDocument: "after", runValidators: true },
    );

    if (!updatedUser) {
      throw new ApiError(404, "User profile not found.");
    }
  } catch (error) {
    await cleanupUnreferencedImage(image.publicId);
    throw error;
  }

  if (previousPublicId && previousPublicId !== image.publicId) {
    await cleanupUnreferencedImage(previousPublicId);
  }

  return toPublicUser(updatedUser);
}

export async function removeUserProfileImage(user) {
  const previousPublicId =
    typeof user.profileImagePublicId === "string" && user.profileImagePublicId
      ? user.profileImagePublicId
      : null;

  const updatedUser = await User.findByIdAndUpdate(
    user._id,
    {
      $set: {
        profileImageUrl: null,
        profileImagePublicId: null,
      },
    },
    { returnDocument: "after", runValidators: true },
  );

  if (!updatedUser) {
    throw new ApiError(404, "User profile not found.");
  }

  if (previousPublicId) {
    await cleanupUnreferencedImage(previousPublicId);
  }

  return toPublicUser(updatedUser);
}
