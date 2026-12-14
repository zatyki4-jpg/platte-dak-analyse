'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {app,validateImage,validateResult}=require('./server');
test('reject malformed images and enforce media signature',()=>{
 for(const value of [null,{},'not base64']) assert.throws(()=>validateImage(value,'image/jpeg'));
 assert.throws(()=>validateImage(Buffer.from('not an image at all').toString('base64'),'image/jpeg'));
 assert.equal(validateImage(Buffer.from([255,216,255,...Array(20).fill(0)]).toString('base64'),'image/jpeg'),'image/jpeg');
});
test('reject incomplete and non-roof AI results',()=>{
 assert.throws(()=>validateResult({}));
 const value={Analyzable:true,Confidence:0.7,Risk_Level:'LOW'};
 for(const field of ['Systeem','Onder','Materiaal','Detail','Normen','Conformiteit','Risico','Beschrijving']) for(const lang of ['NL','PL','EN']) value[`${field}_${lang}`]='Observed';
 assert.equal(validateResult(value).Status,'NEW');
 assert.throws(()=>validateResult({...value,Confidence:NaN}),{code:'INVALID_AI_RESULT'});
 assert.throws(()=>validateResult({...value,Risico_NL:'  '}),{code:'INVALID_AI_RESULT'});
 value.Analyzable=false;assert.throws(()=>validateResult(value),{code:'ROOF_PHOTO_REQUIRED'});
});
test('billing details remain retired and absent from app HTML',async()=>{
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const root='http://127.0.0.1:'+server.address().port;
 try {
  for(const path of ['/billing.js','/api/billing/profile']) assert.equal((await fetch(root+path)).status,410);
  const html=await (await fetch(root)).text();assert.ok(!html.includes('/billing.js'));assert.ok(html.includes('subscription-ui.js'));
  const config=await (await fetch(root+'/api/subscription/config')).json();assert.equal(config.priceEur,20);assert.equal(config.photoLimit,10);assert.equal(config.configured,false);
  const invalid=await fetch(root+'/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:{}})});assert.equal(invalid.status,400);
 } finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

test('unusable photos get a clear error even if the provider omits roof fields',()=>{
 assert.throws(()=>validateResult({Analyzable:false}),{code:'ROOF_PHOTO_REQUIRED',status:422});
 assert.throws(()=>validateResult({Analyzable:'false'}),{code:'INVALID_AI_RESULT',status:502});
});
