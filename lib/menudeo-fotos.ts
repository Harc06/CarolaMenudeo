/** Sube fotos de un modelo/color de Menudeo al catálogo público (bucket de mayoreo). */
export async function subirFotosMenudeo(params: {
  token: string;
  modelo: string;
  color: string;
  categoria?: string;
  proveedor?: string;
  precio_compra?: string | number;
  precio_venta?: string | number;
  files: File[];
}): Promise<void> {
  const fd = new FormData();
  fd.append('token', params.token);
  fd.append('modelo', params.modelo);
  fd.append('color', params.color);
  fd.append('categoria', params.categoria ?? '');
  fd.append('proveedor', params.proveedor ?? '');
  fd.append('precio_compra', String(params.precio_compra ?? ''));
  fd.append('precio_venta', String(params.precio_venta ?? ''));
  params.files.forEach(f => fd.append('fotos', f));
  const res = await fetch('/api/menudeo/fotos', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'No se pudieron guardar las fotos.');
}

export type FotoMenudeo = { id: number; url: string };

async function postFotos(fd: FormData): Promise<Record<string, unknown>> {
  const res = await fetch('/api/menudeo/fotos', { method: 'POST', body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string })?.error || 'No se pudo completar la operación con las fotos.');
  return data as Record<string, unknown>;
}

/** Fotos actuales de todos los colores de un modelo, keyed por nombre de color. */
export async function listarFotosMenudeo(token: string, modelo: string): Promise<Record<string, FotoMenudeo[]>> {
  const fd = new FormData();
  fd.append('action', 'list');
  fd.append('token', token);
  fd.append('modelo', modelo);
  const data = await postFotos(fd);
  return (data.fotos as Record<string, FotoMenudeo[]>) || {};
}

export async function eliminarFotoMenudeo(params: { token: string; modelo: string; color: string; imagenId: number }): Promise<void> {
  const fd = new FormData();
  fd.append('action', 'delete');
  fd.append('token', params.token);
  fd.append('modelo', params.modelo);
  fd.append('color', params.color);
  fd.append('imagen_id', String(params.imagenId));
  await postFotos(fd);
}

export async function reemplazarFotoMenudeo(params: { token: string; modelo: string; color: string; imagenId: number; file: File }): Promise<void> {
  const fd = new FormData();
  fd.append('action', 'replace');
  fd.append('token', params.token);
  fd.append('modelo', params.modelo);
  fd.append('color', params.color);
  fd.append('imagen_id', String(params.imagenId));
  fd.append('fotos', params.file);
  await postFotos(fd);
}

/** Primera foto de cada modelo (clave: nombre del modelo en minúsculas). */
export async function listarMiniaturasMenudeo(token: string): Promise<Record<string, string>> {
  const fd = new FormData();
  fd.append('action', 'thumbs');
  fd.append('token', token);
  const data = await postFotos(fd);
  return (data.thumbs as Record<string, string>) || {};
}

/** Modelos con existencia y fotos para "Fotos para WhatsApp" (inventario de Menudeo o de mayoreo). */
export async function productosWhatsapp(token: string, origen: 'menudeo' | 'mayoreo'): Promise<unknown[]> {
  const fd = new FormData();
  fd.append('action', 'whatsapp');
  fd.append('token', token);
  fd.append('origen', origen);
  const data = await postFotos(fd);
  return (data.productos as unknown[]) || [];
}
