'use client';
import {useCallback,useEffect,useState} from 'react';
import {getSupabaseClient} from '../../lib/supabase/client';
import {getAdminToken} from '../../lib/admin-session';

/*
 * Vendedores: empleados que revenden el menudeo con su propio catálogo y precios.
 * Su costo es tu precio - $50 (o el precio de oferta si el modelo está en oferta).
 * Ellos sólo pueden cambiar sus precios (nunca menos que tu precio público) desde su panel.
 */

type Vendedor={id:number;nombre:string;empresa:string|null;logo_v:number|null;slug:string;enlace:string|null;whatsapp:string;activo:boolean;created_at:string;modelos_con_precio:number};
type Form={id:number|null;nombre:string;empresa:string;slug:string;whatsapp:string;pin:string;activo:boolean};

const SITE='https://calzadocarola.com';
const catalogoUrl=(slug:string)=>`${SITE}/menudeo/v/${slug}`;
const enlaceDe=(v:Vendedor)=>v.enlace||v.slug;
const logoUrl=(v:Vendedor)=>`${SITE}/menudeo/logo/${enlaceDe(v)}?v=${v.logo_v}`;
// Enlace que tendrá el catálogo con ese nombre de empresa (la base de datos agrega -2 si ya lo usa otro vendedor)
const enlaceEmpresa=(empresa:string)=>{const e=empresa.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,36).replace(/-+$/,'');return e.length>=2?e:''};
const PANEL_URL=`${SITE}/menudeo/vendedor/`;
const slugify=(s:string)=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
const fmtWa=(w:string)=>w.replace(/(\d{3})(\d{3})(\d{4})/,'$1 $2 $3');
// Acepta el número con o sin clave del país (+52 / 521) y lo deja en 10 dígitos
const normWa=(s:string)=>{const d=s.replace(/\D/g,'');if(d.length===13&&d.startsWith('521'))return d.slice(3);if(d.length===12&&d.startsWith('52'))return d.slice(2);return d};
const waError=(s:string)=>{const d=normWa(s);if(!d)return 'Escribe el WhatsApp del vendedor.';if(d.length!==10)return `El celular debe tener 10 dígitos (llevas ${d.length}). Ej. 477 123 4567.`;if(d.startsWith('52'))return 'Parece que escribiste el 52 del país y faltan dígitos. Escribe sólo los 10 dígitos del celular, ej. 477 123 4567.';return ''};
const emptyForm:Form={id:null,nombre:'',empresa:'',slug:'',whatsapp:'',pin:'',activo:true};

