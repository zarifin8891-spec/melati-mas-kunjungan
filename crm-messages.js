/* Shared asynchronous application messages. Browser permission/install sheets remain browser-owned. */
(() => {
 'use strict';
 const pending=[];let active=null,dialog,sessionVersion=0;
 const cancelled=item=>item.kind==='input'?null:item.kind==='ask'?false:undefined;
 function finish(value){
  if(!active)return;
  const item=active;active=null;
  dialog.querySelector('input').value='';window.mmrPasswords?.mask(dialog.querySelector('input'));
  if(dialog.open)dialog.close();
  if(item.focus?.isConnected&&item.focus.getClientRects().length)item.focus.focus();
  item.resolve(value);pump();
 }
 function mount(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.className='message-dialog';dialog.id='mmr-message-dialog';
  dialog.setAttribute('aria-labelledby','mmr-message-title');dialog.setAttribute('aria-describedby','mmr-message-body');
  dialog.innerHTML='<form novalidate><h2 id="mmr-message-title"></h2><p id="mmr-message-body"></p><div class="message-input" hidden><label for="mmr-message-input">Password baru</label><input id="mmr-message-input" type="password" autocomplete="new-password"><p class="message-validation" aria-live="polite"></p></div><div class="message-actions"><button type="button" class="btn secondary" data-cancel>Batal</button><button type="submit" class="btn primary" data-accept>Oke</button></div></form>';
  document.body.appendChild(dialog);
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(active)finish(cancelled(active));});
  dialog.addEventListener('close',()=>{if(active&&!dialog.open)finish(cancelled(active));});
  dialog.querySelector('[data-cancel]').onclick=()=>{if(active)finish(cancelled(active));};
  dialog.querySelector('form').onsubmit=event=>{
   event.preventDefault();if(!active)return;
   if(active.kind==='input'){
    const input=dialog.querySelector('input'),minimum=active.options.minLength||6;
    if(input.value.length<minimum){dialog.querySelector('.message-validation').textContent='Password minimal '+minimum+' karakter.';input.setAttribute('aria-invalid','true');input.focus();return;}
    finish(input.value);
   }else finish(active.kind==='ask'?true:undefined);
  };
 }
 function pump(){
  if(active||!pending.length||!document.body)return;
  mount();active=pending.shift();active.focus=document.activeElement;
  const {kind,text,options}=active,input=dialog.querySelector('input');
  dialog.dataset.kind=kind;dialog.dataset.tone=options.tone||'info';
  dialog.querySelector('h2').textContent=options.title||(kind==='ask'?'Konfirmasi':kind==='input'?'Atur password':options.tone==='error'?'Tidak dapat diproses':'Informasi');
  dialog.querySelector('#mmr-message-body').textContent=text;
  dialog.querySelector('.message-input').hidden=kind!=='input';input.value='';window.mmrPasswords?.mask(input);input.removeAttribute('aria-invalid');
  dialog.querySelector('.message-validation').textContent='';
  const cancel=dialog.querySelector('[data-cancel]'),accept=dialog.querySelector('[data-accept]');
  cancel.hidden=kind==='show';accept.textContent=options.acceptLabel||(kind==='ask'?'Ya, lanjutkan':kind==='input'?'Simpan':'Tutup');
  dialog.showModal();(kind==='input'?input:kind==='ask'?cancel:accept).focus();
 }
 function enqueue(kind,text,options={}){
  text=String(text?.message||text||'Terjadi kesalahan. Silakan coba lagi.');
  // Repeated error observers share a notification; confirmations never share approval.
  if(kind!=='show'&&[active,...pending].some(item=>item?.kind===kind&&item.text===text))return Promise.resolve(kind==='ask'?false:null);
  if(kind==='show'){
   const existing=[active,...pending].find(item=>item?.kind===kind&&item.text===text);
   if(existing)return existing.promise;
  }
  let resolve;const promise=new Promise(done=>{resolve=done;});pending.push({kind,text,options,resolve,promise});pump();return promise;
 }
 function reset(){
  sessionVersion++;const queued=pending.splice(0);queued.forEach(item=>item.resolve(cancelled(item)));
  if(active)finish(cancelled(active));
 }
 window.mmrMessage={error:text=>enqueue('show',text,{tone:'error'}),show:(text,options)=>enqueue('show',text,options),ask:(text,options)=>enqueue('ask',text,options),input:(text,options)=>enqueue('input',text,options),reset};
 function validationText(field){
  const name=field.labels?.[0]?.textContent.replace(/\s*\*\s*$/,'').trim()||field.getAttribute('aria-label')||'Kolom ini';
  const v=field.validity;
  if(v.valueMissing)return 'Lengkapi '+name+'.';
  if(v.typeMismatch)return 'Periksa format '+name.toLowerCase()+'.';
  if(v.tooShort)return name+' minimal '+field.minLength+' karakter.';
  if(v.rangeUnderflow)return name+' minimal '+field.min+'.';
  if(v.rangeOverflow)return name+' maksimal '+field.max+'.';
  return 'Periksa '+name.toLowerCase()+'. '+(v.customError?field.validationMessage:'Isi sesuai format yang diminta.');
 }
 let validating=false;
 document.addEventListener('invalid',event=>{
  if(event.target.closest('.message-dialog'))return;
  event.preventDefault();if(validating)return;validating=true;
  const field=event.target,version=sessionVersion;
  enqueue('show',validationText(field),{title:'Periksa isian',tone:'error'}).then(()=>{validating=false;if(version!==sessionVersion||!field.isConnected)return;for(const details of field.closest('form')?.querySelectorAll('details')||[])if(details.contains(field))details.open=true;field.focus();});
 },true);
 window.addEventListener('unhandledrejection',()=>enqueue('show','Operasi belum berhasil diselesaikan. Silakan coba lagi atau muat ulang halaman.',{tone:'error'}));
 function init(){
  pump();
  // Keep inline errors as a reference and also present them in the shared modal.
  const seen=new WeakMap();
  function inspect(){
   document.querySelectorAll('.error,[role="alert"]').forEach(node=>{
    if(node.closest('.message-dialog'))return;
    const text=node.textContent.trim(),visible=!node.hidden&&!!node.getClientRects().length;
    if(!visible||!text){seen.delete(node);return;}
    if(seen.get(node)===text)return;seen.set(node,text);enqueue('show',text,{tone:'error'});
   });
  }
  new MutationObserver(inspect).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','class','style']});inspect();
  if(typeof sb!=='undefined')sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')reset();});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
