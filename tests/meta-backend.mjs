import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, seal, unseal, settings } from '../server/meta-core.mjs';
const key=Buffer.alloc(32,7),origin='https://preview.example.com';
const env={SUPABASE_URL:'https://xfujcoemuwopzstxzmir.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'test-service',META_APP_SECRET:'test-secret',META_TOKEN_ENCRYPTION_KEY:key.toString('base64'),META_CALLBACK_URL:origin+'/api/meta?action=callback',META_GRAPH_VERSION:'v26.0',META_ENABLED:'true',VERCEL_ENV:'preview'};
const permissions=['instagram_basic','instagram_manage_insights','pages_show_list','pages_read_engagement','read_insights'];
const adminId='11111111-1111-4111-8111-111111111111';
function harness({messaging=false,comments=false}={}){
 const calls=[],states=new Map();let conn=null,active=true,role='admin',graphFail=false,pagination=0,wrongUser=false,missingPermission=false,granular=false;
 const result=x=>new Response(JSON.stringify(x),{status:200});
 const fetcher=async(url,opts={})=>{const u=new URL(url);calls.push({url,opts});let b=opts.body?JSON.parse(opts.headers?.['Content-Type']==='application/json'?opts.body:'null'):null;
  if(u.pathname==='/auth/v1/user'){if(opts.headers.Authorization!=='Bearer valid')return new Response('{}',{status:401});return result({id:adminId});}
  if(u.pathname==='/rest/v1/profiles')return result([{id:adminId,active,role}]);
  if(u.pathname==='/rest/v1/rpc/mmr_v2_meta_start'){conn={...conn,scope:'development',revision:crypto.randomUUID(),status:conn?.status||'not_connected'};states.clear();states.set(b.p_state,{state_hash:b.p_state,browser_hash:b.p_browser,admin_id:adminId,scope:'development',revision:conn.revision});return result(conn.revision);}
  if(u.pathname==='/rest/v1/rpc/mmr_v2_meta_consume'){const s=states.get(b.p_state);if(!s||s.browser_hash!==b.p_browser||s.revision!==conn.revision)return result([]);states.delete(b.p_state);return result([s]);}
  if(u.pathname==='/rest/v1/mmr_v2_meta_connections'){if(opts.method==='PATCH'){if('eq.'+conn.revision!==u.searchParams.get('revision'))return result([]);conn={...conn,...b};return result([conn]);}return result(conn?[conn]:[]);}
  if(u.pathname.endsWith('/oauth/access_token'))return result({access_token:'private-meta-token',expires_in:3600});
  if(u.pathname.endsWith('/debug_token'))return result({data:{is_valid:true,app_id:'2044415312932575',type:'SYSTEM_USER',granular_scopes:granular?[{scope:'pages_show_list',target_ids:['123']}]:[],scopes:missingPermission?[]:[...permissions,...(comments?['instagram_manage_comments']:[]),...(messaging?['instagram_manage_messages','pages_manage_metadata']:[])],expires_at:Math.floor(Date.now()/1000)+3600}});
  if(graphFail)return new Response(JSON.stringify({error:{code:190,message:'private-meta-token'}}),{status:400});
  if(u.pathname.endsWith('/me/accounts')){pagination++;return result({data:[{id:'123',name:'Melati Mas Residence Cibodas',access_token:'private-page-token',instagram_business_account:{id:'456',username:wrongUser?'other':'melatimasresidence'}}],...(pagination===1?{paging:{next:'https://evil.example/steal',cursors:{after:'next'}}}:{})});}
  if(u.pathname.endsWith('/456/media'))return result({data:[{id:'111',caption:'Rumah C04',permalink:'https://www.instagram.com/p/ABC/'}]});
  if(u.pathname.endsWith('/111/comments'))return result({data:[{id:'222',text:'Harga?',username:'customer',from:{id:'789'}}]});
  if(u.pathname.endsWith('/123/conversations'))return result({data:[{id:'thread-1',updated_time:'2026-11-19T00:00:00Z',participants:{data:[{id:'456',username:'melatimasresidence'},{id:'789',username:'customer'}]},messages:{data:[{id:'m1',message:'Berapa harga rumah?'}]}}]});
  if(u.pathname.endsWith('/thread-1/messages'))return result({data:[{id:'m1',message:'Berapa harga rumah?',created_time:'2026-11-19T00:00:00Z',from:{id:'789'}}]});
  if(u.pathname.endsWith('/123'))return result({id:'123',name:'Melati Mas',instagram_business_account:{id:'456',username:'melatimasresidence'}});
  throw Error('unexpected '+u.pathname);
 };
 const handler=createHandler({env,fetcher});
 async function run(action,options={}){const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.statusCode=n;return this;},json(x){this.data=x;return this;},end(x){this.text=x;return this;}};await handler({method:['start','select','disconnect','verify'].includes(action)?'POST':'GET',url:'/api/meta?action='+action,...options,headers:{host:'preview.example.com',origin,authorization:'Bearer valid',...options.headers}},res);return res;}
 async function connect(){const r=await run('start');const state=new URL(r.data.authorization_url).searchParams.get('state');const cookie=r.headers['Set-Cookie'].split(';')[0];return {state,cookie,result:await run('callback',{url:'/api/meta?action=callback&state='+state+'&code=some-code',headers:{cookie}})};}
 return {run,connect,calls,get conn(){return conn;},setRole(x){role=x;},disable(){active=false;},fail(){graphFail=true;},wrong(){wrongUser=true;},missing(){missingPermission=true;},granular(){granular=true;}};
}
test('authenticated encryption rejects wrong key and tampering',()=>{const encrypted=seal({token:'secret'},key);assert(!encrypted.includes('secret'));assert.deepEqual(unseal(encrypted,key),{token:'secret'});assert.throws(()=>unseal(encrypted,Buffer.alloc(32,8)));const p=encrypted.split('.');p[2]='AAAA';assert.throws(()=>unseal(p.join('.'),key));});
test('configuration fails closed in production and with missing secrets',()=>{assert.equal(settings({...env,VERCEL_ENV:'production'}).ready,false);assert.equal(settings({...env,META_APP_SECRET:''}).ready,false);assert.throws(()=>settings({...env,META_CALLBACK_URL:'http://evil/api/meta?action=callback'}));assert.throws(()=>settings({...env,META_TOKEN_ENCRYPTION_KEY:'short'}));});
test('requires verified login, active admin, same origin and callback host',async()=>{const h=harness();assert.equal((await h.run('status',{headers:{authorization:''}})).statusCode,401);h.setRole('marketing');assert.equal((await h.run('start')).statusCode,403);h.setRole('admin');assert.equal((await h.run('start',{headers:{origin:'https://evil.example'}})).statusCode,403);assert.equal((await h.run('start',{headers:{host:'evil.example'}})).statusCode,409);h.disable();assert.equal((await h.run('status')).statusCode,403);});
test('OAuth uses random state, secure cookie, config ID and server exchange; callback is single use',async()=>{const h=harness();const {state,cookie,result}=await h.connect();assert.equal(result.statusCode,303);assert.equal(h.conn.status,'awaiting_asset');assert.equal(h.conn.credential.includes('private-meta-token'),false);assert.equal((await h.run('callback',{url:'/api/meta?action=callback&state='+state+'&code=replay',headers:{cookie}})).statusCode,400);const s=await h.run('status');assert(!JSON.stringify(s.data).includes('token'));assert.equal(s.data.status,'awaiting_asset');const exchange=h.calls.find(x=>x.url.endsWith('/oauth/access_token'));assert.equal(new URLSearchParams(exchange.opts.body).get('redirect_uri'),env.META_CALLBACK_URL);});
test('rejects callback cookie mismatch, cancellation and permission omissions',async()=>{const h=harness();const r=await h.run('start'),state=new URL(r.data.authorization_url).searchParams.get('state'),cookie=r.headers['Set-Cookie'].split(';')[0];assert.match(r.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Lax/);assert.equal((await h.run('callback',{url:'/api/meta?action=callback&state='+state+'&code=x',headers:{cookie:'__Host-mmr-meta-state='+'x'.repeat(43)}})).statusCode,400);assert.match((await h.run('callback',{url:'/api/meta?action=callback&state='+state+'&error=access_denied',headers:{cookie}})).text,/oauth_cancelled/);h.missing();assert.match((await h.connect()).result.text,/meta_permissions_missing/);});
test('deactivated initiating admin cannot complete callback',async()=>{const h=harness();const r=await h.run('start'),state=new URL(r.data.authorization_url).searchParams.get('state');h.disable();const x=await h.run('callback',{url:'/api/meta?action=callback&state='+state+'&code=x',headers:{cookie:r.headers['Set-Cookie'].split(';')[0]}});assert.equal(x.statusCode,403);assert.equal(h.conn.credential,undefined);});
test('asset pagination stays on Graph host, tokens never reach frontend, explicit match required',async()=>{const h=harness();await h.connect();const r=await h.run('assets');assert.equal(r.data.assets.length,2);assert(!JSON.stringify(r.data).includes('private-'));assert(h.calls.every(x=>!x.url.startsWith('https://evil')));assert.equal((await h.run('select',{body:{page_id:'999',instagram_id:'456',revision:h.conn.revision}})).statusCode,400);assert.equal((await h.run('select',{body:{page_id:'123',instagram_id:'456',revision:'stale'}})).statusCode,409);const selected=await h.run('select',{body:{page_id:'123',instagram_id:'456',revision:h.conn.revision}});assert.equal(selected.data.status,'connected');assert.equal((await h.run('verify')).data.statistics_synced,false);h.wrong();assert.equal((await h.run('select',{body:{page_id:'123',instagram_id:'456',revision:h.conn.revision}})).statusCode,400);});
test('revocation becomes reconnect_required; disconnect erases ciphertext and invalidates outstanding callback',async()=>{const h=harness();await h.connect();h.fail();const r=await h.run('assets');assert.equal(r.data.error,'meta_reconnect_required');assert(!JSON.stringify(r).includes('private-meta-token'));assert.equal(h.conn.status,'reconnect_required');const s=await h.run('start'),state=new URL(s.data.authorization_url).searchParams.get('state');await h.run('disconnect');assert.equal(h.conn.credential,null);assert.equal((await h.run('callback',{url:'/api/meta?action=callback&state='+state+'&code=x',headers:{cookie:s.headers['Set-Cookie'].split(';')[0]}})).statusCode,400);});
test('unsupported methods and actions never call providers',async()=>{const h=harness();assert.equal((await h.run('start',{method:'GET'})).statusCode,405);assert.equal((await h.run('publish')).statusCode,404);assert.equal(h.calls.length,0);});

