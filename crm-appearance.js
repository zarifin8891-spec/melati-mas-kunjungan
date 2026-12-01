(() => {
 'use strict';
 const KEY='mmr.appearance.v1';
 const palettes=[
  {id:'navy',name:'Navy KAVIO',primary:'#1F4E79',dark:'#163D60',accent:'#4388C9',soft:'#EDF5FC',bg:'#F4F7FB',line:'#D6E3EF',hover:'#285E8B'},
  {id:'teal',name:'Hijau Teal',primary:'#16645C',dark:'#104C46',accent:'#32877D',soft:'#ECF7F4',bg:'#F3F8F6',line:'#CFE4DE',hover:'#26766C'},
  {id:'purple',name:'Ungu',primary:'#604080',dark:'#452D60',accent:'#8A65AF',soft:'#F3EFF9',bg:'#F7F5FA',line:'#E1D7EB',hover:'#755396'},
  {id:'maroon',name:'Maroon',primary:'#85394F',dark:'#622A3B',accent:'#AF637A',soft:'#FBEFF2',bg:'#FAF5F6',line:'#ECD5DC',hover:'#994B62'},
  {id:'slate',name:'Abu Slate',primary:'#40566D',dark:'#2C3E50',accent:'#65829D',soft:'#EEF3F7',bg:'#F5F7F9',line:'#D7E1E9',hover:'#526E87'}
 ];
 const valid=id=>palettes.some(p=>p.id===id);
 let saved='navy',active='navy',panel,form,message,saveButton,backButton;
 try{const stored=localStorage.getItem(KEY);if(valid(stored))saved=stored;}catch{}
 function apply(id){active=valid(id)?id:'navy';document.documentElement.dataset.mmrColor=active;}
 apply(saved);
 function refresh(note){
  if(!panel)return;
  panel.querySelectorAll('input[name="mmr-color"]').forEach(input=>input.checked=input.value===active);
  const dirty=active!==saved;
  saveButton.disabled=!dirty;backButton.disabled=!dirty;
  message.textContent=note||(dirty?'Sedang dicoba. Klik Simpan Warna untuk menyimpan pilihan.':'Warna tersimpan di browser ini. Pilihan berlaku untuk seluruh modul pada perangkat ini.');
  const color=palettes.find(p=>p.id===active);
  panel.querySelector('[data-color-name]').textContent=color.name+' • '+color.primary;
 }
 function init(){
  const settings=document.getElementById('page-settings');if(!settings)return;
  panel=document.createElement('section');panel.id='appearance-settings';panel.className='panel';
  panel.innerHTML='<div class="panel-head"><div><h2>Warna Tampilan</h2><small class="hint">KAVIO Bright • Klik warna untuk mencoba langsung</small></div></div><form id="appearance-form"><fieldset class="appearance-options"><legend>Pilih warna aplikasi</legend></fieldset><div class="appearance-preview" aria-label="Contoh tampilan"><div class="appearance-mini-nav"><b>Melati Mas</b><span>Dashboard</span><span class="active">Leads</span><span>Kunjungan</span><span>Booking</span></div><div class="appearance-mini-content"><small>CONTOH TAMPILAN</small><strong data-color-name></strong><div class="appearance-demo-kpis"><div><small>Leads</small><b>24</b></div><div><small>Booking</small><b>8</b></div></div><div class="appearance-demo-row"><span>Calon konsumen</span><span class="appearance-demo-pill">Follow-up</span></div><span class="appearance-demo-button">Lanjutkan Proses</span></div></div><p id="appearance-message" class="hint" role="status" aria-live="polite"></p><div class="actions appearance-actions"><button class="btn primary" type="submit">Simpan Warna</button><button class="btn secondary" type="button" data-color-cancel>Batal Preview</button><button class="btn secondary" type="button" data-color-default>Default Navy</button></div></form>';
  form=panel.querySelector('form');
  const options=form.querySelector('fieldset');
  for(const p of palettes){
   const label=document.createElement('label');label.className='appearance-option';
   const radio=document.createElement('input');radio.type='radio';radio.name='mmr-color';radio.value=p.id;
   const swatch=document.createElement('span');swatch.className='appearance-swatch';swatch.setAttribute('aria-hidden','true');
   for(const color of [p.dark,p.primary,p.soft]){const part=document.createElement('i');part.style.backgroundColor=color;swatch.appendChild(part);}
   const name=document.createElement('strong');name.textContent=p.name;
   const code=document.createElement('small');code.textContent=p.primary;
   label.append(radio,swatch,name,code);options.appendChild(label);
   radio.addEventListener('change',()=>{apply(p.id);refresh();});
  }
  saveButton=form.querySelector('[type="submit"]');backButton=form.querySelector('[data-color-cancel]');message=form.querySelector('[role="status"]');
  backButton.onclick=()=>{apply(saved);refresh('Preview dibatalkan. Warna sebelumnya dikembalikan.');};
  form.querySelector('[data-color-default]').onclick=()=>{apply('navy');refresh();};
  form.onsubmit=event=>{
   event.preventDefault();
   try{localStorage.setItem(KEY,active);saved=active;refresh('Warna berhasil disimpan di browser ini.');}
   catch{refresh('Browser tidak mengizinkan penyimpanan. Warna hanya berlaku sementara pada halaman ini.');}
  };
  settings.prepend(panel);refresh();
  document.addEventListener('mmr:navigate',event=>{if(event.detail!=='settings'&&active!==saved){apply(saved);refresh();}});
  window.addEventListener('storage',event=>{if(event.key===KEY){saved=valid(event.newValue)?event.newValue:'navy';apply(saved);refresh();}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();