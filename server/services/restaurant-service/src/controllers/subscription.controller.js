import { serializeRestaurant } from '../utils/serializers.js';
import { setSubscription } from '../services/restaurant.service.js';

/** PATCH /api/restaurants/:rid/subscription  { status: "active" | "paused" } */
export async function updateSubscription(req, res) {
  const restaurant = await setSubscription(req.restaurant, req.body.status);
  res.json({ restaurant: serializeRestaurant(restaurant) });
}