export default function Vendedores(){
 const [list,setList]=useState<Vendedor[]>([]);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [form,setForm]=useState<Form|null>(null),[formError,setFormError]=useState(''),[slugTouched,setSlugTouched]=useState(false);
 const [copied,setCopied]=useState('');

 const fetchList=useCallback(()=>getSupabaseClient().rpc('menudeo_vendedores_admin',{p_token:getAdminToken(),p_action:'list',p_data:{}}),[]);
 const apply=useCallback(({data,error:e}:Awaited<ReturnType<typeof fetchList>>)=>{setLoading(false);if(e){setError(e.message);return}setError('');setList((data||[]) as Vendedor[])},[]);
 const load=useCallback(async()=>apply(await fetchList()),[fetchList,apply]);
 useEffect(()=>{let active=true;fetchList().then(r=>{if(active)apply(r)});return()=>{active=false}},[fetchList,apply]);

 const abrir=(v?:Vendedor)=>{setForm(v?{id:v.id,nombre:v.nombre,empresa:v.empresa||'',slug:v.slug,whatsapp:v.whatsapp,pin:'',activo:v.activo}:emptyForm);setSlugTouched(!!v);setFormError('')};
 const guardar=async()=>{
  if(!form||busy)return;
  const wa=normWa(form.whatsapp);
  if(!form.nombre.trim()){setFormError('Escribe el nombre del vendedor.');return}
  if(!form.id&&!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.slug)){setFormError('El enlace sólo puede tener letras minúsculas, números y guiones.');return}
  {const we=waError(form.whatsapp);if(we){setFormError(we);return}}
  if((!form.id||form.pin)&&!/^\d{4}$/.test(form.pin)){setFormError('El PIN debe tener 4 dígitos.');return}
  setBusy(true);setFormError('');
  const data=form.id?{id:form.id,nombre:form.nombre.trim(),empresa:form.empresa,whatsapp:wa,activo:form.activo,...(form.pin?{pin:form.pin}:{})}:{nombre:form.nombre.trim(),empresa:form.empresa,slug:form.slug,whatsapp:wa,pin:form.pin};
  const {error:e}=await getSupabaseClient().rpc('menudeo_vendedores_admin',{p_token:getAdminToken(),p_action:form.id?'update':'create',p_data:data});
  setBusy(false);
  if(e){setFormError(e.message);return}
  setForm(null);void load();
 };
 const eliminar=async()=>{
  if(!form?.id||busy)return;
  const v=list.find(x=>x.id===form.id);if(!v)return;
  if(!window.confirm(`¿Eliminar a ${v.nombre}? Se borran sus precios y su catálogo (calzadocarola.com/menudeo/v/${enlaceDe(v)}) deja de funcionar. Esto no se puede deshacer.\n\nSi sólo quieres detenerlo un tiempo, mejor desmarca “Activo”.`))return;
  setBusy(true);setFormError('');
  const {error:e}=await getSupabaseClient().rpc('menudeo_vendedor_eliminar',{p_token:getAdminToken(),p_id:v.id});
  setBusy(false);
  if(e){setFormError(e.message);return}
  setForm(null);void load();
 };
 const quitarLogo=async(v:Vendedor)=>{
  if(busy||!window.confirm(`¿Quitar el logo de ${v.empresa||v.nombre}? Su catálogo mostrará el nombre de la empresa.`))return;
  setBusy(true);
  const {error:e}=await getSupabaseClient().rpc('menudeo_vendedores_admin',{p_token:getAdminToken(),p_action:'update',p_data:{id:v.id,quitar_logo:true}});
  setBusy(false);
  if(e){setFormError(e.message);return}
  void load();
 };
 const copiar=async(texto:string,key:string)=>{try{await navigator.clipboard.writeText(texto);setCopied(key);setTimeout(()=>setCopied(c=>c===key?'':c),1800)}catch{window.prompt('Copia el enlace:',texto)}};
 const enviar=(v:Vendedor)=>{
  const msg=`Hola ${v.nombre} 👋\n\nTu catálogo para clientes:\n${catalogoUrl(enlaceDe(v))}\n\nTu panel para poner tus precios, el nombre de tu empresa y tu logo:\n${PANEL_URL}\nUsuario: ${v.slug}\n\nEn el panel ves tu costo de cada modelo. Los modelos sin precio no aparecen en tu catálogo.`;
  window.open('https://wa.me/52'+v.whatsapp+'?text='+encodeURIComponent(msg),'_blank','noopener');
 };

 return <section className="section-screen sales-register vendedores-screen">
  <div className="eyebrow">CAROLA MENUDEO</div><h1>Vendedores</h1>
  <p>Cada vendedor tiene su catálogo público y un panel donde sólo cambia sus precios. Su catálogo lleva el nombre de su empresa como encabezado. Su costo es tu precio − $50 (los modelos en oferta, al precio de oferta) y no puede vender más barato que tu catálogo. Si subes un precio, al suyo se le suma la misma diferencia (le avisa en su panel); si lo bajas, su precio no cambia.</p>
  <button type="button" className="sale-action" onClick={()=>abrir()}>+ Nuevo vendedor</button>
  {error&&<p className="note-error" role="alert">{error}</p>}
  {loading?<p className="list-summary">Cargando vendedores…</p>:list.length===0?<div className="section-placeholder"><h2>Sin vendedores</h2><p>Da de alta a un vendedor para generarle su catálogo y su PIN.</p></div>:
  <div className="sales-list">{list.map(v=><article className={'apartado-card vendedor-card'+(v.activo?'':' is-off')} key={v.id}>
   <div className="apartado-head">{v.logo_v?<img className="vendedor-logo" src={logoUrl(v)} alt={'Logo de '+(v.empresa||v.nombre)}/>:null}<div><strong>{v.nombre}</strong><small>{v.empresa?<>Empresa <b>{v.empresa}</b> · </>:''}WhatsApp {fmtWa(v.whatsapp)} · usuario <b>{v.slug}</b></small></div><span className={'vendedor-badge'+(v.activo?'':' off')}>{v.activo?'Activo':'Pausado'}</span></div>
   <p className="vendedor-stat">{v.modelos_con_precio===0?'Aún no pone precios: su catálogo está vacío.':`${v.modelos_con_precio} ${v.modelos_con_precio===1?'modelo':'modelos'} con precio en su catálogo`}</p>
   <a className="vendedor-link" href={catalogoUrl(enlaceDe(v))} target="_blank" rel="noopener noreferrer">{catalogoUrl(enlaceDe(v)).replace('https://','')}</a>
   <div className="sale-record-actions">
    <button type="button" onClick={()=>void copiar(catalogoUrl(enlaceDe(v)),'c'+v.id)}>{copied==='c'+v.id?'¡Copiado!':'Copiar catálogo'}</button>
    <button type="button" onClick={()=>enviar(v)}>Enviar accesos</button>
    <button type="button" onClick={()=>abrir(v)}>Editar o dar de baja</button>
   </div>
  </article>)}</div>}
  <p className="internal-note">Panel de vendedores: {PANEL_URL.replace('https://','')} (entran con su usuario y PIN).</p>

  {form&&<div className="note-overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setForm(null)}}><section className="note-sheet purchase-sheet" role="dialog" aria-modal="true" aria-label={form.id?'Editar vendedor':'Nuevo vendedor'}>
   <div className="note-sheet-head"><div><span className="eyebrow">CAROLA MENUDEO</span><h2>{form.id?'Editar vendedor':'Nuevo vendedor'}</h2></div><button type="button" className="note-close" aria-label="Cerrar" onClick={()=>setForm(null)} disabled={busy}>×</button></div>
   <div className="note-fields purchase-fields">
    <label>Nombre<input value={form.nombre} maxLength={80} placeholder="Ej. Ana López" onChange={e=>{const nombre=e.target.value;setForm(f=>f&&({...f,nombre,slug:slugTouched?f.slug:slugify(nombre)}))}}/></label>
    <label>Usuario (para entrar a su panel){form.id?<input value={form.slug} disabled/>:<input value={form.slug} maxLength={40} placeholder="ana-lopez" onChange={e=>{setSlugTouched(true);setForm(f=>f&&({...f,slug:e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,'')}))}}/>}</label>
    <label>Empresa (opcional, el vendedor también la puede cambiar)<input value={form.empresa} maxLength={40} placeholder="Ej. Calzado Abella" onChange={e=>setForm(f=>f&&({...f,empresa:e.target.value}))}/></label>
    <p className="internal-note">Catálogo: {catalogoUrl(enlaceEmpresa(form.empresa)||(form.id?enlaceDe(list.find(x=>x.id===form.id)!):form.slug)||'…').replace('https://','')}{' '}(el enlace sigue al nombre de la empresa; los anteriores siguen funcionando)</p>
    <label>WhatsApp del vendedor (recibe los pedidos)<input inputMode="tel" value={form.whatsapp} maxLength={20} placeholder="477 123 4567" onChange={e=>setForm(f=>f&&({...f,whatsapp:e.target.value}))}/></label>
    {form.whatsapp.trim()&&(waError(form.whatsapp)?<p className="note-error">{waError(form.whatsapp)}</p>:<p className="internal-note">Los pedidos llegarán a +52 {fmtWa(normWa(form.whatsapp))}. <a href={'https://wa.me/52'+normWa(form.whatsapp)} target="_blank" rel="noopener noreferrer">Probar en WhatsApp</a></p>)}
    <label>{form.id?'Nuevo PIN (déjalo vacío para no cambiarlo)':'PIN de 4 dígitos'}<input inputMode="numeric" autoComplete="off" value={form.pin} maxLength={4} placeholder="••••" onChange={e=>setForm(f=>f&&({...f,pin:e.target.value.replace(/\D/g,'')}))}/></label>
    {form.id&&(()=>{const cur=list.find(x=>x.id===form.id);return cur?.logo_v?<div className="vendedor-logo-row"><img className="vendedor-logo" src={logoUrl(cur)} alt="Logo actual"/><button type="button" disabled={busy} onClick={()=>void quitarLogo(cur)}>Quitar logo</button></div>:null})()}
    {form.id&&<label className="vendedor-toggle"><input type="checkbox" checked={form.activo} onChange={e=>setForm(f=>f&&({...f,activo:e.target.checked}))}/> Activo (si lo pausas, su catálogo y su panel dejan de funcionar)</label>}
    {formError&&<p className="note-error" role="alert">{formError}</p>}
   </div>
   <div className="note-footer">{form.id?<button type="button" className="vendedor-delete" disabled={busy} onClick={()=>void eliminar()}>Eliminar vendedor</button>:<span/>}<button type="button" className="sale-action" disabled={busy} onClick={()=>void guardar()}>{busy?'Guardando…':'Guardar'}</button></div>
  </section></div>}
 </section>;
}
