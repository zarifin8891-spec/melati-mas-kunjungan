import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// Snapshot of the deployed v3 function. All auth/storage mutations below are mocks.
const source=fs.readFileSync(new URL('./fixtures/admin-user-management-v3.ts',import.meta.url),'utf8').replace(/^import .*;$/gm,'').replace('body: unknown','body').replace(/(Deno\.env\.get\("[A-Z_]+"\))!/g,'$1');
function fixture({role='admin',active=true,valid=true}={}){
 let handle;const writes=[];
 const client={auth:{getUser:async()=>valid?{data:{user:{id:'synthetic-admin'}}}:{data:{user:null},error:Error('invalid')},admin:{createUser:async body=>{writes.push(body);return {data:{user:{id:'synthetic-new'}}};},updateUserById:async(id,body)=>{writes.push({id,body});return {};},deleteUser:async id=>{writes.push({delete:id});return {};}}},from:()=>({select(){return this;},eq(){return this;},single:async()=>({data:{role,active}}),upsert:async body=>{writes.push(body);return {};},update(){return {eq:async()=>({})};}})};
 vm.runInNewContext(source,{Request,Response,createClient:()=>client,Deno:{env:{get:()=> 'synthetic-test-only'},serve:fn=>{handle=fn;}}});
 return {writes,async run(body={},authorization='Bearer synthetic',method='POST'){const result=await handle(new Request('https://edge.test/admin-user-management',{method,headers:{...(authorization?{Authorization:authorization}:{}),'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})}));return {status:result.status,body:await result.json()};}};
}
test('user management denies missing and invalid sessions before mutation',async()=>{
 for(const [options,header]of [[{},''],[{valid:false},'Bearer invalid']]){const h=fixture(options);assert.equal((await h.run({action:'delete',user_id:'other'},header)).status,401);assert.equal(h.writes.length,0);}
});
test('marketing and inactive administrators cannot call user management',async()=>{
 for(const options of [{role:'marketing'},{active:false}]){const h=fixture(options);assert.equal((await h.run({action:'create',email:'test@example.invalid',password:'synthetic-password'})).status,403);assert.equal(h.writes.length,0);}
});
test('administrator cannot delete self or deactivate own authority',async()=>{
 for(const body of [{action:'delete',user_id:'synthetic-admin'},{action:'update',user_id:'synthetic-admin',role:'marketing'},{action:'update',user_id:'synthetic-admin',role:'admin',active:false}]){const h=fixture();assert.equal((await h.run(body)).status,400);assert.equal(h.writes.length,0);}
});
test('user management validates action and required fields before auth writes',async()=>{
 for(const body of [{action:'unknown'},{action:'create',email:'test@example.invalid',password:'123'},{action:'reset_password',user_id:'other',password:'123'}]){const h=fixture();assert.equal((await h.run(body)).status,400);assert.equal(h.writes.length,0);}
});
test('authorized synthetic create uses normalized email and least-default role',async()=>{
 const h=fixture();const r=await h.run({action:'create',email:'  TEST@EXAMPLE.INVALID  ',password:'synthetic-password',full_name:'  Synthetic user  ',role:'unexpected'});
 assert.equal(r.status,200);assert.equal(h.writes[0].email,'test@example.invalid');assert.equal(h.writes[1].role,'marketing');assert.equal(h.writes[1].full_name,'Synthetic user');assert(!JSON.stringify(r.body).includes('synthetic-password'));
});
test('user management rejects unsupported HTTP methods',async()=>{const h=fixture();assert.equal((await h.run({},'Bearer synthetic','GET')).status,405);assert.equal(h.writes.length,0);});
