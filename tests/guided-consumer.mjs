import fs from 'node:fs';
const sources=Object.fromEntries(['crm-v2.js','crm-journey.js','crm-inbox.js'].map(path=>[path,fs.readFileSync(path,'utf8')]));

const assert=(condition,message)=>{if(!condition)throw Error(message);};
function mockDom(){
 const nodes=new Map();
 class Element{
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.open=false;this.className='';this.textContent='';this.isConnected=true;this.disabled=false;this.elements={status:{value:'Lead baru'},next_followup:{required:true}};this.classList={add:()=>{},remove:()=>{},toggle:()=>{}};}
  set innerHTML(value){this.html=value;this.matches=[];
   for(const match of value.matchAll(/<(button|div|p|form|input|select|textarea|h2)\b([^>]*)>/g)){
    const element=new Element(match[1]),attrs=match[2];
    for(const a of attrs.matchAll(/([\w-]+)="([^"]*)"/g)){
     if(a[1]==='id'){element.id=a[2];nodes.set(a[2],element);}
     if(a[1].startsWith('data-'))element.dataset[a[1].slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=a[2];
    }
    element.disabled=/\bdisabled\b/.test(attrs);
    if(/\bdata-follow-process\b/.test(attrs))element.followProcess=true;
    this.matches.push(element);
   }
  }
  get innerHTML(){return this.html||'';}
  querySelectorAll(selector){if(selector==='[data-tab]')return (this.matches||[]).filter(x=>x.dataset.tab);return [];}
  querySelector(selector){
   if(selector==='[data-follow-process]')return this.matches.find(x=>x.followProcess);
   if(selector==='[data-next]')return this.matches.find(x=>x.dataset.next);
   if(selector==='p')return this.children.find(x=>x.tagName==='p');
   return null;
  }
  appendChild(e){this.children.push(e);return e;}append(...items){items.forEach(x=>this.appendChild(x));}
  prepend(e){this.children.unshift(e);}replaceChildren(){this.children=[];}setAttribute(){}
  showModal(){this.open=true;}close(){this.open=false;}focus(){}insertAdjacentHTML(){}
 }
 const document={createElement:t=>new Element(t),getElementById:id=>nodes.get(id),body:{dataset:{userRole:'admin'}},readyState:'loading',addEventListener(){},dispatchEvent(){}};
 return {nodes,document,Element};
}
const ending=" if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();";
async function checkJourney(source){
 const cases=[
  {name:'Lead baru',followups:[],visits:[],bookings:[],expected:'follow'},
  {name:'Dihubungi',followups:[{tanggal:'2026-12-01',hasil:'Tertarik'}],visits:[],bookings:[],expected:'visit'},
  {name:'Sudah survei',followups:[],visits:[{tanggal:'2026-12-01'}],bookings:[],expected:'booking'},
  {name:'Booking',followups:[],visits:[{tanggal:'2026-12-01'}],bookings:[{status:'Booking',unit:'A-01'}],expected:'akad'},
  {name:'Akad',followups:[],visits:[],bookings:[{status:'Akad'}],expected:'summary'},
  {name:'Batal',followups:[],visits:[],bookings:[],expected:'summary'}
 ];
 for(const state of cases){
  const {nodes,document,Element}=mockDom(),dialog=new Element('dialog');nodes.set('journey-dialog',dialog);
  let followed=null;
  const window={mmrCRM:{follow:async id=>{followed=id;}}};
  const sb={from:table=>{
   const q={select(){return q;},eq(){return q;},single(){return q;},order(){return q;},range(){return q;},
    then(resolve){resolve({data:table==='mmr_v2_pipeline'?{id:'lead1',nama:'Test <img>',lead_no:1,pipeline_status:state.name,telepon:'08123456789'}:table==='mmr_v2_followups'?state.followups:table==='mmr_v2_all_visits'?state.visits:state.bookings});}};
   return q;
  }};
  new Function('document','window','sb','crypto',source.replace(ending,' window.testJourney={open};'))(document,window,sb,{randomUUID:()=> 'new-id'});
  await window.testJourney.open('lead1');
  const next=dialog.querySelector('[data-next]');assert(next?.dataset.next===state.expected,'Next action for '+state.name);
  assert(dialog.innerHTML.includes('Test &lt;img&gt;'),'Consumer name escaped');
  const booking=dialog.querySelectorAll('[data-tab]').find(x=>x.dataset.tab==='booking');
  if(!state.visits.length||state.bookings.length||state.name==='Batal'){
   assert(booking.disabled,'Booking guarded for '+state.name);
   booking.onclick();assert(!nodes.has('journey-form'),'Cannot render booking form for '+state.name);
  }
  if(state.expected==='follow'){await next.onclick();assert(followed==='lead1','Follow-up uses same consumer');assert(!dialog.open,'Closes process before follow-up modal');}
 }
 return cases.length;
}
async function checkInbox(source){
 const URL=class {constructor(){this.searchParams={set(){}};}};
 const {document,Element}=mockDom(),host=new Element(),list=new Element(),detail=new Element(),status=new Element();
 let opened=null,events=[],exists=true;
 document.dispatchEvent=e=>events.push(e);
 const window={mmrJourney:{open:async id=>{opened=id;}}};
 const sb={auth:{getSession:async()=>({data:{session:{access_token:'mock'}}})},from:()=>{
  const q={select(){return q;},eq(){return q;},limit(){return q;},then(resolve){resolve({data:exists?[{id:'existing',lead_no:7}]:[]});}};return q;
 }};
 const fetch=async()=>({ok:true,json:async()=>({account_id:'a1',sender_id:'s1',username:'buyer',messages:[
  {text:'new',outgoing:true,created_at:'2026-12-01T03:02:00Z'},
  {text:'old',outgoing:false,created_at:'2026-11-30T03:00:00Z'}
 ]})});
 const exposed=' window.testInbox={openConversation,convert,setElements(h,l,d,s){host=h;list=l;detail=d;status=s;}};';
 new Function('document','window','sb','fetch','location','URL','AbortSignal','CustomEvent',source.replace(ending,exposed))(document,window,sb,fetch,{origin:'https://test.local'},URL,{timeout:()=>null},class {constructor(type,options){this.type=type;this.detail=options?.detail;}});
 window.testInbox.setElements(host,list,detail,status);
 const person={handle:'opaque',account_id:'a1',sender_id:'s1',username:'buyer'};
 await window.testInbox.openConversation(person);
 const nextBox=detail.children.find(x=>x.className==='inbox-next'),button=nextBox.children.find(x=>x.tagName==='button');
 assert(button.textContent==='Lanjutkan Proses Lead','Existing sender opens existing lead');
 await button.onclick();assert(opened==='existing','Existing lead id reused');
 const chat=detail.children.find(x=>x.className==='inbox-chat');
 const bubbles=chat.children.filter(x=>x.tagName==='article');
 assert(bubbles[0].children[1].textContent==='old','Chronological messages');
 assert(bubbles[1].className.includes('outgoing'),'Outgoing message separated');
 exists=false;await window.testInbox.openConversation(person);await window.testInbox.convert();
 assert(events[0]?.type==='mmr:instagram-lead','New sender opens lead form');
 assert(events[0]?.detail.instagram_sender_id==='s1','Sender identity preserved');
 return 5;
}

