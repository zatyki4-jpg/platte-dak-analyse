'use strict';
const { createHash, timingSafeEqual } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const { dirname, isAbsolute } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { GoogleAuth } = require('google-auth-library');

const PACKAGE = 'be.markaconstruct.plattedakanalyse';
const PRODUCT = 'pda_monthly_10';
const BASE_PLAN = 'monthly';
const LIMIT = 10;
const digest = value => createHash('sha256').update(value).digest('hex');
class SubscriptionError extends Error {
  constructor(code, status = 403) { super(code); this.code = code; this.status = status; }
}
function entitlementFromPurchase(purchase, now = Date.now()) {
  const allowed = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'];
  const item = purchase.lineItems?.find(line => line.productId === PRODUCT && line.offerDetails?.basePlanId === BASE_PLAN);
  if (!allowed.includes(purchase.subscriptionState) || !item || !item.latestSuccessfulOrderId || !Number.isFinite(Date.parse(item.expiryTime)) || Date.parse(item.expiryTime) <= now) {
    throw new SubscriptionError('SUBSCRIPTION_INACTIVE', 402);
  }
  return { orderKey: digest(item.latestSuccessfulOrderId), expiresAt: item.expiryTime, state: purchase.subscriptionState };
}
class UsageStore {
  constructor(filename) {
    if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(filename);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS periods (
        order_key TEXT PRIMARY KEY, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS analyses (
        order_key TEXT NOT NULL REFERENCES periods(order_key), request_id TEXT NOT NULL,
        image_hash TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','completed','failed')),
        result_json TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
        PRIMARY KEY(order_key,request_id)
      );
      CREATE INDEX IF NOT EXISTS analyses_usage ON analyses(order_key,status);
      CREATE INDEX IF NOT EXISTS analyses_updated ON analyses(updated_at);`);
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; }
    catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  used(orderKey, now = Date.now()) {
    this.db.prepare("UPDATE analyses SET status='failed',updated_at=? WHERE order_key=? AND status='pending' AND updated_at<?").run(now,orderKey,now-600000);
    return this.db.prepare("SELECT COUNT(*) AS used FROM analyses WHERE order_key=? AND status IN ('pending','completed')").get(orderKey).used;
  }
  reserve(orderKey, requestId, imageHash, now = Date.now(), limit = LIMIT) {
    return this.transaction(() => {
      this.db.prepare('INSERT INTO periods VALUES(?,?,?) ON CONFLICT(order_key) DO UPDATE SET updated_at=excluded.updated_at').run(orderKey, now, now);
      const usage = this.used(orderKey, now);
      const existing = this.db.prepare('SELECT * FROM analyses WHERE order_key=? AND request_id=?').get(orderKey, requestId);
      if (existing && existing.image_hash !== imageHash) throw new SubscriptionError('REQUEST_ID_CONFLICT', 409);
      if (existing?.status === 'completed') {
        if (!existing.result_json) throw new SubscriptionError('RESULT_EXPIRED', 410);
        return { result: JSON.parse(existing.result_json) };
      }
      if (existing?.status === 'pending') throw new SubscriptionError('ANALYSIS_IN_PROGRESS', 409);
      if (usage >= limit) throw new SubscriptionError('MONTHLY_LIMIT_REACHED', 429);
      this.db.prepare(`INSERT INTO analyses VALUES(?,?,?,'pending',NULL,?,?)
        ON CONFLICT(order_key,request_id) DO UPDATE SET status='pending',result_json=NULL,updated_at=excluded.updated_at`).run(orderKey, requestId, imageHash, now, now);
      return { result: null };
    });
  }
  complete(orderKey, requestId, result) {
    this.db.prepare("UPDATE analyses SET status='completed',result_json=?,updated_at=? WHERE order_key=? AND request_id=? AND status='pending'").run(JSON.stringify(result), Date.now(), orderKey, requestId);
  }
  fail(orderKey, requestId) {
    this.db.prepare("UPDATE analyses SET status='failed',updated_at=? WHERE order_key=? AND request_id=? AND status='pending'").run(Date.now(), orderKey, requestId);
  }
  purge(now = Date.now()) {
    this.transaction(() => {
      this.db.prepare('UPDATE analyses SET result_json=NULL WHERE updated_at<? AND result_json IS NOT NULL').run(now-30*86400000);
      this.db.prepare('DELETE FROM analyses WHERE order_key IN (SELECT order_key FROM periods WHERE updated_at<?)').run(now-400*86400000);
      this.db.prepare('DELETE FROM periods WHERE updated_at<?').run(now-400*86400000);
    });
  }
  close() { this.db.close(); }
}
function reviewAccess(secret, expectedHash, now = new Date()) {
  if (!/^[a-f0-9]{64}$/.test(expectedHash || '') || !/^[a-zA-Z0-9_-]{32,64}$/.test(secret) ||
      !timingSafeEqual(Buffer.from(digest(secret),'hex'),Buffer.from(expectedHash,'hex'))) {
    throw new SubscriptionError('REVIEW_ACCESS_DENIED',401);
  }
  const ends = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1));
  return {orderKey:digest('play-review:'+now.toISOString().slice(0,7)),expiresAt:ends.toISOString(),state:'REVIEW'};
}
function createSubscriptions(env = process.env) {
  if (env.BILLING_REQUIRED !== undefined && !['true','false'].includes(env.BILLING_REQUIRED)) throw new Error('Invalid BILLING_REQUIRED');
  const required = env.BILLING_REQUIRED === 'true';
  let auth;
  let store;
  if (required) {
    if ((!env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON && !env.PLAY_VERIFIER_EMAIL) || !env.SUBSCRIPTION_DB_PATH || !isAbsolute(env.SUBSCRIPTION_DB_PATH)) throw new Error('Billing requires Google Play credentials and a persistent SUBSCRIPTION_DB_PATH');
    const credentials = env.PLAY_VERIFIER_EMAIL ? require('./play-identity').readIdentity(env).credentials : JSON.parse(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
    if (!credentials.client_email || !credentials.private_key) throw new Error('Invalid Google Play service account configuration');
    auth = new GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/androidpublisher'] });
    store = new UsageStore(env.SUBSCRIPTION_DB_PATH);
    store.purge();
    setInterval(() => store.purge(), 86400000).unref();
  }
  async function verify(req) {
    if (!required) return null;
    const header = req.get('Authorization') || '';
    if(header.startsWith('Review ')) return reviewAccess(header.slice(7),env.PLAY_REVIEW_HASH);
    const match = /^Bearer ([^\s]{20,4096})$/.exec(header);
    if (!match) throw new SubscriptionError('SUBSCRIPTION_REQUIRED', 401);
    const purchaseToken = match[1];
    const client = await auth.getClient();
    const root = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/purchases`;
    let purchase;
    try {
      const response = await client.request({ url: `${root}/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`, timeout: 15000 });
      purchase = response.data;
    } catch (error) {
      const status = error.response?.status;
      throw new SubscriptionError([400,404,410].includes(status) ? 'SUBSCRIPTION_INACTIVE' : 'PURCHASE_VERIFICATION_UNAVAILABLE', [400,404,410].includes(status) ? 402 : 503);
    }
    const entitlement = entitlementFromPurchase(purchase);
    if (purchase.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') {
      try {
        await client.request({ url: `${root}/subscriptions/${PRODUCT}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`, method: 'POST', data: {}, timeout: 15000 });
      } catch { throw new SubscriptionError('PURCHASE_VERIFICATION_UNAVAILABLE', 503); }
    }
    return entitlement;
  }
  return { required, verify, store, config: { required, configured: Boolean(auth && store), reviewEnabled: required && /^[a-f0-9]{64}$/.test(env.PLAY_REVIEW_HASH || ''), productId: PRODUCT, basePlanId: BASE_PLAN, priceEur: 20, photoLimit: LIMIT, period: 'P1M' } };
}
module.exports = { reviewAccess, createSubscriptions, entitlementFromPurchase, UsageStore, SubscriptionError, digest, PACKAGE, PRODUCT, BASE_PLAN, LIMIT };
