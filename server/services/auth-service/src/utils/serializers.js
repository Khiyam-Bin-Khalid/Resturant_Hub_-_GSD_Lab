/** What a signed-in browser may know about its own account. */
export const serializeSessionUser = (u) => ({
  id: String(u._id),
  email: u.email,
  name: u.name,
  role: u.role,
  restaurantId: u.restaurantId,
});

/** Manager accounts as listed for the super admin (never includes the password hash). */
export const serializeManager = (u) => ({
  ...serializeSessionUser(u),
  active: u.active,
  lastLoginAt: u.lastLoginAt || null,
  createdAt: u.createdAt,
});
