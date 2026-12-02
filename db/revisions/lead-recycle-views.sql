create view public.mmr_v2_pipeline_including_deleted with(security_invoker=true) as SELECT l.id,
    l.lead_no,
    l.tanggal_masuk,
    l.nama,
    l.telepon,
    l.telepon_normalized,
    l.sumber,
    l.kampanye,
    l.tipe_unit,
    l.budget,
    l.status,
    l.sales,
    l.next_followup,
    l.catatan,
    l.created_by,
    l.created_at,
    l.updated_at,
    COALESCE(b.status,
        CASE
            WHEN (m.source_snapshot ->> 'status'::text) = 'Closing/Booking'::text AND l.status <> 'Batal'::text AND NOT (EXISTS ( SELECT 1
               FROM mmr_v2_bookings h
              WHERE h.lead_id = l.id)) THEN 'Booking (riwayat)'::text
            ELSE l.status
        END) AS pipeline_status,
    b.id AS active_booking_id,
    m.legacy_id,
    m.source_snapshot ->> 'status'::text AS legacy_status,
    m.legacy_id IS NOT NULL AND l.status <> 'Batal'::text AND b.status IS DISTINCT FROM 'Akad'::text AND l.next_followup = ((m.source_snapshot ->> 'tanggal'::text)::date) AND NOT (EXISTS ( SELECT 1
           FROM mmr_v2_followups f
          WHERE f.lead_id = l.id)) AND NOT (EXISTS ( SELECT 1
           FROM mmr_v2_visits v
          WHERE v.lead_id = l.id)) AND NOT (EXISTS ( SELECT 1
           FROM mmr_v2_bookings h
          WHERE h.lead_id = l.id)) AS needs_followup_schedule
   FROM mmr_v2_leads l
     LEFT JOIN mmr_v2_bookings b ON b.lead_id = l.id AND b.status <> 'Batal'::text
     LEFT JOIN mmr_v2_legacy_map m ON m.lead_id = l.id;
grant select on public.mmr_v2_pipeline_including_deleted to authenticated;
revoke all on public.mmr_v2_pipeline_including_deleted from anon;
create or replace view public.mmr_v2_pipeline with(security_invoker=true) as select p.* from public.mmr_v2_pipeline_including_deleted p where not exists(select 1 from public.mmr_v2_lead_deletions d where d.lead_id=p.id and d.deleted_at is not null);
create view public.mmr_v2_deleted_leads with(security_invoker=true) as select p.*,d.deleted_at from public.mmr_v2_pipeline_including_deleted p join public.mmr_v2_lead_deletions d on d.lead_id=p.id where d.deleted_at is not null and exists(select 1 from public.profiles where id=(select auth.uid()) and active and role='admin');
grant select on public.mmr_v2_deleted_leads to authenticated;revoke all on public.mmr_v2_deleted_leads from anon;
create or replace view public.mmr_v2_social_metrics with(security_invoker=true) as  SELECT id,
    minggu,
    platform,
    posting,
    reach,
    engagement,
    klik,
    dm,
    biaya,
    created_by,
    created_at,
    updated_at,
    ( SELECT count(*) AS count
           FROM mmr_v2_pipeline l
          WHERE l.sumber = s.platform AND l.tanggal_masuk >= s.minggu AND l.tanggal_masuk < (s.minggu + 7)) AS organic_leads
   FROM mmr_v2_social s;
