'use client';
import {useCallback,useEffect,useMemo,useState} from 'react';
import {getSupabaseClient} from '../../lib/supabase/client';
import {getAdminToken} from '../../lib/admin-session';
import NoteSheet,{type SalePrefill} from './NoteSheet';

/*
 * Apartados: pares reservados para un cliente.
 * Al apartar, los pares salen del inventario (y del catálogo público) y el anticipo entra a la cuenta.
 * Entregado: registra la venta (en la misma operación se regresan los pares retenidos y se quita
 * el anticipo, para no contar nada dos veces) o, si la venta ya estaba registrada, sólo cierra.
 * Cancelar: regresa los pares y, si se indica, devuelve el anticipo.
 */

type Linea={modelo:string;color:string;talla:string;cantidad:number;precio:number};
type Apartado={id:number;cliente:string;fecha_entrega:string|null;hora_entrega:string|null;comentario:string;lineas:Linea[];total:number;anticipo:number;cuenta_anticipo:string|null;estado:'apartado'|'entregado'|'cancelado';venta_id:string|null;cerrado_en:string|null;created_at:string};
type Item={modelo:string;color:string;precio_venta:number;talla_3:number;talla_4:number;talla_5:number;talla_6:number};
type Draft={key:number;modelo:string;color:string;talla:string;cantidad:string;precio:string};
type Estado=Apartado['estado'];

const TALLAS=['3','4','5','6'] as const;
const CM:Record<string,number>={'3':23,'4':24,'5':25,'6':26};
const money=(n:number)=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n);
const localDay=(d:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const fmtFecha=(k:string)=>k.slice(0,10).split('-').reverse().join('/');
const emptyDraft=(key:number):Draft=>({key,modelo:'',color:'',talla:'',cantidad:'1',precio:''});
const stockDe=(it:Item|undefined,t:string)=>it?Number((it as unknown as Record<string,number>)['talla_'+t]||0):0;
const cuentaLabel=(c:string|null)=>c==='bbva'?'Banco':'Efectivo';
const fmtHora=(h:string)=>{const [hh,mm]=h.split(':');const n=Number(hh);return `${n%12||12}:${mm} ${n<12?'a. m.':'p. m.'}`};
const nowHM=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date());
// Pendientes: fecha y hora de entrega, de la más temprana a la más tarde (sin fecha/hora al final)
const ordenPendientes=(a:Apartado,b:Apartado)=>(a.fecha_entrega||'9999-99-99').localeCompare(b.fecha_entrega||'9999-99-99')||(a.hora_entrega||'99:99').localeCompare(b.hora_entrega||'99:99')||a.id-b.id;
const ordenCerrados=(a:Apartado,b:Apartado)=>(b.cerrado_en||b.created_at).localeCompare(a.cerrado_en||a.created_at);

