'use client';
import {useEffect,useRef,useState} from 'react';
import {getAdminToken} from '../../lib/admin-session';
import {productosWhatsapp} from '../../lib/menudeo-fotos';

/*
 * Fotos para WhatsApp: la misma herramienta del admin de mayoreo (public/wa-cards.js)
 * con selector de origen. Menudeo = sólo lo que hay en el inventario de Menudeo;
 * Mayoreo = todo lo que hay con existencia en mayoreo. Sin filtro de proveedor.
 */

type Origen='menudeo'|'mayoreo';
type WaWindow=Window&{carolaWaMount?:()=>void;carolaWaRefresh?:(reset?:boolean)=>void;carolaWaProducts?:unknown[];carolaWaSource?:Origen;carolaWaLogo?:Marca};
type Marca='araly'|'carola';

let scriptP:Promise<void>|null=null;
function cargarScript(){
 if(!scriptP)scriptP=new Promise((ok,fail)=>{const s=document.createElement('script');s.src='/wa-cards.js?v=20261208';s.onload=()=>ok();s.onerror=()=>{scriptP=null;fail(new Error('No se pudo cargar la herramienta.'))};document.body.appendChild(s)});
 return scriptP;
}

const TAGS:[string,string][]=[['ninguna','Sin etiqueta'],['nuevo','Nuevo'],['campeon','Modelo campeón'],['masvendido','Más vendido'],['favorito','Favorito'],['tendencia','Tendencia'],['temporada','De temporada'],['recomendado','Recomendado'],['limitado','Edición limitada'],['oferta','Oferta'],['ultimos','Últimos pares'],['llego','Volvió']];
const STYLES:[string,string][]=[['boutique','Boutique'],['noche','Noche (negro y dorado)'],['revista','Revista'],['minimal','Minimal'],['pastel','Pastel'],['polaroid','Polaroid'],['vaquero','Vaquero'],['neon','Neón'],['elegante','Elegante'],['dinamico','Dinámico'],['pasarela','Pasarela']];
const MUSIC:[string,string][]=[['boutique','Boutique (lounge)'],['romantica','Romántica'],['chill','Chill'],['pop','Pop'],['house','House'],['disco','Disco'],['country','Country'],['cumbia','Cumbia'],['reggaeton','Reggaetón'],['tropical','Tropical'],['elegante','Elegante'],['alegre','Alegre'],['ninguna','Sin música']];

