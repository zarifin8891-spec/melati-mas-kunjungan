(() => {
 'use strict';
 let host,status,platform,posts,body,caption,campaign,postRows=[],current=null,nextPosts=null,nextComments=null,busy=false,epoch=0;
 const errors={comments_permissions_missing:'Tambahkan izin instagram_manage_comments di konfigurasi Meta, simpan, lalu hubungkan ulang melalui Pengaturan.',select_asset_first:'Pilih akun Instagram melalui Pengaturan.',meta_reconnect_required:'Hubungkan ulang Meta melalui Pengaturan.',social_handle_invalid:'Daftar sudah kedaluwarsa atau koneksi berubah. Muat ulang posting.',tiktok_not_configured:'TikTok belum diaktifkan. Akses TikTok Accounts API dan otorisasi @melatimasresidence diperlukan terlebih dahulu.',tiktok_reconnect_required:'Otorisasi TikTok berakhir. Perbarui koneksi TikTok.',tiktok_account_mismatch:'Akun TikTok yang diotorisasi bukan @melatimasresidence.',tiktok_request_failed:'TikTok belum mengizinkan pembacaan data. Periksa token dan izin Accounts API.',meta_request_failed:'Meta menolak pembacaan komentar. Periksa izin komentar di Pengaturan.',login_required:'Silakan masuk kembali.',admin_required:'Komentar hanya dapat dibuka administrator.',meta_not_configured:'Backend sosial belum dikonfigurasi.'};
 function el(tag,value,parent){const e=document.createElement(tag);if(value!==null)e.textContent=value;if(parent)parent.append(e);return e;}
 function button(label,callback,parent){const b=el('button',label,parent);b.type='button';b.className='btn secondary';b.onclick=()=>run(callback);return b;}
 async function run(work){if(busy)return;busy=true;host.setAttribute('aria-busy','true');host.querySelectorAll('button,select,input').forEach(e=>e.disabled=true);
  try{await work();}catch(e){status.textContent=e.name==='TimeoutError'?'Permintaan terlalu lama. Coba lagi.':e.message;window.mmrMessage.show(status.textContent,{tone:'error'});}
  finally{busy=false;host.removeAttribute('aria-busy');host.querySelectorAll('button,select,input').forEach(e=>e.disabled=false);sync();}
 }
 function sync(){posts.disabled=!postRows.length;host.querySelector('[data-posts-more]').hidden=!nextPosts;host.querySelector('[data-comments-more]').hidden=!nextComments;}
 async function api(action,params={}){
  const s=await sb.auth.getSession();if(s.error||!s.data.session)throw Error(errors.login_required);
  const u=new URL('/api/meta',location.origin);u.searchParams.set('action',action);u.searchParams.set('platform',platform.value);Object.entries(params).forEach(([k,v])=>u.searchParams.set(k,v));
  const r=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+s.data.session.access_token}});
  let data;try{data=await r.json();}catch{throw Error('Backend komentar belum dapat diakses.');}
  if(!r.ok)throw Error(errors[data.error]||'Data komentar belum dapat dimuat. Coba lagi.');return data;
 }
 function reset(){epoch++;postRows=[];current=null;nextPosts=nextComments=null;posts.replaceChildren();body.replaceChildren();caption.replaceChildren();campaign.value='';sync();}
 async function loadPosts(append=false){
  const seq=++epoch;current=null;nextComments=null;body.replaceChildren();caption.replaceChildren();
  status.textContent='Memuat posting…';
  const data=await api('social_posts',append&&nextPosts?{cursor:nextPosts}:{});if(seq!==epoch)return;
  if(!append)postRows=[];
  for(const p of data.posts)if(!postRows.some(x=>x.id===p.id))postRows.push(p);
  nextPosts=data.next_cursor;posts.replaceChildren();
  const empty=el('option','Pilih posting',posts);empty.value='';
  for(const p of postRows){const o=el('option',(p.caption||'Tanpa caption').replace(/\s+/g,' ').slice(0,90)+' • '+p.id,posts);o.value=p.id;}
  status.textContent=postRows.length?'Pilih posting untuk menampilkan komentar.':'Belum ada posting yang dikembalikan akun ini.';
 }
 async function loadComments(append=false){
  const p=postRows.find(x=>x.id===posts.value);if(!p)return;
  const seq=++epoch;status.textContent='Memuat komentar…';
  const data=await api('social_comments',{handle:p.handle,...(append&&nextComments?{cursor:nextComments}:{})});if(seq!==epoch)return;
  current=data;if(!append){body.replaceChildren();caption.replaceChildren();campaign.value='';}
  caption.replaceChildren();el('span',data.post.caption||'Tanpa caption',caption);
  if(data.post.url){const a=el('a','Buka posting',caption);a.href=data.post.url;a.target='_blank';a.rel='noopener noreferrer';}
  for(const c of data.comments){
   if(Array.from(body.children).some(row=>row.dataset.comment===c.id))continue;
   const tr=el('tr',null,body);tr.dataset.comment=c.id;
   el('td',c.username?'@'+c.username:'Nama tidak tersedia',tr);
   const message=el('td',null,tr),read=button(c.text||'Tanpa teks',()=>showComment(data,c),message);read.classList.add('social-comment-text');read.title='Baca komentar lengkap';
   el('td',c.created_at?new Date(c.created_at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'}):'—',tr);
   const action=el('td',null,tr);if(c.own)el('span','Komentar akun sendiri',action);else button('Jadikan Lead',()=>convert(data,c),action);
  }
  nextComments=data.next_cursor;status.textContent=body.children.length?'Pilih Jadikan Lead untuk menindaklanjuti komentar.':'Belum ada komentar yang dikembalikan untuk posting ini.';
 }
 function showComment(data,c){
  const d=document.getElementById('social-comment-dialog');d.replaceChildren();el('h2',c.username?'@'+c.username:'Komentar',d);el('p',c.text||'Tanpa teks',d).className='social-full-text';
  const actions=el('div',null,d);actions.className='modal-actions';button('Tutup',()=>d.close(),actions);if(!c.own)button('Jadikan Lead',async()=>{d.close();await convert(data,c);},actions);d.showModal();
 }
 async function convert(data,c){
  const seq=epoch,preset=window.mmrSocialOrigin.prepare({...data,comment:c},campaign.value);
  const prior=await sb.from('mmr_v2_leads').select('id').like('catatan','%'+preset._socialOrigin.marker+'%').limit(1);
  if(seq!==epoch)return;if(prior.error)throw Error('Belum dapat memeriksa lead. Coba lagi.');
  if(prior.data.length){await window.mmrJourney?.open(prior.data[0].id);return;}
  document.dispatchEvent(new CustomEvent('mmr:comment-lead',{detail:preset}));
 }
 function init(){
  const social=document.getElementById('page-social');if(!social)return;
  host=el('section',null);host.id='social-comments';host.className='panel crm';
  el('h2','Komentar → Lead',host);
  const filters=el('div',null,host);filters.className='filters list-filters';
  function field(label){const f=el('div',null,filters);f.className='field';el('label',label,f);return f;}
  let f=field('PLATFORM');platform=el('select',null,f);platform.id='comment-platform';f.querySelector('label').htmlFor=platform.id;
  for(const value of ['Instagram','TikTok'])el('option',value,platform).value=value;
  f=field('POSTING');posts=el('select',null,f);posts.id='social-post';f.querySelector('label').htmlFor=posts.id;posts.onchange=()=>run(()=>loadComments());
  button('Muat Posting',()=>loadPosts(),filters);
  f=field('KAMPANYE (OPSIONAL)');campaign=el('input',null,f);campaign.id='social-campaign';campaign.maxLength=200;campaign.placeholder='Nama kampanye';f.querySelector('label').htmlFor=campaign.id;
  status=el('p','Pilih platform, lalu Muat Posting.',host);status.setAttribute('role','status');
  caption=el('div',null,host);caption.className='social-post-caption';
  const wrap=el('div',null,host);wrap.className='table-wrap';const table=el('table',null,wrap),head=el('tr',null,el('thead',null,table));for(const label of ['Akun','Komentar','Waktu (WIB)','Aksi'])el('th',label,head);body=el('tbody',null,table);
  const pager=el('div',null,host);pager.className='pager';button('Posting berikutnya',()=>loadPosts(true),pager).dataset.postsMore='';button('Komentar berikutnya',()=>loadComments(true),pager).dataset.commentsMore='';
  platform.onchange=()=>{reset();status.textContent=platform.value==='TikTok'?'TikTok memerlukan otorisasi Accounts API terpisah. Klik Muat Posting untuk memeriksa koneksi.':'Pilih Muat Posting.';};
  social.insertBefore(host,document.getElementById('instagram-inbox')?.nextSibling||social.firstChild);
  const dialog=el('dialog',null,document.body);dialog.id='social-comment-dialog';dialog.className='crm-dialog';dialog.setAttribute('aria-label','Isi komentar');
  function visibility(){host.hidden=document.body.dataset.userRole!=='admin';if(host.hidden){reset();dialog.close();}}
  document.addEventListener('mmr:navigate',visibility);
  sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){reset();dialog.close();host.hidden=true;status.textContent='Masuk sebagai administrator.';}});
  visibility();sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