export default function Apartados(){
 const [today]=useState(()=>localDay(new Date()));
 const [ahora]=useState(()=>nowHM());
 const [list,setList]=useState<Apartado[]>([]);
 const [items,setItems]=useState<Item[]>([]);
 const [filtro,setFiltro]=useState<Estado>('apartado');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [formOpen,setFormOpen]=useState(false),[formError,setFormError]=useState('');
 const [cliente,setCliente]=useState(''),[fecha,setFecha]=useState(''),[hora,setHora]=useState(''),[comentario,setComentario]=useState('');
 const [drafts,setDrafts]=useState<Draft[]>([emptyDraft(1)]);
 const [anticipo,setAnticipo]=useState(''),[cuenta,setCuenta]=useState<'efectivo'|'bbva'>('efectivo');
 const [accion,setAccion]=useState<{tipo:'entregar'|'cancelar';ap:Apartado}|null>(null);
 const [venta,setVenta]=useState<Apartado|null>(null);

 const fetchData=useCallback(()=>{const token=getAdminToken();const client=getSupabaseClient();return Promise.all([client.rpc('menudeo_apartado_action',{p_token:token,p_action:'list'}),client.rpc('menudeo_pin_list_models',{p_token:token})])},[]);
 const apply=useCallback(([a,b]:Awaited<ReturnType<typeof fetchData>>)=>{
  setLoading(false);
  if(a.error){setError(a.error.message);return}
  setError('');
  setList(((a.data||[]) as Apartado[]).map(x=>({...x,total:Number(x.total),anticipo:Number(x.anticipo)})));
  if(!b.error)setItems((b.data||[]) as Item[]);
 },[]);
 const load=useCallback(async()=>apply(await fetchData()),[fetchData,apply]);
 useEffect(()=>{let active=true;fetchData().then(r=>{if(active)apply(r)});return()=>{active=false}},[fetchData,apply]);

 const conteo=useMemo(()=>({apartado:list.filter(x=>x.estado==='apartado').length,entregado:list.filter(x=>x.estado==='entregado').length,cancelado:list.filter(x=>x.estado==='cancelado').length}),[list]);
 const visibles=list.filter(x=>x.estado===filtro).sort(filtro==='apartado'?ordenPendientes:ordenCerrados);

 /* ---------- Formulario ---------- */
 const modelos=useMemo(()=>[...new Set(items.filter(i=>TALLAS.some(t=>stockDe(i,t)>0)).map(i=>i.modelo))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})),[items]);
 const coloresDe=(m:string)=>items.filter(i=>i.modelo===m&&TALLAS.some(t=>stockDe(i,t)>0));
 const itemDe=(m:string,c:string)=>items.find(i=>i.modelo===m&&i.color===c);
 const usadoEnOtras=(d:Draft,talla=d.talla)=>drafts.filter(x=>x.key!==d.key&&x.modelo===d.modelo&&x.color===d.color&&x.talla===talla).reduce((n,x)=>n+(Number(x.cantidad)||0),0);
 const disponible=(d:Draft,talla=d.talla)=>Math.max(0,stockDe(itemDe(d.modelo,d.color),talla)-usadoEnOtras(d,talla));
 const setDraft=(key:number,patch:Partial<Draft>)=>setDrafts(ds=>ds.map(d=>d.key===key?{...d,...patch}:d));
 const total=drafts.reduce((n,d)=>n+(Number(d.cantidad)||0)*(Number(d.precio)||0),0);

 const abrirNuevo=()=>{setCliente('');setFecha('');setHora('');setComentario('');setDrafts([emptyDraft(1)]);setAnticipo('');setCuenta('efectivo');setFormError('');setFormOpen(true)};
 const guardar=async()=>{
  if(busy)return;
  if(!cliente.trim()){setFormError('Escribe el nombre del cliente.');return}
  for(const d of drafts){
   const qty=Number(d.cantidad),price=Number(d.precio);
   if(!d.modelo||!d.color||!d.talla){setFormError('Elige modelo, color y talla en cada par.');return}
   if(!Number.isInteger(qty)||qty<=0){setFormError('La cantidad debe ser un número entero mayor a cero.');return}
   if(qty>disponible(d)){setFormError(`Sólo hay ${disponible(d)} par(es) del modelo ${d.modelo} ${d.color} talla ${d.talla}.`);return}
   if(d.precio===''||!Number.isFinite(price)||price<0){setFormError('Revisa el precio de cada par.');return}
  }
  const ant=Number(anticipo||0);
  if(!Number.isFinite(ant)||ant<0||ant>total||Math.abs(Math.round(ant*100)-ant*100)>0.00001){setFormError('El anticipo debe estar entre $0 y el total del apartado.');return}
  setBusy(true);setFormError('');
  const {error:e}=await getSupabaseClient().rpc('menudeo_apartado_action',{p_token:getAdminToken(),p_action:'create',p_data:{cliente:cliente.trim(),fecha_entrega:fecha||null,hora_entrega:hora||null,comentario:comentario.trim(),anticipo:ant,cuenta_anticipo:cuenta,lineas:drafts.map(d=>({modelo:d.modelo,color:d.color,talla:d.talla,cantidad:Number(d.cantidad),precio:Number(d.precio)}))}});
  setBusy(false);
  if(e){setFormError(e.message);return}
  setFormOpen(false);setFiltro('apartado');await load();
 };

 /* ---------- Cerrar apartados ---------- */
 const cerrar=async(ap:Apartado,tipo:'cerrar'|'cancelar',devolver=true)=>{
  if(busy)return;
  setBusy(true);setError('');
  const {error:e}=await getSupabaseClient().rpc('menudeo_apartado_action',{p_token:getAdminToken(),p_action:tipo,p_data:{id:ap.id,devolver_anticipo:devolver}});
  setBusy(false);setAccion(null);
  if(e){setError(e.message);return}
  await load();
 };
 const prefill=useMemo<SalePrefill|null>(()=>venta?{cliente:venta.cliente,detalle:`Apartado #${venta.id}${venta.comentario?' · '+venta.comentario:''}`,lineas:venta.lineas.map(l=>({modelo:l.modelo,color:l.color,talla:String(l.talla),cantidad:Number(l.cantidad),precio:Number(l.precio)}))}:null,[venta]);
 const submitVenta=async(payload:Record<string,unknown>)=>{
  if(!venta)throw new Error('No hay apartado seleccionado.');
  const {data,error:e}=await getSupabaseClient().rpc('menudeo_apartado_action',{p_token:getAdminToken(),p_action:'entregar',p_data:{id:venta.id,venta:payload}});
  if(e)throw new Error(e.message);
  const v=(data as {venta:{id:string;total:number}}).venta;
  return {id:v.id,total:Number(v.total)};
 };

 const fechaInfo=(ap:Apartado)=>{
  const h=ap.hora_entrega?ap.hora_entrega.slice(0,5):'';
  const conHora=h?' · '+fmtHora(h):'';
  if(!ap.fecha_entrega)return {texto:h?'Sin fecha · '+fmtHora(h):'Sin fecha de entrega',clase:''};
  const f=ap.fecha_entrega.slice(0,10);
  if(ap.estado!=='apartado')return {texto:'Entrega '+fmtFecha(f)+conHora,clase:''};
  if(f<today||(f===today&&h&&h<ahora))return {texto:'Atrasado · '+(f===today?'hoy':fmtFecha(f))+conHora,clase:'late'};
  if(f===today)return {texto:'Entregar hoy'+conHora,clase:'today'};
  return {texto:'Entregar '+fmtFecha(f)+conHora,clase:''};
 };

 return <section className="section-screen sales-register apartados-screen">
  <div className="eyebrow">CAROLA MENUDEO</div><h1>Apartados</h1>
  <p>Pares reservados para tus clientes. Al apartar salen del inventario y del catálogo; si cancelas, regresan.</p>
  <button type="button" className="sale-action" onClick={abrirNuevo}>+ Nuevo apartado</button>
  {error&&<p className="note-error" role="alert">{error}</p>}
  <div className="chip-filters" role="group" aria-label="Filtrar apartados">
   {([['apartado','Pendientes'],['entregado','Entregados'],['cancelado','Cancelados']] as const).map(([k,l])=><button type="button" key={k} className={filtro===k?'active':''} aria-pressed={filtro===k} onClick={()=>setFiltro(k)}>{l} ({conteo[k]})</button>)}
  </div>
  {loading?<p className="list-summary">Cargando apartados…</p>:visibles.length===0?<div className="section-placeholder"><h2>{filtro==='apartado'?'Sin apartados pendientes':filtro==='entregado'?'Sin apartados entregados':'Sin apartados cancelados'}</h2><p>{filtro==='apartado'?'Toca “Nuevo apartado” para reservar pares a un cliente.':'Aquí aparecerá el historial.'}</p></div>:
  <div className="sales-list">{visibles.map(ap=>{const fi=fechaInfo(ap);return <article className={'apartado-card'+(fi.clase?' is-'+fi.clase:'')} key={ap.id}>
   <div className="apartado-head"><div><strong>{ap.cliente}</strong><small className={'apartado-fecha '+fi.clase}>{fi.texto}</small></div><strong>{money(ap.total)}</strong></div>
   <ul className="apartado-lineas">{ap.lineas.map((l,i)=><li key={i}>{l.cantidad} × Modelo {l.modelo} · {l.color} · Talla {l.talla} ({CM[String(l.talla)]} cm)</li>)}</ul>
   {ap.comentario&&<p className="apartado-comentario">{ap.comentario}</p>}
   {ap.anticipo>0&&<p className="apartado-anticipo">Anticipo {money(ap.anticipo)} en {cuentaLabel(ap.cuenta_anticipo)} · Por cobrar <strong>{money(ap.total-ap.anticipo)}</strong></p>}
   {ap.estado==='apartado'?<div className="sale-record-actions apartado-actions"><button type="button" className="ok" disabled={busy} onClick={()=>setAccion({tipo:'entregar',ap})}>Entregado</button><button type="button" disabled={busy} onClick={()=>setAccion({tipo:'cancelar',ap})}>Cancelar</button></div>:
    <p className="apartado-estado">{ap.estado==='entregado'?'Entregado':'Cancelado'}{ap.cerrado_en?' el '+fmtFecha(localDay(new Date(ap.cerrado_en))):''}{ap.venta_id?' · venta registrada':''}</p>}
  </article>})}</div>}

  {/* ---------- Nuevo apartado ---------- */}
  {formOpen&&<div className="note-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setFormOpen(false)}}><section className="note-sheet purchase-sheet" role="dialog" aria-modal="true" aria-label="Nuevo apartado">
   <div className="note-sheet-head"><div><span className="eyebrow">CAROLA MENUDEO</span><h2>Nuevo apartado</h2></div><button type="button" className="note-close" aria-label="Cerrar" onClick={()=>setFormOpen(false)} disabled={busy}>×</button></div>
   <div className="note-fields purchase-fields">
    <label>Cliente<input value={cliente} maxLength={120} placeholder="Nombre del cliente" onChange={e=>setCliente(e.target.value)}/></label>
    <div className="fecha-hora"><label>Fecha de entrega<input type="date" value={fecha} min={today} onChange={e=>setFecha(e.target.value)}/></label><label>Hora<input type="time" value={hora} step={300} onChange={e=>setHora(e.target.value)}/></label></div>
    <label>Comentario<textarea rows={2} maxLength={300} value={comentario} placeholder="Ej. apartado para entregar el viernes en la tarde" onChange={e=>setComentario(e.target.value)}/></label>
    <h3>Pares</h3>
    {drafts.map((d,idx)=>{const colores=coloresDe(d.modelo);const it=itemDe(d.modelo,d.color);return <div className="note-line" key={d.key}>
     <div className="note-line-head"><strong>Par {idx+1}</strong>{drafts.length>1&&<button type="button" onClick={()=>setDrafts(ds=>ds.filter(x=>x.key!==d.key))}>Quitar</button>}</div>
     <div className="note-line-grid">
      <label>Modelo<select value={d.modelo} onChange={e=>setDraft(d.key,{modelo:e.target.value,color:'',talla:'',precio:''})}><option value="">Elige modelo</option>{modelos.map(m=><option key={m} value={m}>Modelo {m}</option>)}</select></label>
      <label>Color<select value={d.color} disabled={!d.modelo} onChange={e=>{const c=e.target.value;setDraft(d.key,{color:c,talla:'',precio:String(itemDe(d.modelo,c)?.precio_venta??'')})}}><option value="">{d.modelo?'Elige color':'Primero el modelo'}</option>{colores.map(c=><option key={c.color} value={c.color}>{c.color}</option>)}</select></label>
      <label>Talla<select value={d.talla} disabled={!it} onChange={e=>setDraft(d.key,{talla:e.target.value})}><option value="">{it?'Elige talla':'Primero el color'}</option>{TALLAS.map(t=>{const disp=disponible(d,t);return <option key={t} value={t} disabled={disp<=0}>{`Talla ${t} · ${CM[t]} cm (${disp>0?disp+' disp.':'agotada'})`}</option>})}</select></label>
      <label>Cantidad<input type="number" min="1" step="1" inputMode="numeric" value={d.cantidad} onChange={e=>setDraft(d.key,{cantidad:e.target.value})}/></label>
      <label>Precio por par<input type="number" min="0" step="0.01" inputMode="decimal" value={d.precio} onChange={e=>setDraft(d.key,{precio:e.target.value})}/></label>
      <div className="note-subtotal"><span>Subtotal</span><strong>{money((Number(d.cantidad)||0)*(Number(d.precio)||0))}</strong></div>
     </div>
    </div>})}
    <button type="button" className="note-add" onClick={()=>setDrafts(ds=>[...ds,emptyDraft(Math.max(0,...ds.map(x=>x.key))+1)])}>+ Agregar otro par</button>
    <label>Anticipo ($)<input type="number" min="0" step="0.01" inputMode="decimal" value={anticipo} placeholder="0.00" onChange={e=>setAnticipo(e.target.value)}/></label>
    {Number(anticipo)>0&&<label>El anticipo entra a<select value={cuenta} onChange={e=>setCuenta(e.target.value as 'efectivo'|'bbva')}><option value="efectivo">Efectivo</option><option value="bbva">Banco</option></select></label>}
    <p className="internal-note">Los pares se descuentan del inventario y del catálogo al apartar.</p>
    {formError&&<p className="note-error" role="alert">{formError}</p>}
   </div>
   <div className="note-footer"><div className="note-total"><span>Total del apartado{Number(anticipo)>0?` · por cobrar ${money(Math.max(0,total-Number(anticipo)))}`:''}</span><strong>{money(total)}</strong></div><button type="button" className="sale-action" disabled={busy} onClick={()=>void guardar()}>{busy?'Guardando…':'Apartar'}</button></div>
  </section></div>}

  {/* ---------- Entregado / Cancelar ---------- */}
  {accion&&<div className="sale-modal-overlay" onClick={()=>{if(!busy)setAccion(null)}}><section className="sale-sheet" role="dialog" aria-modal="true" aria-label={accion.tipo==='entregar'?'Marcar como entregado':'Cancelar apartado'} onClick={e=>e.stopPropagation()}>
   <div className="sale-sheet-head"><h2>{accion.tipo==='entregar'?'Marcar como entregado':'Cancelar apartado'}</h2><button type="button" className="sale-sheet-close" aria-label="Cerrar" onClick={()=>setAccion(null)}>×</button></div>
   {accion.tipo==='entregar'?<>
    <p>¿Ya registraste la venta del apartado de <strong>{accion.ap.cliente}</strong>?</p>
    <div className="action-list">
     <button type="button" className="primary" disabled={busy} onClick={()=>{setVenta(accion.ap);setAccion(null)}}><strong>No, registrar la venta ahora</strong><small>Abre el formulario de venta ya llenado. Al guardarla, el apartado queda entregado{accion.ap.anticipo>0?` y el anticipo de ${money(accion.ap.anticipo)} se integra al total cobrado`:''}.</small></button>
     <button type="button" disabled={busy} onClick={()=>void cerrar(accion.ap,'cerrar')}><strong>Sí, ya está registrada</strong><small>Sólo cierra el apartado. Los pares retenidos regresan al inventario porque la venta ya los descontó{accion.ap.anticipo>0?', y el anticipo sale de la cuenta porque la venta ya incluye el total':''}.</small></button>
    </div>
   </>:<>
    <p>Los pares de <strong>{accion.ap.cliente}</strong> regresan al inventario y al catálogo.</p>
    <div className="action-list">
     {accion.ap.anticipo>0?<>
      <button type="button" className="danger" disabled={busy} onClick={()=>void cerrar(accion.ap,'cancelar',true)}><strong>Cancelar y devolver anticipo</strong><small>Se descuentan {money(accion.ap.anticipo)} de {cuentaLabel(accion.ap.cuenta_anticipo)}.</small></button>
      <button type="button" disabled={busy} onClick={()=>void cerrar(accion.ap,'cancelar',false)}><strong>Cancelar y conservar anticipo</strong><small>El anticipo se queda en {cuentaLabel(accion.ap.cuenta_anticipo)} como “Anticipo retenido”.</small></button>
     </>:<button type="button" className="danger" disabled={busy} onClick={()=>void cerrar(accion.ap,'cancelar')}><strong>Cancelar apartado</strong><small>No hay anticipo que devolver.</small></button>}
    </div>
   </>}
  </section></div>}

  {venta&&<NoteSheet kind="Realizar venta" title={`Entregar apartado #${venta.id}`} prefill={prefill} submitSale={submitVenta} onClose={()=>setVenta(null)} onSale={()=>{setFiltro('entregado');void load()}}/>}
 </section>;
}
