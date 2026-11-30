-- Vendedores: el enlace público del catálogo sigue al nombre de la empresa
-- (empresa "HARC" -> calzadocarola.com/menudeo/v/harc). El usuario para entrar al panel NO cambia.
-- Los enlaces anteriores se conservan y llevan al nuevo, para no romper los que ya se compartieron.
create extension if not exists unaccent with schema extensions;

alter table public.menudeo_vendedores add column if not exists enlace text;
create table if not exists public.menudeo_vendedor_enlaces (
  enlace text primary key check (enlace ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(enlace) between 2 and 40),
  vendedor_id bigint not null references public.menudeo_vendedores(id) on delete cascade,
  creado_en timestamptz not null default now()
);
alter table public.menudeo_vendedor_enlaces enable row level security;
insert into public.menudeo_vendedor_enlaces(enlace,vendedor_id) select slug,id from public.menudeo_vendedores on conflict do nothing;
update public.menudeo_vendedores set enlace=slug where enlace is null;

-- Convierte un texto en enlace y se lo asigna al vendedor. Si ya lo usa otro vendedor, agrega -2, -3…
-- p_exacto: usar el texto tal cual (alta con su usuario).
create or replace function menudeo_private.asignar_enlace(p_id bigint, p_texto text, p_exacto boolean default false)
returns text language plpgsql security definer set search_path to public, extensions as $$
declare base text; cand text; n int := 1; dueno bigint;
begin
  base := case when p_exacto then p_texto else
    left(trim(both '-' from regexp_replace(lower(extensions.unaccent(coalesce(p_texto,''))),'[^a-z0-9]+','-','g')),36) end;
  base := trim(both '-' from base);
  if length(base) < 2 then return (select enlace from public.menudeo_vendedores where id=p_id); end if;
  cand := base;
  loop
    select vendedor_id into dueno from public.menudeo_vendedor_enlaces where enlace=cand;
    exit when dueno is null or dueno=p_id;
    n := n + 1; cand := base || '-' || n;
  end loop;
  insert into public.menudeo_vendedor_enlaces(enlace,vendedor_id) values(cand,p_id) on conflict (enlace) do nothing;
  update public.menudeo_vendedores set enlace=cand where id=p_id;
  return cand;
end $$;
revoke all on function menudeo_private.asignar_enlace(bigint,text,boolean) from public, anon, authenticated;

-- Vendedores que ya tienen empresa: su enlace pasa a ser el de la empresa
select menudeo_private.asignar_enlace(id, empresa) from public.menudeo_vendedores where empresa is not null;

