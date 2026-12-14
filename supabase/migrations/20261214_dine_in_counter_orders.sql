alter table public.orders
  alter column delivery_address drop not null,
  add column if not exists order_type text not null default 'dine_in',
  add column if not exists table_number text;

alter table public.orders
  drop constraint if exists orders_payment_method_check,
  drop constraint if exists orders_order_type_check;

alter table public.orders
  add constraint orders_payment_method_check check (payment_method in ('online_ui','cod','counter')),
  add constraint orders_order_type_check check (order_type in ('dine_in','home_delivery'));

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
  v_table_number text := nullif(trim(coalesce(p_table_number, '')), '');
  v_result_items jsonb := '[]'::jsonb;
begin
  if p_user_id is null then raise exception 'A signed-in customer is required'; end if;
  if (select auth.uid()) is distinct from p_user_id then raise exception 'You can only create orders for your own account' using errcode = '42501'; end if;
  if length(trim(coalesce(p_customer_name, ''))) < 2 then raise exception 'Enter your name'; end if;
  if length(regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g')) not between 10 and 15 then raise exception 'Enter a valid phone number'; end if;
  if p_order_type is distinct from 'dine_in' then raise exception 'Only dine-in orders can be placed here. For home delivery, please call the restaurant.'; end if;
  if length(coalesce(v_table_number, '')) > 20 then raise exception 'Table number must be 20 characters or fewer'; end if;
  if p_payment_method is distinct from 'counter' then raise exception 'Please choose payment at the reception counter'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 40 then raise exception 'Your bag is empty or contains too many items'; end if;

  insert into public.orders (
    id,user_id,customer_name,customer_phone,delivery_address,order_type,table_number,
    subtotal,delivery_fee,total,payment_method,payment_status,order_status
  ) values (
    v_order_id,p_user_id,trim(p_customer_name),trim(p_customer_phone),null,'dine_in',v_table_number,
    0,0,0,'counter','unpaid','received'
  );

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then raise exception 'Item quantity is invalid'; end if;
    select * into v_menu from public.menu_items where id=(v_item->>'id')::bigint and available=true and diet<>'nonveg' for share;
    if not found then raise exception 'A menu item is unavailable. Refresh your bag and try again'; end if;
    v_subtotal := v_subtotal + (v_menu.price*v_quantity);
    insert into public.order_items(order_id,menu_item_id,item_name,unit_price,quantity,line_total)
    values(v_order_id,v_menu.id,v_menu.name,v_menu.price,v_quantity,v_menu.price*v_quantity);
    v_result_items := v_result_items || jsonb_build_array(jsonb_build_object('id',v_menu.id,'name',v_menu.name,'price',v_menu.price,'quantity',v_quantity));
  end loop;

  update public.orders set subtotal=v_subtotal,delivery_fee=0,total=v_subtotal,updated_at=now() where id=v_order_id;
  return jsonb_build_object('order_id',v_order_id,'order_type','dine_in','table_number',v_table_number,'subtotal',v_subtotal,'delivery_fee',0,'total',v_subtotal,'items',v_result_items);
end;
$$;

revoke all on function public.create_customer_order(uuid,text,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.create_customer_order(uuid,text,text,text,text,text,jsonb) to authenticated,service_role;
