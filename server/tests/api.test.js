/**
 * End-to-end test of the whole workflow through the gateway (see stack.js).
 *   docker run -d --rm --name rh-test-mongo -p 127.0.0.1:27017:27017 mongo:7
 *   npm test
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { addMonths } from '../services/restaurant-service/src/utils/dates.js';
import { ADMIN, API, Client, imageForm, openScreen, startStack } from './stack.js';

let stack;
const admin = new Client();
const guest = new Client();
const m1 = new Client();
const m2 = new Client();
const M1 = { name: 'Manager One', email: 'one@test.local', password: 'password-one' };
const M2 = { name: 'Manager Two', email: 'two@test.local', password: 'password-two' };

const display = async (rid) => (await guest.call('GET', `/display/${rid}`)).body;
const until = async (fn, ms = 6000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error('timed out waiting');
    await new Promise((r) => setTimeout(r, 50));
  }
};
/** Moves the end of a running subscription into the past, as if time had gone by. */
async function lapse(rid, endDate = new Date(Date.now() - 1000)) {
  await stack.data.collection('subscriptions').updateOne({ restaurantId: rid, isCurrent: true }, { $set: { endDate } });
  await stack.data.collection('restaurants').updateOne({ restaurantId: rid }, { $set: { subscriptionEndsAt: endDate } });
}

before(async () => {
  stack = await startStack();
  await admin.login(ADMIN);
});
after(() => stack?.stop());

test('calendar months', () => {
  const add = (d, n) => addMonths(new Date(`${d}T00:00:00Z`), n).toISOString().slice(0, 10);
  assert.equal(add('2027-01-01', 6), '2027-07-01');
  assert.equal(add('2027-01-31', 3), '2027-04-30');
  assert.equal(add('2027-08-31', 6), '2028-02-29');
  assert.equal(add('2028-02-29', 12), '2029-02-28');
  assert.equal(add('2026-12-20', 9), '2027-09-20');
});

