import fs from 'node:fs';
const source=fs.readFileSync('crm-appearance.js','utf8');
console.log((function(){

const assert=(value,message)=>{if(!value)throw Error(message);};
function fixture(initial,blocked=false){
 const handlers={},selectors={},stored={value:initial};
 class El{
  constructor(){this.children=[];this.style={};this.dataset={};this.handlers={};this.disabled=false;}
  appendChild(x){this.children.push(x);return x;}append(...xs){xs.forEach(x=>this.appendChild(x));}prepend(x){this.children.unshift(x);}
  setAttribute(){}addEventListener(name,fn){this.handlers[name]=fn;}
  querySelector(s){return selectors[s]||(selectors[s]=new El());}
  querySelectorAll(){return this.children.flatMap(x=>x.name==='mmr-color'?[x]:x.querySelectorAll());}
 }
 const settings=new El();
 const document={documentElement:{dataset:{}},readyState:'complete',getElementById:()=>settings,createElement:()=>new El(),addEventListener:(n,fn)=>handlers[n]=fn};
 const messages=[];
 const localStorage={getItem:()=>stored.value,setItem:(k,v)=>{if(blocked)throw Error('denied');stored.value=v;}};
 new Function('document','window','localStorage',source)(document,{addEventListener:(n,fn)=>handlers[n]=fn,mmrMessage:{show:(text,options)=>messages.push({text,options})}},localStorage);
 const panel=settings.children[0],fieldset=selectors.fieldset,radios=fieldset.querySelectorAll();
 return {document,handlers,stored,radios,selectors,panel,messages};
}
const f=fixture('navy'),root=f.document.documentElement;
assert(root.dataset.mmrColor==='navy','Default is navy');
assert(f.radios.length===5,'Five visual options');
f.radios[1].handlers.change();assert(root.dataset.mmrColor==='teal'&&!f.selectors['[type="submit"]'].disabled,'Preview enables save');
f.selectors['[data-color-cancel]'].onclick();assert(root.dataset.mmrColor==='navy'&&f.stored.value==='navy','Cancel preserves saved preference');
f.radios[2].handlers.change();f.selectors.form.onsubmit({preventDefault(){}});
assert(f.stored.value==='purple'&&f.selectors['[type="submit"]'].disabled,'Save persists palette');
assert(fixture('purple').document.documentElement.dataset.mmrColor==='purple','Restore after reload');
f.selectors['[data-color-default]'].onclick();assert(root.dataset.mmrColor==='navy','Default previews navy');
f.handlers['mmr:navigate']({detail:'leads'});assert(root.dataset.mmrColor==='purple','Leaving settings cancels unsaved preview');
f.handlers.storage({key:'mmr.appearance.v1',newValue:'maroon'});assert(root.dataset.mmrColor==='maroon','Other tab preference applies');
const denied=fixture('navy',true);denied.radios[1].handlers.change();denied.selectors.form.onsubmit({preventDefault(){}});
assert(denied.stored.value==='navy'&&denied.selectors['[role="status"]'].textContent.includes('tidak mengizinkan'),'Storage failure is explicit');
assert(denied.messages.length===1&&denied.messages[0].options.tone==='error','Storage failure also uses the shared error modal');
assert(fixture('<script>').document.documentElement.dataset.mmrColor==='navy','Invalid stored values are ignored');
return 'Appearance interactions passed: preview, cancel, save, restore, reset, navigation, tab sync, storage failure, validation.';

})());
