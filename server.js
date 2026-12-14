'use strict';
const express = require('express');
const path = require('node:path');
const { createSubscriptions, SubscriptionError, digest } = require('./subscriptions');
const app = express();
const subscriptions = createSubscriptions();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req,res,next) => {
  res.set({ 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer', 'X-Frame-Options':'DENY', 'Content-Security-Policy':"frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'" });
  next();
});
const rates = new Map();
app.use('/api', (req,res,next) => {
  const now=Date.now(); const key=req.ip; const current=rates.get(key);
  if (!current || current.until<now) {
    if (rates.size>10000) { for(const [k,v] of rates) if(v.until<now) rates.delete(k); }
    if(rates.size>20000) return res.status(503).json({error:'BUSY'});
    rates.set(key,{count:1,until:now+60000});
  } else if (++current.count>30) { res.set('Retry-After','60'); return res.status(429).json({error:'RATE_LIMITED'}); }
  res.set('Cache-Control','no-store'); next();
});
const owner=require('./owner').installOwner(app,subscriptions.store);
function verifyAccess(req) {
  if(req.get('X-PDA-Owner')==='1') {
    if(!owner) throw new SubscriptionError('OWNER_EXPIRED',401);
    return owner.authorize(req);
  }
  return subscriptions.verify(req);
}
app.use(express.json({limit:'7mb'}));
app.get(['/api/billing/profile','/billing.js'], (req,res) => res.status(410).end());
app.get('/api/subscription/config', (req,res) => res.json({...subscriptions.config,owner:owner?.info(req)}));
app.get('/api/subscription/status', async (req,res,next) => {
  try {
    const entitlement=await verifyAccess(req);
    if(!entitlement) return res.json({active:false,configured:false,limit:10,used:0});
    if(entitlement.state==='ADMIN') return res.json({active:true,configured:true,state:'ADMIN',expiresAt:entitlement.expiresAt});
    const used=subscriptions.store.used(entitlement.orderKey);
    res.json({active:true,configured:true,limit:10,used,remaining:Math.max(0,10-used),expiresAt:entitlement.expiresAt,state:entitlement.state});
  } catch(error) { next(error); }
});
app.get('/health', (req,res) => res.json({ok:true}));
const heifDir=path.dirname(require.resolve('libheif-js'));
app.get('/vendor/libheif-1.23.7.js',(req,res)=>res.sendFile(path.join(heifDir,'libheif-wasm/libheif-bundle.js')));
app.get('/vendor/libheif-license.txt',(req,res)=>res.type('text/plain').sendFile(path.join(heifDir,'libheif-wasm/LICENSE')));
app.get('/vendor/libheif-js-license.txt',(req,res)=>res.type('text/plain').sendFile(path.join(heifDir,'LICENSE')));
app.use(express.static(path.join(__dirname,'public')));

const {assess:validateResult,schema,SYSTEM_PROMPT}=require('./roof-assessment');

function validateImage(image, mediaType) {
  if(typeof image!=='string' || image.length<16 || image.length>6500000 || image.length%4!==0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) throw new SubscriptionError('INVALID_IMAGE',400);
  const bytes=Buffer.from(image,'base64');
  let detected;
  if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) detected='image/png';
  else if(bytes[0]===255 && bytes[1]===216 && bytes[2]===255) detected='image/jpeg';
  else if(bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') detected='image/webp';
  if(!detected || (mediaType && mediaType!==detected)) throw new SubscriptionError('INVALID_IMAGE',400);
  return detected;
}
app.post('/api/analyze', async (req,res,next) => {
  let entitlement; let requestId; let reserved=false;
  try {
    const {image,mediaType}=req.body || {};
    const detectedType=validateImage(image,mediaType);
    if(!process.env.ANTHROPIC_API_KEY) throw new SubscriptionError('ANALYSIS_UNAVAILABLE',503);
    entitlement=await verifyAccess(req);
    if(entitlement) {
      requestId=req.get('Idempotency-Key');
      if(!requestId || !/^[a-zA-Z0-9-]{16,80}$/.test(requestId)) throw new SubscriptionError('IDEMPOTENCY_KEY_REQUIRED',400);
      const reservation=subscriptions.store.reserve(entitlement.orderKey,requestId,digest(image),Date.now(),entitlement.state==='ADMIN' ? Infinity : undefined);
      if(reservation.result) return res.json(reservation.result);
      reserved=true;
    }
    const response=await fetch('https://api.anthropic.com/v1/messages', {
      method:'POST', signal:AbortSignal.timeout(120000),
      headers:{'Content-Type':'application/json','x-api-key':process.env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:process.env.ANTHROPIC_MODEL || 'claude-opus-4-7',max_tokens:2300,system:SYSTEM_PROMPT,output_config:{format:{type:'json_schema',schema}},messages:[{role:'user',content:[{type:'image',source:{type:'base64',media_type:detectedType,data:image}},{type:'text',text:'Extract visual evidence from this flat-roof photograph.'}]}]})
    });
    if(!response.ok) { console.error(JSON.stringify({event:'analysis_provider_error',status:response.status})); throw new SubscriptionError('ANALYSIS_UNAVAILABLE',502); }
    const provider=await response.json();
    const text=provider.content?.filter(item=>item.type==='text').map(item=>item.text).join('') || '';
    if(provider.stop_reason==='max_tokens' || provider.stop_reason==='refusal') throw new SubscriptionError('INVALID_AI_RESULT',502);
    let value;
    try { value=JSON.parse(text); } catch { throw new SubscriptionError('INVALID_AI_RESULT',502); }
    const result=validateResult(value);
    if(reserved) { subscriptions.store.complete(entitlement.orderKey,requestId,result); reserved=false; }
    res.json(result);
  } catch(error) {
    if(reserved) subscriptions.store.fail(entitlement.orderKey,requestId);
    next(error);
  }
});
app.use('/api',(req,res) => res.status(404).json({error:'NOT_FOUND'}));
app.get('*',(req,res) => res.sendFile(path.join(__dirname,'public','index.html')));
app.use((error,req,res,next) => {
  if(res.headersSent) return next(error);
  if(error.type==='entity.too.large') return res.status(413).json({error:'IMAGE_TOO_LARGE'});
  if(error instanceof SyntaxError && 'body' in error) return res.status(400).json({error:'INVALID_JSON'});
  if(error instanceof SubscriptionError) return res.status(error.status).json({error:error.code});
  console.error(JSON.stringify({event:'request_failed',kind:error.name || 'Error'}));
  res.status(500).json({error:'SERVER_ERROR'});
});
if(require.main===module) {
  if(owner) console.log('PDA_OWNER_LOGIN_READY',owner.canActivate()?'activation':'password');
  app.listen(process.env.PORT || 3000,()=>console.log('Platte Dak Analyse started'));
  if(process.env.PLAY_VERIFIER_EMAIL && (process.env.PLAY_KEY_SETUP==='true' || process.env.PLAY_CHECK_PRODUCT==='true')) {
    require('./play-identity').checkSetup(process.env,require('./subscriptions'))
      .catch(error=>console.error('PDA_VERIFIER_CHECK_FAILED',Number(error.response?.status)||0,
        ['EACCES','ENOENT','EROFS','EEXIST'].includes(error.code)?error.code:'check_configuration'));
  }
}
module.exports={app,validateImage,validateResult};
