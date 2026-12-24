import bcrypt from "bcryptjs";
import User, { USER_ROLES } from "../models/User.js";
import { env } from "../config/env.js";
import { isValidEmail, normalizeEmail } from "../utils/otp-security.js";

const SALT_ROUNDS = 12;
const DEFAULT_ADMIN_NAME = "Khelo League Admin";

function validateBootstrapInput(email, password) {
  const rawEmail = typeof email === "string" ? email.trim() : "";
  if (!rawEmail) {
    throw new Error(
      "ADMIN_EMAIL is required when ADMIN_PASSWORD is set. Provide both or leave both unset.",
    );
  }

  const normalizedEmail = normalizeEmail(rawEmail);
  if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
    throw new Error("ADMIN_EMAIL must be a valid email address.");
  }

  if (typeof password !== "string" || password.length === 0) {
    throw new Error(
      "ADMIN_PASSWORD is required when ADMIN_EMAIL is set. Provide both or leave both unset.",
    );
  }

  if (password.length < 8 || password.length > 72) {
    throw new Error("ADMIN_PASSWORD must be 8 to 72 characters long.");
  }

  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error("ADMIN_PASSWORD must include at least one letter and one number.");
  }

  return { email: normalizedEmail, password };
}

/**
 * Ensures the optional ADMIN_EMAIL/ADMIN_PASSWORD account exists as an active,
 * email-verified Admin. Safe to run on every backend startup.
 */
export async function ensureAdminAccountFromEnv({
  email = env.admin?.email,
  password = env.admin?.password,
} = {}) {
  const rawEmail = typeof email === "string" ? email.trim() : "";
  const hasPassword = typeof password === "string" && password.length > 0;

  if (!rawEmail && !hasPassword) {
    return { status: "skipped" };
  }

  const credentials = validateBootstrapInput(email, password);
  const existing = await User.findOne({ email: credentials.email }).select(
    "+passwordHash",
  );

  if (!existing) {
    const passwordHash = await bcrypt.hash(credentials.password, SALT_ROUNDS);
    const created = await User.create({
      fullName: DEFAULT_ADMIN_NAME,
      email: credentials.email,
      passwordHash,
      role: USER_ROLES.ADMIN,
      emailVerified: true,
      accountStatus: "active",
      verifiedVia: "Email",
      verifiedAt: new Date(),
    });

    return {
      status: "created",
      userId: String(created._id ?? created.id),
    };
  }

  const updates = {};
  if (existing.role !== USER_ROLES.ADMIN) {
    updates.role = USER_ROLES.ADMIN;
  }
  if (existing.accountStatus !== "active") {
    updates.accountStatus = "active";
  }
  if (existing.emailVerified !== true) {
    updates.emailVerified = true;
  }
  if (existing.verifiedVia !== "Email") {
    updates.verifiedVia = "Email";
  }
  if (!existing.verifiedAt) {
    updates.verifiedAt = new Date();
  }

  const passwordMatches =
    typeof existing.passwordHash === "string" &&
    (await bcrypt.compare(credentials.password, existing.passwordHash));
  if (!passwordMatches) {
    updates.passwordHash = await bcrypt.hash(credentials.password, SALT_ROUNDS);
  }

  const userId = String(existing._id ?? existing.id);
  if (Object.keys(updates).length === 0) {
    return { status: "unchanged", userId };
  }

  const updated = await User.findByIdAndUpdate(
    existing._id ?? existing.id,
    { $set: updates },
    { returnDocument: "after", runValidators: true },
  );
  if (!updated) {
    throw new Error("Unable to update the admin account configured by ADMIN_EMAIL.");
  }

  return { status: "updated", userId };
}