create or replace function public.menudeo_vendedores_admin(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to public, extensions as $function$
declare v_emp text; v_id bigint; v_nombre text; v_slug text; v_wa text; v_pin text;
begin
  if not exists(select 1 from public.menudeo_pin_sessions where token_hash=encode(digest(coalesce(p_token,''),'sha256'),'hex') and expires_at>now()) then
    raise exception 'Sesión caducada';
  end if;
  if p_action='list' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'nombre',v.nombre,'empresa',v.empresa,'logo_v',case when v.logo_data is not null then floor(extract(epoch from v.logo_actualizado)) end,'slug',v.slug,'enlace',v.enlace,'whatsapp',v.whatsapp,'activo',v.activo,'created_at',v.created_at,
      'modelos_con_precio',(select count(*) from public.menudeo_vendedor_precios p where p.vendedor_id=v.id)) order by v.activo desc, v.nombre)
      from public.menudeo_vendedores v),'[]'::jsonb);
  end if;
  if p_action='create' then
    v_nombre:=trim(coalesce(p_data->>'nombre','')); v_slug:=lower(trim(coalesce(p_data->>'slug','')));
    v_wa:=regexp_replace(coalesce(p_data->>'whatsapp',''),'\D','','g'); v_pin:=coalesce(p_data->>'pin','');
    if v_nombre='' or length(v_nombre)>80 then raise exception 'Escribe el nombre del vendedor'; end if;
    if v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(v_slug) not between 2 and 40 then raise exception 'El enlace sólo puede tener letras minúsculas, números y guiones'; end if;
    if exists(select 1 from public.menudeo_vendedores where slug=v_slug) then raise exception 'Ese usuario ya lo usa otro vendedor'; end if;
    if v_wa !~ '^[0-9]{10}$' then raise exception 'El WhatsApp debe tener 10 dígitos'; end if;
    if v_pin !~ '^[0-9]{4}$' then raise exception 'El PIN debe tener 4 dígitos'; end if;
    v_emp:=nullif(regexp_replace(trim(coalesce(p_data->>'empresa','')),'\s+',' ','g'),'');
    if length(v_emp)>40 then raise exception 'El nombre de la empresa puede tener hasta 40 caracteres'; end if;
    insert into public.menudeo_vendedores(nombre,slug,whatsapp,pin_hash,empresa) values(v_nombre,v_slug,v_wa,crypt(v_pin,gen_salt('bf')),v_emp) returning id into v_id;
    perform menudeo_private.asignar_enlace(v_id, v_slug, true);
    if v_emp is not null then perform menudeo_private.asignar_enlace(v_id, v_emp); end if;
    return jsonb_build_object('id',v_id,'slug',v_slug,'enlace',(select enlace from public.menudeo_vendedores where id=v_id));
  end if;
  if p_action='update' then
    v_id:=(p_data->>'id')::bigint;
    if not exists(select 1 from public.menudeo_vendedores where id=v_id) then raise exception 'Vendedor inexistente'; end if;
    if p_data ? 'nombre' then
      v_nombre:=trim(coalesce(p_data->>'nombre',''));
      if v_nombre='' or length(v_nombre)>80 then raise exception 'Escribe el nombre del vendedor'; end if;
      update public.menudeo_vendedores set nombre=v_nombre where id=v_id;
    end if;
    if p_data ? 'empresa' then
      v_emp:=nullif(regexp_replace(trim(coalesce(p_data->>'empresa','')),'\s+',' ','g'),'');
      if length(v_emp)>40 then raise exception 'El nombre de la empresa puede tener hasta 40 caracteres'; end if;
      update public.menudeo_vendedores set empresa=v_emp where id=v_id;
      if v_emp is not null then perform menudeo_private.asignar_enlace(v_id, v_emp); end if;
    end if;
    if coalesce((p_data->>'quitar_logo')::boolean,false) then
      update public.menudeo_vendedores set logo_data=null,logo_mime=null,logo_og=null,logo_actualizado=now() where id=v_id;
    end if;
    if p_data ? 'whatsapp' then
      v_wa:=regexp_replace(coalesce(p_data->>'whatsapp',''),'\D','','g');
      if v_wa !~ '^[0-9]{10}$' then raise exception 'El WhatsApp debe tener 10 dígitos'; end if;
      update public.menudeo_vendedores set whatsapp=v_wa where id=v_id;
    end if;
    if coalesce(p_data->>'pin','')<>'' then
      v_pin:=p_data->>'pin';
      if v_pin !~ '^[0-9]{4}$' then raise exception 'El PIN debe tener 4 dígitos'; end if;
      update public.menudeo_vendedores set pin_hash=crypt(v_pin,gen_salt('bf')),failures=0,locked_until=null where id=v_id;
      delete from public.menudeo_vendedor_sesiones where vendedor_id=v_id;
    end if;
    if p_data ? 'activo' then
      update public.menudeo_vendedores set activo=(p_data->>'activo')::boolean where id=v_id;
      if not (p_data->>'activo')::boolean then delete from public.menudeo_vendedor_sesiones where vendedor_id=v_id; end if;
    end if;
    return jsonb_build_object('id',v_id,'enlace',(select enlace from public.menudeo_vendedores where id=v_id));
  end if;
  raise exception 'Acción inválida';
end $function$;

