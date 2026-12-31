alter table settings add column shop text default 'AL-BAIK',
  add column address text default '24-7-207/14/A/1, Darga Rd, NIT, Kazipet, Hanamkonda, Telangana 506004',
  add column gstin text default '', add column cgst numeric default 0 check (cgst between 0 and 20),
  add column sgst numeric default 0 check (sgst between 0 and 20);
alter table orders add column amount numeric;

create or replace function get_bill(t uuid) returns json language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); s settings; oid int; begin
  select * into s from settings where id=1;
  select id into oid from orders where table_id=r.id and open;
  return json_build_object('table', r.name, 'no', oid, 'upi', s.upi, 'shop', row_to_json(s),
    'items', coalesce((select json_agg(json_build_object('name',name,'price',price,'qty',qty) order by id)
      from items where order_id=oid), '[]'::json));
end $$;
