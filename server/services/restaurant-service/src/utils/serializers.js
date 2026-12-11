/** A screen counts as online when it checked in during the last 35 seconds. */
export const ONLINE_WINDOW_MS = 35_000;

export function serializeMenu(m) {
  if (!m) return null;
  return {
    id: String(m._id),
    restaurantId: m.restaurantId,
    version: m.version,
    status: m.status,
    imageUrl: m.imageUrl,
    storageKey: m.storageKey,
    originalName: m.originalName,
    format: m.format,
    bytes: m.bytes,
    width: m.width,
    height: m.height,
    uploadedAt: m.uploadedAt,
    publishedAt: m.publishedAt,
  };
}

export function serializeRestaurant(r) {
  const activeMenu = r.activeMenu && typeof r.activeMenu === 'object' && r.activeMenu.imageUrl ? r.activeMenu : null;
  return {
    id: String(r._id),
    restaurantId: r.restaurantId,
    name: r.name,
    displayPath: `/display/${r.restaurantId}`,
    subscriptionStatus: r.subscriptionStatus,
    subscriptionChangedAt: r.subscriptionChangedAt,
    menuStatus: r.menuStatus,
    menuVersion: r.menuVersion,
    lastMenuUpdate: r.lastMenuUpdate,
    displayLastSeen: r.displayLastSeen,
    displayOnline: !!r.displayLastSeen && Date.now() - new Date(r.displayLastSeen).getTime() < ONLINE_WINDOW_MS,
    activeMenu: serializeMenu(activeMenu),
    createdAt: r.createdAt,
  };
}
