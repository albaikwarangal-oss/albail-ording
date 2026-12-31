create table tables(id serial primary key, name text not null, token uuid not null unique default gen_random_uuid());
create table menu(id serial primary key, category text, name text, price int not null, veg bool default false, active bool default true);
create table orders(id serial primary key, table_id int not null references tables, open bool not null default true, bill_requested bool not null default false, paid_at timestamptz);
create unique index one_open on orders(table_id) where open;
create table items(id serial primary key, order_id int not null references orders on delete cascade, name text, price int, qty int check (qty between 1 and 20), sent bool not null default false);
create table settings(id int primary key, upi text default '');
create table admins(user_id uuid primary key references auth.users);
insert into settings(id) values(1);
insert into tables(name) values('Table 1'),('Table 2');

create function is_admin() returns bool language sql security definer set search_path=public as $$ select exists(select 1 from admins where user_id=auth.uid()) $$;
do $$ declare t text; begin
  foreach t in array array['tables','menu','orders','items','settings','admins'] loop
    execute format('alter table %I enable row level security', t);
    if t<>'admins' then execute format('create policy staff on %I for all to authenticated using (is_admin()) with check (is_admin())', t); end if;
  end loop;
end $$;

-- Customers can only use these four functions
create function get_menu() returns setof menu language sql security definer set search_path=public as $$ select * from menu where active order by id $$;
create function table_of(t uuid) returns tables language plpgsql security definer set search_path=public as $$
declare r tables; begin select * into r from tables where token=t; if r.id is null then raise 'invalid table'; end if; return r; end $$;
create function get_bill(t uuid) returns json language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); begin
  return json_build_object('table', r.name, 'upi', (select upi from settings where id=1),
    'items', coalesce((select json_agg(json_build_object('name',i.name,'price',i.price,'qty',i.qty) order by i.id)
      from items i join orders o on o.id=i.order_id where o.table_id=r.id and o.open), '[]'::json));
end $$;
create function place_order(t uuid, cart jsonb) returns void language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); oid int; begin
  if jsonb_array_length(cart) not between 1 and 50 then raise 'bad cart'; end if;
  insert into orders(table_id) values(r.id) on conflict (table_id) where open do update set bill_requested=false returning id into oid;
  insert into items(order_id,name,price,qty) select oid, m.name, m.price, (c->>'qty')::int
    from jsonb_array_elements(cart) c join menu m on m.id=(c->>'id')::int and m.active;
end $$;
create function ask_bill(t uuid) returns void language plpgsql security definer set search_path=public as $$
declare r tables := table_of(t); begin update orders set bill_requested=true where table_id=r.id and open; end $$;
revoke execute on function table_of(uuid) from public, anon, authenticated;

-- Menu: "name:price" pairs
insert into menu(category,name,price,veg)
select c, split_part(x,':',1), split_part(x,':',2)::int, split_part(x,':',1) ~* '(veg|paneer|fries)' and split_part(x,':',1) !~* '(chicken|bbq|tandoori|special)'
from (values
('Chicken','Broast Chicken 2 pcs:219,Strips 3 pcs:145,Strips 7 pcs:279,Strips 10 pcs:445,Mini Chicken Popcorn:109,Large Chicken Popcorn:169,Chicken Cheese Popcorn:219,Nuggets 8 pcs:165,Nuggets 12 pcs:245,Nuggets 20 pcs:389,Wings 4 pcs:135,Wings 6 pcs:189,Wings 8 pcs:255,Wings 10 pcs:279'),
('Dips and extras','Peri Peri Dip:20,Mayonnaise Dip:20,Garlic Dip:20,Extra Bun:20'),
('Wraps','Veg Wrap:134,Veg Wrap Combo:175,Chicken Wrap:159,Chicken Wrap Combo:195,Mexican Wrap:179,Mexican Wrap Combo:199,Fiery Chicken Wrap:179,Fiery Chicken Wrap Combo:195,Special Chicken Wrap:189,Special Chicken Wrap Combo:219'),
('Shawarma','Chicken Shawarma:169,Chicken Shawarma Combo:189,Al-Baik Special Shawarma:189,Al-Baik Special Shawarma Combo:219,Mini Chicken Shawarma:79,Mini Chicken Shawarma Combo:109,Broast Shawarma:179,Broast Shawarma Combo:219'),
('Burgers','Veg Burger:110,Veg Burger Combo:167,Zinger Chicken Burger:145,Zinger Chicken Burger Combo:189,Albaik Special Burger:179,Albaik Special Burger Combo:224,Grilled Chicken Burger:159,Grilled Chicken Burger Combo:199,Big Daddy Chicken Burger:199,Big Daddy Chicken Burger Combo:259'),
('Salads','Chicken Salad:145,Chicken Zero Calorie Salad:175,Veg Salad:129,Paneer Salad:167'),
('Fries','Regular Fries:66,Larger Fries:110,Spicy Fries:90,Peri Peri Fries:110,Cheese Fries:135,Chicken Cheese Loaded Fries:225,BBQ Loaded Fries:199,Tandoori Loaded Fries:199,Albaik Special Loaded Fries:225'),
('Mocktails','Virgin Mojito:69,Blue Curacao:69,Green Apple:69,Hazelnut:69,Green Mint:69,Strawberry:69,Lime Soda:69'),
('Buckets','Crispy Bucket Large:569,Crispy Bucket Small:369,Crispy Mixed Bucket:749,Crispy Jumbo Bucket:1499,Crispy Legs Bucket Small:399,Crispy Legs Bucket Large:599,Crispy Full Wings Bucket:479,Crispy Small Wings Bucket:240,Variety Bucket:669,Friends Bucket:951,Big Bucket:1005,Korean Wings 4 pcs:219,Korean Wings 10 pcs:549,London Lolly 4 pcs:279'),
('Meal boxes','Zinger Meal Box:279,Wrap Meal Box:279,Broast Meal Box:279,Boneless Meal Box:479,Fish Meal Box:425,Veg Zinger Meal Box:279')
) v(c,list), unnest(string_to_array(list,',')) x;
