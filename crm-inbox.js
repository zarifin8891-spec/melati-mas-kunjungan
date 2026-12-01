(() => {
 'use strict';
 let host, list, detail, status, next=null, busy=false, generation=0, selected=null;
 const errors={
  inbox_permissions_missing:'Izin DM belum aktif. Tambahkan instagram_manage_messages dan pages_manage_metadata pada konfigurasi Meta, lalu hubungkan ulang melalui Pengaturan.',
  inbox_handle_invalid:'Daftar percakapan sudah kedaluwarsa atau akun berubah. Muat ulang Inbox.',
  select_asset_first:'Pilih akun Instagram melalui Pengaturan terlebih dahulu.',
  meta_reconnect_required:'Hubungkan kembali akun Meta melalui Pengaturan.',
  admin_required:'Inbox Instagram hanya dapat dibuka administrator.',
  login_required:'Sesi berakhir. Silakan masuk kembali.',
  meta_request_failed:'Meta menolak akses pesan. Periksa izin DM dan persyaratan aplikasi Meta.',
  meta_not_configured:'Koneksi Meta belum dikonfigurasi.'
 };
 const time=value=>value?new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB':'—';
 function text(tag,value,parent){const el=document.createElement(tag);el.textContent=value;parent.appendChild(el);return el;}
 function action(label,callback,parent){
  const b=text('button',label,parent);b.type='button';b.className='btn secondary';
  b.onclick=async()=>{
   if(busy)return;
   busy=true;b.disabled=true;
   try{await callback();}catch(error){status.textContent=error.name==='TimeoutError'?'Permintaan terlalu lama. Coba muat ulang Inbox.':error.message;}
   finally{busy=false;if(b.isConnected)b.disabled=false;}
  };return b;
 }
 async function api(actionName,params={}){
  const session=await sb.auth.getSession();
  if(session.error||!session.data.session)throw Error(errors.login_required);
  const url=new URL('/api/meta',location.origin);
  url.searchParams.set('action',actionName);
  Object.entries(params).forEach(([key,value])=>url.searchParams.set(key,value));
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+session.data.session.access_token}});
  let result;try{result=await response.json();}catch{throw Error('Backend Inbox belum dapat diakses.');}
  if(!response.ok){
   const names=Array.isArray(result.meta_permissions)?result.meta_permissions.filter(name=>['instagram_manage_messages','pages_manage_metadata','pages_messaging','instagram_basic','business_management'].includes(name)):[];
   const code=(Number.isSafeInteger(result.meta_code)?' (Kode Meta '+result.meta_code+')':'')+(names.length?' Izin yang disebut Meta: '+names.join(', '):'');
   throw Error((errors[result.error]||'Inbox belum dapat dimuat. Coba lagi.')+code);
  }
  return result;
 }
 async function convert(){
  if(!selected)return;
  const seq=generation,person=selected;
  const result=await sb.from('mmr_v2_leads').select('id,lead_no').eq('instagram_account_id',person.account_id).eq('instagram_sender_id',person.sender_id).limit(1);
  if(seq!==generation)return;
  if(result.error)throw Error('Belum dapat memeriksa lead. Coba lagi.');
  if(result.data.length){await window.mmrJourney.open(result.data[0].id);return;}
  document.dispatchEvent(new CustomEvent('mmr:instagram-lead',{detail:{
   nama:person.username?'@'+person.username:'Pengirim Instagram',sumber:'Instagram',
   catatan:'Percakapan Instagram '+(person.username?'@'+person.username:person.sender_id)+'\n'+(person.last_message||''),
   instagram_account_id:person.account_id,instagram_sender_id:person.sender_id
  }}));
 }
 async function openConversation(person){
  const seq=++generation;selected=null;detail.replaceChildren();
  status.textContent='Memuat pesan…';
  const result=await api('inbox_messages',{handle:person.handle});
  if(seq!==generation)return;
  selected={...person,...result};
  host.classList.add('inbox-open');
  list.querySelectorAll('[data-sender]').forEach(row=>row.classList.toggle('selected',row.dataset.sender===person.sender_id));
  const back=action('← Daftar percakapan',()=>{host.classList.remove('inbox-open');},detail);back.classList.add('inbox-back');
  text('h3',person.username?'@'+person.username:'Pengirim '+person.sender_id,detail);
  text('p','20 pesan terbaru yang tersedia • Dibaca dari atas ke bawah • Waktu WIB.',detail).className='hint';
  const nextBox=text('div','',detail);nextBox.className='inbox-next';
  text('p','Tertarik membeli? Simpan pengirim sebagai lead, lalu lanjutkan follow-up dan booking.',nextBox);
  const leadButton=action('Simpan sebagai Lead',convert,nextBox);leadButton.className='btn primary';
  const identity=await sb.from('mmr_v2_leads').select('id,lead_no').eq('instagram_account_id',person.account_id).eq('instagram_sender_id',person.sender_id).limit(1);
  if(seq!==generation)return;
  if(!identity.error&&identity.data.length){
   nextBox.querySelector('p').textContent='Sudah tercatat sebagai lead L-'+String(identity.data[0].lead_no).padStart(4,'0')+'. Lanjutkan proses konsumen yang sama.';
   leadButton.textContent='Lanjutkan Proses Lead';
  }
  const messages=[...result.messages].map((message,index)=>({...message,index,stamp:Date.parse(message.created_at)}));
  // Meta returns newest first. Sort explicit timestamps, retaining provider order for ties.
  messages.reverse().sort((a,b)=>Number.isFinite(a.stamp)&&Number.isFinite(b.stamp)?a.stamp-b.stamp:0);
  const chat=document.createElement('div');chat.className='inbox-chat';chat.setAttribute('aria-label','Pesan percakapan');
  let previousDay=null;
  for(const message of messages){
   const valid=Number.isFinite(message.stamp);
   const day=valid?new Date(message.stamp).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'long',year:'numeric'}):'Tanggal tidak tersedia';
   if(day!==previousDay){text('div',day,chat).className='inbox-day';previousDay=day;}
   const article=document.createElement('article');article.className='inbox-message'+(message.outgoing?' outgoing':' incoming');
   text('strong',message.outgoing?'Melati Mas':(person.username?'@'+person.username:'Konsumen'),article).className='inbox-sender';
   const content=text('p',message.text||'Lampiran atau pesan tanpa teks belum dapat ditampilkan.',article);content.className='inbox-message-text';
   const stamp=text('time',valid?new Date(message.stamp).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hour12:false})+' WIB':'Waktu tidak tersedia',article);
   if(valid)stamp.dateTime=new Date(message.stamp).toISOString();
   chat.appendChild(article);
  }
  detail.appendChild(chat);
  if(!result.messages.length)text('p','Tidak ada detail pesan yang dapat dibaca.',chat);
  if(result.messages.length)chat.scrollTop=chat.scrollHeight;
  status.textContent='Percakapan berhasil dimuat.';
 }
 async function load(append=false){
  if(document.body.dataset.userRole!=='admin'){status.textContent=errors.admin_required;return;}
  const seq=++generation;
  status.textContent='Memuat daftar percakapan Instagram…';
  const result=await api('inbox',append&&next?{cursor:next}:{});
  if(seq!==generation)return;
  if(!append){list.replaceChildren();detail.replaceChildren();text('p','Pilih percakapan di daftar untuk membaca pesan dan melanjutkan ke lead.',detail).className='inbox-empty';selected=null;host.classList.remove('inbox-open');}
  list.querySelector('[data-inbox-more]')?.remove();
  for(const person of result.conversations){
   const article=document.createElement('article');article.className='inbox-person';article.dataset.sender=person.sender_id;
   text('strong',person.username?'@'+person.username:'Pengirim '+person.sender_id,article);
   text('p',person.last_message||'Lampiran / pesan tanpa teks',article).className='inbox-preview';
   text('small',time(person.updated_at),article);
   action('Buka percakapan',()=>openConversation(person),article);
   list.appendChild(article);
  }
  next=result.next_cursor;
  if(next)action('Percakapan berikutnya',()=>load(true),list).dataset.inboxMore='true';
  if(!list.children.length)text('p','Tidak ada percakapan yang dikembalikan Meta.',list);
  status.textContent='Pilih Buka percakapan pada pengirim yang ingin ditindaklanjuti.';
 }
 function init(){
  const social=document.getElementById('page-social');if(!social)return;
  host=document.createElement('div');host.className='panel';host.id='instagram-inbox';
  text('h2','Pesan Instagram → Lead',host);
  text('p','1. Pilih percakapan   →   2. Simpan sebagai lead   →   3. Lanjutkan proses konsumen',host).className='hint';
  status=text('p','Klik Muat Inbox untuk membaca percakapan yang diizinkan Meta.',host);status.setAttribute('role','status');
  action('Muat Inbox',()=>load(),host);
  const layout=text('div','',host);layout.className='inbox-layout';
  list=text('div','',layout);list.className='inbox-list';
  detail=text('div','',layout);detail.className='inbox-detail';
  text('p','Pilih Muat Inbox, lalu buka salah satu percakapan.',detail).className='inbox-empty';
  social.prepend(host);
  const visibility=()=>{host.hidden=document.body.dataset.userRole!=='admin';};
  visibility();
  document.addEventListener('mmr:navigate',visibility);
  sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){generation++;selected=null;next=null;host.classList.remove('inbox-open');list.replaceChildren();detail.replaceChildren();status.textContent='Masuk sebagai administrator untuk membuka Inbox.';host.hidden=true;}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
