create extension if not exists pgcrypto;

create table if not exists public.menu_items (
  id bigint primary key,
  name text not null,
  category text not null default '',
  section text not null default '',
  price integer not null check (price >= 0),
  diet text not null default 'unknown',
  available boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text,
  order_type text not null default 'dine_in',
  table_number text,
  subtotal integer not null check (subtotal >= 0),
  delivery_fee integer not null check (delivery_fee >= 0),
  total integer not null check (total >= 0),
  payment_method text not null check (payment_method in ('online_ui','cod','counter')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','cod_due')),
  order_status text not null default 'received'
    check (order_status in ('received','confirmed','preparing','out_for_delivery','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrate databases created from the earlier gateway-enabled draft.
alter table public.orders alter column delivery_address drop not null;
alter table public.orders add column if not exists order_type text not null default 'dine_in';
alter table public.orders add column if not exists table_number text;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders drop constraint if exists orders_order_type_check;
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders drop constraint if exists orders_order_status_check;

update public.orders
set payment_method = 'online_ui'
where payment_method = 'razorpay';

update public.orders
set payment_status = case when payment_method = 'cod' then 'cod_due' else 'unpaid' end,
    order_status = 'received'
where true;

alter table public.orders
  alter column payment_status set default 'unpaid',
  alter column order_status set default 'received',
  add constraint orders_payment_method_check check (payment_method in ('online_ui','cod','counter')),
  add constraint orders_order_type_check check (order_type in ('dine_in','home_delivery')),
  add constraint orders_payment_status_check check (payment_status in ('unpaid','cod_due')),
  add constraint orders_order_status_check check (order_status in ('received','confirmed','preparing','out_for_delivery','delivered','cancelled'));

alter table public.orders drop column if exists razorpay_order_id;
alter table public.orders drop column if exists razorpay_payment_id;

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id bigint not null references public.menu_items(id),
  item_name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity between 1 and 20),
  line_total integer not null check (line_total >= 0)
);

create index if not exists orders_user_created_idx
  on public.orders(user_id, created_at desc);
create index if not exists order_items_order_idx
  on public.order_items(order_id);
create index if not exists order_items_menu_item_idx
  on public.order_items(menu_item_id);

alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Customers can read their own orders" on public.orders;
create policy "Customers can read their own orders"
  on public.orders for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Customers can read items in their own orders" on public.order_items;
create policy "Customers can read items in their own orders"
  on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.user_id = (select auth.uid())
  ));

-- No browser role can insert or change menu prices, orders, or payment state.
revoke all on public.menu_items from anon, authenticated;
revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

drop function if exists public.create_customer_order(uuid,text,text,text,text,jsonb);

create or replace function public.create_customer_order(
  p_user_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_order_type text,
  p_table_number text,
  p_payment_method text,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_item jsonb;
  v_menu public.menu_items%rowtype;
  v_quantity integer;
  v_subtotal integer := 0;
  v_delivery_fee integer := 0;
  v_table_number text := nullif(trim(coalesce(p_table_number, '')), '');
  v_total integer := 0;
  v_item_count integer := 0;
  v_result_items jsonb := '[]'::jsonb;
begin
  if p_user_id is null then raise exception 'A signed-in customer is required'; end if;
  if (select auth.uid()) is distinct from p_user_id then
    raise exception 'You can only create orders for your own account' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_customer_name, ''))) < 2 then raise exception 'Enter your name'; end if;
  if length(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g')) < 10 then raise exception 'Enter a valid phone number'; end if;
  if p_order_type is distinct from 'dine_in' then raise exception 'Only dine-in orders can be placed here. For home delivery, please call the restaurant.'; end if;
  if length(coalesce(v_table_number, '')) > 20 then raise exception 'Table number must be 20 characters or fewer'; end if;
  if p_payment_method is distinct from 'counter' then raise exception 'Please choose payment at the reception counter'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 40 then
    raise exception 'Your bag is empty or contains too many items';
  end if;

  insert into public.orders (
    id, user_id, customer_name, customer_phone, delivery_address,
    order_type, table_number,
    subtotal, delivery_fee, total, payment_method, payment_status, order_status
  ) values (
    v_order_id, p_user_id, trim(p_customer_name), trim(p_customer_phone), null,
    'dine_in', v_table_number,
    0, 0, 0, 'counter', 'unpaid', 'received'
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then raise exception 'Item quantity is invalid'; end if;

    select * into v_menu
    from public.menu_items
    where id = (v_item->>'id')::bigint and available = true and diet <> 'nonveg'
    for share;

    if not found then raise exception 'A menu item is unavailable. Refresh your bag and try again'; end if;

    v_subtotal := v_subtotal + (v_menu.price * v_quantity);
    v_item_count := v_item_count + v_quantity;

    insert into public.order_items (
      order_id, menu_item_id, item_name, unit_price, quantity, line_total
    ) values (
      v_order_id, v_menu.id, v_menu.name, v_menu.price, v_quantity, v_menu.price * v_quantity
    );

    v_result_items := v_result_items || jsonb_build_array(jsonb_build_object(
      'id', v_menu.id, 'name', v_menu.name, 'price', v_menu.price, 'quantity', v_quantity
    ));
  end loop;

  v_delivery_fee := 0;
  v_total := v_subtotal;

  update public.orders
  set subtotal = v_subtotal, delivery_fee = v_delivery_fee, total = v_total, updated_at = now()
  where id = v_order_id;

  return jsonb_build_object(
    'order_id', v_order_id,
    'subtotal', v_subtotal,
    'delivery_fee', v_delivery_fee,
    'total', v_total,
    'items', v_result_items
  );
end;
$$;

revoke all on function public.create_customer_order(uuid,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.create_customer_order(uuid,text,text,text,text,text,jsonb) to authenticated, service_role;
