-- Carola Menudeo: hora de entrega en los apartados.
-- La lista de pendientes se ordena por fecha y luego por hora (de la más temprana a la más tarde).
alter table public.menudeo_apartados add column if not exists hora_entrega time;

create or replace function public.menudeo_apartado_action(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v_id bigint; v_ap record; v_line jsonb; v_item record; v_qty int; v_size int; v_price numeric;
  v_total numeric:=0; v_anticipo numeric; v_cuenta text; v_cliente text; v_comentario text; v_fecha date; v_hora time;
  v_lineas jsonb:='[]'::jsonb; v_rows int; v_sale jsonb; v_devolver boolean;
begin
  if not exists(select 1 from public.menudeo_pin_sessions where token_hash=encode(digest(coalesce(p_token,''),'sha256'),'hex') and expires_at>now()) then
    raise exception 'Sesión caducada';
  end if;

  if p_action='list' then
    return coalesce((select jsonb_agg(to_jsonb(a) order by (a.estado<>'apartado'), a.fecha_entrega nulls last, a.hora_entrega nulls last, a.id)
      from (select * from public.menudeo_apartados order by (estado<>'apartado'), coalesce(cerrado_en, created_at) desc limit 300) a),'[]'::jsonb);
  end if;

  if p_action='create' then
    v_cliente:=trim(coalesce(p_data->>'cliente',''));
    v_comentario:=trim(coalesce(p_data->>'comentario',''));
    v_fecha:=nullif(p_data->>'fecha_entrega','')::date;
    v_hora:=nullif(p_data->>'hora_entrega','')::time;
    v_anticipo:=coalesce(nullif(p_data->>'anticipo','')::numeric,0);
    v_cuenta:=nullif(p_data->>'cuenta_anticipo','');
    if v_cliente='' or length(v_cliente)>120 then raise exception 'Escribe el nombre del cliente'; end if;
    if length(v_comentario)>300 then raise exception 'El comentario es demasiado largo'; end if;
    if jsonb_typeof(p_data->'lineas')<>'array' or jsonb_array_length(p_data->'lineas')=0 then raise exception 'Agrega al menos un par'; end if;
    for v_line in select value from jsonb_array_elements(p_data->'lineas') loop
      v_qty:=(v_line->>'cantidad')::int; v_size:=(v_line->>'talla')::int; v_price:=(v_line->>'precio')::numeric;
      if v_qty is null or v_qty<=0 or v_size not in (3,4,5,6) or v_price is null or v_price<0 or v_price<>round(v_price,2) then raise exception 'Cantidad, talla o precio inválidos'; end if;
      select * into v_item from public.menudeo_inventario where lower(modelo)=lower(v_line->>'modelo') and lower(color)=lower(v_line->>'color') for update;
      if not found then raise exception 'Modelo o color no existe: % / %', v_line->>'modelo', v_line->>'color'; end if;
      execute format('update public.menudeo_inventario set talla_%s=talla_%s-$1 where id=$2 and talla_%s>=$1',v_size,v_size,v_size) using v_qty,v_item.id;
      get diagnostics v_rows = row_count;
      if v_rows=0 then raise exception 'No hay suficientes pares del modelo % % talla %', v_item.modelo, v_item.color, v_size; end if;
      v_lineas:=v_lineas||jsonb_build_array(jsonb_build_object('modelo',v_item.modelo,'color',v_item.color,'talla',v_size::text,'cantidad',v_qty,'precio',v_price));
      v_total:=v_total+v_qty*v_price;
    end loop;
    if v_anticipo<0 or v_anticipo<>round(v_anticipo,2) or v_anticipo>v_total then raise exception 'El anticipo debe estar entre $0 y el total del apartado'; end if;
    if v_anticipo>0 and (v_cuenta is null or v_cuenta not in ('efectivo','bbva')) then raise exception 'Elige a qué cuenta entra el anticipo'; end if;
    insert into public.menudeo_apartados(cliente,fecha_entrega,hora_entrega,comentario,lineas,total,anticipo,cuenta_anticipo)
      values(v_cliente,v_fecha,v_hora,v_comentario,v_lineas,v_total,v_anticipo,case when v_anticipo>0 then v_cuenta end) returning id into v_id;
    if v_anticipo>0 then
      insert into public.menudeo_cuentas(cuenta,saldo) values(v_cuenta,0) on conflict(cuenta) do nothing;
      update public.menudeo_cuentas set saldo=saldo+v_anticipo,updated_at=now() where cuenta=v_cuenta;
      insert into public.menudeo_finanzas_movimientos(cuenta,monto,concepto) values(v_cuenta,v_anticipo,'Anticipo apartado Menudeo #'||v_id||': '||v_cliente);
    end if;
    return jsonb_build_object('id',v_id,'total',v_total);
  end if;

  if p_action in ('cancelar','cerrar','entregar') then
    v_id:=(p_data->>'id')::bigint;
    select * into v_ap from public.menudeo_apartados where id=v_id for update;
    if not found then raise exception 'Apartado inexistente'; end if;
    if v_ap.estado<>'apartado' then raise exception 'Este apartado ya está cerrado'; end if;

    -- 1) regresar al inventario los pares retenidos
    for v_line in select value from jsonb_array_elements(v_ap.lineas) loop
      v_qty:=(v_line->>'cantidad')::int; v_size:=(v_line->>'talla')::int;
      select * into v_item from public.menudeo_inventario where lower(modelo)=lower(v_line->>'modelo') and lower(color)=lower(v_line->>'color') for update;
      if not found then raise exception 'No existe el producto % / %', v_line->>'modelo', v_line->>'color'; end if;
      execute format('update public.menudeo_inventario set talla_%s=talla_%s+$1 where id=$2',v_size,v_size) using v_qty,v_item.id;
    end loop;

    -- 2) anticipo: se quita de la cuenta, salvo que se cancele sin devolverlo
    v_devolver:=coalesce((p_data->>'devolver_anticipo')::boolean,true);
    if v_ap.anticipo>0 then
      if p_action='cancelar' and not v_devolver then
        update public.menudeo_finanzas_movimientos set concepto='Anticipo retenido Menudeo #'||v_id||': '||v_ap.cliente
          where concepto like 'Anticipo apartado Menudeo #'||v_id||': %';
      else
        delete from public.menudeo_finanzas_movimientos where concepto like 'Anticipo apartado Menudeo #'||v_id||': %';
        update public.menudeo_cuentas set saldo=saldo-v_ap.anticipo,updated_at=now() where cuenta=v_ap.cuenta_anticipo;
      end if;
    end if;

    -- 3) cerrar
    if p_action='cancelar' then
      update public.menudeo_apartados set estado='cancelado',cerrado_en=now() where id=v_id;
      return jsonb_build_object('id',v_id,'estado','cancelado');
    elsif p_action='cerrar' then
      update public.menudeo_apartados set estado='entregado',cerrado_en=now() where id=v_id;
      return jsonb_build_object('id',v_id,'estado','entregado');
    else
      v_sale:=public.menudeo_pin_sales(p_token,'create',null,p_data->'venta');
      update public.menudeo_apartados set estado='entregado',cerrado_en=now(),venta_id=(v_sale->>'id')::uuid where id=v_id;
      return jsonb_build_object('id',v_id,'estado','entregado','venta',v_sale);
    end if;
  end if;

  raise exception 'Acción inválida';
end
$function$;