describe('accounts and roles', () => {
  test('admin adds restaurants (unique IDs, no access yet) and managers', async () => {
    for (const [i, name] of ['ABC Restaurant', 'Second Place', 'Third Place'].entries()) {
      const { restaurant } = await admin.ok('POST', '/restaurants', { name });
      assert.equal(restaurant.restaurantId, `REST00${i + 1}`);
      assert.equal(restaurant.subscriptionStatus, 'none');
    }
    assert.equal((await display('REST001')).state, 'inactive');
    const { user } = await admin.ok('POST', '/users', { ...M1, restaurantId: 'REST001' });
    assert.equal(user.passwordHash, undefined);
    await admin.ok('POST', '/users', { ...M2, restaurantId: 'REST002' });
    assert.equal((await admin.call('POST', '/users', { ...M1, restaurantId: 'REST002' })).status, 409);
    assert.equal((await admin.call('POST', '/users', { ...M1, email: 'x@test.local', restaurantId: 'REST999' })).status, 404);
    assert.equal((await admin.call('POST', '/users', { ...M1, email: 'x@test.local', password: 'short', restaurantId: 'REST001' })).status, 400);
  });

  test('passwords are stored as bcrypt hashes', async () => {
    const u = await stack.authData.collection('users').findOne({ email: M1.email });
    assert.match(u.passwordHash, /^\$2[aby]\$12\$/);
  });

  test('managers sign in and see only their role', async () => {
    await m1.login(M1);
    await m2.login(M2);
    const { user } = await m1.ok('GET', '/auth/me');
    assert.equal(user.role, 'restaurant_manager');
    assert.equal(user.restaurantId, 'REST001');
    assert.equal((await guest.call('POST', '/auth/login', { email: M1.email, password: 'wrong-password' })).status, 401);
  });

  test('anonymous visitors can only read displays', async () => {
    for (const [method, path] of [
      ['GET', '/restaurants'], ['GET', '/restaurants/REST001'], ['GET', '/menu/REST001'], ['POST', '/menu/items'],
      ['GET', '/subscriptions'], ['POST', '/subscriptions/request'], ['GET', '/notifications'], ['GET', '/users'],
      ['POST', '/upload/background'], ['PATCH', '/restaurants/REST001'],
    ]) assert.equal((await guest.call(method, path)).status, 401, `${method} ${path}`);
    assert.equal((await guest.call('POST', '/display/REST001', {})).status, 404);
    assert.equal((await fetch(`${API}/internal/stats`)).status, 404);
  });

  test('managers are refused everything that is for the super admin', async () => {
    for (const [method, path, body] of [
      ['GET', '/restaurants'], ['POST', '/restaurants', { name: 'X' }], ['DELETE', '/restaurants/REST001'],
      ['PATCH', '/restaurants/REST001/subscription', { status: 'active' }], ['GET', '/restaurants/REST001/activity'],
      ['GET', '/subscriptions'], ['GET', '/subscriptions/expired'], ['PUT', '/subscriptions/REST001/renew', { durationMonths: 12 }],
      ['PUT', '/subscriptions/plans/3', { price: 0 }], ['GET', '/users'], ['POST', '/users', { ...M1, restaurantId: 'REST002' }],
      ['GET', '/activity'], ['GET', '/overview'], ['GET', '/monitoring'], ['GET', '/cloud'],
    ]) assert.equal((await m1.call(method, path, body)).status, 403, `${method} ${path}`);
  });

  test('a manager cannot reach another restaurant, whatever ID is sent', async () => {
    const { menu } = await m2.ok('POST', '/menu/categories', { name: 'Two only' });
    const cat = menu.categories[0].id;
    for (const [method, path, body] of [
      ['GET', '/restaurants/REST002'], ['PATCH', '/restaurants/REST002', { name: 'Hacked' }], ['PUT', '/restaurants/REST002', { name: 'Hacked' }],
      ['GET', '/menu/REST002'], ['GET', '/subscriptions/REST002'], ['DELETE', '/restaurants/REST002/background'],
      ['POST', '/menu/categories', { name: 'Hacked', restaurantId: 'REST002' }],
      ['PUT', `/menu/categories/${cat}?restaurantId=REST002`, { name: 'Hacked' }],
      ['DELETE', `/menu/categories/${cat}?restaurantId=REST002`],
      ['POST', '/subscriptions/request', { durationMonths: 3, restaurantId: 'REST002' }],
      ['POST', '/upload/background?restaurantId=REST002', imageForm()], ['PUT', '/restaurants/REST002/background', imageForm()],
    ]) assert.equal((await m1.call(method, path, body)).status, 403, `${method} ${path}`);
    // without naming a restaurant it is looked up in their own menu
    assert.equal((await m1.call('PUT', `/menu/categories/${cat}`, { name: 'Hacked' })).status, 404);
    assert.equal((await m1.call('DELETE', `/menu/categories/${cat}`)).status, 404);
    assert.equal((await m2.ok('GET', '/menu/REST002')).menu.categories[0].name, 'Two only');
    await m2.ok('DELETE', `/menu/categories/${cat}`);
  });

  test('deactivating a manager or resetting the password ends open sessions', async () => {
    const { users } = await admin.ok('GET', '/users?restaurantId=REST002');
    const id = users[0].id;
    await admin.ok('PATCH', `/users/${id}`, { active: false });
    assert.equal((await m2.call('GET', '/restaurants/REST002')).status, 401);
    assert.equal((await m2.call('GET', '/auth/me')).status, 401);
    assert.equal((await new Client().call('POST', '/auth/login', M2)).status, 403);
    await admin.ok('PATCH', `/users/${id}`, { active: true, password: 'a-new-password' });
    assert.equal((await new Client().call('POST', '/auth/login', M2)).status, 401);
    await m2.login({ ...M2, password: 'a-new-password' });
  });
});

