/* SYNTHETIC VISUAL QA ONLY. No Supabase client, credentials or real writes. */
const demoUser={id:'demo-user',email:'contoh@example.invalid'};
const demoLead={id:'demo-lead',lead_no:1,nama:'Contoh Konsumen A',telepon:'081200000001',tanggal_masuk:'2026-11-30',created_at:'2026-11-30',sumber:'Instagram',kampanye:'Promo Akhir Tahun',tipe_unit:'Tipe 36 / 72',budget:450000000,status:'Lead baru',pipeline_status:'Sudah survei',legacy_status:'Tertarik tapi masih membandingkan',sales:'Sales Contoh',needs_followup_schedule:true};
const demoSources=[['TikTok',36],['Rekan/Saudara',13],['Instagram',6],['Belum diisi',3],['Spanduk',3]].map(([sumber,leads])=>({sumber,leads,survei:leads,booking:1,akad:0}));
const demoData={kpi:{leads:61,visits:61,booking:5,akad:0,surveyed:61,biaya:2500000,cpl:40983,overdue:3,pending_schedule:60,batal:1,baru:0},sources:demoSources,payments:[['KPR',4],['Cash Keras',1]],statuses:[['Sudah survei',55],['Booking (riwayat)',5],['Batal',1]],sales:[{sales:'Sales Contoh',leads:58,visits:58,booking:4,akad:0,overdue:3}],objections:[{label:'Harga',n:5}],interests:[{label:'Tinggi',n:12}],social:[],weeks:[]};
let rpcCount=0;
const sb={auth:{getSession:async()=>({data:{session:{user:demoUser,access_token:'synthetic-not-a-token'}}}),getUser:async()=>({data:{user:demoUser}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},rpc:async name=>{
 if(name==='mmr_v2_set_lead_deleted')return{error:{message:'Mode uji visual: tidak ada data yang disimpan.'}};
 if(name==='mmr_v2_period_bounds')return{data:{from:'2026-09-07',to:'2026-12-01'}};
 const start=rpcCount++%2?8:0;return{data:{...demoData,weeks:Array.from({length:8},(_,i)=>({minggu:new Date(Date.UTC(2026,8,7+(start+i)*7)).toISOString().slice(0,10),leads:[2,4,3,7,6,4,8,3,5,6,2,9,4,8,2,6][start+i],visits:[1,2,3,4,2,4,5,2,3,4,1,6,2,3,1,4][start+i]}))}};
},from(table){let single=false,denied=false;
 const chain={};for(const method of ['select','eq','neq','or','like','ilike','lt','gte','lte','limit','range','order'])chain[method]=()=>chain;
 chain.single=()=>{single=true;return chain};chain.maybeSingle=chain.single;
 for(const method of ['insert','update','delete','upsert'])chain[method]=()=>{denied=true;return chain};
 chain.then=(resolve,reject)=>{
  if(denied)return Promise.resolve({data:[],error:{message:'Mode uji visual: tidak ada data yang disimpan.'}}).then(resolve,reject);
  const visit={id:'demo-visit',lead_id:'demo-lead',tanggal:'2026-11-30',lead_name:demoLead.nama,lead_no:1,sales:'Sales Contoh',minat:'Tinggi',unit:'A-01',keberatan:'Harga',tindak_lanjut:'Kirim simulasi KPR',mmr_v2_leads:demoLead};
  const data=table==='mmr_v2_pipeline'?[demoLead,{...demoLead,id:'demo-b',nama:'Contoh Konsumen B',lead_no:2,pipeline_status:'Lead baru',sumber:'TikTok'}]:table==='mmr_v2_all_visits'||table==='mmr_v2_visits'?[visit]:[];
  return Promise.resolve({data:single?data[0]:data,count:data.length,error:null}).then(resolve,reject);
 };return chain;
}};
window.fetch=async input=>{
 const u=new URL(input,location.href),action=u.searchParams.get('action');
 let data={};
 if(u.pathname.endsWith('/social-accounts.json'))data={accounts:[{platform:'Instagram',name:'@contoh_visual',url:'https://instagram.com/'}]};
 if(action==='inbox')data={conversations:[{sender_id:'synthetic',account_id:'synthetic',username:'contoh_konsumen',last_message:'Boleh minta informasi rumah tipe 36 dan simulasi KPR?',updated_at:'2026-12-01T02:00:00Z',handle:'synthetic'}]};
 if(action==='inbox_messages')data={messages:[{text:'Boleh minta informasi rumah tipe 36 dan simulasi KPR?',created_at:'2026-12-01T02:00:00Z',outgoing:false},{text:'Tentu, Kak. Untuk uang muka dan pilihan unit bisa kami bantu jelaskan.',created_at:'2026-12-01T02:01:00Z',outgoing:true}]};
 if(action==='social_posts')data={posts:[{id:'demo-post',caption:'Contoh posting promo rumah',handle:'synthetic'}]};
 if(action==='social_comments')data={platform:'Instagram',account_id:'synthetic',post:{id:'demo-post',caption:'Contoh posting promo rumah'},comments:[{id:'demo-comment',username:'contoh_peminat',text:'Berapa uang muka untuk rumah tipe 36, Kak?',created_at:'2026-12-01T02:00:00Z'}]};
 return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
};
function values(){return []}
function toggleMobileMenu(force){const side=document.querySelector('.sidebar'),open=force===undefined?!side.classList.contains('open'):force;side.classList.toggle('open',open);document.getElementById('mobileOverlay').classList.toggle('show',open)}
function renderSettings(){
 document.getElementById('settingGrid').innerHTML=[['Metode Bayar',['KPR','Cash Keras','Cash Bertahap']],['Sumber Info',['Instagram','TikTok','Spanduk']],['Status',['Closing/Booking','Tertarik tapi masih membandingkan']],['Yang Menerima',['Sales Contoh']],['Pekerjaan',['Karyawan','Wirausaha','PNS/TNI']]].map(([label,items])=>'<div class="setting-box"><h3>'+label+'</h3>'+items.map(x=>'<span class="pill">'+x+'</span>').join('')+'</div>').join('');
}
document.addEventListener('DOMContentLoaded',()=>{
 const banner=document.createElement('p');banner.className='hint';banner.textContent='Uji layout • data sintetis • tidak terhubung ke database';banner.style.cssText='font-size:10px;color:var(--muted);margin:0 0 10px';document.querySelector('.content').prepend(banner);
 document.getElementById('userInfo').textContent='Contoh Admin • Administrator';renderSettings();
 const settings=document.getElementById('page-settings');settings.insertAdjacentHTML('afterbegin','<section class="panel" id="managedUsersPanel"><div class="panel-head"><h2>Pengguna Aplikasi</h2><button class="btn primary">+ Pengguna</button></div><div class="user-table-wrap"><table class="user-table"><thead><tr><th>Pengguna</th><th>Role</th><th>Status</th><th>Aksi</th></tr></thead><tbody><tr><td>Contoh Admin</td><td>Administrator</td><td>Aktif</td><td><div class="user-actions"><button>Edit</button><button>Reset Password</button><button>Nonaktifkan</button></div></td></tr></tbody></table></div></section>');
 const colors=document.getElementById('appearance-settings');if(colors)document.getElementById('managedUsersPanel').after(colors);
});
