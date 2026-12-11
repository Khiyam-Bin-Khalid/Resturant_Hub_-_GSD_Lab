import { callService } from '../utils/serviceClient.js';
import { buildDisplayState } from './displayState.service.js';

/**
 * Tell display-service to push the new state to this restaurant's screens only.
 * Returns how many live screens received it. If display-service is down the change is
 * still saved: screens pick it up through their polling fallback.
 */
export async function notifyDisplays(restaurantId) {
  try {
    const state = await buildDisplayState(restaurantId);
    const { delivered } = await callService('display', `/internal/displays/${restaurantId}/notify`, {
      method: 'POST',
      body: { state },
      timeout: 3000,
    });
    return delivered || 0;
  } catch (err) {
    console.warn(`[restaurant-service] display push for ${restaurantId} skipped: ${err.message}`);
    return 0;
  }
}

export async function countConnectedDisplays(restaurantId) {
  try {
    return (await callService('display', `/internal/connections/${restaurantId}`, { timeout: 2000 })).count || 0;
  } catch {
    return 0;
  }
}
