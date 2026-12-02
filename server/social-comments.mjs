// Owned social posts/comments only. Providers and credentials remain server-side.
const cut=(v,n=1000)=>typeof v==='string'?v.slice(0,n):'';
const numeric=v=>typeof v==='string'&&/^\d{1,80}$/.test(v);
export function safePostUrl(value,platform){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
 const hosts=platform==='Instagram'?['www.instagram.com','instagram.com']:['www.tiktok.com','tiktok.com'];
 if(!hosts.includes(u.hostname))return '';u.search='';u.hash='';return u.href;}catch{return '';}
}
export function tiktokConfiguration(env,now){
 const missing=['TIKTOK_ACCESS_TOKEN','TIKTOK_BUSINESS_ID','TIKTOK_EXPIRES_AT'].filter(k=>!env[k]);
 if(env.TIKTOK_ENABLED!=='true')missing.push('TIKTOK_ENABLED');
 const expiry=Date.parse(env.TIKTOK_EXPIRES_AT||'');
 return {ready:!missing.length&&Number.isFinite(expiry)&&expiry>now&&env.TIKTOK_BUSINESS_ID.length<=200&&env.TIKTOK_ACCESS_TOKEN.length<=4096,missing,expired:!missing.length&&(!Number.isFinite(expiry)||expiry<=now)};
}
export async function readSocial({action,platform,params,context,readGraph,readTikTok,seal,unseal,now,fail}){
 if(!['Instagram','TikTok'].includes(platform))throw fail('social_platform_invalid',400);
 const account=context.account,scope={platform,account,revision:context.revision};
 function handle(kind,data){return seal({...scope,kind,...data,expires:now+15*60000});}
 function read(value,kind){
  let p;try{if(typeof value!=='string'||value.length>8192)throw Error();p=unseal(value);}catch{throw fail('social_handle_invalid',400);}
  if(!p||p.platform!==platform||p.account!==account||p.revision!==scope.revision||p.kind!==kind||!Number.isFinite(p.expires)||p.expires<=now)throw fail('social_handle_invalid',400);
  return p;
 }
 const posts=action==='social_posts',post=posts?null:read(params.get('handle'),'post');
 if(post&&!numeric(post.id))throw fail('social_handle_invalid',400);
 const cursor=params.get('cursor'),paging=cursor?read(cursor,posts?'posts_cursor':'comments_cursor'):null;
 if(paging&&!posts&&paging.post!==post.id)throw fail('social_handle_invalid',400);
 let response,items,next;
 if(platform==='Instagram'){
  response=await readGraph(posts?account+'/media':post.id+'/comments',{fields:posts?'id,caption,permalink,timestamp,comments_count':'id,text,username,timestamp,from',limit:'20',...(paging?{after:paging.after}:{})});
  if(!Array.isArray(response.data))throw fail('social_response_invalid',502);
  items=response.data;next=response.paging?.next&&response.paging?.cursors?.after;
 }else{
  response=await readTikTok(posts?'business/video/list/':'business/comment/list/',{business_id:account,...(posts?{fields:JSON.stringify(['item_id','caption','create_time']),max_count:'20'}:{video_id:post.id,max_count:'20',include_replies:'false',sort_order:'desc'}),...(paging?{cursor:String(paging.after)}:{})});
  items=posts?response.videos:response.comments;
  if(!Array.isArray(items))throw fail('social_response_invalid',502);
  next=response.has_more===true&&Number.isSafeInteger(response.cursor)&&response.cursor>=0?response.cursor:null;
 }
 const more=next!==null&&next!==undefined&&next!==false&&String(next)!=='';
 const next_cursor=more?handle(posts?'posts_cursor':'comments_cursor',{after:next,...(posts?{}:{post:post.id})}):null;
 if(posts){
  return {platform,account_id:account,posts:items.slice(0,20).flatMap(p=>{
   const id=platform==='Instagram'?p.id:p.item_id;if(!numeric(id))return [];
   const caption=cut(p.caption,700),url=safePostUrl(platform==='Instagram'?p.permalink:'https://www.tiktok.com/@melatimasresidence/video/'+id,platform);
   const value={id,caption,url};
   return [{...value,handle:handle('post',value),created_at:platform==='Instagram'?cut(p.timestamp,60):epoch(p.create_time)}];
  }),next_cursor};
 }
 const comments=items.slice(0,20).flatMap(p=>{
  const id=platform==='Instagram'?p.id:p.comment_id;if(!numeric(id))return [];
  const username=cut(p.username||p.from?.username,150);
  return [{id,text:cut(p.text,10000),username,created_at:platform==='Instagram'?cut(p.timestamp,60):epoch(p.create_time),own:platform==='Instagram'?(p.from?.id===account||username.toLowerCase()==='melatimasresidence'):p.owner===true}];
 });
 return {platform,account_id:account,post:{id:post.id,caption:post.caption,url:post.url},comments,next_cursor};
}
function epoch(value){const n=Number(value);return Number.isFinite(n)&&n>0&&n<1e11?new Date(n*1000).toISOString():null;}
