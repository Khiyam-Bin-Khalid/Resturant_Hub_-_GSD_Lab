const DEFAULTS = { overlay: 60, showDescriptions: true, soldOut: 'label' };

/** Display customization with defaults filled in (older records have none). */
export function displaySettings(r) {
  const d = r.display || {};
  return {
    mode: d.mode || (r.activeMenu ? 'image' : 'board'),
    overlay: d.overlay ?? DEFAULTS.overlay,
    showDescriptions: d.showDescriptions ?? DEFAULTS.showDescriptions,
    soldOut: d.soldOut || DEFAULTS.soldOut,
  };
}

/** What a screen really shows: the chosen mode, or the other one when the chosen menu is empty. */
export function shownMenu(r) {
  const has = { board: r.boardItemCount > 0, image: !!r.activeMenu };
  const { mode } = displaySettings(r);
  const other = mode === 'board' ? 'image' : 'board';
  return has[mode] ? mode : has[other] ? other : null;
}
