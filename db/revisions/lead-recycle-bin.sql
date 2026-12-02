-- Additive, reversible lead deletion. No customer rows are removed.
create table public.mmr_v2_lead_deletions(
 lead_id uuid primary key references public.mmr_v2_leads(id) on delete restrict,
 deleted_at timestamptz, deleted_by uuid references auth.users(id),
 restored_at timestamptz, restored_by uuid references auth.users(id)
);
alter table public.mmr_v2_lead_deletions enable row level security;
revoke all on public.mmr_v2_lead_deletions from anon,authenticated;
grant select,insert,update on public.mmr_v2_lead_deletions to authenticated;
create policy mmr_deleted_read on public.mmr_v2_lead_deletions for select to authenticated using(exists(select 1 from public.profiles where id=(select auth.uid()) and active and role in ('admin','marketing')));
create policy mmr_deleted_add on public.mmr_v2_lead_deletions for insert to authenticated with check(exists(select 1 from public.profiles where id=(select auth.uid()) and active and role='admin'));
create policy mmr_deleted_edit on public.mmr_v2_lead_deletions for update to authenticated using(exists(select 1 from public.profiles where id=(select auth.uid()) and active and role='admin')) with check(exists(select 1 from public.profiles where id=(select auth.uid()) and active and role='admin'));

create function public.mmr_v2_validate_lead_deletion() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where id=auth.uid() and active and role='admin') then raise exception 'Hanya Administrator yang dapat menghapus atau memulihkan lead';end if;
 if tg_op='UPDATE' and new.lead_id<>old.lead_id then raise exception 'Identitas lead tidak boleh diubah';end if;
 perform 1 from public.mmr_v2_leads where id=new.lead_id for update;
 if not found then raise exception 'Lead tidak ditemukan';end if;
 if new.deleted_at is not null then
  if exists(select 1 from public.mmr_v2_bookings where lead_id=new.lead_id and status<>'Batal') or exists(select 1 from public.mmr_v2_legacy_map m join public.mmr_v2_leads l on l.id=m.lead_id where m.lead_id=new.lead_id and m.source_snapshot->>'status'='Closing/Booking' and l.status<>'Batal') then
   raise exception 'Lead dengan booking aktif, akad, atau booking riwayat tidak dapat dihapus';
  end if;
  new.deleted_at=clock_timestamp();new.deleted_by=auth.uid();new.restored_at=null;new.restored_by=null;
 else
  if tg_op='INSERT' then raise exception 'Tidak ada penghapusan untuk dipulihkan';end if;
  new.deleted_by=old.deleted_by;new.restored_at=clock_timestamp();new.restored_by=auth.uid();
 end if;
 return new;
end $$;
revoke all on function public.mmr_v2_validate_lead_deletion() from public,anon,authenticated;
create trigger mmr_deletion_validate before insert or update on public.mmr_v2_lead_deletions for each row execute function public.mmr_v2_validate_lead_deletion();

create function public.mmr_v2_set_lead_deleted(p_id uuid,p_deleted boolean,p_updated_at timestamptz) returns void language plpgsql set search_path='' as $$
declare current_version timestamptz;
begin
 if p_deleted is null or not exists(select 1 from public.profiles where id=auth.uid() and active and role='admin') then raise exception 'Hanya Administrator yang dapat menghapus atau memulihkan lead';end if;
 select updated_at into current_version from public.mmr_v2_leads where id=p_id for update;
 if not found then raise exception 'Lead tidak ditemukan';end if;
 if current_version is distinct from p_updated_at then raise exception 'Data berubah. Muat ulang sebelum melanjutkan';end if;
 if p_deleted then
  if exists(select 1 from public.mmr_v2_lead_deletions where lead_id=p_id and deleted_at is not null) then raise exception 'Lead sudah dihapus';end if;
  insert into public.mmr_v2_lead_deletions(lead_id,deleted_at) values(p_id,clock_timestamp()) on conflict(lead_id) do update set deleted_at=excluded.deleted_at;
 else
  update public.mmr_v2_lead_deletions set deleted_at=null where lead_id=p_id and deleted_at is not null;
  if not found then raise exception 'Lead tidak berada di daftar dihapus';end if;
 end if;
end $$;
revoke all on function public.mmr_v2_set_lead_deleted(uuid,boolean,timestamptz) from public,anon;
grant execute on function public.mmr_v2_set_lead_deleted(uuid,boolean,timestamptz) to authenticated;

create function public.mmr_v2_guard_deleted_lead() returns trigger language plpgsql set search_path='' as $$
declare target uuid;
begin
 if tg_table_name='mmr_v2_leads' then target=new.id;else target=new.lead_id;end if;
 perform 1 from public.mmr_v2_leads where id=target for update;
 if exists(select 1 from public.mmr_v2_lead_deletions where lead_id=target and deleted_at is not null) then raise exception 'Lead telah dihapus. Pulihkan terlebih dahulu';end if;
 return new;
end $$;
revoke all on function public.mmr_v2_guard_deleted_lead() from public,anon,authenticated;
create trigger aa_mmr_deleted_lead before update on public.mmr_v2_leads for each row execute function public.mmr_v2_guard_deleted_lead();
create trigger aa_mmr_deleted_lead before insert or update on public.mmr_v2_followups for each row execute function public.mmr_v2_guard_deleted_lead();
create trigger aa_mmr_deleted_lead before insert or update on public.mmr_v2_visits for each row execute function public.mmr_v2_guard_deleted_lead();
create trigger aa_mmr_deleted_lead before insert or update on public.mmr_v2_bookings for each row execute function public.mmr_v2_guard_deleted_lead();
