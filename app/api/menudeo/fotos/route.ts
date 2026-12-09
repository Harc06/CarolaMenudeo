import { NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/*
 * Fotos de modelos de Menudeo en el catálogo público (calzadocarola.com/menudeo).
 * Las fotos viven en el bucket "Productos" y en las tablas modelos/variantes/imagenes
 * del proyecto de mayoreo. Requiere MAYOREO_SERVICE_ROLE_KEY (solo servidor).
 * Nunca toca inventario_mayoreo.
 *
 * Acciones (campo "action"):
 *   upload  (default) -> agrega fotos a un modelo/color
 *   list              -> fotos de todos los colores de un modelo
 *   delete            -> quita una foto (imagen_id)
 *   replace           -> cambia una foto (imagen_id + una nueva)
 *   whatsapp          -> modelos con existencia y fotos para "Fotos para WhatsApp"
 *                        (origen=mayoreo: inventario de mayoreo, sólo lectura; origen=menudeo: inventario de Menudeo)
 */
export const dynamic = 'force-dynamic';

const MENUDEO_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const MENUDEO_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const MAYOREO_URL = 'https://gfkjdpuhbxfwajbkzfap.supabase.co';
const BUCKET = 'Productos';
const MAX_FILES = 6;
const MAX_BYTES = 5 * 1024 * 1024;

const CATEGORY_MAP: Record<string, string> = {
  'Bota': 'Bota', 'Botín': 'Botín', 'Zapatilla': 'Zapatilla', 'Mocasín': 'Mocasines',
  'Flat': 'Flats', 'Sandalia': 'Sandalia', 'Huarache': 'Huarache',
};

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLocaleLowerCase('es');
const safePath = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'sin-nombre';
const extOf = (file: File) => (file.name.split('.').pop() || (file.type === 'image/png' ? 'png' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Ruta del objeto dentro del bucket a partir de su URL pública. */
function storagePathFromUrl(url: string): string | null {
  const marker = `/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length));
}

async function buscarModelo(w: SupabaseClient, modelo: string) {
  const { data, error } = await w.from('modelos').select('id,modelo,categoria');
  if (error) throw new Error(error.message);
  return (data || []).find(x => norm(x.modelo) === norm(modelo)) || null;
}

/** Verifica que la imagen pertenezca a modelo+color. Devuelve la fila de imagen o null. */
async function imagenDeModeloColor(w: SupabaseClient, imagenId: number, modelo: string, color: string) {
  const { data: img, error: iErr } = await w.from('imagenes').select('id,variante_id,url,orden').eq('id', imagenId).maybeSingle();
  if (iErr) throw new Error(iErr.message);
  if (!img) return null;
  const { data: vari, error: vErr } = await w.from('variantes').select('id,modelo_id,color').eq('id', img.variante_id).maybeSingle();
  if (vErr) throw new Error(vErr.message);
  if (!vari || norm(vari.color) !== norm(color)) return null;
  const { data: mod, error: mErr } = await w.from('modelos').select('id,modelo').eq('id', vari.modelo_id).maybeSingle();
  if (mErr) throw new Error(mErr.message);
  if (!mod || norm(mod.modelo) !== norm(modelo)) return null;
  return { ...img, variante: vari };
}

/* ---------- Datos para "Fotos para WhatsApp" (misma forma que el admin de mayoreo) ---------- */
type Imagen = { variante_id: number; url: string; orden: number | null };
type VarianteWa = { id: number; color: string; existencia: number; precio_venta: number; proveedor_id: number | null; activo: boolean; imagenes: { url: string; orden: number | null }[] };
type ProductoWa = { id: number; modelo: string; categoria: string | null; oferta?: { antes: number; ahora: number } | null; variantes: VarianteWa[] };
type InventarioMenudeo = { id: number; modelo: string; color: string; categoria: string | null; precio_venta: number | null; talla_3: number; talla_4: number; talla_5: number; talla_6: number };

/** Lee todas las filas (PostgREST corta en 1000). */
async function todas<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

async function fotosMayoreo(w: SupabaseClient) {
  const [modelos, variantes, imagenes] = await Promise.all([
    todas<{ id: number; modelo: string; categoria: string | null; activo: boolean }>((a, b) => w.from('modelos').select('id,modelo,categoria,activo').range(a, b)),
    todas<{ id: number; modelo_id: number; color: string; activo: boolean; precio_venta: number | null; proveedor_id: number | null }>((a, b) => w.from('variantes').select('id,modelo_id,color,activo,precio_venta,proveedor_id').range(a, b)),
    todas<Imagen>((a, b) => w.from('imagenes').select('variante_id,url,orden').order('orden', { ascending: true }).range(a, b)),
  ]);
  const imgs = new Map<number, { url: string; orden: number | null }[]>();
  for (const i of imagenes) { if (!imgs.has(i.variante_id)) imgs.set(i.variante_id, []); imgs.get(i.variante_id)!.push({ url: i.url, orden: i.orden }); }
  return { modelos, variantes, imgs };
}

/** Todo lo que hay en mayoreo (modelos activos, colores activos con existencia). Sólo lectura. */
async function productosMayoreo(w: SupabaseClient): Promise<ProductoWa[]> {
  const [{ modelos, variantes, imgs }, inventario] = await Promise.all([
    fotosMayoreo(w),
    todas<{ variante_id: number; existencia: number }>((a, b) => w.from('inventario_mayoreo').select('variante_id,existencia').range(a, b)),
  ]);
  const stock = new Map(inventario.map(i => [Number(i.variante_id), Number(i.existencia || 0)]));
  return modelos.filter(m => m.activo !== false).map(m => ({
    id: m.id, modelo: m.modelo, categoria: m.categoria || null,
    variantes: variantes.filter(v => v.modelo_id === m.id && v.activo !== false && (stock.get(v.id) || 0) > 0).map(v => ({
      id: v.id, color: v.color, existencia: stock.get(v.id) || 0, precio_venta: Number(v.precio_venta || 0),
      proveedor_id: v.proveedor_id ?? null, activo: true, imagenes: imgs.get(v.id) || [],
    })),
  })).filter(p => p.variantes.length);
}

/** Sólo lo que hay en el inventario de Menudeo, con las fotos del catálogo y el precio de oferta si aplica. */
async function productosMenudeo(w: SupabaseClient, menudeo: SupabaseClient, inventario: InventarioMenudeo[]): Promise<ProductoWa[]> {
  const [{ modelos, variantes, imgs }, ofertas] = await Promise.all([
    fotosMayoreo(w),
    menudeo.from('menudeo_ofertas').select('modelo_key,precio_oferta'),
  ]);
  const oferta = new Map(((ofertas.data || []) as { modelo_key: string; precio_oferta: number }[]).map(o => [o.modelo_key, Number(o.precio_oferta)]));
  const n2 = (s: string) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
  const sinCharol = (s: string) => n2(s).replace(/\bcharol\b/g, '').replace(/\s+/g, ' ').trim();
  const modeloId = new Map(modelos.map(m => [n2(m.modelo), m.id]));
  // Fotos de un modelo/color de Menudeo (mismo criterio que el catálogo público)
  const fotosDe = (modelo: string, color: string) => {
    const mid = modeloId.get(n2(modelo));
    if (mid == null) return [];
    const vs = variantes.filter(v => v.modelo_id === mid);
    const v = vs.find(x => n2(x.color) === n2(color) && imgs.get(x.id)?.length)
      || vs.find(x => sinCharol(x.color) === sinCharol(color) && imgs.get(x.id)?.length)
      || vs.find(x => n2(x.color).startsWith(n2(color).split(' ')[0] + ' ') && imgs.get(x.id)?.length);
    return v ? imgs.get(v.id) || [] : [];
  };
  const grupos = new Map<string, InventarioMenudeo[]>();
  for (const r of inventario) {
    const pares = Number(r.talla_3 || 0) + Number(r.talla_4 || 0) + Number(r.talla_5 || 0) + Number(r.talla_6 || 0);
    if (pares <= 0 || !(Number(r.precio_venta) > 0)) continue;
    const k = n2(r.modelo);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(r);
  }
  return [...grupos.entries()].map(([k, rows]) => {
    const o = oferta.get(k);
    const normal = Math.min(...rows.map(r => Number(r.precio_venta || 0)).filter(n => n > 0));
    return {
      id: Math.max(...rows.map(r => Number(r.id))), modelo: rows[0].modelo.trim(), categoria: rows.find(r => r.categoria)?.categoria || null,
      // Modelo marcado en oferta: la imagen lleva su etiqueta de OFERTA
      oferta: o && o < normal ? { antes: normal, ahora: o } : null,
      variantes: rows.map(r => {
        const precio = Number(r.precio_venta || 0);
        return {
          id: Number(r.id), color: r.color, activo: true, proveedor_id: null,
          existencia: Number(r.talla_3 || 0) + Number(r.talla_4 || 0) + Number(r.talla_5 || 0) + Number(r.talla_6 || 0),
          precio_venta: o && o < precio ? o : precio,
          // Numeración disponible de ese color (tallas con al menos un par)
          tallas: ([3, 4, 5, 6] as const).filter(t => Number(r[`talla_${t}`] || 0) > 0),
          imagenes: fotosDe(r.modelo, r.color),
        };
      }),
    };
  });
}

export async function POST(req: Request) {
  try {
    if (!MENUDEO_URL || !MENUDEO_KEY) return fail('Configuración de Menudeo incompleta.', 503);
    const serviceKey = process.env.MAYOREO_SERVICE_ROLE_KEY;
    if (!serviceKey) return fail('Falta configurar la subida de fotos en el servidor.', 503);

    const form = await req.formData();
    const action = String(form.get('action') || 'upload');
    const token = String(form.get('token') || '');
    const modelo = String(form.get('modelo') || '').trim();
    const color = String(form.get('color') || '').trim();
    const imagenId = Number(form.get('imagen_id') || 0);
    const categoria = String(form.get('categoria') || '');
    const proveedor = String(form.get('proveedor') || '').trim();
    const precioCompra = form.get('precio_compra') === null || form.get('precio_compra') === '' ? null : Number(form.get('precio_compra'));
    const precioVenta = form.get('precio_venta') === null || form.get('precio_venta') === '' ? null : Number(form.get('precio_venta'));
    const files = form.getAll('fotos').filter((f): f is File => f instanceof File && f.size > 0);

    if (!token) return fail('Inicia sesión para continuar.', 401);
    if (!modelo && !['thumbs', 'whatsapp'].includes(action)) return fail('Falta el modelo.', 400);
    if (!['upload', 'list', 'delete', 'replace', 'thumbs', 'whatsapp'].includes(action)) return fail('Acción no válida.', 400);
    if (!['list', 'thumbs', 'whatsapp'].includes(action) && !color) return fail('Falta el color.', 400);

    // Validar la sesión PIN de Menudeo (la RPC falla si el token caducó)
    const menudeo = createClient(MENUDEO_URL, MENUDEO_KEY, { auth: { persistSession: false } });
    const { data: inventarioMenudeo, error: authError } = await menudeo.rpc('menudeo_pin_list_models', { p_token: token });
    if (authError) return fail('La sesión caducó. Vuelve a ingresar tu PIN.', 401);

    const w = createClient(MAYOREO_URL, serviceKey, { auth: { persistSession: false } });

    for (const f of files) {
      if (!f.type.startsWith('image/')) return fail('Solo se aceptan imágenes.', 400);
      if (f.size > MAX_BYTES) return fail('Cada foto debe pesar máximo 5 MB.', 400);
    }

    /* ---------- FOTOS PARA WHATSAPP ---------- */
    if (action === 'whatsapp') {
      const origen = String(form.get('origen') || 'menudeo');
      // Supabase a veces rechaza la llave con "JWT issued at future" (reloj del servidor): se reintenta.
      const cargar = () => origen === 'mayoreo'
        ? productosMayoreo(w)
        : productosMenudeo(w, menudeo, (inventarioMenudeo || []) as InventarioMenudeo[]);
      let productos: Awaited<ReturnType<typeof cargar>> | null = null;
      for (let i = 0; ; i++) {
        try { productos = await cargar(); break; }
        catch (e) {
          if (i >= 3 || !/issued at future/i.test(e instanceof Error ? e.message : String(e))) throw e;
          await new Promise(r => setTimeout(r, 1000 * (i + 1)));
        }
      }
      return NextResponse.json({ productos });
    }

    /* ---------- MINIATURAS (primera foto de cada modelo) ---------- */
    if (action === 'thumbs') {
      const [mods, vars, imgs] = await Promise.all([
        w.from('modelos').select('id,modelo'),
        w.from('variantes').select('id,modelo_id'),
        w.from('imagenes').select('variante_id,url,orden').order('orden', { ascending: true }),
      ]);
      const err = mods.error || vars.error || imgs.error;
      if (err) throw new Error(err.message);
      const modeloDeVariante = new Map((vars.data || []).map(v => [v.id, v.modelo_id]));
      const nombre = new Map((mods.data || []).map(m => [m.id, norm(m.modelo)]));
      const thumbs: Record<string, string> = {};
      for (const img of imgs.data || []) {
        const mid = modeloDeVariante.get(img.variante_id);
        const n = mid != null ? nombre.get(mid) : undefined;
        if (n && !thumbs[n]) thumbs[n] = img.url;
      }
      return NextResponse.json({ thumbs });
    }

    /* ---------- LISTAR ---------- */
    if (action === 'list') {
      const mod = await buscarModelo(w, modelo);
      if (!mod) return NextResponse.json({ fotos: {} });
      const { data: variantes, error: vErr } = await w.from('variantes').select('id,color').eq('modelo_id', mod.id);
      if (vErr) throw new Error(vErr.message);
      const ids = (variantes || []).map(v => v.id);
      const { data: imgs, error: iErr } = ids.length
        ? await w.from('imagenes').select('id,variante_id,url,orden').in('variante_id', ids).order('orden', { ascending: true })
        : { data: [], error: null };
      if (iErr) throw new Error(iErr.message);
      const fotos: Record<string, { id: number; url: string }[]> = {};
      for (const v of variantes || []) fotos[v.color] = [];
      for (const img of imgs || []) {
        const v = (variantes || []).find(x => x.id === img.variante_id);
        if (v) fotos[v.color].push({ id: img.id, url: img.url });
      }
      return NextResponse.json({ fotos });
    }

    /* ---------- QUITAR ---------- */
    if (action === 'delete') {
      if (!imagenId) return fail('Falta la foto a quitar.', 400);
      const img = await imagenDeModeloColor(w, imagenId, modelo, color);
      if (!img) return fail('La foto no corresponde a este modelo y color.', 404);
      const { error: dErr } = await w.from('imagenes').delete().eq('id', imagenId);
      if (dErr) throw new Error('No se pudo quitar la foto: ' + dErr.message);
      const path = storagePathFromUrl(img.url);
      if (path) await w.storage.from(BUCKET).remove([path]);
      return NextResponse.json({ ok: true });
    }

    /* ---------- REEMPLAZAR ---------- */
    if (action === 'replace') {
      if (!imagenId) return fail('Falta la foto a reemplazar.', 400);
      if (files.length !== 1) return fail('Elige una sola foto para reemplazar.', 400);
      const old = await imagenDeModeloColor(w, imagenId, modelo, color);
      if (!old) return fail('La foto no corresponde a este modelo y color.', 404);
      const file = files[0];
      const path = `${safePath(modelo)}/${safePath(color)}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extOf(file)}`;
      const { error: upErr } = await w.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
      if (upErr) throw new Error('No se pudo subir la foto: ' + upErr.message);
      const { data: pub } = w.storage.from(BUCKET).getPublicUrl(path);
      // Primero se registra la nueva; luego se quita la anterior (si falla algo, no se pierde la foto)
      const { error: insErr } = await w.from('imagenes').insert({ variante_id: old.variante_id, url: pub.publicUrl, orden: old.orden });
      if (insErr) {
        await w.storage.from(BUCKET).remove([path]);
        throw new Error('No se pudo registrar la foto: ' + insErr.message);
      }
      const { error: delErr } = await w.from('imagenes').delete().eq('id', imagenId);
      if (delErr) throw new Error('La foto nueva se guardó, pero no se pudo quitar la anterior: ' + delErr.message);
      const oldPath = storagePathFromUrl(old.url);
      if (oldPath) await w.storage.from(BUCKET).remove([oldPath]);
      return NextResponse.json({ ok: true, url: pub.publicUrl });
    }

    /* ---------- SUBIR (agregar) ---------- */
    if (!files.length || files.length > MAX_FILES) return fail(`Sube entre 1 y ${MAX_FILES} fotos.`, 400);
    let mod = await buscarModelo(w, modelo);
    if (!mod) {
      const categoriaMayoreo = CATEGORY_MAP[categoria];
      if (!categoriaMayoreo) return fail('Selecciona una categoría válida.', 400);
      const { data: nuevo, error } = await w.from('modelos').insert({ modelo, categoria: categoriaMayoreo, activo: true }).select('id,modelo,categoria').single();
      if (error) throw new Error(error.message);
      mod = nuevo;
    }
    const { data: proveedores, error: pErr } = await w.from('proveedores').select('id,nombre').eq('activo', true);
    if (pErr) throw new Error(pErr.message);
    const proveedorRow = (proveedores || []).find(x => norm(x.nombre) === norm(proveedor));
    const { data: variantes, error: vErr } = await w.from('variantes').select('id,color').eq('modelo_id', mod.id);
    if (vErr) throw new Error(vErr.message);
    let variante = (variantes || []).find(x => norm(x.color) === norm(color));
    if (!variante) {
      const { data: nueva, error } = await w.from('variantes').insert({
        modelo_id: mod.id, color, activo: true,
        proveedor_id: proveedorRow?.id ?? null,
        precio_compra: Number.isFinite(precioCompra as number) ? precioCompra : null,
        precio_venta: Number.isFinite(precioVenta as number) ? precioVenta : null,
      }).select('id,color').single();
      if (error) throw new Error(error.message);
      variante = nueva;
    }
    const { data: ultimas, error: oErr } = await w.from('imagenes').select('orden').eq('variante_id', variante.id).order('orden', { ascending: false }).limit(1);
    if (oErr) throw new Error(oErr.message);
    let orden = Number(ultimas?.[0]?.orden || 0) + 1;
    const subidas: string[] = [];
    for (const file of files) {
      const path = `${safePath(mod.modelo)}/${safePath(variante.color)}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extOf(file)}`;
      const { error: upErr } = await w.storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
      if (upErr) throw new Error('No se pudo subir la foto: ' + upErr.message);
      const { data: pub } = w.storage.from(BUCKET).getPublicUrl(path);
      const { error: insErr } = await w.from('imagenes').insert({ variante_id: variante.id, url: pub.publicUrl, orden });
      if (insErr) {
        await w.storage.from(BUCKET).remove([path]);
        throw new Error('La foto se subió pero no se pudo registrar: ' + insErr.message);
      }
      subidas.push(pub.publicUrl);
      orden++;
    }
    return NextResponse.json({ ok: true, modelo: mod.modelo, color: variante.color, fotos: subidas.length });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'No se pudieron guardar las fotos.' }, { status: 500 });
  }
}