describe('subscriptions', () => {
  test('plan prices are configured by the admin', async () => {
    const { plans } = await m1.ok('GET', '/subscriptions/plans');
    assert.deepEqual(plans.map((p) => [p.durationMonths, p.name, p.price]), [[3, 'Basic', null], [6, 'Standard', null], [9, 'Extended', null], [12, 'Annual', null]]);
    await admin.ok('PUT', '/subscriptions/plans/6', { price: 15000 });
    assert.equal((await m1.ok('GET', '/subscriptions/plans')).plans[1].price, 15000);
    assert.equal((await admin.call('PUT', '/subscriptions/plans/6', { price: -1 })).status, 400);
    assert.equal((await admin.call('PUT', '/subscriptions/plans/5', { price: 1 })).status, 404);
  });

  test('request → admin notification → approval → dates and display', async () => {
    assert.equal((await m1.call('POST', '/subscriptions/request', { durationMonths: 5 })).status, 400);
    await m1.ok('POST', '/subscriptions/request', { durationMonths: 3 });
    const { request } = await m1.ok('POST', '/subscriptions/request', { durationMonths: 6 }); // changed their mind
    assert.equal((await display('REST001')).state, 'inactive');
    assert.equal((await m1.call('POST', `/subscriptions/approve/${request.id}`)).status, 403);

    const inbox = await admin.ok('GET', '/notifications');
    assert.equal(inbox.unread, 1);
    assert.equal(inbox.notifications[0].notificationType, 'subscription_requested');
    const rows = (await admin.ok('GET', '/subscriptions')).subscriptions;
    assert.equal(rows.find((r) => r.restaurant.restaurantId === 'REST001').request.requestedPlan, 'Standard');

    // Two clicks at once: approved once
    const twice = await Promise.all([1, 2].map(() => admin.call('POST', `/subscriptions/approve/${request.id}`, { paymentStatus: 'recorded' })));
    assert.deepEqual(twice.map((r) => r.status).sort(), [200, 404]);
    const { subscription } = twice.find((r) => r.status === 200).body;
    assert.equal(subscription.status, 'active');
    assert.equal(subscription.paymentAmount, 15000);
    assert.equal(subscription.endDate, addMonths(new Date(subscription.startDate), 6).toISOString());

    const mine = await m1.ok('GET', '/subscriptions/REST001');
    assert.equal(mine.restaurant.subscriptionStatus, 'active');
    assert.equal(mine.request, null);
    assert.equal(mine.history.length, 1);
    assert.equal((await m1.ok('GET', '/notifications')).notifications[0].notificationType, 'subscription_activated');
    assert.equal((await display('REST001')).state, 'no_menu');
  });

  test('rejected requests change nothing', async () => {
    const { request } = await m2.ok('POST', '/subscriptions/request', { durationMonths: 12 });
    await admin.ok('POST', `/subscriptions/reject/${request.id}`);
    assert.equal((await admin.call('POST', `/subscriptions/approve/${request.id}`)).status, 404);
    assert.equal((await display('REST002')).state, 'inactive');
    assert.equal((await m2.ok('GET', '/notifications')).notifications[0].notificationType, 'subscription_rejected');
  });

  test('admin can activate a plan directly, also while creating a restaurant', async () => {
    const r = await admin.ok('PUT', '/subscriptions/REST002/renew', { durationMonths: 3 });
    assert.equal(r.restaurant.subscriptionStatus, 'active');
    assert.equal((await admin.call('PUT', '/subscriptions/REST002/renew', { durationMonths: 3 })).status, 409);
    const { restaurant } = await admin.ok('POST', '/restaurants', { name: 'Fourth', durationMonths: 9 });
    assert.equal(restaurant.subscriptionStatus, 'active');
    assert.equal(restaurant.planName, 'Extended');
  });
});

