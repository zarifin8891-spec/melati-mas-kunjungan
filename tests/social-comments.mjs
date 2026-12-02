import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { readSocial, safePostUrl, tiktokConfiguration } from '../server/social-comments.mjs';
import { seal as encrypt, unseal as decrypt } from '../server/meta-core.mjs';
const key=Buffer.alloc(32,9);
const window={};vm.runInNewContext(readFileSync(new URL('../crm-social-origin.js',import.meta.url),'utf8'),{window,URL});
const origin=window.mmrSocialOrigin;
const base={platform:'Instagram',account_id:'456',post:{id:'111',caption:'Rumah C04',url:'https://www.instagram.com/p/ABC/?utm_source=x'},comment:{id:'222',username:'konsumen',text:'Berapa harga?',created_at:'2026-12-01T00:00:00Z'}};
function harness(platform='Instagram'){
 let now=1000,revision='rev1',account=platform==='Instagram'?'456':'opaque-open-id';
 const calls=[];
 const request=async(path,params)=>{
  calls.push({path,params});
  if(path.endsWith('/media'))return {data:[{id:'111',caption:'Rumah C04',permalink:base.post.url}],paging:{next:'https://evil.invalid/',cursors:{after:'page2'}}};
  if(path.endsWith('/comments'))return {data:[{id:'222',text:'Berapa harga?',username:'customer',from:{id:'789'}},{id:'223',text:'Kami bantu',username:'melatimasresidence',from:{id:'456'}}]};
  if(path==='business/video/list/')return {videos:[{item_id:'111',caption:'Rumah C04',create_time:'1796083200'}],has_more:true,cursor:123};
  if(path==='business/comment/list/')return {comments:[{comment_id:'222',text:'Berapa harga?',username:'customer',owner:false,create_time:'1796083200'}],has_more:false};
  throw Error('Unexpected path '+path);
 };
 async function run(action='social_posts',params={}){
  return readSocial({action,platform,params:new URLSearchParams(params),context:{account,revision},readGraph:request,readTikTok:request,seal:v=>encrypt(v,key),unseal:v=>decrypt(v,key),now,fail:(code,status)=>Object.assign(Error(code),{status})});
 }
 return {run,calls,time(v){now=v;},revision(v){revision=v;},account(v){account=v;}};
}
test('safe posting links strip tracking and reject executable, foreign and credential URLs',()=>{
 assert.equal(safePostUrl(base.post.url,'Instagram'),'https://www.instagram.com/p/ABC/');
 for(const u of ['javascript:alert(1)','https://instagram.com.evil/p/a','https://user:pass@instagram.com/p/a','http://instagram.com/p/a','https://tiktok.com/video/1'])assert.equal(safePostUrl(u,'Instagram'),'');
});
test('TikTok is disabled without explicit activation and expiry',()=>{
 assert.equal(tiktokConfiguration({},1000).ready,false);
 assert.equal(tiktokConfiguration({TIKTOK_ENABLED:'true',TIKTOK_ACCESS_TOKEN:'secret',TIKTOK_BUSINESS_ID:'id',TIKTOK_EXPIRES_AT:'bad'},1000).ready,false);
 assert.equal(tiktokConfiguration({TIKTOK_ENABLED:'true',TIKTOK_ACCESS_TOKEN:'secret',TIKTOK_BUSINESS_ID:'id',TIKTOK_EXPIRES_AT:'2030-01-01'},1000).ready,true);
});
test('Instagram lists only the connected account media and issues opaque handles',async()=>{
 const h=harness(),r=await h.run();assert.equal(h.calls[0].path,'456/media');assert.equal(r.posts[0].id,'111');assert.equal(r.posts[0].url,'https://www.instagram.com/p/ABC/');assert(!r.posts[0].handle.includes('Rumah'));assert(r.next_cursor);
});
test('Instagram comments require a server issued owned post handle',async()=>{
 const h=harness(),r=await h.run();const c=await h.run('social_comments',{handle:r.posts[0].handle});assert.equal(h.calls[1].path,'111/comments');assert.equal(c.comments[0].text,'Berapa harga?');assert.equal(c.comments[1].own,true);
 await assert.rejects(h.run('social_comments',{handle:'111'}),/social_handle_invalid/);
});
test('tampered and expired handles are rejected before a provider call',async()=>{
 const h=harness(),r=await h.run();await assert.rejects(h.run('social_comments',{handle:r.posts[0].handle+'tamper'}),/social_handle_invalid/);
 h.time(1000000);await assert.rejects(h.run('social_comments',{handle:r.posts[0].handle}),/social_handle_invalid/);assert.equal(h.calls.length,1);
});
test('handles are rejected after account switch or reconnect',async()=>{
 const h=harness(),r=await h.run();h.account('999');await assert.rejects(h.run('social_comments',{handle:r.posts[0].handle}),/social_handle_invalid/);
 h.account('456');h.revision('rev2');await assert.rejects(h.run('social_comments',{handle:r.posts[0].handle}),/social_handle_invalid/);
});
test('pagination never follows provider URLs',async()=>{
 const h=harness(),r=await h.run();await h.run('social_posts',{cursor:r.next_cursor});assert.equal(h.calls[1].path,'456/media');assert.equal(h.calls[1].params.after,'page2');
});
test('post handle cannot be used as a cursor',async()=>{
 const h=harness(),r=await h.run();await assert.rejects(h.run('social_posts',{cursor:r.posts[0].handle}),/social_handle_invalid/);
});
test('TikTok scopes requests to configured business and signs owned video IDs',async()=>{
 const h=harness('TikTok'),r=await h.run();assert.equal(h.calls[0].path,'business/video/list/');assert.equal(h.calls[0].params.business_id,'opaque-open-id');
 const c=await h.run('social_comments',{handle:r.posts[0].handle});assert.equal(h.calls[1].params.video_id,'111');assert.equal(c.comments[0].text,'Berapa harga?');assert.equal(c.platform,'TikTok');
});
test('TikTok pagination forwards only the authenticated numeric cursor',async()=>{
 const h=harness('TikTok'),r=await h.run();await h.run('social_posts',{cursor:r.next_cursor});assert.equal(h.calls[1].params.cursor,'123');
});
test('cross platform handles cannot be replayed',async()=>{
 const ig=harness(),r=await ig.run(),tt=harness('TikTok');await assert.rejects(tt.run('social_comments',{handle:r.posts[0].handle}),/social_handle_invalid/);
});
test('source captures posting and comment without inventing a campaign',()=>{
 const p=origin.prepare(base);assert.equal(p.sumber,'Instagram');assert.equal(p.kampanye,'Instagram • Posting 111');assert(p._socialOrigin.block.includes('Berapa harga?'));assert(p._socialOrigin.block.includes('Rumah C04'));assert(p._socialOrigin.block.includes('Komentar ID: 222'));assert(!('instagram_sender_id' in p));assert.equal(p._socialOrigin.url,'https://www.instagram.com/p/ABC/');
});
test('explicit campaign is trimmed while original posting is retained',()=>{
 const p=origin.prepare(base,'  Promo Desember  ');assert.equal(p.kampanye,'Promo Desember');assert(p._socialOrigin.block.includes('Posting ID: 111'));
});
test('marker is stable per comment, separates accounts, and contains no LIKE wildcards',()=>{
 const a=origin.prepare(base)._socialOrigin.marker,b=origin.prepare({...base,account_id:'an_opaque%id'})._socialOrigin.marker;
 assert.equal(a,origin.prepare(base)._socialOrigin.marker);assert.notEqual(a,b);assert(!/[%_]/.test(a));assert(!/[%_]/.test(b));
});
test('invalid source and media identifiers are rejected',()=>{
 for(const p of [{...base,platform:'Other'},{...base,post:{id:'../other'}},{...base,comment:{id:'x'}}])assert.throws(()=>origin.prepare(p));
});
test('TikTok lead retains its own source and never creates a DM identity',()=>{
 const p=origin.prepare({...base,platform:'TikTok',post:{id:'111',url:'https://www.tiktok.com/@melatimasresidence/video/111'}});assert.equal(p.sumber,'TikTok');assert(!('instagram_account_id' in p));assert(p._socialOrigin.block.includes('Asal: Komentar TikTok'));
});