create or replace function public.menudeo_vendedor_precios(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path to public, extensions as $function$
declare v_emp text; v_bytes bytea; v_og bytea; v_mime text; v_id bigint; v_key text; v_precio numeric; m record;
begin
  v_id:=menudeo_private.vendedor_de_token(p_token);
  if v_id is null then raise exception 'Sesión caducada'; end if;
  if p_action='list' then
    return jsonb_build_object(
      'vendedor',(select jsonb_build_object('nombre',nombre,'empresa',empresa,'logo_v',case when logo_data is not null then floor(extract(epoch from logo_actualizado)) end,'slug',slug,'enlace',enlace,'whatsapp',whatsapp) from public.menudeo_vendedores where id=v_id),
      'avisos',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'modelo',a.modelo,'precio_anterior',a.precio_anterior,'precio_nuevo',a.precio_nuevo,'aumento',a.aumento,'creado_en',a.creado_en) order by a.creado_en desc, a.id desc)
        from (select * from public.menudeo_vendedor_avisos where vendedor_id=v_id and not visto order by creado_en desc limit 50) a),'[]'::jsonb),
      'modelos',coalesce((select jsonb_agg(jsonb_build_object('modelo_key',pm.modelo_key,'modelo',pm.modelo,'categoria',pm.categoria,'precio_publico',pm.precio_publico,
        'costo',pm.costo,'en_oferta',pm.en_oferta,'pares',pm.pares,'colores',pm.colores,'precio',vp.precio)
        order by length(pm.modelo), pm.modelo)
        from menudeo_private.precios_modelo() pm
        left join public.menudeo_vendedor_precios vp on vp.vendedor_id=v_id and vp.modelo_key=pm.modelo_key
        where pm.pares>0),'[]'::jsonb));
  end if;
  if p_action='empresa' then
    v_emp:=nullif(regexp_replace(trim(coalesce(p_data->>'empresa','')),'\s+',' ','g'),'');
    if length(v_emp)>40 then raise exception 'El nombre de la empresa puede tener hasta 40 caracteres'; end if;
    update public.menudeo_vendedores set empresa=v_emp where id=v_id;
    if v_emp is not null then perform menudeo_private.asignar_enlace(v_id, v_emp); end if;
    return jsonb_build_object('empresa',v_emp,'enlace',(select enlace from public.menudeo_vendedores where id=v_id));
  end if;
  if p_action='logo' then
    if nullif(p_data->>'data','') is null then
      update public.menudeo_vendedores set logo_data=null,logo_mime=null,logo_og=null,logo_actualizado=now() where id=v_id;
      return jsonb_build_object('logo_v',null);
    end if;
    if length(p_data->>'data')>280000 then raise exception 'El logo es muy pesado (máximo 200 KB)'; end if;
    begin v_bytes:=decode(p_data->>'data','base64'); exception when others then raise exception 'Imagen inválida'; end;
    v_mime:=case
      when substring(v_bytes from 1 for 8)='\x89504e470d0a1a0a'::bytea then 'image/png'
      when substring(v_bytes from 1 for 3)='\xffd8ff'::bytea then 'image/jpeg'
      when substring(v_bytes from 1 for 4)='\x52494646'::bytea and substring(v_bytes from 9 for 4)='\x57454250'::bytea then 'image/webp'
    end;
    if v_mime is null then raise exception 'El logo debe ser PNG, JPG o WebP'; end if;
    -- Versión cuadrada en JPG con fondo blanco para la vista previa de WhatsApp (opcional)
    if nullif(p_data->>'og','') is not null then
      if length(p_data->>'og')>280000 then raise exception 'La vista previa del logo es muy pesada'; end if;
      begin v_og:=decode(p_data->>'og','base64'); exception when others then raise exception 'Imagen inválida'; end;
      if substring(v_og from 1 for 3)<>'\xffd8ff'::bytea then raise exception 'La vista previa del logo debe ser JPG'; end if;
    end if;
    update public.menudeo_vendedores set logo_data=v_bytes,logo_mime=v_mime,logo_og=v_og,logo_actualizado=now() where id=v_id;
    return jsonb_build_object('logo_v',(select floor(extract(epoch from logo_actualizado)) from public.menudeo_vendedores where id=v_id));
  end if;
  if p_action='avisos_vistos' then
    update public.menudeo_vendedor_avisos set visto=true where vendedor_id=v_id and not visto;
    return jsonb_build_object('ok',true);
  end if;
  if p_action='set' then
    v_key:=lower(trim(coalesce(p_data->>'modelo_key','')));
    select * into m from menudeo_private.precios_modelo() pm where pm.modelo_key=v_key;
    if not found then raise exception 'Modelo inexistente'; end if;
    if nullif(p_data->>'precio','') is null then
      delete from public.menudeo_vendedor_precios where vendedor_id=v_id and modelo_key=v_key;
      return jsonb_build_object('modelo_key',v_key,'precio',null);
    end if;
    v_precio:=(p_data->>'precio')::numeric;
    if v_precio is null or v_precio<>round(v_precio,2) then raise exception 'Precio inválido'; end if;
    if v_precio<m.precio_publico then raise exception 'El precio mínimo del modelo % es %', m.modelo, m.precio_publico; end if;
    insert into public.menudeo_vendedor_precios(vendedor_id,modelo_key,precio,base_ref) values(v_id,v_key,v_precio,(select b.base from menudeo_private.base_modelo() b where b.modelo_key=v_key))
      on conflict(vendedor_id,modelo_key) do update set precio=excluded.precio,base_ref=excluded.base_ref,actualizado_en=now();
    return jsonb_build_object('modelo_key',v_key,'precio',v_precio);
  end if;
  raise exception 'Acción inválida';
