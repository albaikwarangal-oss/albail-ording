-- Run once, after final.sql
alter table menu add column if not exists image text;
insert into storage.buckets(id,name,public) values('menu','menu',true) on conflict (id) do nothing;
drop policy if exists "staff menu photos" on storage.objects;
create policy "staff menu photos" on storage.objects for insert to authenticated with check (bucket_id='menu' and public.is_admin());
notify pgrst, 'reload schema';
