(() => {
 'use strict';
 function init(){
  const sidebar=document.querySelector('.sidebar'),main=document.querySelector('.main'),menu=document.querySelector('.mobile-menu-btn');
  if(!sidebar||!main||!menu)return;
  const media=matchMedia('(max-width:760px)');
  sidebar.id='crm-sidebar';menu.setAttribute('aria-controls',sidebar.id);menu.setAttribute('aria-expanded','false');
  const close=document.createElement('button');close.type='button';close.className='btn secondary sidebar-close';close.textContent='Tutup menu';close.onclick=()=>window.toggleMobileMenu(false);sidebar.prepend(close);
  const original=window.toggleMobileMenu;
  window.toggleMobileMenu=function(force){
   const wasOpen=sidebar.classList.contains('open');
   original(media.matches?force:false);
   const open=media.matches&&sidebar.classList.contains('open');
   menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Tutup menu':'Buka menu');
   main.inert=open;sidebar.inert=media.matches&&!open;document.body.classList.toggle('menu-open',open);
   if(open&&!wasOpen)close.focus();else if(wasOpen&&!open&&media.matches)menu.focus();
  };
  document.addEventListener('keydown',event=>{
   if(document.querySelector('.message-dialog[open]')||!media.matches||!sidebar.classList.contains('open'))return;
   if(event.key==='Escape'){event.preventDefault();window.toggleMobileMenu(false);return;}
   if(event.key!=='Tab')return;
   const buttons=Array.from(sidebar.querySelectorAll('button,a[href]')).filter(e=>!e.disabled&&e.getClientRects().length);
   const first=buttons[0],last=buttons.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  });
  media.addEventListener('change',()=>window.toggleMobileMenu(false));
  if(typeof sb!=='undefined')sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')window.toggleMobileMenu(false);});
  window.toggleMobileMenu(false);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