end $function$;

create or replace function public.menudeo_catalogo_vendedor(p_slug text)
returns jsonb language plpgsql stable security definer set search_path to public as $function$
declare v public.menudeo_vendedores%rowtype;
begin
  select v2.* into v from public.menudeo_vendedor_enlaces e join public.menudeo_vendedores v2 on v2.id=e.vendedor_id where e.enlace=lower(trim(coalesce(p_slug,''))) and v2.activo;
  if not found then return null; end if;
  return jsonb_build_object(
    'enlace',v.enlace,
    'vendedor',jsonb_build_object('nombre',v.nombre,'empresa',v.empresa,'logo_v',case when v.logo_data is not null then floor(extract(epoch from v.logo_actualizado)) end,'logo_og',v.logo_og is not null,'whatsapp',v.whatsapp),
    'items',coalesce((select jsonb_agg(jsonb_build_object('inventario_id',c.inventario_id,'modelo',c.modelo,'color',c.color,'categoria',c.categoria,
       'talla_3',c.talla_3,'talla_4',c.talla_4,'talla_5',c.talla_5,'talla_6',c.talla_6,
       'precio',greatest(vp.precio, case when o.precio_oferta is not null and o.precio_oferta<c.precio then o.precio_oferta else c.precio end))
       order by c.modelo, c.color)
     from public.menudeo_catalogo_publico c
     join public.menudeo_vendedor_precios vp on vp.vendedor_id=v.id and vp.modelo_key=lower(trim(c.modelo))
     left join public.menudeo_ofertas o on o.modelo_key=lower(trim(c.modelo))
     where c.precio>0 and (c.talla_3+c.talla_4+c.talla_5+c.talla_6)>0),'[]'::jsonb));
end $function$;

create or replace function public.menudeo_vendedor_logo(p_slug text, p_og boolean default false)
returns jsonb language sql stable security definer set search_path to public as $$
  select case when p_og then
      case when logo_og is not null then jsonb_build_object('mime','image/jpeg','data',encode(logo_og,'base64')) end
    else jsonb_build_object('mime',logo_mime,'data',encode(logo_data,'base64')) end
  from public.menudeo_vendedores where id=(select vendedor_id from public.menudeo_vendedor_enlaces where enlace=lower(trim(coalesce(p_slug,'')))) and activo and logo_data is not null;
$$;
