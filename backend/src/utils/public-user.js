/**
 * Returns only fields that are safe to expose to clients.
 * Password hashes and internal Mongoose fields are never included.
 */
export function toPublicUser(user) {
  const source = typeof user.toObject === "function" ? user.toObject() : user;
  const emailVerified =
    source.emailVerified === true || source.verifiedVia === "Email";
  const verifiedVia = source.verifiedVia ?? (emailVerified ? "Email" : null);

  return {
    id: String(source._id ?? source.id),
    fullName: source.fullName,
    email: source.email ?? null,
    phone: source.phone ?? null,
    role: source.role,
    verifiedVia,
    verifiedAt: source.verifiedAt ?? null,
    isVerified: Boolean(emailVerified || verifiedVia),
    emailVerified,
    accountStatus: source.accountStatus ?? "active",
    profileImageUrl: source.profileImageUrl ?? null,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}