export default function WhatsappFotos(){
 const [origen,setOrigen]=useState<Origen>('menudeo');
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[total,setTotal]=useState(0);
 // Logo elegido para cada inventario (Menudeo empieza con Araly, Mayoreo con Carola)
 const [marcas,setMarcas]=useState<Record<Origen,Marca>>(()=>{const leer=(o:Origen,def:Marca):Marca=>{try{const v=localStorage.getItem('waLogo_'+o);return v==='araly'||v==='carola'?v:def}catch{return def}};return {menudeo:leer('menudeo','araly'),mayoreo:leer('mayoreo','carola')}});
 const marca=marcas[origen];
 const setMarca=(m:Marca)=>setMarcas(prev=>({...prev,[origen]:m}));
 const ready=useRef(false);
 const [intento,setIntento]=useState(0);

 useEffect(()=>{(window as WaWindow).carolaWaLogo=marca;try{localStorage.setItem('waLogo_'+origen,marca)}catch{}},[origen,marca]);

 // La herramienta se monta en cuanto carga el script (estilos incluidos), aunque los modelos fallen.
 useEffect(()=>{cargarScript().then(()=>{if(!ready.current){(window as WaWindow).carolaWaMount?.();ready.current=true}}).catch(()=>{})},[]);

 useEffect(()=>{
  let active=true;
  const w=window as WaWindow;
  // Supabase a veces responde "JWT issued at future" por diferencia de reloj: se reintenta solo.
  const pedir=async(intento=0):Promise<unknown[]>=>{try{return await productosWhatsapp(getAdminToken(),origen)}catch(e){if(intento<2&&e instanceof Error&&!/sesión|PIN/i.test(e.message)){await new Promise(r=>setTimeout(r,900*(intento+1)));return pedir(intento+1)}throw e}};
  Promise.all([cargarScript(),pedir()]).then(([,productos])=>{
   if(!active)return;
   w.carolaWaProducts=productos;w.carolaWaSource=origen;
   if(!ready.current){w.carolaWaMount?.();ready.current=true}
   w.carolaWaRefresh?.(true);
   setTotal(productos.length);setLoading(false);
  }).catch((e:unknown)=>{if(!active)return;const m=e instanceof Error?e.message:'';setError(/issued at future|JWT/i.test(m)?'No se pudieron cargar los modelos. Toca "Reintentar".':m||'No se pudieron cargar los modelos.');setLoading(false)});
  return()=>{active=false};
 },[origen,intento]);

 return <section className="section-screen wa-fotos-screen">
  <div className="eyebrow">CAROLA MENUDEO</div>
  <h1>Fotos para WhatsApp</h1>
  <p>Elige modelos y genera imágenes o videos con el diseño de Carola, listos para estados, listas de difusión o grupos.</p>
  <div className="wa-origen" role="group" aria-label="Inventario">
   {(['menudeo','mayoreo'] as Origen[]).map(o=><button type="button" key={o} className={origen===o?'active':''} aria-pressed={origen===o} disabled={loading} onClick={()=>{if(o===origen)return;setLoading(true);setError('');setOrigen(o)}}>{o==='menudeo'?'Menudeo':'Mayoreo'}</button>)}
  </div>
  <p className="wa-origen-hint">{origen==='menudeo'?'Sólo los modelos que hay en el inventario de Menudeo (precio y textos de menudeo).':'Todos los modelos con existencia en Mayoreo (precio y textos de mayoreo).'}{!loading&&!error&&` · ${total} modelos`}</p>
  <><div className="wa-origen-label">Logo</div><div className="wa-origen wa-marca" role="group" aria-label="Logo">
   {(['araly','carola'] as Marca[]).map(m=><button type="button" key={m} className={marca===m?'active':''} aria-pressed={marca===m} onClick={()=>setMarca(m)}><img src={m==='araly'?'/assets/araly-logo-wa.svg?v=2':'/assets/carola-logo-pink.webp'} className={m==='araly'?'wide':undefined} alt=""/>{m==='araly'?'Calzado Araly':'Calzado Carola'}</button>)}
  </div></>
  {loading&&<p className="wa-origen-hint">Cargando modelos…</p>}
  {error&&<p className="note-error" role="alert">{error} <button type="button" className="wa-retry" onClick={()=>{setLoading(true);setError('');setIntento(n=>n+1)}}>Reintentar</button></p>}
  <div id="waCardsModal" className="wa-fotos-panel" style={{opacity:loading?.5:1,pointerEvents:loading?'none':undefined}}>
   <div className="wa-opts">
    <div><label htmlFor="waFormat">Formato</label><select id="waFormat"><option value="estado">Estado (vertical)</option><option value="cuadrada">Cuadrada</option></select></div>
    <div><label htmlFor="waMode">Tipo</label><select id="waMode"><option value="modelo">Por modelo</option><option value="collage">Collage (4 por imagen)</option><option value="video">Video para estados</option></select></div>
    <div><label htmlFor="waTag">Etiqueta</label><select id="waTag">{TAGS.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></div>
    <div><label>&nbsp;</label><label className="wa-check" style={{opacity:1,fontSize:14}}><input id="waPrice" type="checkbox"/> Mostrar precio</label></div>
   </div>
   <div id="waVideoOpts" style={{display:'none'}}>
    <div className="wa-opts" style={{marginTop:-4}}>
     <div><label htmlFor="waStyle">Estilo</label><select id="waStyle">{STYLES.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></div>
     <div><label htmlFor="waMusic">Música</label><select id="waMusic">{MUSIC.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></div>
    </div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'0 0 10px'}}><button id="waListen" className="wa-btn alt" type="button" style={{flex:1,padding:'11px 12px',fontSize:14}}>▶ Escuchar música</button><button id="waPreview" className="wa-btn alt" type="button" style={{flex:1,padding:'11px 12px',fontSize:14}}>▶ Vista previa</button></div>
    <div id="waPreviewBox" style={{display:'none',margin:'0 0 12px',textAlign:'center'}}><canvas id="waPreviewCanvas" width={720} height={1280} style={{width:'min(240px,60vw)',aspectRatio:'9/16',borderRadius:14,boxShadow:'0 6px 22px rgba(0,0,0,.16)',background:'#f7f1ea'}}/><p className="wa-hint" style={{margin:'6px 0 0'}}>Vista previa con los modelos marcados (o el primero de la lista). Toca &quot;Detener&quot; para pararla.</p></div>
    <p className="wa-hint" style={{margin:'-4px 0 10px'}}>El video es vertical (para estados), de 15 a 30 segundos, con hasta 4 modelos. La música es instrumental, sin derechos de autor. Mientras se graba, deja esta pantalla abierta.</p>
   </div>
   <div className="wa-opts wa-opts-one" style={{margin:'0 0 8px'}}><div><label htmlFor="waCategory">Categoría</label><select id="waCategory"><option value="">Todas</option></select></div></div>
   <div><label htmlFor="waSearch" style={{display:'block',fontSize:12,fontWeight:800,opacity:.7,marginBottom:4}}>Buscar</label><input id="waSearch" className="wa-search" type="search" placeholder="Modelo o color" autoComplete="off"/></div>
   <button id="waSelectAll" className="wa-btn alt wa-selall" type="button">Seleccionar todos</button>
   <div id="waList" className="wa-list"/>
   <div className="wa-bar"><span id="waCount">Elige modelos</span><div style={{display:'flex',gap:8}}><button id="waClear" className="wa-btn alt" type="button">Limpiar</button><button id="waGenerate" className="wa-btn" type="button" disabled>Generar</button></div></div>
   <button id="waShareAll" className="wa-btn" type="button" style={{display:'none',width:'100%'}}>Compartir todas</button>
   <div id="waOut" className="wa-out"/>
  </div>
 </section>;
}
