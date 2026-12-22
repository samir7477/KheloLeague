/**
 * Returns only fields that are safe to expose to clients.
 * Password hashes and internal Mongoose fields are never included.
 */
export function toPublicUser(user) {
  const source = typeof user.toObject === "function" ? user.toObject() : user;

  return {
    id: String(source._id ?? source.id),
    fullName: source.fullName,
    email: source.email,
    phone: source.phone,
    role: source.role,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}
