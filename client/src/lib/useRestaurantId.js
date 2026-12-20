import { useParams } from 'react-router-dom';
import { isAdmin, useAuth } from './auth';

/**
 * The menu and display pages serve both roles: the super admin opens them for a restaurant in the
 * URL, a manager always gets their own. The API enforces the same rule.
 */
export function useRestaurantId() {
  const { rid } = useParams();
  const { user } = useAuth();
  const admin = isAdmin(user);
  const restaurantId = admin ? String(rid).toUpperCase() : user.restaurantId;
  return { restaurantId, admin, query: `?restaurantId=${restaurantId}` };
}
