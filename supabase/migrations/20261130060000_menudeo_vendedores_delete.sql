-- Vendedores: eliminar (requiere tu sesión PIN). Borra sus precios, sesiones y avisos; su catálogo y panel dejan de funcionar.
create or replace function public.menudeo_vendedor_eliminar(p_token text, p_id bigint)
returns jsonb language plpgsql security definer set search_path to public, extensions as $function$
declare v_slug text;
begin
  if not exists(select 1 from public.menudeo_pin_sessions where token_hash=encode(digest(coalesce(p_token,''),'sha256'),'hex') and expires_at>now()) then
    raise exception 'Sesión caducada';
  end if;
  -- Borra al vendedor con sus precios, sesiones y avisos (on delete cascade)
  delete from public.menudeo_vendedores where id=p_id returning slug into v_slug;
  if v_slug is null then raise exception 'Vendedor inexistente'; end if;
  return jsonb_build_object('id',p_id,'slug',v_slug);
end $function$;
