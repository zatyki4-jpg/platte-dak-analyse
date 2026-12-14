'use strict';
const {randomBytes, scrypt, timingSafeEqual} = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const {digest, SubscriptionError} = require('./subscriptions');

const COOKIE = '__Host-pdaOwner';
const DAY = 86400000;
const lifetime = 30 * DAY;
const flags = {httpOnly:true, secure:true, sameSite:'strict', path:'/'};
const hashPassword = (password,salt) => derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
const denied = () => new SubscriptionError('LOGIN_DENIED',401);

function installOwner(app, store, env=process.env) {
  const email = env.PDA_OWNER_EMAIL?.trim().toLowerCase();
  if (!store || !email || !/^[^\s@]+@[^\s@]+$/.test(email)) return null;
  const id = digest('owner:'+email);
  const expected = env.PDA_OWNER_SETUP_HASH;
  const deadline = Date.parse(env.PDA_OWNER_SETUP_UNTIL);
  const db = store.db;
  db.exec(`CREATE TABLE IF NOT EXISTS owner_accounts (
    id TEXT PRIMARY KEY, salt TEXT NOT NULL, password_hash BLOB NOT NULL,
    created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS owner_activations (
    code_hash TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES owner_accounts(id),
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS owner_sessions (
    token_hash TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES owner_accounts(id),
    created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS owner_expiry ON owner_sessions(expires_at);`);
  const cleanup = () => db.prepare('DELETE FROM owner_sessions WHERE expires_at<=?').run(Date.now());
  cleanup();
  setInterval(cleanup,DAY).unref();
  const account = () => db.prepare('SELECT * FROM owner_accounts WHERE id=?').get(id);
  const canActivate = () => Boolean(/^[a-f0-9]{64}$/.test(expected || '') && Date.now()<deadline &&
    !db.prepare('SELECT 1 FROM owner_activations WHERE code_hash=?').get(expected));
  function sessionKey(req) {
    const token = (req.get('Cookie') || '').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
    return /^[A-Za-z0-9_-]{43}$/.test(token || '') ? digest(token) : '';
  }
  function session(req) {
    return db.prepare('SELECT expires_at FROM owner_sessions WHERE token_hash=? AND owner_id=? AND expires_at>?').get(sessionKey(req),id,Date.now());
  }
  function authorize(req) {
    const current = session(req);
    if (!current) throw new SubscriptionError('OWNER_EXPIRED',401);
    return {state:'ADMIN',orderKey:digest('owner-usage:'+id+':'+new Date().toISOString().slice(0,7)),expiresAt:new Date(current.expires_at).toISOString()};
  }
  // The custom header requires same-origin JS. No CORS access is granted.
  app.use('/api/owner',(req,res,next)=>{
    if (!req.is('application/json') || req.get('X-PDA-Owner')!=='1' ||
        (req.get('Sec-Fetch-Site') && req.get('Sec-Fetch-Site')!=='same-origin')) {
      return res.status(403).json({error:'REQUEST_DENIED'});
    }
    next();
  },require('express').json({limit:'4kb'}));
  const attempts = new Map();
  let active=0;
  app.post('/api/owner/login',async(req,res,next)=>{
    const now=Date.now();
    for(const [key,value] of attempts) if(value.until<=now) attempts.delete(key);
    const rate=attempts.get(req.ip) || {count:0,until:now+5*60000};
    if (rate.count>=6 || active>=3 || attempts.size>=10000) return res.status(429).json({error:'RATE_LIMITED'});
    attempts.set(req.ip,rate);
    rate.count++;
    active++;
    try {
      const {email:input,password,code} = req.body || {};
      if(typeof input!=='string' || typeof password!=='string' || password.length<15 || password.length>128 ||
         (code!==undefined && typeof code!=='string')) throw denied();
      const existing = account();
      const setup = Boolean(code);
      if(setup && (!canActivate() || !timingSafeEqual(Buffer.from(digest(code),'hex'),Buffer.from(expected,'hex')) ||
          input.trim().toLowerCase()!==email || password===code)) throw denied();
      const salt=(!setup && existing?.salt) || randomBytes(16).toString('hex');
      const hash=await hashPassword(password,salt);
      const token=randomBytes(32).toString('base64url');
      store.transaction(()=>{
        const at=Date.now();
        if (setup) {
          if(!canActivate()) throw denied();
          db.prepare(`INSERT INTO owner_accounts VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
            salt=excluded.salt,password_hash=excluded.password_hash,updated_at=excluded.updated_at`).run(id,salt,hash,at,at);
          db.prepare('INSERT INTO owner_activations VALUES(?,?,?)').run(expected,id,at);
          db.prepare('DELETE FROM owner_sessions WHERE owner_id=?').run(id);
        } else {
          const user=account();
          if(!user || user.salt!==salt || !timingSafeEqual(hash,user.password_hash) || input.trim().toLowerCase()!==email) throw denied();
        }
        db.prepare('DELETE FROM owner_sessions WHERE token_hash=?').run(sessionKey(req));
        db.prepare('INSERT INTO owner_sessions VALUES(?,?,?,?)').run(digest(token),id,at,at+lifetime);
      });
      attempts.delete(req.ip);
      res.cookie(COOKIE,token,{...flags,maxAge:lifetime}).json({ok:true});
    } catch(error) {next(error);}
    finally {active--;}
  });
  app.post('/api/owner/logout',(req,res)=>{
    db.prepare('DELETE FROM owner_sessions WHERE token_hash=? AND owner_id=?').run(sessionKey(req),id);
    res.clearCookie(COOKIE,flags).json({ok:true});
  });
  return {authorize,canActivate,info(req){return {signedIn:Boolean(session(req)),setup:canActivate()};}};
}
module.exports={installOwner};
