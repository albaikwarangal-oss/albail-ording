begin;
-- remove duplicate tables, rename to G1, G2...
update orders o set table_id=k.keep from (select id, min(id) over (partition by name) keep from tables) k where o.table_id=k.id and k.id<>k.keep;
delete from tables where id not in (select min(id) from tables group by name);
update tables t set name='G'||x.n from (select id, row_number() over (order by id) n from tables where name like 'Table %') x where t.id=x.id;
alter table tables drop constraint if exists one_name;
alter table tables add constraint one_name unique (name);

update settings set shop='AL-BAIK : HANAMKONDA', address='Hno 24-7-207/14/A/1, Dargah Road, NIT Kazipet Mandal, Hanamkonda District, Telangana', cgst=2.5, sgst=2.5;
update settings set gstin='36ACLFA6545R1ZL' where coalesce(gstin,'')='';
alter table settings add column kot int default 0, add column kot_day date;
alter table orders add column customer text, add column bill_no int, add column token int;
create sequence bill_seq;
create function number_order() returns trigger language plpgsql security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; begin
  update orders set bill_no=nextval('bill_seq'),
    token=(select coalesce(max(token),0)+1 from orders where (paid_at is null and open) or (paid_at at time zone 'Asia/Kolkata')::date=today)
  where id=new.id; return null; end $$;
create trigger number_order after insert on orders for each row execute function number_order();

create function next_kot() returns int language plpgsql security definer set search_path=public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date; n int; begin
  if not is_admin() then raise 'not allowed'; end if;
  update settings set kot=case when kot_day=today then kot+1 else 1 end, kot_day=today where id=1 returning kot into n;
  return n; end $$;

drop function place_order(uuid, jsonb);
create function place_order(t uuid, cart jsonb, who text default '') returns void language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); oid int; begin
  if jsonb_array_length(cart) not between 1 and 50 then raise 'bad cart'; end if;
  insert into orders(table_id) values(r.id) on conflict (table_id) where open do update set bill_requested=false returning id into oid;
  update orders set customer=left(trim(who),40) where id=oid and trim(who)<>'';
  insert into items(order_id,name,price,qty) select oid, m.name, m.price, (c->>'qty')::int
    from jsonb_array_elements(cart) c join menu m on m.id=(c->>'id')::int and m.active;
end $$;

create or replace function get_bill(t uuid) returns json language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); s settings; o orders; begin
  select * into s from settings where id=1;
  select * into o from orders where table_id=r.id and open;
  return json_build_object('table', r.name, 'no', o.bill_no, 'token', o.token, 'name', o.customer, 'upi', s.upi, 'shop', row_to_json(s),
    'items', coalesce((select json_agg(json_build_object('name',name,'price',price,'qty',qty) order by id) from items where order_id=o.id), '[]'::json));
end $$;
commit;
