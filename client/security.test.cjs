const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const {createGuard, quota, authConfig} = require('./security.cjs');
const token = 'synthetic-session-token-for-tests';
const env = {SUPABASE_URL:'https://test-project.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test'};
async function fixture(t, request) {
  let calls = 0;
  const app = express();
  app.use('/api/chat', createGuard({env, request}));
  app.use(express.json());
  app.post('/api/chat', (q,r) => { calls++; r.json({user:q.userId}); });
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  return {calls:()=>calls, post: (authorization) => fetch(`http://127.0.0.1:${server.address().port}/api/chat`,{method:'POST',headers:{'Content-Type':'application/json',...(authorization?{Authorization:authorization}:{})},body:'{"message":"test"}'})};
}
test('missing and malformed credentials never reach auth provider or chat',async t=>{
  const f=await fixture(t,()=>{throw Error('must not run')});
  for(const header of [undefined,'Basic invalid','Bearer short']) assert.equal((await f.post(header)).status,401);
  assert.equal(f.calls(),0);
});
test('expired sessions fail closed',async t=>{
  const f=await fixture(t,async()=>new Response('',{status:401}));
  const r=await f.post('Bearer '+token);assert.equal(r.status,401);assert.equal(f.calls(),0);assert.equal(r.headers.get('cache-control'),'no-store');
});
test('provider outage never falls back to anonymous access or leaks errors',async t=>{
  const f=await fixture(t,async()=>{throw Error('private upstream details')});
  const r=await f.post('Bearer '+token);assert.equal(r.status,503);assert.ok(!(await r.text()).includes('private upstream'));assert.equal(f.calls(),0);
});
test('verified user identity and trusted project are used; quota blocks excess',async t=>{
  const f=await fixture(t,async(url,options)=>{
    assert.equal(url,env.SUPABASE_URL+'/auth/v1/user');assert.equal(options.redirect,'error');
    assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.headers.apikey,env.SUPABASE_PUBLISHABLE_KEY);
    return Response.json({id:'verified-user'});
  });
  for(let i=0;i<10;i++){const r=await f.post('Bearer '+token);assert.equal(r.status,200);assert.equal((await r.json()).user,'verified-user');}
  const r=await f.post('Bearer '+token);assert.equal(r.status,429);assert.ok(Number(r.headers.get('retry-after'))>0);assert.equal(f.calls(),10);
});
test('anonymous users rejected even when provider returns 200',async t=>{
  const f=await fixture(t,async()=>Response.json({id:'anon',is_anonymous:true}));assert.equal((await f.post('Bearer '+token)).status,401);
});
test('quotas separate identities and reset after window',()=>{
  let now=0;const hit=quota(1,1000,()=>now);assert.equal(hit('a'),0);assert.equal(hit('a'),1);assert.equal(hit('b'),0);now=1000;assert.equal(hit('a'),0);
});
test('authentication configuration rejects untrusted transports and secret keys',()=>{
  assert.throws(()=>authConfig({...env,SUPABASE_URL:'http://localhost'}));
  assert.throws(()=>authConfig({...env,SUPABASE_PUBLISHABLE_KEY:'sb_secret_example'}));
});
