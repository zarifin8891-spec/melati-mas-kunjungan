import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function fixture(){
 const window={},source=fs.readFileSync('crm-history.js','utf8').replace(" if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();",' window.createHistory=createHistory;');
 vm.runInNewContext(source,{window,crypto:{randomUUID:()=> 'test-session'}});
 let view={page:'crm-dashboard',layers:[]},index=0,exited=false,blocked=false;const stack=[],closed=[],routes=[];
 const clone=s=>JSON.parse(JSON.stringify(s));let controller;
 const adapter={read:()=>clone(view),replace:s=>stack[index]=clone(s),push:s=>{stack.splice(++index);stack[index]=clone(s);},move:delta=>{if(index+delta<0||index+delta>=stack.length){exited=true;return;}index+=delta;controller.pop(clone(stack[index]));},close:id=>{if(blocked)return false;closed.push(id);view.layers=view.layers.filter(n=>n!==id);return true;},navigate:page=>{routes.push(page);view.page=page;}};
 controller=window.createHistory(adapter);
 return {controller,stack,closed,routes,get view(){return view;},get exited(){return exited;},get index(){return index;},set blocked(v){blocked=v;},page(page){view.page=page;view.layers=[];controller.sync();},open(id){view.layers.push(id);controller.sync();},close(id){view.layers=view.layers.filter(n=>n!==id);controller.sync();},back:()=>adapter.move(-1),forward:()=>adapter.move(1)};
}
test('Back traverses actual pages and Forward returns without pushing new entries',()=>{
 const f=fixture();f.page('leads');f.page('crm-visits');f.back();assert.equal(f.view.page,'leads');assert.equal(f.exited,false);f.back();assert.equal(f.view.page,'crm-dashboard');f.forward();assert.equal(f.view.page,'leads');assert.equal(f.stack.length,3);
});
test('Back closes nested form and confirmation before navigating to previous page',()=>{
 const f=fixture();f.page('leads');f.open(1);f.open(2);f.back();assert.deepEqual(f.closed,[2]);assert.deepEqual(f.view.layers,[1]);f.back();assert.deepEqual(f.closed,[2,1]);assert.equal(f.view.page,'leads');f.back();assert.equal(f.view.page,'crm-dashboard');assert.equal(f.exited,false);
});
test('closing manually skips dead history entries and never reopens discarded forms',()=>{
 const f=fixture();f.page('leads');f.open(1);f.close(1);f.back();assert.equal(f.view.page,'crm-dashboard');assert.equal(f.exited,false);f.forward();assert.equal(f.view.page,'leads');f.forward();assert.deepEqual(f.view.layers,[]);
});
test('Back cannot cancel a form while its save guard is active',()=>{
 const f=fixture();f.page('leads');f.open(1);f.blocked=true;f.back();assert.equal(f.index,2);assert.deepEqual(f.view.layers,[1]);assert.equal(f.exited,false);f.blocked=false;f.back();assert.deepEqual(f.view.layers,[]);assert.equal(f.view.page,'leads');
});
test('old session history never restores protected screens after signout',()=>{
 const f=fixture();f.page('settings');f.view.page=null;f.controller.reset();f.back();assert.equal(f.view.page,null);assert.deepEqual(f.routes,[]);
});
test('root Back retains normal exit behavior and history contains no form contents',()=>{
 const f=fixture();f.page('leads');f.open(8);assert.deepEqual(Object.keys(f.stack.at(-1)).sort(),['index','layers','mmrHistory','page']);f.back();f.back();f.back();assert.equal(f.exited,true);
});
