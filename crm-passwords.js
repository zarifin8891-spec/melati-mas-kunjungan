/* Shared reveal control, including password fields created after page load. */
(() => {
 'use strict';
 const controls=new WeakMap();let serial=0;
 const eye='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></svg>';
 const eyeOff='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m3 3 18 18M6 6C3.5 8 2 12 2 12s3.5 6 10 6c2 0 3.7-.5 5.2-1.2M10 6.2A11 11 0 0 1 12 6c6.5 0 10 6 10 6s-.8 1.5-2.4 3.1M10.2 10.2a2.5 2.5 0 0 0 3.6 3.6"/></svg>';
 function paint(input,button){
  const visible=input.type==='text',label=visible?'Sembunyikan password':'Tampilkan password';
  button.setAttribute('aria-label',label);button.setAttribute('title',label);button.setAttribute('aria-pressed',String(visible));button.innerHTML=visible?eyeOff:eye;
 }
 function mask(input){const button=controls.get(input);if(!button)return;if(input.type!=='password')input.type='password';paint(input,button);}
 function enhance(){
  document.querySelectorAll('input[type="password"]').forEach(input=>{
   if(controls.has(input))return;
   if(!input.id)input.id='mmr-password-'+(++serial);
   const focused=document.activeElement===input;
   const wrap=document.createElement('div');wrap.className='mmr-password-wrap';
   input.parentElement.replaceChild(wrap,input);wrap.appendChild(input);
   const button=document.createElement('button');button.type='button';button.className='mmr-password-toggle';
   button.setAttribute('aria-controls',input.id);if(input.id==='authPassword')button.id='togglePassword';
   controls.set(input,button);paint(input,button);wrap.appendChild(button);if(focused)input.focus();
   button.onclick=()=>{input.type=input.type==='password'?'text':'password';paint(input,button);};
  });
 }
 window.mmrPasswords={enhance,mask};
 function init(){
  enhance();
  new MutationObserver(()=>{
   enhance();
   document.querySelectorAll('.mmr-password-wrap input[type="text"]').forEach(input=>{if(!input.getClientRects().length)mask(input);});
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden']});
  document.addEventListener('close',event=>{event.target.querySelectorAll?.('.mmr-password-wrap input').forEach(mask);},true);
  document.addEventListener('reset',event=>{event.target.querySelectorAll?.('.mmr-password-wrap input').forEach(mask);},true);
  if(typeof sb!=='undefined')sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')document.querySelectorAll('.mmr-password-wrap input').forEach(mask);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
