begin;
-- keep only G1 and G2 on the ground floor; paid sales are kept
alter table orders alter column table_id drop not null;
insert into tables(name) values('G1'),('G2') on conflict (name) do nothing;
delete from orders where open and table_id in (select id from tables where name not in ('G1','G2') and name not like 'F%');
update orders set table_id=null where table_id in (select id from tables where name not in ('G1','G2') and name not like 'F%');
delete from tables where name not in ('G1','G2') and name not like 'F%';
commit;