test('system-user granular asset discovery uses granted numeric IDs without me/accounts',async()=>{const h=harness();h.granular();await h.connect();const a=await h.run('assets');assert.equal(a.data.assets[0].page_id,'123');assert(!h.calls.some(x=>x.url.includes('/me/accounts')));assert(!JSON.stringify(a.data).includes('private-'));});

async function selectInstagram(h){
 await h.connect();
 const assets=await h.run('assets');
 const selected=await h.run('select',{body:{page_id:'123',instagram_id:'456',revision:assets.data.revision}});
 assert.equal(selected.statusCode,200);
}
test('Inbox requires messaging permissions without breaking statistics authorization',async()=>{
 const h=harness();await selectInstagram(h);
 const r=await h.run('inbox');assert.equal(r.statusCode,409);
 assert.equal(r.data.error,'inbox_permissions_missing');
 assert.deepEqual(r.data.meta_permissions,['instagram_manage_messages','pages_manage_metadata']);
 assert.equal((await h.run('verify')).statusCode,200);
});
test('Inbox reads selected Instagram and returns only normalized messages',async()=>{
 const h=harness({messaging:true});await selectInstagram(h);
 const list=await h.run('inbox');assert.equal(list.statusCode,200);
 assert.equal(list.data.conversations[0].username,'customer');
 assert(!JSON.stringify(list.data).includes('private-page-token'));
 const handle=list.data.conversations[0].handle;
 const r=await h.run('inbox_messages',{url:'/api/meta?action=inbox_messages&handle='+encodeURIComponent(handle)});
 assert.equal(r.statusCode,200);assert.equal(r.data.sender_id,'789');
 assert.equal(r.data.messages[0].text,'Berapa harga rumah?');
 assert.equal(r.data.messages[0].outgoing,false);
});
test('Inbox rejects tampered handles, changed account and unauthorized roles',async()=>{
 const h=harness({messaging:true});await selectInstagram(h);
 const list=await h.run('inbox'),handle=list.data.conversations[0].handle;
 assert.equal((await h.run('inbox_messages',{url:'/api/meta?action=inbox_messages&handle=bad'})).statusCode,400);
 h.conn.instagram_id='999';
 assert.equal((await h.run('inbox_messages',{url:'/api/meta?action=inbox_messages&handle='+encodeURIComponent(handle)})).statusCode,400);
 h.setRole('marketing');assert.equal((await h.run('inbox')).statusCode,403);
 h.disable();assert.equal((await h.run('inbox')).statusCode,403);
});