describe('menu and live display', () => {
  let cat, burger, tv1, tv2;
  test('dynamic menu reaches only the right screen, without refreshing', async () => {
    tv1 = await openScreen('REST001');
    tv2 = await openScreen('REST002');
    await tv2.until((e) => e.state === 'no_menu');
    cat = (await m1.ok('POST', '/menu/categories', { name: 'Fast Food' })).menu.categories[0].id;
    assert.equal((await m1.call('POST', '/menu/categories', { name: 'fast food' })).status, 409);
    const { menu } = await m1.ok('POST', '/menu/items', { categoryId: cat, name: 'Chicken Burger', description: 'Crispy', price: '450' });
    burger = menu.items[0].id;
    const e = await tv1.until((s) => s.state === 'ready');
    assert.deepEqual(e.board.categories[0].items[0], { id: burger, name: 'Chicken Burger', description: 'Crispy', price: 450, available: true });

    const before = tv2.events.length;
    await m1.ok('PUT', `/menu/items/${burger}`, { price: 475 });
    await tv1.until((s) => s.board?.categories[0].items[0].price === 475);
    await m1.ok('PATCH', '/restaurants/REST001', { name: 'ABC Grill' });
    await tv1.until((s) => s.name === 'ABC Grill');
    assert.equal(tv2.events.length, before, 'REST002 must not receive REST001 updates');
  });

  test('validation', async () => {
    for (const bad of [{ price: -1 }, { price: 'abc' }, { price: '' }, { name: '' }, { available: 'no' }, { categoryId: 'x' }, {}])
      assert.equal((await m1.call('PUT', `/menu/items/${burger}`, bad)).status, 400, JSON.stringify(bad));
    assert.equal((await m1.call('POST', '/menu/items', { categoryId: 'f'.repeat(24), name: 'X', price: 1 })).status, 404);
    assert.equal((await m1.call('PUT', '/menu/items/not-an-id', { price: 1 })).status, 404);
    assert.equal((await admin.call('POST', '/menu/categories', { name: 'X' })).status, 400);
  });

  test('availability and display settings', async () => {
    await m1.ok('PUT', `/menu/items/${burger}`, { available: false });
    await tv1.until((s) => s.board?.categories[0].items[0].available === false);
    const { menu } = await m1.ok('POST', '/menu/items', { categoryId: cat, name: 'Pizza', price: 1200 });
    assert.equal(menu.items.length, 2);
    await m1.ok('PUT', '/restaurants/REST001', { display: { soldOut: 'hide', showDescriptions: false, overlay: 30 } });
    const b = (await display('REST001')).board;
    assert.deepEqual(b.categories[0].items.map((i) => i.name), ['Pizza']);
    assert.equal(b.overlay, 30);
    await m1.ok('PUT', `/menu/items/${burger}`, { available: true });
  });

  test('simultaneous edits of different items are all kept', async () => {
    const { menu } = await m1.ok('POST', '/menu/categories', { name: 'Beverages' });
    const bev = menu.categories[1].id;
    await Promise.all(['Tea', 'Cold Drink', 'Fresh Juice'].map((name, i) => m1.ok('POST', '/menu/items', { categoryId: bev, name, price: 100 + i })));
    const { items } = (await m1.ok('GET', '/menu/REST001')).menu;
    await Promise.all(items.map((i) => m1.ok('PUT', `/menu/items/${i.id}`, { price: i.price + 5 })));
    const after = (await m1.ok('GET', '/menu/REST001')).menu.items;
    assert.equal(after.length, 5);
    for (const i of items) assert.equal(after.find((x) => x.id === i.id).price, i.price + 5);
    const r = await m1.ok('DELETE', `/menu/categories/${bev}`);
    assert.equal(r.menu.items.length, 2);
  });

  test('item photos: upload, replace, remove, cleaned up with the item', async () => {
    const keys = () => [...stack.objects.keys()].filter((k) => k.includes('/items/'));
    const photo = (id) => `/menu/items/${id}/image`;
    await m1.ok('PUT', photo(burger), imageForm());
    const [first] = keys();
    assert.match(first, /^restaurant-hub\/menus\/REST001\/items\//);
    const url = (await tv1.until((s) => s.board?.categories[0].items.find((i) => i.imageUrl))).board.categories[0].items.find((i) => i.id === burger).imageUrl;
    assert.equal((await fetch(url)).status, 200);
    const { menu } = await m1.ok('PUT', `/menu/items/${burger}`, { price: 490 });
    assert.equal(menu.items.find((i) => i.id === burger).imageUrl, url, 'other edits keep the photo');
    await m1.ok('PUT', photo(burger), imageForm());
    assert.equal(keys().length, 1);
    assert.notEqual(keys()[0], first);

    assert.equal((await m1.call('PUT', photo(burger), imageForm(Buffer.from('not an image, really')))).status, 400);
    assert.equal((await m1.call('PUT', photo('f'.repeat(24)), imageForm())).status, 404);
    assert.equal((await m2.call('PUT', photo(burger), imageForm())).status, 404);
    for (const method of ['PUT', 'DELETE']) {
      const form = method === 'PUT' ? imageForm() : undefined;
      assert.equal((await m2.call(method, `${photo(burger)}?restaurantId=REST001`, form)).status, 403);
      assert.equal((await guest.call(method, photo(burger), method === 'PUT' ? imageForm() : undefined)).status, 401);
    }
    assert.equal(keys().length, 1);
    await m1.ok('DELETE', photo(burger));
    assert.equal(keys().length, 0);

    const add = async (categoryId) => (await m1.ok('POST', '/menu/items', { categoryId, name: 'With photo', price: 1 })).itemId;
    const single = await add(cat);
    await m1.ok('PUT', photo(single), imageForm());
    await m1.ok('DELETE', `/menu/items/${single}`);
    assert.equal(keys().length, 0);
    const temp = (await m1.ok('POST', '/menu/categories', { name: 'Photos' })).menu.categories.at(-1).id;
    await m1.ok('PUT', photo(await add(temp)), imageForm());
    assert.equal(keys().length, 1);
    await m1.ok('DELETE', `/menu/categories/${temp}`);
    assert.equal(keys().length, 0);
  });

  test('background image: upload, replace, remove', async () => {
    const keys = () => [...stack.objects.keys()].filter((k) => k.includes('/background/'));
    await m1.ok('POST', '/upload/background', imageForm());
    const first = keys();
    assert.equal(first.length, 1);
    assert.match(first[0], /^restaurant-hub\/menus\/REST001\/background\//);
    const e = await tv1.until((s) => s.board?.backgroundUrl);
    assert.equal((await fetch(e.board.backgroundUrl)).status, 200);
    await m1.ok('PUT', '/restaurants/REST001/background', imageForm());
    assert.equal(keys().length, 1);
    assert.notEqual(keys()[0], first[0]);
    assert.equal((await m1.call('POST', '/upload/background', imageForm(Buffer.from('not an image, really'))) ).status, 400);
    assert.equal((await display('REST002')).board, null);
    await m1.ok('DELETE', '/restaurants/REST001/background');
    assert.equal(keys().length, 0);
    assert.equal((await display('REST001')).board.backgroundUrl, null);
  });

  test('admin can lock the name; manager cannot unlock it', async () => {
    await admin.ok('PATCH', '/restaurants/REST001', { nameLocked: true });
    assert.equal((await m1.call('PATCH', '/restaurants/REST001', { name: 'Other' })).status, 403);
    assert.equal((await m1.call('PATCH', '/restaurants/REST001', { nameLocked: false })).status, 403);
    await m1.ok('PATCH', '/restaurants/REST001', { display: { overlay: 50 } });
    await admin.ok('PATCH', '/restaurants/REST001', { nameLocked: false });
  });

  test('menu images still work: draft, publish, choose what the screen shows', async () => {
    const { draft } = await admin.ok('POST', '/restaurants/REST002/menus', imageForm());
    assert.equal((await display('REST002')).state, 'no_menu');
    await admin.ok('POST', `/restaurants/REST002/menus/${draft.id}/publish`);
    const e = await tv2.until((s) => s.state === 'ready');
    assert.equal(e.menu.version, 1);
    const { menu } = await m2.ok('POST', '/menu/categories', { name: 'Soups' });
    await m2.ok('POST', '/menu/items', { categoryId: menu.categories[0].id, name: 'Ramen', price: 900 });
    assert.ok((await display('REST002')).menu, 'a live image is not replaced silently');
    await m2.ok('PATCH', '/restaurants/REST002', { display: { mode: 'board' } });
    assert.equal((await display('REST002')).board.categories[0].items[0].name, 'Ramen');
    tv1.close();
    tv2.close();
  });
});

describe('expiry and renewal', () => {
  test('expired: screen blocked by push, one notification, others unaffected', async () => {
    const tv = await openScreen('REST001');
    await tv.until((s) => s.state === 'ready');
    await lapse('REST001');
    const e = await tv.until((s) => s.state === 'expired');
    assert.equal(e.board, null);
    assert.equal(e.menu, null);
    assert.equal((await display('REST002')).state, 'ready');
    await until(async () => (await stack.data.collection('restaurants').findOne({ restaurantId: 'REST001' })).subscriptionStatus === 'expired');
    await new Promise((r) => setTimeout(r, 2500)); // more runs of the job
    const { notifications } = await admin.ok('GET', '/notifications');
    const found = notifications.filter((n) => n.notificationType === 'subscription_expired');
    assert.equal(found.length, 1);
    assert.equal(found[0].details.find((d) => d.label === 'Required Action').value, 'Renew Subscription');
    assert.equal((await admin.ok('GET', '/subscriptions/expired')).subscriptions.length, 1);
    assert.equal((await admin.call('PATCH', '/restaurants/REST001/subscription', { status: 'active' })).status, 409);

    // renewal restores the same screen
    const sub = (await admin.ok('GET', '/subscriptions/REST001')).subscription;
    const twice = await Promise.all([1, 2].map(() => admin.call('PUT', `/subscriptions/${sub.id}/renew`, { durationMonths: 12, paymentAmount: 25000, paymentStatus: 'recorded' })));
    assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
    const now = tv.events.length;
    await until(() => tv.events.at(-1).state === 'ready');
    assert.ok(now);
    const mine = await m1.ok('GET', '/subscriptions/REST001');
    assert.equal(mine.subscription.planName, 'Annual');
    assert.deepEqual(mine.history.map((h) => h.status), ['active', 'expired']);
    assert.equal((await m1.ok('GET', '/notifications')).notifications[0].notificationType, 'subscription_renewed');
    tv.close();
  });

  test('renewing early keeps the remaining time', async () => {
    const { subscription: old } = await admin.ok('GET', '/subscriptions/REST002');
    const { subscription } = await admin.ok('PUT', `/subscriptions/${old.id}/renew`, { durationMonths: 6 });
    assert.equal(subscription.endDate, addMonths(new Date(old.endDate), 6).toISOString());
  });

  test('deactivate and reactivate within the period', async () => {
    const { subscription } = await admin.ok('GET', '/subscriptions/REST002');
    await admin.ok('PUT', `/subscriptions/${subscription.id}/deactivate`);
    assert.equal((await display('REST002')).state, 'paused');
    await admin.ok('PATCH', '/restaurants/REST002/subscription', { status: 'active' });
    assert.equal((await display('REST002')).state, 'ready');
    assert.equal((await admin.ok('GET', '/subscriptions/REST002')).subscription.endDate, subscription.endDate);
  });

  test('display requests check the date even when the scheduled job never runs', async () => {
    await stack.stopOne('restaurant-service');
    stack.start('restaurant-service', { SUBSCRIPTION_CHECK_CRON: '0 0 1 1 *' });
    await stack.ready();
    assert.equal((await display('REST002')).state, 'ready');
    await lapse('REST002');
    assert.equal((await display('REST002')).state, 'expired');
    await until(async () => (await admin.ok('GET', '/notifications')).notifications.filter((n) => n.notificationType === 'subscription_expired' && n.restaurantId === 'REST002').length === 1);
  });

  test('a cached display also stops at the expiry date while restaurant-service is down', async () => {
    assert.equal((await display('REST001')).state, 'ready');
    await stack.stopOne('restaurant-service');
    const cached = await display('REST001');
    assert.equal(cached.state, 'ready', 'a running subscription keeps its menu during an outage');
    assert.equal(cached.stale, true);
    stack.start('restaurant-service');
    await stack.ready();

    // Ends shortly: the last answer before the outage is still "ready", the cached one must not stay so.
    await lapse('REST001', new Date(Date.now() + 1500));
    assert.equal((await display('REST001')).state, 'ready');
    await stack.stopOne('restaurant-service');
    const ended = await until(async () => {
      const d = await display('REST001');
      return d.state === 'expired' && d;
    });
    assert.equal(ended.stale, true, 'answered from the cache');
    assert.equal(ended.board, null);
    stack.start('restaurant-service');
    await stack.ready();
  });

  test('restaurants from before plans existed keep working until a plan is chosen', async () => {
    await stack.data.collection('restaurants').updateOne(
      { restaurantId: 'REST003' },
      { $set: { subscriptionStatus: 'active' }, $unset: { subscriptionEndsAt: 1, planName: 1, display: 1, backgroundImage: 1, boardItemCount: 1, nameLocked: 1 } },
    );
    const { draft } = await admin.ok('POST', '/restaurants/REST003/menus', imageForm());
    await admin.ok('POST', `/restaurants/REST003/menus/${draft.id}/publish`);
    assert.equal((await display('REST003')).menu.version, 1);
    await admin.ok('PATCH', '/restaurants/REST003/subscription', { status: 'paused' });
    assert.equal((await display('REST003')).state, 'paused');
    await admin.ok('PATCH', '/restaurants/REST003/subscription', { status: 'active' });
    await admin.ok('PUT', '/subscriptions/REST003/renew', { durationMonths: 3 });
    assert.equal((await display('REST003')).state, 'ready');
  });

  test('notifications: read state belongs to the right inbox', async () => {
    const { notifications } = await admin.ok('GET', '/notifications');
    assert.equal((await m1.call('PUT', `/notifications/${notifications[0].id}/read`)).status, 404);
    await admin.ok('PUT', `/notifications/${notifications[0].id}/read`);
    await admin.ok('PUT', '/notifications/read-all');
    assert.equal((await admin.ok('GET', '/notifications')).unread, 0);
  });

  test('deleting a restaurant removes its data and logins', async () => {
    await admin.ok('DELETE', '/restaurants/REST001');
    assert.equal((await m1.call('GET', '/restaurants/REST001')).status, 401);
    assert.equal((await new Client().call('POST', '/auth/login', M1)).status, 401);
    assert.equal((await display('REST001')).state, 'not_found');
    for (const c of ['menuboards', 'subscriptions', 'subscriptionRequests', 'notifications'])
      assert.equal(await stack.data.collection(c).countDocuments({ restaurantId: 'REST001' }), 0, c);
    const { stats } = await admin.ok('GET', '/overview');
    assert.equal(stats.restaurants, 3);
  });
});