async function checkLead(source){
 const {nodes,document,Element}=mockDom();
 const dialog=new Element('dialog');nodes.set('crm-dialog',dialog);
 for(const id of ['crm-error','crm-body','crm-search','crm-stage','crm-due','crm-count','crm-prev','crm-next']){const e=new Element();e.value='';nodes.set(id,e);}
 let opened=null,saved=null,lookup='';
 const window={mmrJourney:{open:async id=>{opened=id;}}};
 new Function('window',fs.readFileSync('crm-phone.js','utf8'))(window);
 const sb={auth:{getUser:async()=>({data:{user:{id:'admin1'}}})},from:table=>{
  const q={body:null,select(){return q;},eq(){return q;},or(value){lookup=value;return q;},limit(){return q;},order(){return q;},range(){return q;},insert(body){saved=body;q.body=body;return q;},
   then(resolve){resolve({data:q.body?[{id:q.body.id}]:[],count:0});}};return q;
 }};
 const CustomEvent=class {constructor(type){this.type=type;}};
 const FormData=class {constructor(){return new Map(Object.entries({nama:'@buyer',telepon:'081234567890',sales:'Sales',next_followup:'2026-12-02',tanggal_masuk:'2026-12-01',sumber:'Instagram',status:'Lead baru',budget:'0',catatan:'Pesan konsumen'}));}};
 new Function('document','window','sb','crypto','CustomEvent','FormData','confirm',source.replace(ending,' window.testLead={edit};'))(document,window,sb,{randomUUID:()=> 'lead-new'},CustomEvent,FormData,()=>true);
 window.testLead.edit(null,{nama:'@buyer',sumber:'Instagram',instagram_account_id:'a1',instagram_sender_id:'s1'});
 const form=nodes.get('crm-lead-form');
 assert(dialog.innerHTML.includes('Simpan & Lanjutkan'),'Guided save label');
 // Model only the form controls used by submit handling, not browser validation.
 form.elements={status:{value:'Lead baru'},next_followup:{required:true}};
 form.querySelector=()=>new Element('button');
 await form.onsubmit({preventDefault(){}});
 assert(saved?.instagram_sender_id==='s1'&&saved?.instagram_account_id==='a1','Instagram identity saved');
 assert(saved?.telepon==='081234567890','WA preserved');
 assert(lookup.includes('6281234567890')&&lookup.includes('81234567890'),'Check historical WhatsApp duplicate formats');
 assert(saved?.created_by==='admin1','Auth owner preserved');
 assert(opened==='lead-new','Save opens same consumer process');
 assert(!dialog.open,'Lead modal closes after save');
 return 6;
}


