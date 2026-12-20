import { serializePlan, serializeRequest, serializeRestaurant, serializeSubscription } from '../utils/serializers.js';
import {
  approveRequest,
  currentSubscription,
  deactivateSubscription,
  listPlans,
  listSubscriptions,
  pendingRequest,
  recordPayment,
  rejectRequest,
  renewSubscription,
  requestPlan,
  setSubscription,
  subscriptionHistory,
  updatePlan,
} from '../services/subscription.service.js';

const result = ({ restaurant, subscription }) => ({
  restaurant: serializeRestaurant(restaurant),
  subscription: serializeSubscription(subscription),
});
const row = ({ request, ...r }) => ({ ...result(r), request: serializeRequest(request) });

/** PATCH /api/restaurants/:rid/subscription  { status: "active" | "paused" } */
export async function updateSubscription(req, res) {
  const restaurant = await setSubscription(req.restaurant, req.body.status);
  res.json({ restaurant: serializeRestaurant(restaurant) });
}

/** GET /api/subscriptions/plans */
export async function plans(req, res) {
  res.json({ plans: (await listPlans()).map(serializePlan) });
}

/** PUT /api/subscriptions/plans/:durationMonths  { name?, price? } */
export async function editPlan(req, res) {
  res.json({ plan: serializePlan(await updatePlan(Number(req.params.durationMonths), req.plan)) });
}

/** GET /api/subscriptions?status=   (one row per restaurant) */
export async function list(req, res) {
  res.json({ subscriptions: (await listSubscriptions({ status: req.query.status })).map(row) });
}

/** GET /api/subscriptions/expired */
export async function expired(req, res) {
  res.json({ subscriptions: (await listSubscriptions({ status: 'expired' })).map(row) });
}

/** GET /api/subscriptions/:rid   (status, pending request and history of one restaurant) */
export async function detail(req, res) {
  const { restaurantId } = req.restaurant;
  const [subscription, request, history] = await Promise.all([
    currentSubscription(restaurantId),
    pendingRequest(restaurantId),
    subscriptionHistory(restaurantId),
  ]);
  res.json({ ...row({ restaurant: req.restaurant, subscription, request }), history: history.map(serializeSubscription) });
}

/** POST /api/subscriptions/request  { durationMonths }   (manager) */
export async function request(req, res) {
  res.status(201).json({ request: serializeRequest(await requestPlan(req.restaurant, req.durationMonths, req.user.email)) });
}

/** POST /api/subscriptions/approve/:id  { paymentAmount?, paymentStatus? }   (:id = request) */
export async function approve(req, res) {
  res.json(result(await approveRequest(req.params.id, { payment: req.payment, by: req.user.email })));
}

/** POST /api/subscriptions/reject/:id */
export async function reject(req, res) {
  res.json({ request: serializeRequest(await rejectRequest(req.params.id, { by: req.user.email })) });
}

/** PUT /api/subscriptions/:id/renew  { durationMonths, paymentAmount?, paymentStatus? } */
export async function renew(req, res) {
  res.json(result(await renewSubscription(req.params.id, { durationMonths: req.durationMonths, payment: req.payment, by: req.user.email })));
}

/** PUT /api/subscriptions/:id/deactivate */
export async function deactivate(req, res) {
  res.json(result(await deactivateSubscription(req.params.id)));
}

/** PUT /api/subscriptions/:id/payment  { paymentAmount?, paymentStatus? } */
export async function payment(req, res) {
  res.json({ subscription: serializeSubscription(await recordPayment(req.params.id, req.payment)) });
}
