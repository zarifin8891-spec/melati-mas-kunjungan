(() => {
 'use strict';
 function prepare(data,campaign=''){
  if(!data||!['Instagram','TikTok'].includes(data.platform)||typeof data.account_id!=='string'||!data.account_id||data.account_id.length>200||!/^\d{1,80}$/.test(data.post?.id||'')||!/^\d{1,80}$/.test(data.comment?.id||''))throw Error('Asal komentar tidak valid. Muat ulang posting.');
  const account=Array.from(data.account_id).map(x=>x.codePointAt(0).toString(16).padStart(6,'0')).join('');
  const marker='[MMR-COMMENT:'+data.platform+':'+account+':'+data.post.id+':'+data.comment.id+']';
  let url='';try{const u=new URL(data.post.url);const hosts=data.platform==='Instagram'?['instagram.com','www.instagram.com']:['tiktok.com','www.tiktok.com'];if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&hosts.includes(u.hostname)){u.search='';u.hash='';url=u.href;}}catch{}
  const caption=String(data.post.caption||'').slice(0,700),username=String(data.comment.username||'').slice(0,150),comment=String(data.comment.text||'').slice(0,10000);
  const block=[marker,'Asal: Komentar '+data.platform,'Akun: @melatimasresidence','Posting ID: '+data.post.id,'Posting: '+(url||'Tautan tidak tersedia'),'Konten: '+(caption||'Tanpa caption'),'Komentar ID: '+data.comment.id,'Pengirim: '+(username?'@'+username:'Nama tidak tersedia'),'Waktu: '+(data.comment.created_at||'Tidak tersedia'),'Komentar: '+(comment||'Tanpa teks')].join('\n');
  return {nama:username?'@'+username:'Pengomentar '+data.platform,sumber:data.platform,kampanye:String(campaign).trim().slice(0,200)||data.platform+' • Posting '+data.post.id,catatan:'',_socialOrigin:{marker,block,url,platform:data.platform}};
 }
 window.mmrSocialOrigin={prepare};
})();
