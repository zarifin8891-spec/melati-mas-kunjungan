import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const phoneWindow={};vm.runInNewContext(fs.readFileSync('crm-phone.js','utf8'),{window:phoneWindow});
test('WhatsApp links support Indonesian historical formats without altering international numbers',()=>{
 const {normalize}=phoneWindow.mmrPhone;
 for(const input of ['081234567890','81234567890','6281234567890','+62 812-3456-7890'])assert.equal(normalize(input),'6281234567890');
 assert.equal(normalize('+852 12345678'),'85212345678');assert.equal(normalize('447700900123'),'447700900123');assert.equal(normalize('Belum diisi'),'');assert.equal(normalize(null),'');
});
test('duplicate lookup includes both imported national and international Indonesian forms',()=>{
 const {candidates}=phoneWindow.mmrPhone;
 assert.deepEqual(Array.from(candidates('081234567890')),['6281234567890','81234567890']);
 assert.deepEqual(Array.from(candidates('+447700900123')),['447700900123']);
 assert.deepEqual(Array.from(candidates('')),[]);
});

function serviceWorker(){
 const events={},cached=[];
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{URL,Response,self:{location:{origin:'https://crm.test'},registration:{scope:'https://crm.test/'},addEventListener:(name,fn)=>events[name]=fn},fetch:async()=>new Response('shell'),caches:{open:async()=>({put:(request)=>cached.push(request.url)})}});
 return {cached,request(url,mode='navigate',method='GET'){let response;events.fetch({request:{url,mode,method},respondWith(p){response=p;}});return response;}};
}
test('service worker never intercepts API, OAuth/reset URLs or cross-origin requests',()=>{
 const sw=serviceWorker();
 for(const url of ['https://crm.test/api/meta?action=callback&code=secret','https://crm.test/api/meta?action=inbox','https://crm.test/?code=secret','https://crm.test/?token_hash=secret','https://crm.test/?state=secret','https://other.test/index.html'])assert.equal(sw.request(url),undefined,url);
 assert.equal(sw.request('https://crm.test/','navigate','POST'),undefined);
 assert.deepEqual(sw.cached,[]);
});
test('ordinary app shell can still load and update offline cache',async()=>{
 const sw=serviceWorker();const response=await sw.request('https://crm.test/index.html');assert.equal(await response.text(),'shell');await Promise.resolve();assert.deepEqual(sw.cached,['https://crm.test/index.html']);
});

function navigation(){
 const classes=new Set(),listeners={},media={matches:true,addEventListener:(n,f)=>media.change=f};
 let focused;
 const node=()=>({attrs:{},setAttribute(k,v){this.attrs[k]=v;},getClientRects:()=>[1],focus(){focused=this;},classList:{toggle(){}}});
 const main=node(),menu=node(),close=node(),nav=node();
 const sidebar={...node(),classList:{contains:c=>classes.has(c)},prepend(e){this.close=e;},querySelectorAll:()=>[close,nav]};
 const body=node();const document={readyState:'complete',body,get activeElement(){return focused;},querySelector:s=>({'.sidebar':sidebar,'.main':main,'.mobile-menu-btn':menu}[s]),createElement:()=>close,addEventListener:(n,f)=>listeners[n]=f};
 const window={toggleMobileMenu(force){const open=force===undefined?!classes.has('open'):force;open?classes.add('open'):classes.delete('open');}};
 vm.runInNewContext(fs.readFileSync('crm-accessibility.js','utf8'),{window,document,matchMedia:()=>media});
 return {window,main,menu,sidebar,media,listeners,close,nav,focus(e){focused=e;},get focused(){return focused;}};
}
test('mobile menu manages keyboard focus, background and Escape',()=>{
 const h=navigation();assert.equal(h.sidebar.inert,true);h.window.toggleMobileMenu();assert.equal(h.menu.attrs['aria-expanded'],'true');assert.equal(h.main.inert,true);assert.equal(h.focused,h.close);
 h.focus(h.nav);let prevented=false;h.listeners.keydown({key:'Tab',preventDefault(){prevented=true;}});assert(prevented);assert.equal(h.focused,h.close);
 h.listeners.keydown({key:'Escape',preventDefault(){}});assert.equal(h.main.inert,false);assert.equal(h.sidebar.inert,true);assert.equal(h.focused,h.menu);
});
test('desktop resize restores both navigation and content access',()=>{
 const h=navigation();h.window.toggleMobileMenu(true);h.media.matches=false;h.media.change();assert.equal(h.main.inert,false);assert.equal(h.sidebar.inert,false);assert.equal(h.menu.attrs['aria-expanded'],'false');
});
test('active profile is rechecked and newly disabled account signs out',async()=>{
 let now=1000,active=true,checks=0,signouts=0,interval;
 const shell={style:{setProperty(){}}},auth={style:{}},body={dataset:{}};
 const sb={auth:{getSession:async()=>({data:{session:{user:{id:'user'}}}}),signOut:async()=>{signouts++;},onAuthStateChange(){}},from:()=>({select(){return this;},eq(){return this;},async maybeSingle(){checks++;return {data:{active,role:'marketing',full_name:'Test'}};}})};
 const document={readyState:'complete',body,hidden:false,addEventListener(){},getElementById:id=>({appShell:shell,authScreen:auth}[id])};
 vm.runInNewContext(fs.readFileSync('inactive-account-guard.js','utf8'),{sb,document,Date:{now:()=>now},window:{addEventListener(){}},setTimeout,console,setInterval:f=>{interval=f;}});
 await new Promise(r=>setImmediate(r));assert.equal(checks,1);
 await interval();assert.equal(checks,1);
 now+=61000;active=false;await interval();assert.equal(checks,2);assert.equal(signouts,1);assert.equal(body.dataset.accountChecked,'false');
});
