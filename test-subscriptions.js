'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { UsageStore, entitlementFromPurchase, PRODUCT, BASE_PLAN } = require('./subscriptions');
function purchase(state = 'SUBSCRIPTION_STATE_ACTIVE', order = 'GPA.123..0') {
  return { subscriptionState: state, lineItems: [{ productId: PRODUCT, offerDetails: { basePlanId: BASE_PLAN }, expiryTime: '2030-01-01T00:00:00Z', latestSuccessfulOrderId: order }] };
}
test('only verified, paid, current subscriptions grant access', () => {
  const now = Date.parse('2026-12-02T00:00:00Z');
  for (const state of ['SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_CANCELED','SUBSCRIPTION_STATE_IN_GRACE_PERIOD']) assert.ok(entitlementFromPurchase(purchase(state), now).orderKey);
  for (const state of ['SUBSCRIPTION_STATE_PENDING','SUBSCRIPTION_STATE_EXPIRED','SUBSCRIPTION_STATE_ON_HOLD','SUBSCRIPTION_STATE_PAUSED']) assert.throws(() => entitlementFromPurchase(purchase(state), now));
  const wrong = purchase(); wrong.lineItems[0].productId = 'other'; assert.throws(() => entitlementFromPurchase(wrong, now));
  const expired = purchase(); expired.lineItems[0].expiryTime = '2020-01-01T00:00:00Z'; assert.throws(() => entitlementFromPurchase(expired, now));
});
test('ten slots, failed analysis refund, idempotency and separate renewal periods', () => {
  const store = new UsageStore(':memory:');
  try {
    for (let i=0;i<10;i++) { store.reserve('order1',String(i),'hash'); store.complete('order1',String(i),{ answer:i }); }
    assert.equal(store.used('order1'),10);
    assert.throws(() => store.reserve('order1','11','hash'), { code:'MONTHLY_LIMIT_REACHED' });
    assert.deepEqual(store.reserve('order1','0','hash').result,{answer:0});
    assert.throws(() => store.reserve('order1','0','different'), { code:'REQUEST_ID_CONFLICT' });
    store.reserve('order2','1','hash'); assert.equal(store.used('order2'),1);
    assert.throws(() => store.reserve('order2','1','hash'), { code:'ANALYSIS_IN_PROGRESS' });
    store.fail('order2','1'); assert.equal(store.used('order2'),0);
    store.reserve('order2','1','hash'); assert.equal(store.used('order2'),1);
    assert.equal(store.used('order1'),10);
  } finally { store.close(); }
});
test('expired in-flight reservation is released after server crash', () => {
  const store = new UsageStore(':memory:');
  try { store.reserve('order','r','hash',1); store.reserve('order','r','hash',700001); assert.equal(store.used('order'),1); } finally { store.close(); }
});
test('grace period extensions do not reset quota; paid renewal does', () => {
  const initial = purchase(); const grace = purchase('SUBSCRIPTION_STATE_IN_GRACE_PERIOD'); grace.lineItems[0].expiryTime = '2030-02-01T00:00:00Z';
  assert.equal(entitlementFromPurchase(initial).orderKey,entitlementFromPurchase(grace).orderKey);
  assert.notEqual(entitlementFromPurchase(initial).orderKey,entitlementFromPurchase(purchase('SUBSCRIPTION_STATE_ACTIVE','GPA.123..1')).orderKey);
});
