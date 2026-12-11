/** "rest001" → "REST001" (display URLs are case-insensitive) */
export const normaliseRestaurantId = (id) => String(id || '').toUpperCase().slice(0, 20);
