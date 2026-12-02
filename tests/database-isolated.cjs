// Real PostgreSQL (PGlite), schema-only fixture. Never connects to Supabase.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const q=s=>'"'+s.replaceAll('"','""')+'"';
const lit=s=>"'"+s.replaceAll("'","''")+"'";
test('isolated database: pipeline mutations and role boundaries',async t=>{
 const modulePath=process.env.MMR_PGLITE_MODULE;
 assert(modulePath,'Set MMR_PGLITE_MODULE to the installed @electric-sql/pglite module');
 const {PGlite}=await import(pathToFileURL(modulePath).href);
 const db=new PGlite();t.after(()=>db.close());
 const schema=JSON.parse(fs.readFileSync(new URL('./fixtures/schema-20261201.json',pathToFileURL(__filename)),'utf8'));
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema public,auth to anon,authenticated,service_role;
 grant execute on function auth.uid() to anon,authenticated,service_role;set check_function_bodies=off;`);
 for(const table of schema.tables){
  const columns=schema.columns.filter(c=>c.relname===table.name).map(c=>q(c.attname)+' '+c.typ+(c.attidentity?' generated '+(c.attidentity==='a'?'always':'by default')+' as identity':c.attgenerated?' generated always as ('+c.expr+') stored':c.expr?' default '+c.expr:'')+(c.attnotnull?' not null':''));
  await db.exec('create table public.'+q(table.name)+' ('+columns.join(',')+')');
 }
 for(const foreign of [false,true])for(const c of schema.constraints.filter(c=>c.definition.startsWith('FOREIGN KEY')===foreign))await db.exec('alter table public.'+q(c.table)+' add constraint '+q(c.name)+' '+c.definition);
 for(const index of schema.indexes)await db.exec(index);
 for(const view of schema.views.sort((a,b)=>a.name.localeCompare(b.name)))await db.exec('create view public.'+q(view.name)+' with(security_invoker=true) as '+view.definition);
 for(const f of schema.functions){await db.exec(f.definition);await db.exec('revoke all on function public.'+f.identity+' from public');for(const acl of f.acl||[]){const grantee=acl.slice(0,acl.indexOf('='));await db.exec('grant execute on function public.'+f.identity+' to '+(grantee?q(grantee):'public'));}}
 for(const trigger of schema.triggers)await db.exec(trigger);
 for(const table of schema.tables)if(table.rls)await db.exec('alter table public.'+q(table.name)+' enable row level security');
 for(const p of schema.policies)await db.exec('create policy '+q(p.policyname)+' on public.'+q(p.tablename)+' as '+p.permissive+' for '+p.cmd+' to '+p.roles.map(q).join(',')+(p.qual?' using ('+p.qual+')':'')+(p.with_check?' with check ('+p.with_check+')':''));
 for(const g of schema.grants)await db.exec('grant '+g.privilege_type+' on public.'+q(g.table_name)+' to '+q(g.grantee));
 for(const g of schema.column_grants)await db.exec('grant '+g.privilege_type+' ('+q(g.attname)+') on public.'+q(g.relname)+' to '+q(g.rolname));
 await db.exec('grant usage,select on all sequences in schema public to authenticated,service_role');
 for(const file of ['lead-recycle-bin.sql','lead-recycle-views.sql'])await db.exec(fs.readFileSync(new URL('../db/revisions/'+file,pathToFileURL(__filename)),'utf8'));
 const users={admin:randomUUID(),marketing:randomUUID(),inactive:randomUUID(),unknown:randomUUID()};
 for(const [role,id] of Object.entries(users)){await db.query('insert into auth.users(id) values($1)',[id]);if(role!=='unknown')await db.query('insert into profiles(id,role,active,full_name,email) values($1,$2,$3,$4,$5)',[id,role==='admin'?'admin':'marketing',role!=='inactive','Synthetic '+role,role+'@example.invalid']);}
 const ids={lead:randomUUID(),other:randomUUID(),book:randomUUID()};
 await db.query("insert into mmr_v2_leads(id,tanggal_masuk,nama,telepon,sumber,sales,next_followup,created_by) values($1,'2026-12-01','Synthetic consumer','081234567890','Instagram','Test Sales','2026-12-02',$2),($3,'2026-12-01','Other synthetic','081234567891','Walk-in','Test Sales','2026-12-02',$2)",[ids.lead,users.admin,ids.other]);
 async function actor(role,fn){await db.exec('begin');try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[users[role]||'']);await db.exec('set local role '+(role==='anon'?'anon':'authenticated'));await fn();}finally{await db.exec('rollback');}}
 async function visit(id=ids.lead,date='2026-12-02'){return db.query("insert into mmr_v2_visits(lead_id,tanggal,sales,unit,minat,next_followup,created_by) values($1,$2,'Test Sales','A-01','Tinggi',$2,auth.uid())",[id,date]);}
 async function booking(id=ids.lead,unit='A-01'){return db.query("insert into mmr_v2_bookings(id,lead_id,tanggal,unit,pembayaran,nominal_booking,next_followup,created_by) values($1,$2,'2026-12-03',$3,'KPR',1000000,'2026-12-04',auth.uid())",[randomUUID(),id,unit]);}
 await t.test('marketing creates lead and follow-up, retaining creator and next schedule',()=>actor('marketing',async()=>{
  const id=randomUUID();await db.query("insert into mmr_v2_leads(id,tanggal_masuk,nama,telepon,sumber,sales,next_followup,created_by) values($1,'2026-12-01','Synthetic new','081234567899','Instagram','Test Sales','2026-12-02',auth.uid())",[id]);
  await db.query("insert into mmr_v2_followups(lead_id,tanggal,metode,hasil,next_followup,created_by) values($1,'2026-12-02','WhatsApp','Synthetic contact','2026-12-04',auth.uid())",[id]);
  const {rows:[r]}=await db.query('select status,next_followup::text,created_by from mmr_v2_leads where id=$1',[id]);assert.equal(r.status,'Dihubungi');assert.equal(r.next_followup,'2026-12-04');assert.equal(r.created_by,users.marketing);
 }));
 await t.test('visit advances status and booking advances pipeline',()=>actor('marketing',async()=>{await visit();await booking();const {rows:[r]}=await db.query('select pipeline_status from mmr_v2_pipeline where id=$1',[ids.lead]);assert.equal(r.pipeline_status,'Booking');}));
 await t.test('akad completes existing booking atomically',()=>actor('marketing',async()=>{await visit();await booking();const {rows:[b]}=await db.query('select id from mmr_v2_bookings where lead_id=$1',[ids.lead]);await db.query("insert into mmr_v2_akad(booking_id,tanggal,nomor_referensi,created_by) values($1,'2026-12-04','SYNTHETIC-01',auth.uid())",[b.id]);const {rows:[r]}=await db.query('select pipeline_status from mmr_v2_pipeline where id=$1',[ids.lead]);assert.equal(r.pipeline_status,'Akad');}));
 await t.test('booking without visit is rejected',()=>actor('marketing',()=>assert.rejects(booking(),/kunjungan/)));
 await t.test('visit before intake is rejected',()=>actor('marketing',()=>assert.rejects(visit(ids.lead,'2026-11-30'),/mendahului/)));
 await t.test('duplicate active lead booking is rejected',()=>actor('marketing',async()=>{await visit();await booking();await assert.rejects(booking(ids.lead,'B-01'),/tersedia|unique/);}));
 await t.test('same unit with different case cannot be booked twice',()=>actor('marketing',async()=>{await visit();await visit(ids.other);await booking();await assert.rejects(booking(ids.other,'a-01'),/unique|duplicate/);}));
 await t.test('marketing cannot cancel booking',()=>actor('marketing',async()=>{await visit();await booking();await assert.rejects(db.query("update mmr_v2_bookings set status='Batal',alasan_batal='Synthetic cancellation' where lead_id=$1",[ids.lead]),/administrator/);}));
 await t.test('administrator cancellation records actor and reason',()=>actor('admin',async()=>{await visit();await booking();await db.query("update mmr_v2_bookings set status='Batal',alasan_batal='Synthetic cancellation' where lead_id=$1",[ids.lead]);const {rows:[r]}=await db.query('select status,cancelled_by from mmr_v2_bookings where lead_id=$1',[ids.lead]);assert.equal(r.status,'Batal');assert.equal(r.cancelled_by,users.admin);}));
 await t.test('akad before booking date is rejected',()=>actor('marketing',async()=>{await visit();await booking();const {rows:[b]}=await db.query('select id from mmr_v2_bookings where lead_id=$1',[ids.lead]);await assert.rejects(db.query("insert into mmr_v2_akad(booking_id,tanggal,nomor_referensi,created_by) values($1,'2026-12-01','SYNTHETIC-BAD',auth.uid())",[b.id]),/mendahului/);}));
 await t.test('direct status update cannot fake akad',()=>actor('marketing',async()=>{await visit();await booking();await assert.rejects(db.query("update mmr_v2_bookings set status='Akad' where lead_id=$1",[ids.lead]),/form Akad/);}));
 await t.test('marketing cannot elevate own profile authority',()=>actor('marketing',()=>assert.rejects(db.query("update profiles set role='admin' where id=auth.uid()"),/hak akses/)));
 await t.test('inactive and unknown users cannot read CRM records',async()=>{for(const role of ['inactive','unknown'])await actor(role,async()=>{assert.equal((await db.query('select * from mmr_v2_pipeline')).rows.length,0);});});
 await t.test('inactive user cannot insert leads',()=>actor('inactive',()=>assert.rejects(db.query("insert into mmr_v2_leads(tanggal_masuk,nama,telepon,sumber,sales,next_followup,created_by) values('2026-12-01','Denied','081234567899','Instagram','Test','2026-12-02',auth.uid())"),/row-level security/)));
 await t.test('anonymous users cannot read pipeline',()=>actor('anon',()=>assert.rejects(db.query('select * from mmr_v2_pipeline'),/permission denied/)));
 await t.test('browser roles cannot read stored Meta tokens',()=>actor('admin',()=>assert.rejects(db.query('select * from mmr_v2_meta_connections'),/permission denied/)));
 await t.test('lead creator identity cannot be reassigned',()=>actor('marketing',async()=>{await assert.rejects(db.query('update mmr_v2_leads set created_by=$1 where id=$2',[users.marketing,ids.lead]),/Identitas/);}));
 await t.test('browser role cannot delete lead history',()=>actor('marketing',()=>assert.rejects(db.query('delete from mmr_v2_leads where id=$1',[ids.lead]),/permission denied/)));
 await t.test('active booking prevents direct lead cancellation',()=>actor('marketing',async()=>{await visit();await booking();await assert.rejects(db.query("update mmr_v2_leads set status='Batal' where id=$1",[ids.lead]),/Status closing/);}));
 await t.test('follow-up is closed after akad',()=>actor('marketing',async()=>{await visit();await booking();const {rows:[b]}=await db.query('select id from mmr_v2_bookings where lead_id=$1',[ids.lead]);await db.query("insert into mmr_v2_akad(booking_id,tanggal,nomor_referensi,created_by) values($1,'2026-12-04','SYNTHETIC-END',auth.uid())",[b.id]);await assert.rejects(db.query("insert into mmr_v2_followups(lead_id,tanggal,metode,hasil,next_followup,created_by) values($1,'2026-12-05','WhatsApp','Should fail','2026-12-06',auth.uid())",[ids.lead]),/akad|Akad/);}));
 await t.test('admin deletion preserves row and history, excludes dashboard leads, and restores',()=>actor('admin',async()=>{
  await visit();const version=(await db.query('select updated_at from mmr_v2_leads where id=$1',[ids.lead])).rows[0].updated_at;
  await db.query('select mmr_v2_set_lead_deleted($1,true,$2)',[ids.lead,version]);
  assert.equal((await db.query('select count(*)::int n from mmr_v2_leads')).rows[0].n,2);
  assert.equal((await db.query('select count(*)::int n from mmr_v2_pipeline')).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from mmr_v2_visits')).rows[0].n,1);
  assert.equal((await db.query('select count(*)::int n from mmr_v2_deleted_leads')).rows[0].n,1);
  const dashboard=(await db.query("select mmr_v2_dashboard('2026-12-01','2026-12-31') d")).rows[0].d;assert.equal(dashboard.kpi.leads,1);assert.equal(dashboard.weeks[0].leads,1);
  await db.query('select mmr_v2_set_lead_deleted($1,false,$2)',[ids.lead,version]);assert.equal((await db.query('select count(*)::int n from mmr_v2_pipeline')).rows[0].n,2);
 }));
 await t.test('marketing cannot delete through RPC',()=>actor('marketing',()=>assert.rejects(db.query('select mmr_v2_set_lead_deleted($1,true,now())',[ids.lead]),/Administrator/)));
 await t.test('marketing cannot bypass deletion RPC with direct insert',()=>actor('marketing',()=>assert.rejects(db.query('insert into mmr_v2_lead_deletions(lead_id,deleted_at) values($1,now())',[ids.lead]),/Administrator|row-level/)));
 await t.test('inactive users cannot delete',()=>actor('inactive',()=>assert.rejects(db.query('select mmr_v2_set_lead_deleted($1,true,now())',[ids.lead]),/Administrator/)));
 await t.test('stale deletion cannot hide changed data',()=>actor('admin',()=>assert.rejects(db.query("select mmr_v2_set_lead_deleted($1,true,'2000-01-01')",[ids.lead]),/Data berubah/)));
 await t.test('active booking protects lead from deletion',()=>actor('admin',async()=>{await visit();await booking();const version=(await db.query('select updated_at from mmr_v2_leads where id=$1',[ids.lead])).rows[0].updated_at;await assert.rejects(db.query('select mmr_v2_set_lead_deleted($1,true,$2)',[ids.lead,version]),/booking aktif/);}));
 await t.test('deleted lead cannot receive new follow-up',()=>actor('admin',async()=>{const version=(await db.query('select updated_at from mmr_v2_leads where id=$1',[ids.lead])).rows[0].updated_at;await db.query('select mmr_v2_set_lead_deleted($1,true,$2)',[ids.lead,version]);await assert.rejects(db.query("insert into mmr_v2_followups(lead_id,tanggal,metode,hasil,next_followup,created_by) values($1,'2026-12-02','WhatsApp','Test','2026-12-03',auth.uid())",[ids.lead]),/Pulihkan/);}));
 await t.test('all synthetic transactions roll back',async()=>{assert.equal((await db.query('select * from mmr_v2_leads')).rows.length,2);assert.equal((await db.query('select * from mmr_v2_bookings')).rows.length,0);assert.equal((await db.query('select * from mmr_v2_akad')).rows.length,0);});
 // Audit observation, not a security pass: reproduce existing auto-provisioning.
 // This insert is local only and models a user after Auth verifies their email.
 await db.exec('alter table auth.users add column email text, add column raw_user_meta_data jsonb default '+lit('{}')+'::jsonb');
 await db.exec(fs.readFileSync('tests/fixtures/handle-new-user-20261201.sql','utf8'));
 await db.exec('create trigger synthetic_signup after insert on auth.users for each row execute function public.handle_new_user()');
 await db.exec('begin');
 try{
  const signupId=randomUUID();
  await db.query('insert into auth.users(id,email) values($1,$2)',[signupId,'signup-observation@example.invalid']);
  const {rows:[profile]}=await db.query('select role,active from profiles where id=$1',[signupId]);
  assert.equal(profile.role,'marketing');assert.equal(profile.active,true);
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[signupId]);await db.exec('set local role authenticated');
  const visible=(await db.query('select id from mmr_v2_leads')).rows.length;
  assert.equal(visible,2);
  t.diagnostic('OPEN AUDIT FINDING: legacy automatic active Marketing profile can read CRM after public signup; public signup retained by owner decision after disclosure. No live signup was performed.');
 }finally{await db.exec('rollback');}

});
