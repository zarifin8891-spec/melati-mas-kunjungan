/* Mobile presentation only. Navigation reuses the existing authorized routes. */
(() => {
 'use strict';
 const icons={
  'crm-dashboard':'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  leads:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m3-17a3 3 0 0 1 0 6m0 5a5 5 0 0 1 3 5"/>',
  'crm-visits':'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  'crm-bookings':'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 2v6m8-6v6M4 11h16m-12 5 3 3 5-5"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>'
 };
 const svg=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';
 function init(){
  const shell=document.getElementById('appShell'),sidebar=document.querySelector('.sidebar');
  if(!shell||!sidebar)return;
  const media=matchMedia('(max-width:760px)');
  const bottom=document.createElement('nav');bottom.className='mobile-nav';bottom.setAttribute('aria-label','Navigasi utama HP');
  const routes=[['crm-dashboard','Beranda'],['leads','Leads'],['crm-visits','Kunjungan'],['crm-bookings','Booking']];
  for(const [page,label] of routes){
   const b=document.createElement('button');b.type='button';b.dataset.mobilePage=page;b.innerHTML=svg(page)+'<span>'+label+'</span>';
   b.onclick=()=>{window.go(page);window.scrollTo({top:0,behavior:'instant'});};bottom.appendChild(b);
  }
  const more=document.createElement('button');more.type='button';more.innerHTML=svg('menu')+'<span>Lainnya</span>';more.setAttribute('aria-controls','crm-sidebar');more.setAttribute('aria-expanded','false');more.onclick=()=>window.toggleMobileMenu();bottom.appendChild(more);shell.appendChild(bottom);
  const identity=document.createElement('div');identity.className='mobile-identity';sidebar.appendChild(identity);
  function sync(){
   const active=document.querySelector('.page.active')?.id.replace(/^page-/,'');
   for(const b of bottom.querySelectorAll('[data-mobile-page]')){
    const selected=b.dataset.mobilePage===active;b.classList.toggle('active',selected);
    if(selected)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    const original=document.querySelector('.nav [data-page="'+b.dataset.mobilePage+'"]');
    b.hidden=!original||original.hidden||original.style.display==='none';
   }
   more.classList.toggle('active',!routes.some(([page])=>page===active));
   const open=sidebar.classList.contains('open');bottom.inert=open;more.setAttribute('aria-expanded',String(open));
   identity.textContent=document.getElementById('userInfo')?.textContent||'';
  }
  new MutationObserver(sync).observe(sidebar,{attributes:true,subtree:true,attributeFilter:['class','style','hidden']});
  const toggleMenu=window.toggleMobileMenu;
  window.toggleMobileMenu=function(force){
   const wasOpen=sidebar.classList.contains('open');toggleMenu(force);sync();
   // The old top menu is hidden on HP; return keyboard focus to its new trigger.
   if(media.matches&&wasOpen&&!sidebar.classList.contains('open'))more.focus();
  };
  const userInfo=document.getElementById('userInfo');if(userInfo)new MutationObserver(sync).observe(userInfo,{childList:true,subtree:true});
  document.addEventListener('mmr:navigate',sync);sync();

  const filterRefresh=[];
  // Collapse secondary filters without moving controls or replacing their listeners.
  for(const [i,filters] of Array.from(document.querySelectorAll('.content .filters')).entries()){
   if(!filters.closest('.page.crm')||filters.closest('#social-comments'))continue;
   filters.classList.add('mobile-filters');filters.id||='mobile-filters-'+i;
   const search=filters.querySelector('input[type="text"],input:not([type])');search?.closest('.field')?.classList.add('mobile-search');
   const toggle=document.createElement('button');toggle.type='button';toggle.className='btn secondary mobile-filter-toggle';toggle.setAttribute('aria-controls',filters.id);toggle.setAttribute('aria-expanded','false');
   function refresh(){
    const count=Array.from(filters.querySelectorAll('.field:not(.mobile-search) input,.field:not(.mobile-search) select')).filter(el=>el.value&&!el.closest('.field').hidden&&(el.id!=='crm-deleted'||el.value==='deleted')).length;
    let label=(filters.classList.contains('filters-expanded')?'Tutup filter':'Filter')+(count?' · '+count:'');
    if(filters.closest('#page-crm-dashboard')){
     const short=value=>value?new Date(value+'T12:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short'}):'—';
     label=filters.classList.contains('filters-expanded')?'Tutup periode':'Periode · '+short(document.getElementById('analytics-from').value)+' – '+short(document.getElementById('analytics-to').value);
    }
    if(toggle.textContent!==label)toggle.textContent=label;
   }
   toggle.onclick=()=>{const open=filters.classList.toggle('filters-expanded');toggle.setAttribute('aria-expanded',String(open));refresh();};
   filters.appendChild(toggle);filters.addEventListener('change',refresh);filterRefresh.push(refresh);refresh();
  }

  const social=document.getElementById('page-social');
  if(social){
   const sections=[['instagram-inbox','Pesan'],['social-comments','Komentar'],[null,'Statistik']].map(([id,label])=>({panel:id?document.getElementById(id):social.querySelector('.panel:has(#social-body)'),label})).filter(x=>x.panel);
   const tabs=document.createElement('div');tabs.className='mobile-social-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Media sosial');
   function select(panel,focus=false){
    for(const item of sections){const selected=item.panel===panel;item.panel.classList.toggle('mobile-section-active',selected);item.button.setAttribute('aria-selected',String(selected));item.button.tabIndex=selected?0:-1;}
    if(focus)sections.find(x=>x.panel===panel)?.button.focus();
   }
   for(const [i,item] of sections.entries()){
    item.panel.classList.add('mobile-social-section');item.panel.id||='mobile-social-stats';
    const b=document.createElement('button');b.type='button';b.id='mobile-social-tab-'+i;b.textContent=item.label;b.setAttribute('role','tab');b.setAttribute('aria-controls',item.panel.id);item.button=b;b.onclick=()=>select(item.panel);
    b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?sections.length-1:(i+(e.key==='ArrowRight'?1:-1)+sections.length)%sections.length;select(sections[n].panel,true);};tabs.appendChild(b);
   }
   social.prepend(tabs);
   function updateSocial(){
    for(const item of sections)item.button.hidden=item.panel.hidden;
    const selected=sections.find(x=>x.panel.classList.contains('mobile-section-active')&&!x.panel.hidden)||sections.find(x=>!x.panel.hidden);
    if(selected)select(selected.panel);
   }
   for(const {panel} of sections)new MutationObserver(updateSocial).observe(panel,{attributes:true,attributeFilter:['hidden']});
   updateSocial();
  }
  function decorate(){
   filterRefresh.forEach(refresh=>refresh());
   // A compact table keeps consumer + stage + action within reach. Full columns
   // remain available on HP; desktop always uses the original table order.
   for(const table of document.querySelectorAll('#page-leads table')){
    for(const row of table.rows){
     if(!media.matches||row.cells.length!==13||row.dataset.mobileColumns)continue;
     const cells=Array.from(row.cells);cells.forEach((cell,i)=>cell.dataset.originalColumn=i);
     for(const i of [2,8,12,0,1,3,4,5,6,7,9,10,11])row.append(cells[i]);row.dataset.mobileColumns='true';
    }
    if(!table.dataset.mobileToggle){
     table.dataset.mobileToggle='true';const b=document.createElement('button');b.type='button';b.className='mobile-columns-toggle';b.textContent='Tampilkan semua kolom';b.setAttribute('aria-expanded','false');
     b.onclick=()=>{const open=table.classList.toggle('mobile-all-columns');b.setAttribute('aria-expanded',String(open));b.textContent=open?'Ringkas kolom':'Tampilkan semua kolom';};table.closest('.table-wrap').before(b);
    }
    // Restore desktop order immediately when the viewport grows.
    if(!media.matches)for(const row of table.rows){if(!row.dataset.mobileColumns)continue;Array.from(row.cells).sort((a,b)=>Number(a.dataset.originalColumn)-Number(b.dataset.originalColumn)).forEach(cell=>row.append(cell));delete row.dataset.mobileColumns;}
   }
   const kpis=document.querySelector('.analytics-kpis');
   if(kpis&&!kpis.querySelector('.mobile-kpi-toggle')){
    const b=document.createElement('button');b.type='button';b.className='mobile-kpi-toggle';b.textContent='Lihat 6 indikator lainnya';b.setAttribute('aria-expanded','false');
    b.onclick=()=>{const open=kpis.classList.toggle('kpis-expanded');b.setAttribute('aria-expanded',String(open));b.textContent=open?'Ringkas indikator':'Lihat 6 indikator lainnya';};kpis.appendChild(b);
   }
   for(const wrap of document.querySelectorAll('.content .table-wrap,.content .user-table-wrap')){
    if(wrap.dataset.mobileTable)continue;wrap.dataset.mobileTable='true';wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Tabel data, geser ke samping untuk kolom lainnya');
    const hint=document.createElement('div');hint.className='mobile-table-hint';hint.textContent='Geser tabel untuk kolom lainnya →';wrap.before(hint);
   }
  }
  for(const dialog of document.querySelectorAll('dialog.crm-dialog')){
   const closeButton=()=>{
    if(dialog.querySelector('.mobile-dialog-close')||dialog.querySelector('[data-journey-close]'))return;
    const original=dialog.querySelector('[data-close],[data-social-close]');if(!original)return;
    const b=document.createElement('button');b.type='button';b.className='mobile-dialog-close';b.textContent='×';b.setAttribute('aria-label','Tutup form');b.onclick=()=>original.click();dialog.prepend(b);
   };
   new MutationObserver(closeButton).observe(dialog,{childList:true});
  }
  let queued=false;
  const content=document.querySelector('.content');
  if(content)new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;decorate();});}).observe(content,{childList:true,subtree:true});
  media.addEventListener('change',()=>{sync();decorate();});decorate();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
