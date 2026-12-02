import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function setup(){
 const listeners={},events={},nodes=new Map();let focused,observer,authCallback;
 const node=()=>({value:'',hidden:false,attrs:{},isConnected:true,getClientRects:()=>[1],setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},focus(){focused=this;},closest(){return null;}});
 const original=node();focused=original;
 const selectors=['input','h2','#mmr-message-body','.message-input','.message-validation','[data-cancel]','[data-accept]','form'];
 const dialog={...node(),dataset:{},open:false,addEventListener:(name,fn)=>events[name]=fn,querySelector:s=>nodes.get(s),showModal(){this.open=true;},close(){this.open=false;}};
 selectors.forEach(s=>nodes.set(s,node()));
 const errors=[];const document={readyState:'complete',body:{appendChild(){}},get activeElement(){return focused;},createElement:()=>dialog,addEventListener:(name,fn)=>listeners[name]=fn,querySelectorAll:()=>errors};
 const window={addEventListener:(name,fn)=>listeners[name]=fn};
 vm.runInNewContext(fs.readFileSync('crm-messages.js','utf8'),{window,document,MutationObserver:class{constructor(fn){observer=fn;}observe(){}},sb:{auth:{onAuthStateChange(fn){authCallback=fn;}}}});
 return {api:window.mmrMessage,dialog,nodes,original,get focused(){return focused;},errors,inspect:()=>observer(),invalid:field=>listeners.invalid({target:field,preventDefault(){}}),escape:()=>events.cancel({preventDefault(){}}),accept:()=>nodes.get('form').onsubmit({preventDefault(){}}),cancel:()=>nodes.get('[data-cancel]').onclick(),signout:()=>authCallback('SIGNED_OUT'),node};
}
test('confirmation waits for explicit approval, cancellation and Escape return false',async()=>{
 const x=setup();let writes=0;
 const action=async()=>{if(await x.api.ask('Hapus konsumen?'))writes++;};
 const a=action();assert.equal(writes,0);assert.equal(x.focused,x.nodes.get('[data-cancel]'));x.cancel();await a;assert.equal(writes,0);
 const b=action();x.escape();await b;assert.equal(writes,0);
 const c=action();x.accept();await c;assert.equal(writes,1);assert.equal(x.focused,x.original);
});
test('queue preserves order, duplicate confirmation cannot authorize a second mutation',async()=>{
 const x=setup(),first=x.api.ask('Hapus A?'),duplicate=x.api.ask('Hapus A?'),second=x.api.ask('Hapus B?');
 assert.equal(await duplicate,false);assert.equal(x.nodes.get('#mmr-message-body').textContent,'Hapus A?');
 x.accept();assert.equal(await first,true);assert.equal(x.nodes.get('#mmr-message-body').textContent,'Hapus B?');x.cancel();assert.equal(await second,false);
});
test('password modal masks input, validates minimum and clears secrets after close',async()=>{
 const x=setup(),result=x.api.input('Password baru',{minLength:6});
 assert.match(x.dialog.innerHTML,/type="password" autocomplete="new-password"/);
 x.nodes.get('input').value='123';x.accept();assert.equal(x.dialog.open,true);assert.match(x.nodes.get('.message-validation').textContent,/minimal 6/);
 x.nodes.get('input').value='abcdef';x.accept();assert.equal(await result,'abcdef');assert.equal(x.nodes.get('input').value,'');
 const cancel=x.api.input('Password baru');x.escape();assert.equal(await cancel,null);
});
test('signout cancels active and queued actions, clearing sensitive input',async()=>{
 const x=setup(),a=x.api.input('Password'),b=x.api.ask('Hapus?');x.nodes.get('input').value='private';x.signout();assert.equal(await a,null);assert.equal(await b,false);assert.equal(x.dialog.open,false);assert.equal(x.nodes.get('input').value,'');
});
test('multiple invalid fields produce one message and return focus to first field',async()=>{
 const x=setup(),field=x.node();field.labels=[{textContent:'Nama konsumen *'}];field.validity={valueMissing:true};
 x.invalid(field);x.invalid(field);assert.equal(x.nodes.get('#mmr-message-body').textContent,'Lengkapi Nama konsumen.');x.accept();await Promise.resolve();assert.equal(x.focused,field);assert.equal(x.dialog.open,false);
});
test('error notifications use text content, deduplicate visible messages and allow retry',async()=>{
 const x=setup(),error={...x.node(),textContent:'<img src=x onerror=attack()>',hidden:false};x.errors.push(error);x.inspect();x.inspect();assert.equal(x.nodes.get('#mmr-message-body').textContent,error.textContent);x.accept();assert.equal(x.dialog.open,false);
 error.hidden=true;x.inspect();error.hidden=false;x.inspect();assert.equal(x.dialog.open,true);x.accept();
});
test('legacy visit guard leaves CRM lead delete buttons to their own handlers',async()=>{
 let handler,stopped=false,checked=0;
 const document={readyState:'complete',documentElement:{dataset:{}},addEventListener:(_,fn)=>handler=fn};
 vm.runInNewContext(fs.readFileSync('delete-guard.js','utf8'),{document,window:{},sb:{auth:{getSession(){checked++;}}}});
 await handler({target:{closest:()=>({textContent:'Hapus',getAttribute:()=>null})},preventDefault(){stopped=true;},stopImmediatePropagation(){stopped=true;}});
 assert.equal(stopped,false);assert.equal(checked,0);
});
test('application sources contain no native alert, confirm or password prompt calls',()=>{
 for(const name of fs.readdirSync('.').filter(name=>/\.(js|html)$/.test(name))){
  const source=fs.readFileSync(name,'utf8').replace('promptEvent.prompt()','PWA_INSTALL_SHEET');
  assert.doesNotMatch(source,/(?<![\w])(?:alert|confirm|prompt)\s*\(/,name);
 }
});
test('actual lead deletion handler blocks double clicks and requires acceptance before RPC',async()=>{
 const x=setup();let writes=0,loads=0;
 const source=fs.readFileSync('crm-v2.js','utf8');
 const handler=source.slice(source.indexOf(' async function removeLead('),source.indexOf(' function rowActions('));
 const factory=new Function('window','document','sb','load','showError',"let busy=false,deleteReady=true;const rows=[{id:'lead1',nama:'Contoh',updated_at:'version1'}];"+handler+";return {removeLead,get busy(){return busy;}};");
 const f=factory({mmrMessage:x.api},{body:{dataset:{userRole:'admin'}},dispatchEvent(){}},{rpc:async()=>{writes++;return {error:Error('Uji sintetis')};}},async()=>{loads++;},()=>{});
 const cancelled=f.removeLead('lead1');assert.equal(f.busy,true);await f.removeLead('lead1');assert.equal(writes,0);x.cancel();await cancelled;assert.equal(f.busy,false);assert.equal(writes,0);
 const accepted=f.removeLead('lead1');assert.equal(writes,0);x.accept();await accepted;assert.equal(writes,1);assert.equal(f.busy,false);assert.equal(loads,0);
});