test('comments require their own permission while Inbox remains usable',async()=>{
 const h=harness({messaging:true});await selectInstagram(h);
 const r=await h.run('social_posts');assert.equal(r.statusCode,409);assert.equal(r.data.error,'comments_permissions_missing');
 assert.deepEqual(r.data.meta_permissions,['instagram_manage_comments']);assert.equal((await h.run('inbox')).statusCode,200);
});
test('comments route checks roles, owner handles and returns no credentials',async()=>{
 const h=harness({comments:true});await selectInstagram(h);
 const r=await h.run('social_posts');assert.equal(r.statusCode,200);assert.equal(r.data.posts[0].id,'111');
 const c=await h.run('social_comments',{url:'/api/meta?action=social_comments&handle='+encodeURIComponent(r.data.posts[0].handle)});
 assert.equal(c.statusCode,200);assert.equal(c.data.comments[0].text,'Harga?');assert(!JSON.stringify(c.data).includes('private-'));
 assert.equal((await h.run('social_comments',{url:'/api/meta?action=social_comments&handle=111'})).statusCode,400);
 h.setRole('marketing');assert.equal((await h.run('social_posts')).statusCode,403);
});
test('TikTok is gated independently and cannot expose missing credentials',async()=>{
 const h=harness();
 const r=await h.run('social_posts',{url:'/api/meta?action=social_posts&platform=TikTok'});
 assert.equal(r.statusCode,409);assert.equal(r.data.error,'tiktok_not_configured');
 h.setRole('marketing');assert.equal((await h.run('social_posts',{url:'/api/meta?action=social_posts&platform=TikTok'})).statusCode,403);
});