async function checkCompactTables(){
 const lead={id:'l1',lead_no:1,nama:'Test <img>',tanggal_masuk:'2026-12-01',telepon:'08123456789',sumber:'Instagram',kampanye:'Promo akhir tahun',tipe_unit:'Type 36',budget:170000000,status:'Dihubungi',legacy_status:'Tertarik',sales:'Sales 1',next_followup:'2026-12-02'};
 const visits={tanggal:'2026-12-01',lead_id:'l1',lead_name:lead.nama,lead_no:1,unit:'A-01',sales:'Sales 1',minat:'Tinggi',keberatan:'Harga',tindak_lanjut:'Hubungi kembali'};
 const booking={tanggal:'2026-12-01',lead_id:'l1',mmr_v2_leads:lead,unit:'A-01',pembayaran:'KPR',nominal_booking:1000000,status:'Akad',mmr_v2_akad:[{tanggal:'2026-12-02',nomor_referensi:'AK-001'}]};
 for(const kind of ['leads','visits','bookings']){
  const {nodes,document,Element}=mockDom(),prefix=kind==='leads'?'crm':'journey-'+kind;
  for(const suffix of ['error','body','search','from','to','status','stage','due','count','prev','next']){const e=new Element();e.value='';nodes.set(prefix+'-'+suffix,e);}
  const record=kind==='leads'?lead:kind==='visits'?visits:booking;
  const sb={from:()=>{const q={select(){return q;},order(){return q;},range(){return q;},then(resolve){resolve({data:[record],count:1});}};return q;}};
  const window={};
  const script=sources[kind==='leads'?'crm-v2.js':'crm-journey.js'];
  new Function('document','window','sb',script.replace(ending,kind==='leads'?' window.loadTable=load;':' window.loadTable=loadList;'))(document,window,sb);
  await window.loadTable(kind==='leads'?undefined:kind);
  const html=nodes.get(prefix+'-body').innerHTML;
  assert(!html.includes('<br'),'One-line cells for '+kind);
  assert((html.match(/<td\b/g)||[]).length===(kind==='leads'?13:kind==='visits'?9:10),'Separate columns for '+kind);
  assert(html.includes('Test &lt;img&gt;'),'Escape names for '+kind);
  assert(html.includes(kind==='leads'?'Promo akhir tahun':kind==='visits'?'Hubungi kembali':'AK-001'),'Preserve details for '+kind);
 }
 return 3;
}

const journeyCount=await checkJourney(sources['crm-journey.js']);
const inboxCount=await checkInbox(sources['crm-inbox.js']);
const leadCount=await checkLead(sources['crm-v2.js']);
const tableCount=await checkCompactTables();
console.log({journeyCases:journeyCount,inboxChecks:inboxCount,leadChecks:leadCount,compactTables:tableCount});
