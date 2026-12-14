'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { X509Certificate, createPrivateKey } = require('node:crypto');
const { GoogleAuth } = require('google-auth-library');

function identityPath(env) {
  const root=env.RAILWAY_VOLUME_MOUNT_PATH;
  if (!root || !path.isAbsolute(root) || root==='/' || !fs.existsSync(root) ||
      !env.SUBSCRIPTION_DB_PATH || !path.resolve(env.SUBSCRIPTION_DB_PATH).startsWith(root+'/'))
    throw new Error('Persistent volume required for verifier');
  return path.join(root,'private-play','identity.json');
}
function readIdentity(env) {
  const filename=identityPath(env);
  if (!env.PLAY_VERIFIER_EMAIL || fs.lstatSync(filename).mode & 0o077 || !fs.lstatSync(filename).isFile())
    throw new Error('Verifier identity permissions invalid');
  const data=JSON.parse(fs.readFileSync(filename,'utf8'));
  const cert=new X509Certificate(data.cert);
  if (!cert.checkPrivateKey(createPrivateKey(data.key)) || !cert.verify(cert.publicKey) ||
      Date.parse(cert.validTo)<=Date.now() || cert.publicKey.asymmetricKeyDetails.modulusLength!==2048)
    throw new Error('Invalid verifier certificate');
  const credentials={type:'service_account',client_email:env.PLAY_VERIFIER_EMAIL,private_key:data.key};
  return {cert,credentials};
}
async function provision(env) {
  const filename=identityPath(env);
  if (!fs.existsSync(filename)) {
    if(env.PLAY_KEY_SETUP!=='true' || env.BILLING_REQUIRED==='true') throw new Error('Verifier key not provisioned');
    fs.mkdirSync(path.dirname(filename),{recursive:true,mode:0o700});
    const pair=await require('selfsigned').generate([{name:'commonName',value:'Platte Dak Analyse Play verifier'}],{
      keyType:'rsa',keySize:2048,algorithm:'sha256',notBeforeDate:new Date(Date.now()-600000),
      notAfterDate:new Date(Date.now()+365*86400000),
      extensions:[{name:'basicConstraints',cA:false},{name:'keyUsage',digitalSignature:true}]
    });
    fs.writeFileSync(filename,JSON.stringify({cert:pair.cert,key:pair.private}),{flag:'wx',mode:0o600,flush:true});
  }
  return readIdentity(env);
}
async function checkSetup(env, subscriptions) {
  const {cert,credentials}=await provision(env);
  const db=new subscriptions.UsageStore(env.SUBSCRIPTION_DB_PATH);
  try { db.purge(); } finally { db.close(); }
  console.info('PDA_VOLUME_OK',cert.fingerprint256,cert.validTo);
  if (env.PLAY_KEY_SETUP==='true') {
    // Only the X.509 public certificate is exported during installation.
    console.info('PDA_X509_PUBLIC',cert.raw.toString('base64'));
    return;
  }
  const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/androidpublisher']});
  const client=await auth.getClient();
  const url='https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+subscriptions.PACKAGE+'/subscriptions/'+subscriptions.PRODUCT;
  const {data}=await client.request({url,timeout:15000});
  const plan=data.basePlans?.find(p=>p.basePlanId===subscriptions.BASE_PLAN);
  if(!plan || data.productId!==subscriptions.PRODUCT || data.packageName!==subscriptions.PACKAGE) throw new Error('Unexpected Play product');
  console.info('PDA_PLAY_VERIFIED',data.productId,plan.basePlanId,plan.state,plan.autoRenewingBasePlanType?.billingPeriodDuration);
}
module.exports={readIdentity,provision,checkSetup};
