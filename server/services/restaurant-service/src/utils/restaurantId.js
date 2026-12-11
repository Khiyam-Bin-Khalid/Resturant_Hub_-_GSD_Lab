export const ID_PATTERN = /^REST\d{3,}$/;

/** 7 → "REST007" */
export const formatRestaurantId = (n) => `REST${String(n).padStart(3, '0')}`;

/** "rest001" → "REST001" (display URLs are case-insensitive) */
export const normaliseRestaurantId = (id) => String(id || '').toUpperCase().slice(0, 20);
