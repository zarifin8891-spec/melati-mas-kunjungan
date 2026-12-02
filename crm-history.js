/* Back/Forward history contains route and ephemeral layer IDs only, never form values. */
(() => {
 'use strict';
 function createHistory(adapter){
  const boot=crypto.randomUUID();let session=0,position=0,current,applying=false,bounce=false;
  const equal=(a,b)=>a.page===b.page&&JSON.stringify(a.layers)===JSON.stringify(b.layers);
  const state=view=>({mmrHistory:boot+':'+session,index:position,page:view.page,layers:view.layers});
  function reset(){session++;position=0;current=adapter.read();adapter.replace(state(current));}
  function sync(){
   if(applying)return;
   const view=adapter.read();if(!current){reset();return;}
   if(equal(current,view))return;
   // Closing a layer with its own button must not leave a dead Back step.
   const opening=view.layers.some(id=>!current.layers.includes(id));
   if(view.page!==current.page||opening){position++;adapter.push(state(view));}else adapter.replace(state(view));
   current=view;
  }
  function pop(target){
   if(bounce){bounce=false;current=adapter.read();adapter.replace(state(current));return;}
   if(!target||target.mmrHistory!==boot+':'+session){reset();return;}
   const direction=target.index<position?-1:1,before=adapter.read();applying=true;
   for(const id of [...before.layers].reverse()){
    if(target.page===before.page&&target.layers.includes(id))continue;
    if(!adapter.close(id)){
     applying=false;bounce=true;adapter.move(-direction);return;
    }
   }
   if(target.page&&target.page!==before.page)adapter.navigate(target.page);
   current=adapter.read();position=target.index;adapter.replace(state(current));applying=false;
   // Never reopen a discarded form or replay a confirmation from old history.
   if(equal(before,current))adapter.move(direction);
  }
  reset();return {sync,pop,reset};
 }
 function init(){
  const shell=document.getElementById('appShell');if(!shell)return;
  let serial=0;const layers=new Map(),ids=new WeakMap();
  const visible=node=>!!node&&!node.hidden&&!!node.getClientRects().length;
  const mobile=()=>matchMedia('(max-width:760px)').matches;
  function read(){
   const found=[];
   const add=(node,close)=>{if(!node)return;let id=ids.get(node);if(!id||!layers.has(id)){id=++serial;ids.set(node,id);}layers.set(id,{node,close});found.push(id);};
   if(mobile()){
    const sidebar=document.querySelector('.sidebar.open');if(visible(sidebar))add(sidebar,()=>{window.toggleMobileMenu(false);return !sidebar.classList.contains('open');});
    const inbox=document.querySelector('#instagram-inbox.inbox-open');if(visible(inbox))add(inbox,()=>{inbox.querySelector('.inbox-back')?.click();return !inbox.classList.contains('inbox-open');});
   }
   for(const node of document.querySelectorAll('dialog[open]')){
    add(node,()=>{if(node.dispatchEvent(new Event('cancel',{cancelable:true})))node.close();return !node.open;});
   }
   const journey=document.getElementById('journey-form');
   if(visible(journey)&&journey.closest('dialog')?.open)add(journey,()=>{if(journey.querySelector('[type="submit"]')?.disabled)return false;document.getElementById('journey-back')?.click();return !journey.isConnected;});
   const managed=document.getElementById('managedUserModal');
   if(visible(managed)&&managed.classList.contains('show'))add(managed,()=>{if(document.getElementById('managedUserSave')?.disabled)return false;window.__closeManagedUserModal?.();return !managed.classList.contains('show');});
   const legacy=document.getElementById('modal');
   if(visible(legacy)&&legacy.classList.contains('show'))add(legacy,()=>{if(document.body.dataset.saveInProgress==='true')return false;window.closeForm?.();return !legacy.classList.contains('show');});
   for(const id of layers.keys())if(!found.includes(id))layers.delete(id);
   return {page:visible(shell)?document.querySelector('.page.active')?.id.replace(/^page-/,'')||null:null,layers:found.sort((a,b)=>a-b)};
  }
  const controller=createHistory({read,push:s=>history.pushState(s,''),replace:s=>history.replaceState(s,''),move:delta=>history.go(delta),close:id=>layers.get(id)?.close()??true,navigate:page=>{const button=document.querySelector('.nav button[data-page="'+page+'"]');if(button&&!button.hidden&&button.style.display!=='none')window.go(page);}});
  window.addEventListener('popstate',event=>controller.pop(event.state));
  document.addEventListener('mmr:navigate',()=>controller.sync());
  new MutationObserver(()=>controller.sync()).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','class','style','hidden']});
  if(typeof sb!=='undefined')sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'||event==='SIGNED_IN')controller.reset();});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