CREATE OR REPLACE FUNCTION public.mmr_v2_dashboard(p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;begin
 if p_from is null or p_to is null or p_to<p_from then raise exception 'Periode tidak valid';end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.active and p.role in ('admin','marketing')) then raise insufficient_privilege using message='Akun aktif diperlukan';end if;
 with cohort as materialized (
  select l.*,exists(select 1 from public.mmr_v2_all_visits v where v.lead_id=l.id) surveyed from public.mmr_v2_pipeline l where l.tanggal_masuk between p_from and p_to
 ), visits_p as materialized(select * from public.mmr_v2_all_visits where tanggal between p_from and p_to),
 social_p as materialized(select s.*,(select count(*) from public.mmr_v2_pipeline l where l.sumber=s.platform and l.tanggal_masuk>=s.minggu and l.tanggal_masuk<s.minggu+7) organic_leads from public.mmr_v2_social s where s.minggu between p_from and p_to),
 k as(select count(*) leads,count(*) filter(where surveyed) surveyed,count(*) filter(where pipeline_status in ('Booking','Akad','Booking (riwayat)')) booking,count(*) filter(where pipeline_status='Akad') akad,count(*) filter(where pipeline_status='Batal') batal,count(*) filter(where pipeline_status='Lead baru') baru from cohort)
 select jsonb_build_object(
 'kpi',(select to_jsonb(x) from(select k.*, (select count(*) from public.mmr_v2_pipeline where needs_followup_schedule and pipeline_status not in ('Akad','Batal')) pending_schedule,(select count(*) from cohort where pipeline_status='Booking (riwayat)') historical_booking, (select count(*) from visits_p) visits,(select coalesce(sum(biaya),0) from social_p) biaya,(select count(*) from public.mmr_v2_pipeline where pipeline_status not in ('Akad','Batal') and not needs_followup_schedule and next_followup<(now() at time zone 'Asia/Jakarta')::date) overdue,case when k.leads=0 then null else (select coalesce(sum(biaya),0) from social_p)/k.leads end cpl from k)x),
 'sources',coalesce((select jsonb_agg(to_jsonb(x) order by x.leads desc,x.sumber) from(select sumber,count(*) leads,count(*) filter(where surveyed) survei,count(*) filter(where pipeline_status in ('Booking','Akad','Booking (riwayat)')) booking,count(*) filter(where pipeline_status='Akad') akad from cohort group by sumber)x),'[]'::jsonb),
 'statuses',coalesce((select jsonb_agg(jsonb_build_array(pipeline_status,n) order by n desc,pipeline_status) from(select pipeline_status,count(*) n from cohort group by pipeline_status)x),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(jsonb_build_array(pembayaran,n) order by n desc,pembayaran) from(select payment pembayaran,count(*) n from(select b.pembayaran payment from public.mmr_v2_bookings b join cohort c on c.id=b.lead_id where b.status<>'Batal' union all select case when upper(replace(m.source_snapshot->>'pembayaran',' ',''))='KPR' then 'KPR' else coalesce(nullif(m.source_snapshot->>'pembayaran',''),'Belum dicatat') end from public.mmr_v2_legacy_map m join cohort c on c.id=m.lead_id where c.pipeline_status='Booking (riwayat)') payments_all group by payment)x),'[]'::jsonb),
 'sales',coalesce((select jsonb_agg(to_jsonb(x) order by x.leads desc,x.sales) from(select names.sales,(select count(*) from cohort c where c.sales=names.sales) leads,(select count(*) from visits_p v where v.sales=names.sales) visits,(select count(*) from cohort c where c.sales=names.sales and c.pipeline_status in ('Booking','Akad','Booking (riwayat)')) booking,(select count(*) from cohort c where c.sales=names.sales and c.pipeline_status='Akad') akad,(select count(*) from public.mmr_v2_pipeline c where c.sales=names.sales and c.pipeline_status not in ('Akad','Batal') and not c.needs_followup_schedule and c.next_followup<(now() at time zone 'Asia/Jakarta')::date) overdue from(select sales from public.mmr_v2_pipeline union select sales from visits_p)names)x),'[]'::jsonb),
 'objections',coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc,x.label) from(select coalesce(nullif(keberatan,''),'Tidak diisi') label,count(*) n from visits_p group by coalesce(nullif(keberatan,''),'Tidak diisi'))x),'[]'::jsonb),
 'interests',coalesce((select jsonb_agg(to_jsonb(x) order by x.n desc,x.label) from(select coalesce(minat,'Belum dicatat') label,count(*) n from visits_p group by coalesce(minat,'Belum dicatat'))x),'[]'::jsonb),
 'weeks',coalesce((select jsonb_agg(to_jsonb(x) order by x.minggu) from(select p_from+i*7 minggu,(select count(*) from public.mmr_v2_pipeline l where l.tanggal_masuk>=p_from+i*7 and l.tanggal_masuk<p_from+(i+1)*7) leads,(select count(*) from public.mmr_v2_all_visits v where v.tanggal>=p_from+i*7 and v.tanggal<p_from+(i+1)*7) visits from generate_series(0,7)i)x),'[]'::jsonb),
 'social',coalesce((select jsonb_agg(to_jsonb(x) order by x.platform) from(select platform,sum(posting) posting,sum(reach) reach,sum(engagement) engagement,sum(klik) klik,sum(dm) dm,sum(organic_leads) leads,sum(biaya) biaya,case when sum(organic_leads)=0 then null else sum(biaya)/sum(organic_leads) end cpl,case when sum(reach)=0 then null else sum(engagement)::numeric/sum(reach) end engagement_rate from social_p group by platform)x),'[]'::jsonb)
 ) into result;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.mmr_v2_period_bounds()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;begin
 if not exists(select 1 from public.profiles where id=auth.uid() and active and role in ('admin','marketing')) then raise insufficient_privilege using message='Akun aktif diperlukan';end if;
 select jsonb_build_object('from',coalesce(min(d),(now() at time zone 'Asia/Jakarta')::date),'to',greatest(coalesce(max(d),(now() at time zone 'Asia/Jakarta')::date),(now() at time zone 'Asia/Jakarta')::date)) into result
 from(select tanggal_masuk d from public.mmr_v2_pipeline union all select tanggal from public.mmr_v2_all_visits union all select minggu from public.mmr_v2_social)dates;
 return result;
end $function$;
