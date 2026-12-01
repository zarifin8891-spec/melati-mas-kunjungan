(() => {
 'use strict';
 const $=id=>document.getElementById(id),E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const platforms=['Instagram','TikTok','Threads','Facebook','YouTube'];
 const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const firstMonth=()=>today().slice(0,7)+'-01';
 const num=v=>v===null||v===undefined?'—':Number(v).toLocaleString('id-ID',{maximumFractionDigits:2});
 const pct=(a,b)=>b?num(a/b*100)+'%':'—';
 const date=v=>v?new Date(v+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}):'—';
 const monday=v=>{const d=new Date(v+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10);};
 const table=(heads,rows)=>`<div class="table-wrap"><table><thead><tr>${heads.map(h=>'<th>'+E(h)+'</th>').join('')}</tr></thead><tbody>${rows.length?rows.join(''):'<tr><td colspan="'+heads.length+'" class="empty">Belum ada data dalam periode ini.</td></tr>'}</tbody></table></div>`;
 const tds=values=>'<tr>'+values.map((v,i)=>'<td'+(i?' class="money"':'')+'>'+v+'</td>').join('')+'</tr>';
 const panel=(title,content,sub='')=>`<div class="panel"><div class="panel-head"><h2>${E(title)}</h2></div>${content}</div>`;
 function areaTrend(weeks){
  if(!weeks.length)return '<p class="empty">Belum ada data tren.</p>';
  const values=weeks.map(w=>({...w,leads:Math.max(0,Number(w.leads)||0),visits:Math.max(0,Number(w.visits)||0)})).sort((a,b)=>String(a.minggu).localeCompare(String(b.minggu)));
  const W=900,H=260,L=52,R=18,T=18,B=40,base=H-B;
  const peak=Math.max(1,...values.flatMap(w=>[w.leads,w.visits]));
  const unit=Math.max(1,10**Math.floor(Math.log10(peak/4))),step=[1,2,5,10].map(n=>n*unit).find(n=>n>=peak/4)||unit*10;
  const top=Math.ceil(peak/step)*step;
  const x=i=>values.length===1?(W+L-R)/2:L+i*(W-L-R)/(values.length-1);
  const y=n=>base-n/top*(base-T);
  const coords=key=>values.map((w,i)=>x(i).toFixed(2)+','+y(w[key]).toFixed(2));
  const lead=coords('leads'),visit=coords('visits');
  const series=(key,points,label,layer)=>{
   if(layer==='fill')return '<polygon class="area-fill '+key+'" points="'+x(0)+','+base+' '+points.join(' ')+' '+x(values.length-1)+','+base+'"/>';
   return '<polyline class="area-line '+key+'" points="'+points.join(' ')+'"/>'+values.map((w,i)=>'<circle class="area-point '+key+'" cx="'+x(i)+'" cy="'+y(w[key])+'" r="'+(key==='leads'?5:2.7)+'"><title>'+E(date(w.minggu)+' · '+label+': '+num(w[key]))+'</title></circle>').join('');
  };
  const ticks=Array.from({length:Math.round(top/step)+1},(_,i)=>i*step);
  return '<div class="area-scroll"><svg class="trend-area" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Tren area leads dan kunjungan per minggu, dua seri terpisah dengan sumbu mulai nol"><title>Leads dan kunjungan selama 12 minggu</title>'+ticks.map(n=>'<line class="area-grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+y(n)+'" y2="'+y(n)+'"/><text class="area-label" x="'+(L-10)+'" y="'+(y(n)+4)+'" text-anchor="end">'+num(n)+'</text>').join('')+series('leads',lead,'Leads','fill')+series('visits',visit,'Kunjungan','fill')+series('leads',lead,'Leads','line')+series('visits',visit,'Kunjungan','line')+values.map((w,i)=>'<text class="area-label" x="'+x(i)+'" y="'+(H-14)+'" text-anchor="middle">'+E(new Date(w.minggu+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short'}))+'</text>').join('')+'</svg></div><p class="chart-key"><span><i class="lead-key"></i>Leads — garis penuh</span><span><i class="visit-key"></i>Kunjungan — garis putus</span></p><details class="trend-values"><summary>Data grafik</summary>'+table(['Minggu','Leads','Kunjungan'],values.map(w=>tds([E(date(w.minggu)),num(w.leads),num(w.visits)])))+'</details>';
 }

 let dashSeq=0,socialSeq=0,rows=[],page=0,saving=false,homeUser=null;
 function fail(id,e){const b=$(id);if(b){b.textContent=e?.message||String(e);b.hidden=false;}}
 async function dashboard(){
  const token=++dashSeq;$('analytics-error').hidden=true;$('analytics-content').setAttribute('aria-busy','true');
  try{
   const from=$('analytics-from').value,to=$('analytics-to').value;if(!from||!to||from>to)throw Error('Isi periode awal dan akhir yang valid.');
   const extension=new Date(from+'T12:00:00Z');extension.setUTCDate(extension.getUTCDate()+56);
   const extraFrom=extension.toISOString().slice(0,10),extraTo=to<extraFrom?extraFrom:to;
   // Reuse the authorized eight-week reader; use only four weeks from the extension.
   const [r,tail]=await Promise.all([
    sb.rpc('mmr_v2_dashboard',{p_from:from,p_to:to}),
    sb.rpc('mmr_v2_dashboard',{p_from:extraFrom,p_to:extraTo})
   ]);
   if(token!==dashSeq)return;if(r.error)throw r.error;if(tail.error)throw tail.error;
   const d={...r.data,weeks:[...r.data.weeks.slice(0,8),...tail.data.weeks.slice(0,4)]},k=d.kpi;
   const cards=[['Total Leads',num(k.leads)],['Kunjungan Lokasi',num(k.visits)],['Booking (+ Akad)',num(k.booking)],['Akad',num(k.akad)],['Lead → Survei',pct(k.surveyed,k.leads)],['Survei → Booking',pct(k.booking,k.surveyed)],['Lead → Akad',pct(k.akad,k.leads)],['Biaya Iklan',num(k.biaya)],['Biaya per Lead',num(k.cpl)],['Follow-up: terlambat / belum dijadwalkan',num(k.overdue)+' / '+num(k.pending_schedule)]];
   const funnel=[['Lead masuk',k.leads,k.leads],['Sudah survei',k.surveyed,k.leads],['Booking (+ Akad)',k.booking,k.surveyed],['Akad',k.akad,k.booking]];
   const trend=areaTrend(d.weeks);
   $('analytics-content').innerHTML=`<div class="analytics-kpis">${cards.map(([label,value])=>'<div class="card"><span>'+E(label)+'</span><b>'+value+'</b></div>').join('')}</div><div class="analytics-charts">${panel('Sumber Lead','<div id="analytics-source"></div>')}${panel('Metode Bayar','<div id="analytics-pay"></div>','Booking aktif dan booking riwayat dari kelompok leads periode')}${panel('Status Leads','<div id="analytics-status"></div>','Kategori tidak saling tumpang tindih')}</div><div class="analytics-summary-grid">${panel('Funnel Penjualan',table(['Tahap','Jumlah','% Lead','% Tahap Lalu'],funnel.map(([name,count,previous],i)=>tds([E(name),num(count),pct(count,k.leads),i?pct(count,previous):'—'])))+'<p class="hint">Batal: '+num(k.batal)+' • Lead baru belum ditindaklanjuti: '+num(k.baru)+'</p>')}${panel('Leads per Sumber',table(['Sumber','Leads','Survei','Booking','Akad','Konversi'],d.sources.map(s=>tds([E(s.sumber),num(s.leads),num(s.survei),num(s.booking),num(s.akad),pct(s.booking,s.leads)]))))}${panel('Kinerja Sales',table(['Sales','Leads','Kunjungan','Booking','Akad','FU Terlambat'],d.sales.map(s=>tds([E(s.sales),num(s.leads),num(s.visits),num(s.booking),num(s.akad),num(s.overdue)]))),'Leads/closing berdasarkan sales penanggung jawab; kunjungan berdasarkan sales pendamping. Keterlambatan mencakup semua periode.') }</div><div class="analytics-two">${panel('Keberatan Utama',table(['Keberatan','Jumlah'],d.objections.map(s=>tds([E(s.label),num(s.n)]))))}${panel('Minat Kunjungan',table(['Minat','Jumlah'],d.interests.map(s=>tds([E(s.label),num(s.n)]))))}</div>${panel('Tren 12 Minggu',trend,'Dua belas minggu sejak tanggal mulai periode. Bagian ini dapat melewati tanggal akhir periode.')}${panel('Performa Media Sosial',table(['Platform','Posting','Reach / View','Engagement','Klik','DM','Leads Organik','Biaya Iklan','CPL Organik','Engagement Rate'],d.social.map(s=>tds([E(s.platform),num(s.posting),num(s.reach),num(s.engagement),num(s.klik),num(s.dm),num(s.leads),num(s.biaya),num(s.cpl),s.engagement_rate===null?'—':num(s.engagement_rate*100)+'%']))),'Leads organik hanya menghitung sumber dengan nama platform yang sama. Iklan Meta dan Iklan TikTok tetap menjadi sumber terpisah. Ringkasan memilih catatan menurut tanggal awal minggu.')}`;
   $('analytics-content').insertAdjacentHTML('beforeend','<details class="metric-definitions"><summary>Definisi angka</summary><p>Funnel memakai leads yang masuk dalam periode, dengan pencapaian hingga saat ini. Kunjungan memakai tanggal kunjungan; follow-up terlambat mencakup semua periode. Biaya iklan memakai Senin awal minggu; CPL ringkasan = biaya iklan ÷ seluruh leads periode.</p><p>Metode bayar berasal dari booking aktif dan booking riwayat kelompok leads periode. Status tidak saling tumpang tindih. Kinerja sales memakai penanggung jawab lead; kunjungan memakai sales pendamping.</p><p>Tren menampilkan 12 minggu sejak awal periode dan dapat melewati tanggal akhir. Leads organik memakai sumber dengan nama platform yang sama; Iklan Meta/TikTok terpisah. CPL organik = biaya ÷ leads organik; engagement rate = engagement ÷ reach. Tanpa pembagi, nilai ditampilkan —.</p></details>');
   const sourceMax=Math.max(1,...d.sources.map(s=>Number(s.leads)));
   $('analytics-source').innerHTML=d.sources.length?d.sources.slice(0,6).map(s=>'<div class="source-row"><span>'+E(s.sumber)+'</span><div><i style="width:'+Math.max(1,s.leads/sourceMax*100)+'%"></i></div><b>'+num(s.leads)+'</b></div>').join(''):'<p class="empty">Belum ada leads</p>';
   $('analytics-source').insertAdjacentHTML('beforeend','<div class="chart-total"><span>Total Leads</span><b>'+num(k.leads)+'</b></div>');
   if(typeof window.mmrPie3D==='function'){window.mmrPie3D('analytics-pay',d.payments,'pembayaran');window.mmrPie3D('analytics-status',d.statuses,'status');}
   else{$('analytics-pay').textContent='Grafik belum termuat. Muat ulang halaman.';$('analytics-status').textContent='Grafik belum termuat.';}
  }catch(e){if(token===dashSeq){fail('analytics-error',e);$('analytics-content').innerHTML='';}}finally{if(token===dashSeq)$('analytics-content').setAttribute('aria-busy','false');}
 }
 async function social(){
  const token=++socialSeq;$('social-error').hidden=true;$('social-body').innerHTML='<tr><td colspan="12" class="empty">Memuat data...</td></tr>';
  try{
   const from=$('social-from').value,to=$('social-to').value;if(from&&to&&from>to)throw Error('Periode awal melewati periode akhir.');
   let q=sb.from('mmr_v2_social_metrics').select('*',{count:'exact'}).order('minggu',{ascending:false}).order('platform').range(page*50,page*50+49);
   if(from)q=q.gte('minggu',from);if(to)q=q.lte('minggu',to);if($('social-platform').value)q=q.eq('platform',$('social-platform').value);
   const r=await q;if(token!==socialSeq)return;if(r.error)throw r.error;rows=r.data;
   if(!rows.length&&page>0){page--;return social();}
   $('social-body').innerHTML=rows.length?rows.map(s=>'<tr><td class="nowrap">'+date(s.minggu)+'</td><td>'+E(s.platform)+'</td>'+[s.posting,s.reach,s.engagement,s.klik,s.dm,s.organic_leads,s.biaya,Number(s.organic_leads)?Number(s.biaya)/Number(s.organic_leads):null].map(v=>'<td class="money">'+num(v)+'</td>').join('')+'<td class="money">'+(Number(s.reach)?pct(s.engagement,s.reach):'—')+'</td><td><button class="iconbtn" data-social-edit="'+s.id+'">Edit</button></td></tr>').join(''):'<tr><td colspan="12" class="empty">Belum ada catatan. Tambahkan satu baris per platform per minggu.</td></tr>';
   $('social-count').textContent=num(r.count)+' catatan • halaman '+(page+1)+' / '+Math.max(1,Math.ceil((r.count||0)/50));$('social-prev').disabled=page===0;$('social-next').disabled=(page+1)*50>=(r.count||0);
  }catch(e){if(token===socialSeq){fail('social-error',e);$('social-body').innerHTML='<tr><td colspan="12" class="empty">Data belum dapat dimuat.</td></tr>';}}
 }
 function edit(id){
  const r=rows.find(x=>x.id===id)||{},d=$('social-dialog');
  const input=(label,name,type,value,step='1')=>`<div class="field"><label for="s-${name}">${label}</label><input id="s-${name}" name="${name}" type="${type}" value="${E(value)}" ${type==='number'?'min="0" step="'+step+'"':''} required></div>`;
  d.innerHTML=`<h2>${r.id?'Edit':'Tambah'} Performa Mingguan</h2><form id="social-form"><div class="form-grid">${input('Senin awal minggu','minggu','date',r.minggu||monday(today()))}<div class="field"><label for="s-platform">Platform</label><select id="s-platform" name="platform">${platforms.map(p=>'<option '+(p===r.platform?'selected':'')+'>'+p+'</option>').join('')}</select></div>${[['Posting','posting'],['Reach / View','reach'],['Engagement','engagement'],['Klik Link / WA','klik'],['DM Masuk','dm']].map(([label,name])=>input(label,name,'number',r[name]||0)).join('')}${input('Biaya Iklan','biaya','number',r.biaya||0,'0.01')}</div><p id="social-form-error" class="error" role="alert" hidden></p><div class="modal-actions"><button type="button" class="btn secondary" data-social-close>Tutup</button><button type="submit" class="btn primary">Simpan</button></div></form>`;d.showModal();
  const f=$('social-form'),newId=r.id||crypto.randomUUID();f.elements.minggu.onchange=()=>{if(f.elements.minggu.value)f.elements.minggu.value=monday(f.elements.minggu.value);};f.querySelector('input').focus();
  f.onsubmit=async e=>{e.preventDefault();if(saving)return;saving=true;$('social-form-error').hidden=true;f.querySelector('[type=submit]').disabled=true;
   try{
    const auth=await sb.auth.getUser();if(auth.error||!auth.data.user)throw Error('Sesi berakhir. Masuk kembali.');
    const p=Object.fromEntries(new FormData(f));p.minggu=monday(p.minggu);
    for(const k of ['posting','reach','engagement','klik','dm']){p[k]=Number(p[k]);if(!Number.isSafeInteger(p[k])||p[k]<0||(k==='posting'&&p[k]>2147483647))throw Error('Jumlah harus berupa bilangan bulat positif atau nol.');}
    p.biaya=Number(p.biaya);if(!Number.isFinite(p.biaya)||p.biaya<0)throw Error('Periksa nominal biaya iklan.');
    const q=r.id?sb.from('mmr_v2_social').update(p).eq('id',r.id).eq('updated_at',r.updated_at):sb.from('mmr_v2_social').insert({...p,id:newId,created_by:auth.data.user.id});
    const result=await q.select('id');if(result.error){if(result.error.code==='23505')throw Error('Catatan platform dan minggu ini sudah ada. Muat ulang lalu gunakan Edit.');throw result.error;}if(!result.data.length)throw Error('Catatan sudah berubah atau akses ditolak. Muat ulang sebelum mengedit.');
    d.close();await social();document.dispatchEvent(new CustomEvent('mmr:metrics-changed'));
   }catch(err){fail('social-form-error',err);}finally{saving=false;if(f.isConnected)f.querySelector('[type=submit]').disabled=false;}
  };
 }
 function init(){
  const nav=document.querySelector('.nav'),old=nav.querySelector('[data-page="dashboard"]');if(old)old.textContent='Dashboard Lama';
  nav.insertAdjacentHTML('afterbegin','<button data-page="crm-dashboard">Dashboard V2.0</button>');nav.insertAdjacentHTML('beforeend','<button data-page="social">Media Sosial</button>');
  document.querySelector('.content').insertAdjacentHTML('beforeend',`<section class="page crm analytics" id="page-crm-dashboard"><div class="panel"><div class="filters"><div class="field"><label for="analytics-from">DARI</label><input id="analytics-from" type="date" value="${firstMonth()}"></div><div class="field"><label for="analytics-to">SAMPAI</label><input id="analytics-to" type="date" value="${today()}"></div><button id="analytics-apply" class="btn primary">Terapkan</button><button id="analytics-all" class="btn secondary">Semua Data</button><button id="analytics-month" class="btn secondary">Bulan Ini</button></div></div><p id="analytics-error" class="error" role="alert" hidden></p><div id="analytics-content" aria-live="polite"></div></section><section class="page crm" id="page-social"><div class="panel"><h2 class="section-caption">Statistik Mingguan</h2><div class="filters list-filters"><div class="field"><label for="social-from">DARI (AWAL MINGGU)</label><input id="social-from" type="date"></div><div class="field"><label for="social-to">SAMPAI (AWAL MINGGU)</label><input id="social-to" type="date"></div><div class="field"><label for="social-platform">PLATFORM</label><select id="social-platform"><option value="">Semua platform</option>${platforms.map(p=>'<option>'+p+'</option>').join('')}</select></div><button id="social-reload" class="btn secondary">Muat Ulang</button><button id="social-add" class="btn primary toolbar-create">+ Catatan Mingguan</button></div><div id="social-error" class="error" role="alert" hidden></div><div class="table-wrap"><table><thead><tr>${['Minggu Mulai','Platform','Posting','Reach / View','Engagement','Klik','DM','Leads Organik','Biaya Iklan','CPL Organik','Engagement Rate','Aksi'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody id="social-body"></tbody></table></div><div class="pager"><span id="social-count"></span><div class="actions"><button class="btn secondary" id="social-prev">Sebelumnya</button><button class="btn secondary" id="social-next">Berikutnya</button></div></div></div></section>`);
  document.body.insertAdjacentHTML('beforeend','<dialog class="crm-dialog" id="social-dialog" aria-label="Performa Media Sosial"></dialog>');$('social-dialog').onclick=e=>{if(e.target.closest('[data-social-close]')&&!saving)$('social-dialog').close();};$('social-dialog').addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  async function allPeriod(){const r=await sb.rpc('mmr_v2_period_bounds');if(r.error)throw r.error;$('analytics-from').value=r.data.from;$('analytics-to').value=r.data.to;}
  $('analytics-all').onclick=async()=>{try{await allPeriod();dashboard();}catch(e){fail('analytics-error',e);}};
  $('analytics-apply').onclick=dashboard;$('analytics-month').onclick=()=>{$('analytics-from').value=firstMonth();$('analytics-to').value=today();dashboard();};
  $('social-add').onclick=()=>edit(null);$('social-reload').onclick=social;$('social-prev').onclick=()=>{if(page>0){page--;social();}};$('social-next').onclick=()=>{page++;social();};['social-from','social-to','social-platform'].forEach(id=>$(id).onchange=()=>{page=0;social();});$('social-body').onclick=e=>{const b=e.target.closest('[data-social-edit]');if(b)edit(b.dataset.socialEdit);};
  document.addEventListener('mmr:navigate',e=>{if(e.detail==='crm-dashboard')dashboard();if(e.detail==='social'){page=0;social();}});
  const refresh=()=>{if($('page-crm-dashboard').classList.contains('active'))dashboard();};document.addEventListener('mmr:metrics-changed',refresh);document.addEventListener('mmr:lead-changed',refresh);
  async function home(user){if(user&&homeUser!==user.id){homeUser=user.id;try{await allPeriod();}catch(e){fail('analytics-error',e);}if(homeUser===user.id)window.go('crm-dashboard');}}
  sb.auth.getSession().then(({data})=>home(data?.session?.user));
  sb.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN')setTimeout(()=>home(session?.user),0);if(event==='SIGNED_OUT'){homeUser=null;dashSeq++;socialSeq++;rows=[];$('analytics-content').innerHTML='';$('social-body').innerHTML='';$('social-count').textContent='';$('social-dialog').close();}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
