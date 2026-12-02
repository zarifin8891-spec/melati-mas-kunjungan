import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function fixture(){
 const inputs=[],events={};let focused,observer,auth;
 const node=()=>({attrs:{},children:[],value:'',setAttribute(k,v){this.attrs[k]=v;},appendChild(n){this.children.push(n);n.parentElement=this;},replaceChild(n,old){this.children[this.children.indexOf(old)]=n;n.parentElement=this;},focus(){focused=this;},getClientRects(){return this.hidden?[]:[1];}});
 const document={readyState:'complete',body:node(),get activeElement(){return focused;},createElement:()=>node(),addEventListener:(n,f)=>events[n]=f,querySelectorAll:selector=>inputs.filter(i=>selector==='input[type="password"]'?i.type==='password':selector.includes('[type="text"]')?i.type==='text'&&i.parentElement.className==='mmr-password-wrap':i.parentElement.className==='mmr-password-wrap')};
 const window={};vm.runInNewContext(fs.readFileSync('crm-passwords.js','utf8'),{window,document,MutationObserver:class{constructor(f){observer=f;}observe(){}},sb:{auth:{onAuthStateChange(f){auth=f;}}}});
 const add=(id='')=>{const input={...node(),id,type:'password',value:'synthetic-only',name:'password',required:true,autocomplete:'new-password'};const parent=node();parent.appendChild(input);inputs.push(input);return input;};
 return {api:window.mmrPasswords,add,get focused(){return focused;},inspect:()=>observer(),signout:()=>auth('SIGNED_OUT'),events,button:input=>input.parentElement.children[1]};
}
test('all current and dynamically inserted password fields have one independent eye button',()=>{
 const f=fixture(),a=f.add('newPassword'),b=f.add('confirmPassword');f.inspect();f.inspect();
 assert.equal(a.parentElement.children.length,2);assert.equal(b.parentElement.children.length,2);
 f.button(a).onclick();assert.equal(a.type,'text');assert.equal(b.type,'password');assert.equal(a.value,'synthetic-only');
 assert.equal(f.button(a).attrs['aria-pressed'],'true');assert.equal(f.button(a).attrs['aria-controls'],'newPassword');assert.equal(f.button(a).type,'button');
 f.button(a).onclick();assert.equal(a.type,'password');assert.equal(f.button(a).attrs['aria-label'],'Tampilkan password');
 const c=f.add('mmr-message-input');c.focus();f.inspect();assert.equal(f.focused,c);assert.equal(c.parentElement.children.length,2);
});
test('dialog close, form reset, hidden field and signout conceal revealed passwords',()=>{
 const f=fixture(),a=f.add('reset');f.inspect();const event={target:{querySelectorAll:()=>[a]}};
 f.button(a).onclick();f.events.close(event);assert.equal(a.type,'password');
 f.button(a).onclick();f.events.reset(event);assert.equal(a.type,'password');
 f.button(a).onclick();a.hidden=true;f.inspect();assert.equal(a.type,'password');
 a.hidden=false;f.button(a).onclick();f.signout();assert.equal(a.type,'password');assert.equal(f.button(a).attrs['aria-pressed'],'false');
});
