'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {mkdtempSync,rmSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {digest}=require('./subscriptions');

test('owner activation, separate entitlement, persistent login, logout and failed attempts',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'pda-test-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const email='admin@example.invalid';
  const password=randomBytes(24).toString('hex');
  const code=randomBytes(18).toString('base64url');
  Object.assign(process.env,{
    BILLING_REQUIRED:'true',PLAY_VERIFIER_EMAIL:'',ANTHROPIC_API_KEY:'test-only',
    GOOGLE_PLAY_SERVICE_ACCOUNT_JSON:JSON.stringify({client_email:'test@example.invalid',private_key:'test-only'}),
    SUBSCRIPTION_DB_PATH:join(dir,'test.sqlite'),PDA_OWNER_EMAIL:email,
    PDA_OWNER_SETUP_HASH:digest(code),PDA_OWNER_SETUP_UNTIL:new Date(Date.now()+60000).toISOString()
  });
  const {app}=require('./server');
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const root='http://127.0.0.1:'+server.address().port+'/api/';
  const get=(path,headers={})=>fetch(root+path,{headers});
  const owner={'X-PDA-Owner':'1'};
  const post=(path,body,headers=owner)=>fetch(root+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  const login=(data,headers)=>post('owner/login',data,headers);
  const credentials={email,code,password};
  const config=await (await get('subscription/config')).json();
  assert.deepEqual(config.owner,{setup:true,signedIn:false});
  assert.ok(!JSON.stringify(config).includes(email));
  assert.equal((await login(credentials,{})).status,403);
  assert.equal((await login({...credentials,code:'wrong'})).status,401);
  assert.equal((await login({...credentials,email:'another@example.invalid'})).status,401);
  assert.equal((await login({email,password})).status,401);
  const pair=await Promise.all([login(credentials),login(credentials)]);
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,401]);
  const cookie=pair.find(r=>r.ok).headers.get('set-cookie');
  for(const flag of ['HttpOnly','Secure','SameSite=Strict','Max-Age=2592000']) assert.ok(cookie.includes(flag));
  const signed={...owner,Cookie:cookie.split(';')[0]};
  assert.deepEqual((await (await get('subscription/config',signed)).json()).owner,{setup:false,signedIn:true});
  assert.equal((await login(credentials)).status,401);
  assert.equal((await get('subscription/status',owner)).status,401);
  assert.equal((await get('subscription/status',{Cookie:signed.Cookie})).status,401);
  assert.equal((await (await get('subscription/status',signed)).json()).state,'ADMIN');
  const image=Buffer.from([255,216,255,...Array(20).fill(0)]).toString('base64');
  const body={image,mediaType:'image/jpeg',state:'ADMIN',email};
  const actualFetch=global.fetch;
  let calls=0;
  global.fetch=async (url,options)=>{
    if(String(url).startsWith(root)) return actualFetch(url,options);
    assert.equal(url,'https://api.anthropic.com/v1/messages');
    const request=JSON.parse(options.body);
    assert.equal(request.output_config.format.type,'json_schema');
    assert.equal(request.output_config.format.schema.additionalProperties,false);
    calls++;
    const value={Analyzable:true,Confidence:0.8,view:'DETAIL',clarity:'CLEAR',surface:'BITUMEN',continuous:true,details:['LAP'],findings:[]};
    return Response.json({content:[{type:'text',text:JSON.stringify(value)}]});
  };
  t.after(()=>{global.fetch=actualFetch;});
  assert.equal((await post('analyze',body,{})).status,401);
  assert.equal((await post('analyze',body,owner)).status,401);
  for(let i=0;i<12;i++){
    const response=await post('analyze',body,{...signed,'Idempotency-Key':'admin-test-request-'+(i%11)});
    assert.equal(response.status,200);
  }
  assert.equal(calls,11);
  assert.equal((await post('owner/logout',{},signed)).status,200);
  assert.equal((await get('subscription/status',signed)).status,401);
  assert.equal((await login({email,password})).status,200);
  const client={...owner,'X-Forwarded-For':'192.0.2.1'};
  for(let i=0;i<6;i++)assert.equal((await login({email,password:'invalid'},client)).status,401);
  assert.equal((await login({email,password},client)).status,429);
});
