-- Safe to run more than once. Run after database.sql (already done).
begin;
alter table orders alter column table_id drop not null;
update orders o set table_id=k.keep from (select id, min(id) over (partition by name) keep from tables) k where o.table_id=k.id and k.id<>k.keep and not o.open;
delete from tables where id not in (select min(id) from tables group by name);
update tables t set name='G'||(x.n+x.top) from (select id, row_number() over (order by id) n,
  (select coalesce(max(substr(name,2)::int),0) from tables where name ~ '^G[0-9]+$') top from tables where name like 'Table %') x where t.id=x.id;
alter table tables drop constraint if exists one_name;
alter table tables add constraint one_name unique (name);
alter table settings add column if not exists shop text default 'AL-BAIK', add column if not exists address text default '', add column if not exists gstin text default '',
  add column if not exists cgst numeric default 0, add column if not exists sgst numeric default 0, add column if not exists kot int default 0, add column if not exists kot_day date;
alter table orders add column if not exists amount numeric, add column if not exists customer text, add column if not exists bill_no int,
  add column if not exists token int, add column if not exists ready_at timestamptz, add column if not exists paid_claim bool not null default false;
update settings set shop='AL-BAIK : HANAMKONDA', address='Hno 24-7-207/14/A/1, Dargah Road, NIT Kazipet Mandal, Hanamkonda District, Telangana', cgst=2.5, sgst=2.5 where shop='AL-BAIK';
update settings set gstin='36ACLFA6545R1ZL' where coalesce(gstin,'')='';
create sequence if not exists bill_seq;

create or replace function number_order() returns trigger language plpgsql security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; begin
  update orders set bill_no=nextval('bill_seq'),
    token=(select coalesce(max(token),0)+1 from orders where open or (paid_at at time zone 'Asia/Kolkata')::date=today)
  where id=new.id; return null; end $$;
drop trigger if exists number_order on orders;
create trigger number_order after insert on orders for each row execute function number_order();
create or replace function reset_flags() returns trigger language plpgsql security definer set search_path=public as $$
begin update orders set ready_at=null, paid_claim=false where id=new.order_id; return null; end $$;
drop trigger if exists reset_flags on items;
create trigger reset_flags after insert on items for each row execute function reset_flags();
create or replace function next_kot() returns int language plpgsql security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; n int; begin
  if not is_admin() then raise 'not allowed'; end if;
  update settings set kot=case when kot_day=today then kot+1 else 1 end, kot_day=today where id=1 returning kot into n;
  return n; end $$;

drop function if exists place_order(uuid, jsonb);
create or replace function place_order(t uuid, cart jsonb, who text default '') returns void language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); oid int; begin
  if jsonb_array_length(cart) not between 1 and 50 then raise 'bad cart'; end if;
  insert into orders(table_id) values(r.id) on conflict (table_id) where open do update set bill_requested=false returning id into oid;
  update orders set customer=left(trim(who),40) where id=oid and trim(who)<>'';
  insert into items(order_id,name,price,qty) select oid, m.name, m.price, (c->>'qty')::int
    from jsonb_array_elements(cart) c join menu m on m.id=(c->>'id')::int and m.active;
end $$;
create or replace function claim_paid(t uuid) returns void language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); begin update orders set paid_claim=true where table_id=r.id and open; end $$;
create or replace function get_bill(t uuid) returns json language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); s settings; o orders; begin
  select * into s from settings where id=1;
  select * into o from orders where table_id=r.id and open;
  return json_build_object('table', r.name, 'no', o.bill_no, 'token', o.token, 'name', o.customer, 'upi', s.upi, 'shop', row_to_json(s),
    'ready', o.ready_at, 'claimed', o.paid_claim,
    'items', coalesce((select json_agg(json_build_object('name',name,'price',price,'qty',qty) order by id) from items where order_id=o.id), '[]'::json));
end $$;
notify pgrst, 'reload schema';
commit;
