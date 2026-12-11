import { callService } from '../utils/serviceClient.js';

/**
 * Records an event in activity-service. Logging must never break the action that
 * triggered it, so failures only reach the console.
 */
export async function logActivity(restaurantId, event, details = '', result = 'Success') {
  try {
    await callService('activity', '/internal/activity', {
      method: 'POST',
      body: { restaurantId, event, details, result },
      timeout: 3000,
    });
  } catch (err) {
    console.warn(`[activity] could not record "${event}": ${err.message}`);
  }
}
