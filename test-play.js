'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { GoogleAuth } = require('google-auth-library');
const { createSubscriptions, UsageStore, PACKAGE, PRODUCT, BASE_PLAN, digest } = require('./subscriptions');

function withBilling(t, request) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pda-play-'));
  const filename = path.join(dir,'usage.db');
  t.mock.method(GoogleAuth.prototype, 'getClient', async () => ({request}));
  const service = createSubscriptions({
    BILLING_REQUIRED:'true',
    GOOGLE_PLAY_SERVICE_ACCOUNT_JSON: JSON.stringify({client_email:'test@example.invalid',private_key:'test-only'}),
    SUBSCRIPTION_DB_PATH:filename
  });
  t.after(() => { service.store.close(); fs.rmSync(dir,{recursive:true,force:true}); });
  return service;
}
const req = {get:name => name === 'Authorization' ? 'Bearer test-transaction-not-real' : undefined};
const purchase = () => ({
  subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',
  acknowledgementState:'ACKNOWLEDGEMENT_STATE_PENDING',
  lineItems:[{productId:PRODUCT,offerDetails:{basePlanId:BASE_PLAN},
    latestSuccessfulOrderId:'test-order', expiryTime:new Date(Date.now()+86400000).toISOString()}]
});
test('verify the expected product and acknowledge only an eligible pending purchase',async t=>{
  const calls = [];
  const data = purchase();
  const service = withBilling(t, async options => {calls.push(options);return {data};});
  const result = await service.verify(req);
  assert.equal(result.orderKey, digest('test-order'));
  assert.equal(calls.length,2);
  assert.ok(calls[0].url.endsWith('/'+PACKAGE+'/purchases/subscriptionsv2/tokens/test-transaction-not-real'));
  assert.equal(calls[1].method,'POST');
  assert.ok(calls[1].url.endsWith('/subscriptions/'+PRODUCT+'/tokens/test-transaction-not-real:acknowledge'));
  data.acknowledgementState='ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED';
  await service.verify(req);
  assert.equal(calls.length,3);
  data.subscriptionState='SUBSCRIPTION_STATE_ON_HOLD';
  data.acknowledgementState='ACKNOWLEDGEMENT_STATE_PENDING';
  await assert.rejects(service.verify(req),{code:'SUBSCRIPTION_INACTIVE'});
  assert.equal(calls.length,4);
});
test('deny missing credentials and fail closed on provider and acknowledgement errors',async t=>{
  let state=404;
  const service=withBilling(t,async options=>{
    if(!state && !options.method) return {data:purchase()};
    throw Object.assign(new Error('simulated outage'),{response:{status:state||503}});
  });
  await assert.rejects(service.verify({get:()=>''}),{code:'SUBSCRIPTION_REQUIRED'});
  await assert.rejects(service.verify(req),{code:'SUBSCRIPTION_INACTIVE'});
  state=503;
  await assert.rejects(service.verify(req),{code:'PURCHASE_VERIFICATION_UNAVAILABLE'});
  state=0;
  await assert.rejects(service.verify(req),{code:'PURCHASE_VERIFICATION_UNAVAILABLE'});
  assert.equal(service.store.used(digest('test-order')),0);
});
test('usage and retries survive a disk database restart',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pda-disk-'));
  const file=path.join(dir,'usage.db');
  let db=new UsageStore(file);
  t.after(()=>{db.close();fs.rmSync(dir,{recursive:true,force:true});});
  db.reserve('order','request','photo');
  db.complete('order','request',{Status:'NEW'});
  db.close();
  db=new UsageStore(file);
  assert.equal(db.used('order'),1);
  assert.deepEqual(db.reserve('order','request','photo').result,{Status:'NEW'});
  assert.equal(db.used('order'),1);
});
test('private Play key stays server-side, survives restart and cannot regenerate during billing',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pda-identity-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const {provision,readIdentity}=require('./play-identity');
  const env={RAILWAY_VOLUME_MOUNT_PATH:dir,PLAY_VERIFIER_EMAIL:'example@example.invalid',SUBSCRIPTION_DB_PATH:dir+'/usage/usage.sqlite',PLAY_KEY_SETUP:'true'};
  await assert.rejects(provision({...env,BILLING_REQUIRED:'true'}));
  await assert.rejects(provision({...env,SUBSCRIPTION_DB_PATH:'/tmp/outside.sqlite'}));
  const first=await provision(env);
  const second=readIdentity({...env,PLAY_KEY_SETUP:'false'});
  assert.equal(first.cert.fingerprint256,second.cert.fingerprint256);
  assert.ok(first.cert.toString().startsWith('-----BEGIN CERTIFICATE-----'));
  const service=createSubscriptions({...env,PLAY_KEY_SETUP:'false',BILLING_REQUIRED:'true'});
  try {assert.ok(service.config.configured);assert.ok(!JSON.stringify(service.config).includes('PRIVATE'));} finally { service.store.close(); }
});
test('review access is scoped to one monthly bucket and fails closed when disabled or revoked',()=>{
  const {reviewAccess}=require('./subscriptions');
  const sample='test-fixture-not-a-real-credential-1234';
  const now=new Date('2026-12-30T12:00Z');
  for(const hash of [undefined,'',digest('wrong')]) assert.throws(()=>reviewAccess(sample,hash,now),{code:'REVIEW_ACCESS_DENIED'});
  const first=reviewAccess(sample,digest(sample),now);
  assert.equal(first.expiresAt,'2027-01-01T00:00:00.000Z');
  const rotated=sample+'x';
  assert.equal(first.orderKey,reviewAccess(rotated,digest(rotated),now).orderKey);
  assert.notEqual(first.orderKey,reviewAccess(sample,digest(sample),new Date(first.expiresAt)).orderKey);
  assert.equal(first.state,'REVIEW');
});
