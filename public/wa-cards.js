/* Fotos para WhatsApp (Carola Menudeo): copia de la herramienta del admin de mayoreo.
 * Genera imágenes y videos con diseño de Carola a partir de los modelos que la página
 * deja en window.carolaWaProducts (inventario de Menudeo o de mayoreo, según
 * window.carolaWaSource). Todo se dibuja en el navegador con <canvas>; no guarda nada.
 * La página llama window.carolaWaMount() al mostrarse y window.carolaWaRefresh() al
 * cambiar de inventario. */
window.carolaWaMount=function(){
  const modal=document.getElementById("waCardsModal");
  if(!modal||modal.dataset.mounted)return;
  modal.dataset.mounted="1";
  // Textos: en Menudeo se vende por par y el catálogo es calzadocarola.com/menudeo
  const isMenudeo=()=>window.carolaWaSource==="menudeo";
  const TXM={
    "Desde 6 pares por color":"Compra desde un par",
    " el par · desde 6 pares":" el par",
    "Desde 6 pares":"Desde un par",
    "Desde 6 pares · calzadocarola.com":"calzadocarola.com/menudeo",
    "por color · calzadocarola.com":"calzadocarola.com/menudeo",
    "Pide por WhatsApp · calzadocarola.com":"Pide por WhatsApp · calzadocarola.com/menudeo",
    "calzadocarola.com":"calzadocarola.com/menudeo",
    "Mayoreo · León, Gto.":"Menudeo · León, Gto.",
    "Pedidos desde 6 pares por color":"Compra desde un par",
    "WhatsApp · calzadocarola.com":"WhatsApp · calzadocarola.com/menudeo",
    "mayoreo · león, gto.":"menudeo · león, gto.",
    "desde 6 pares por color":"compra desde un par",
    "por color":"un solo par",
    " · Calzado de mayoreo":" · Calzado por par",
    "León, Gto. · Mayoreo":"León, Gto. · Menudeo",
    "6 pares por color":"Desde un par",
    "Calzado de mayoreo":"Calzado por par",
    "CALZADO DE MAYOREO · LEÓN, GTO.":"CALZADO · LEÓN, GTO.",
    "MAYOREO · LEÓN, GTO.":"MENUDEO · LEÓN, GTO."
  };
  // Con el logo de Araly no se manda a calzadocarola.com: se invita a pedir por WhatsApp.
  const SIN_LINK_M={"Desde 6 pares · calzadocarola.com":"Pide por WhatsApp","por color · calzadocarola.com":"Pide por WhatsApp"};
  const SIN_LINK_W={"Desde 6 pares · calzadocarola.com":"Desde 6 pares · Pide por WhatsApp","por color · calzadocarola.com":"por color · Pide por WhatsApp"};
  const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const tx=t=>{
    if(window.carolaWaLogo==="araly"&&t.includes("calzadocarola.com")){
      const o=isMenudeo()?SIN_LINK_M:SIN_LINK_W;
      return has(o,t)?o[t]:"Pide por WhatsApp";
    }
    return isMenudeo()&&has(TXM,t)?TXM[t]:t;
  };

  const SITE="https://calzadocarola.com";
  // Colores: Carola (crema y terracota) o Araly (rosadito).
  const PALETA={
    carola:{bg:"#f7f1ea",card:"#ffffff",text:"#2b2622",muted:"#8a7f78",accent:"#c96442",pink:"#f2c9da",line:"#e8ddd3"},
    araly:{bg:"#f9e4ec",card:"#fff8fb",text:"#3b2430",muted:"#a07d8c",accent:"#cf5f8c",pink:"#f7cddd",line:"#f1d3df"}
  };
  const pal=()=>PALETA[window.carolaWaLogo==="araly"?"araly":"carola"];
  const C={};["bg","card","text","muted","accent","pink","line"].forEach(k=>Object.defineProperty(C,k,{get:()=>pal()[k]}));
  const SERIF='Georgia,"Times New Roman",serif';
  const SANS='-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif';
  const SIZES={estado:[1080,1920],cuadrada:[1080,1080]};
  // Etiquetas: texto de la etiqueta y títulos para 1 modelo / varios modelos.
  const TAG_INFO={
    nuevo:["NUEVO","Nuevo en Carola","Lo nuevo en Carola"],
    campeon:["CAMPEÓN","Modelo campeón","Modelos campeones"],
    masvendido:["MÁS VENDIDO","El más vendido","Los más vendidos"],
    favorito:["FAVORITO","El favorito","Los favoritos"],
    tendencia:["TENDENCIA","En tendencia","En tendencia"],
    temporada:["DE TEMPORADA","De temporada","De temporada"],
    recomendado:["RECOMENDADO","Te lo recomendamos","Te los recomendamos"],
    limitado:["EDICIÓN LIMITADA","Edición limitada","Edición limitada"],
    oferta:["OFERTA","En oferta","En oferta"],
    ultimos:["ÚLTIMOS PARES","Últimos pares","Últimos pares"],
    llego:["VOLVIÓ","Volvió","Volvieron"]
  };
  const TAGS=Object.fromEntries(Object.entries(TAG_INFO).map(([k,v])=>[k,v[0]]));
  // Marca: en Menudeo se puede elegir el logo de Calzado Araly o el de Calzado Carola.
  const isAraly=()=>window.carolaWaLogo==="araly";
  const BRAND=()=>isAraly()?"Araly":"Carola";
  const tagTitle=(tag,n)=>TAG_INFO[tag]?TAG_INFO[tag][n>1?2:1].replace("Carola",BRAND()):"";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const colorName=c=>typeof formatColor==="function"?formatColor(c):String(c||"").toLowerCase().replace(/(^|\s)\S/g,m=>m.toUpperCase());
  const stockOf=v=>Number(v.existencia||0);
  const firstImg=v=>((v.imagenes||[]).slice().sort((a,b)=>(a.orden??999)-(b.orden??999))[0]||{}).url||"";
  const selected=new Set();
  let results=[];

  const $=id=>document.getElementById(id);
  const css=document.createElement("style");
  css.textContent=
    "#waCardsModal .wa-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:6px 0 12px}"+
    "#waCardsModal .wa-opts label{display:block;font-size:12px;font-weight:800;opacity:.7;margin-bottom:4px}"+
    "#waCardsModal .wa-opts select{width:100%}"+
    "#waCardsModal .wa-check{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 12px}"+
    "#waCardsModal .wa-check input{width:20px;height:20px}"+
    "#waCardsModal .wa-selall{width:100%;margin:0 0 8px;padding:11px}"+
    "#waCardsModal .wa-search{width:100%;box-sizing:border-box;margin-bottom:8px}"+
    "#waCardsModal .wa-list{max-height:38vh;overflow:auto;border:1px solid #ebe4dc;border-radius:16px;background:#fff}"+
    "#waCardsModal .wa-item{display:flex;align-items:center;gap:12px;padding:8px 12px;border-top:1px solid #f0e9e2;cursor:pointer;min-height:56px}"+
    "#waCardsModal .wa-item:first-child{border-top:0}"+
    "#waCardsModal .wa-item img,#waCardsModal .wa-item .wa-noimg{width:46px;height:46px;border-radius:10px;object-fit:cover;background:#f3ede7;flex:none}"+
    "#waCardsModal .wa-item div{flex:1;min-width:0}#waCardsModal .wa-item small{display:block;opacity:.65}"+
    "#waCardsModal .wa-item input{width:22px;height:22px;flex:none}"+
    "#waCardsModal .wa-bar{display:flex;gap:10px;align-items:center;justify-content:space-between;margin:12px 0}"+
    "#waCardsModal .wa-bar span{font-weight:800;opacity:.7;white-space:nowrap}"+
    "#waCardsModal .wa-btn{border:0;border-radius:14px;padding:13px 18px;font-weight:850;font-size:15px;background:#1f1b17;color:#fbf8f3;cursor:pointer}"+
    "#waCardsModal .wa-btn.alt{background:#fff;color:#1f1b17;border:1px solid #e2d8ce}"+
    "#waCardsModal .wa-btn:disabled{opacity:.45}"+
    "#waCardsModal .wa-out{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px;margin-top:8px}"+
    "#waCardsModal .wa-out figure{margin:0;display:flex;flex-direction:column;gap:6px}"+
    "#waCardsModal .wa-out img{width:100%;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.12);background:#eee}"+
    "#waCardsModal .wa-out .wa-btn{padding:10px;font-size:13px}"+
    "#waCardsModal .wa-hint{font-size:13px;opacity:.7;margin:4px 0 0}"+
    ":root[data-theme=dark] #waCardsModal .wa-list{background:#221d1a;border-color:#3a322c}"+
    ":root[data-theme=dark] #waCardsModal .wa-item{border-color:#3a322c}"+
    ":root[data-theme=dark] #waCardsModal .wa-btn{background:#fbf8f3;color:#1f1b17}"+
    ":root[data-theme=dark] #waCardsModal .wa-btn.alt{background:transparent;color:inherit;border-color:#4a4038}";
  css.id="carolaWaCss";if(!document.getElementById("carolaWaCss"))document.head.appendChild(css);

  /* ---------- Datos ---------- */
  function models(){
    const list=Array.isArray(window.carolaWaProducts)?window.carolaWaProducts:[];
    return list.map(p=>{
      const vs=(p.variantes||[]).filter(v=>v.activo!==false&&stockOf(v)>0);
      const withImg=vs.filter(v=>firstImg(v));
      const prices=vs.map(v=>Number(v.precio_venta||0)).filter(n=>n>0);
      const provs=[...new Set(vs.map(v=>Number(v.proveedor_id)).filter(Boolean))];
      return {id:Number(p.id),modelo:String(p.modelo),categoria:p.categoria||"",oferta:p.oferta&&p.oferta.ahora>0?p.oferta:null,variants:vs,provs,provNames:provs.map(supplierName).filter(Boolean),photo:firstImg(withImg[0]||{}),
        colors:vs.map(v=>({name:colorName(v.color),img:firstImg(v),tallas:Array.isArray(v.tallas)?v.tallas:[]})),stock:vs.reduce((s,v)=>s+stockOf(v),0),price:prices.length?Math.min(...prices):0};
    }).filter(m=>m.variants.length&&m.photo).sort((a,b)=>b.id-a.id);
  }

  function supplierMap(){
    const map=new Map();
    if(typeof suppliers!=="undefined"&&Array.isArray(suppliers))suppliers.forEach(p=>map.set(Number(p.id),String(p.nombre||"")));
    document.querySelectorAll("#uploadProveedor option").forEach(o=>{if(o.value&&!map.has(Number(o.value)))map.set(Number(o.value),o.textContent.trim())});
    return map;
  }
  let supMap=new Map();
  function supplierName(id){return supMap.get(Number(id))||""}
  const norm=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  function fillSuppliers(all){
    const sel=$("waSupplier"),cur=sel.value;
    const ids=[...new Set(all.flatMap(m=>m.provs))].filter(id=>supplierName(id)).sort((a,b)=>supplierName(a).localeCompare(supplierName(b),"es"));
    sel.innerHTML='<option value="">Todos</option>'+ids.map(id=>'<option value="'+id+'">'+esc(supplierName(id))+'</option>').join("");
    if(ids.includes(Number(cur)))sel.value=cur;
  }
  function fillCategories(all){
    const sel=$("waCategory"),cur=sel.value;
    const cats=[...new Set(all.map(m=>m.categoria).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"es"));
    sel.innerHTML='<option value="">Todas</option>'+cats.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join("");
    if(cats.includes(cur))sel.value=cur;
  }
  // Modelos que coinciden con categoría, proveedor y búsqueda.
  let shownNow=[];
  function filtered(){
    const q=norm($("waSearch").value.trim());
    const prov=0,cat=$("waCategory").value;
    return models().filter(m=>(!cat||m.categoria===cat)&&(!prov||m.provs.includes(prov))&&(!q||norm(m.modelo+" "+m.categoria+" "+m.colors.map(c=>c.name).join(" ")+" "+m.provNames.join(" ")).includes(q)));
  }
  function renderList(){
    const shown=filtered();shownNow=shown;
    $("waList").innerHTML=shown.length?shown.slice(0,150).map(m=>
      '<label class="wa-item"><img loading="lazy" src="'+esc(thumb(m.photo,120))+'" alt=""><div><strong>Modelo '+esc(m.modelo)+'</strong><small>'+esc(m.categoria||"")+(m.categoria?" · ":"")+m.colors.length+(m.colors.length===1?" color":" colores")+" · "+m.stock+" pares"+(m.provNames.length?" · "+esc(m.provNames.join(", ")):"")+'</small></div><input type="checkbox" data-id="'+m.id+'"'+(selected.has(m.id)?" checked":"")+'></label>').join("")
      :'<p class="wa-hint" style="padding:14px">No hay modelos con existencia y foto que coincidan.</p>';
    updateBar();
  }
  function updateBar(){
    const n=selected.size,mode=$("waMode").value;
    $("waCount").textContent=n?(n+(n===1?" modelo":" modelos")):"Elige modelos";
    $("waGenerate").disabled=!n;
    const sa=$("waSelectAll"),allOn=shownNow.length&&shownNow.every(m=>selected.has(m.id));
    sa.style.display=shownNow.length?"":"none";
    sa.textContent=allOn?"Quitar selección ("+shownNow.length+")":"Seleccionar todos ("+shownNow.length+")";
    $("waGenerate").textContent=mode==="video"?"Generar video":mode==="collage"?"Generar collage":"Generar "+(n>1?n+" imágenes":"imagen");
    $("waFormat").disabled=mode==="video";
    $("waVideoOpts").style.display=mode==="video"?"":"none";
    if(mode!=="video"&&pv)stopPreview();
  }

  /* ---------- Imágenes ---------- */
  function thumb(url,w){return "/.netlify/images?url="+encodeURIComponent(url)+"&w="+w+"&q=80"}
  const imgCache=new Map();
  function loadImg(url){
    if(!url)return Promise.resolve(null);
    if(imgCache.has(url))return imgCache.get(url);
    const tryLoad=(src,cors)=>new Promise((ok,bad)=>{const i=new Image();if(cors)i.crossOrigin="anonymous";i.decoding="async";i.onload=()=>ok(i);i.onerror=bad;i.src=src});
    const p=tryLoad(thumb(url,1080),false).catch(()=>tryLoad(url,true)).catch(()=>null);
    imgCache.set(url,p);return p;
  }
  let logoP=null;
  let logoSrc="";
  function logo(){
    const src=isAraly()?"/assets/araly-logo-wa.svg?v=2":"/assets/carola-logo-pink.webp";
    if(src!==logoSrc){logoSrc=src;logoP=null}
    return logoP||(logoP=new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src}));
  }

  // En video las escenas están pensadas para un logo cuadrado: el horizontal se centra en una caja de 2.3:1.
  function videoLogo(img){
    if(!img)return img;const ar=img.width/img.height;if(ar<=2.3)return img;
    const W=1200,H=Math.round(W/2.3),cv=document.createElement("canvas");cv.width=W;cv.height=H;
    const h=W/ar;cv.getContext("2d").drawImage(img,0,(H-h)/2,W,h);return cv;
  }

  /* ---------- Dibujo ---------- */
  function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
  function cover(ctx,img,x,y,w,h){
    if(!img)return;
    const s=Math.max(w/img.width,h/img.height),iw=img.width*s,ih=img.height*s;
    ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
  }
  function photoBox(ctx,img,x,y,w,h,r){
    ctx.save();ctx.shadowColor="rgba(60,40,30,.12)";ctx.shadowBlur=40;ctx.shadowOffsetY=12;
    rr(ctx,x,y,w,h,r);ctx.fillStyle=C.card;ctx.fill();ctx.restore();
    ctx.save();rr(ctx,x,y,w,h,r);ctx.clip();cover(ctx,img,x,y,w,h);ctx.restore();
  }
  function spaced(ctx,text,x,y,spacing,align){
    const chars=[...text];const w=chars.reduce((s,c)=>s+ctx.measureText(c).width,0)+spacing*(chars.length-1);
    let cx=align==="center"?x-w/2:align==="right"?x-w:x;
    const prev=ctx.textAlign;ctx.textAlign="left";
    for(const c of chars){ctx.fillText(c,cx,y);cx+=ctx.measureText(c).width+spacing}
    ctx.textAlign=prev;return w;
  }
  function chip(ctx,text,x,y,size){
    if(!text)return;
    ctx.font="800 "+size+"px "+SANS;
    const w=ctx.measureText(text).width+size*1.6+text.length*2,h=size*2.1;
    rr(ctx,x,y,w,h,h/2);ctx.fillStyle=C.accent;ctx.fill();
    ctx.fillStyle="#fff";ctx.textBaseline="middle";spaced(ctx,text,x+w/2,y+h/2+1,2,"center");ctx.textBaseline="alphabetic";
  }
  // Sello llamativo de OFERTA (estrella roja girada) para modelos marcados en oferta.
  function sello(ctx,m,cx,cy,r,showPrice){
    if(!m.oferta)return;
    ctx.save();ctx.translate(cx,cy);ctx.rotate(-.18);
    ctx.shadowColor="rgba(120,0,30,.35)";ctx.shadowBlur=r*.25;ctx.shadowOffsetY=r*.08;
    ctx.beginPath();const P=16;
    for(let i=0;i<P*2;i++){const a=Math.PI*i/P,rad=i%2?r*.84:r;ctx.lineTo(Math.cos(a)*rad,Math.sin(a)*rad)}
    ctx.closePath();ctx.fillStyle="#e3163f";ctx.fill();ctx.shadowColor="transparent";
    ctx.lineWidth=Math.max(2,r*.04);ctx.strokeStyle="#ffd84d";ctx.beginPath();ctx.arc(0,0,r*.72,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
    const pct=Math.round((1-m.oferta.ahora/m.oferta.antes)*100);
    if(showPrice){
      ctx.font="900 "+Math.round(r*.25)+"px "+SANS;ctx.fillText("OFERTA",0,-r*.3);
      ctx.fillStyle="#ffd84d";ctx.font="900 "+Math.round(r*.36)+"px "+SANS;ctx.fillText(money(m.oferta.ahora),0,r*.06);
      ctx.fillStyle="#fff";ctx.font="700 "+Math.round(r*.17)+"px "+SANS;const t="antes "+money(m.oferta.antes);ctx.fillText(t,0,r*.38);
      const tw=ctx.measureText(t).width;ctx.fillRect(-tw/2,r*.38,tw,Math.max(2,r*.022));
    }else{
      ctx.font="900 "+Math.round(r*.28)+"px "+SANS;ctx.fillText("OFERTA",0,pct>=5?-r*.13:0);
      if(pct>=5){ctx.fillStyle="#ffd84d";ctx.font="900 "+Math.round(r*.3)+"px "+SANS;ctx.fillText("-"+pct+"%",0,r*.24)}
    }
    ctx.restore();ctx.textAlign="left";ctx.textBaseline="alphabetic";
  }
  function fitFont(ctx,text,weight,size,family,maxW){
    let s=size;do{ctx.font=weight+" "+s+"px "+family;s-=2}while(ctx.measureText(text).width>maxW&&s>20);return s+2;
  }
  function wrap(ctx,text,maxW,maxLines){
    const words=text.split(" "),lines=[];let cur="";
    for(const w of words){const t=cur?cur+" "+w:w;if(ctx.measureText(t).width>maxW&&cur){lines.push(cur);cur=w}else cur=t}
    if(cur)lines.push(cur);
    if(lines.length>maxLines){lines.length=maxLines;let l=lines[maxLines-1];while(ctx.measureText(l+"…").width>maxW&&l.length)l=l.slice(0,-1);lines[maxLines-1]=l.trim()+"…"}
    return lines;
  }
  function money(n){return "$"+Math.round(n).toLocaleString("es-MX")}
  async function header(ctx,W,y,logoH,align,x){
    const lg=await logo();
    if(lg){
      // Logo horizontal (Araly): más alto que el cuadrado para que se lea, sin pasar del ancho disponible.
      const ar=lg.width/lg.height;let h=logoH;
      if(ar>1.6){const maxW=align==="center"?W*.62:W-x-44;h=Math.min(logoH*1.3,maxW/ar);y-=(h-logoH)/2}
      const w=h*ar;ctx.drawImage(lg,align==="center"?(W-w)/2:x,y,w,h);
    }
    else{ctx.fillStyle=C.accent;ctx.font="700 "+logoH*.6+"px "+SERIF;ctx.textAlign=align==="center"?"center":"left";ctx.fillText("Calzado "+BRAND(),align==="center"?W/2:x,y+logoH*.7);ctx.textAlign="left"}
  }

  /* Cuadrícula de colores: foto grande de cada color con su nombre debajo.
   * Muestra todos los colores; el tamaño se ajusta a cuántos son. */
  function colorGrid(n,w,h,maxCols,labelH,gap){
    let best=null;
    for(let cols=1;cols<=Math.min(n,maxCols);cols++){
      const rows=Math.ceil(n/cols);
      const size=Math.min((w-gap*(cols-1))/cols,(h-rows*labelH-gap*(rows-1))/rows);
      if(!best||size>best.size+0.5)best={cols,rows,size:Math.floor(size)};
    }
    return best;
  }
  async function drawColors(ctx,m,x,y,w,h,o){
    const n=m.colors.length;if(!n)return;
    // Menudeo: debajo del color va la numeración que hay de ese color.
    const conTallas=m.colors.some(c=>c.tallas&&c.tallas.length);
    if(conTallas&&o.labelH)o={...o,labelH:o.labelH+Math.round(o.font*1.25)};
    let g=colorGrid(n,w,h,o.maxCols,o.labelH,o.gap);
    // Si con nombres las fotos quedan muy chicas, se muestran solo las fotos (más grandes).
    if(o.minNamed&&g.size<o.minNamed){o={...o,labelH:0,noNames:true};g=colorGrid(n,w,h,o.maxCols,0,o.gap)}
    const size=Math.min(g.size,o.maxSize);
    const rowH=size+o.labelH;
    const totalH=g.rows*rowH+(g.rows-1)*o.gap;
    let top=o.align==="left"?y:y+Math.max(0,(h-totalH)/2);
    const per=Math.ceil(n/g.rows); // filas parejas: 6 colores = 3 + 3, no 5 + 1
    for(let r=0;r<g.rows;r++){
      const items=m.colors.slice(r*per,r*per+per);
      const rowW=items.length*size+(items.length-1)*o.gap;
      let cx=o.align==="left"?x:x+(w-rowW)/2;
      for(const c of items){
        const img=await loadImg(c.img);
        ctx.save();ctx.shadowColor="rgba(60,40,30,.10)";ctx.shadowBlur=18;ctx.shadowOffsetY=6;
        rr(ctx,cx,top,size,size,o.radius);ctx.fillStyle="#fff";ctx.fill();ctx.restore();
        ctx.save();rr(ctx,cx,top,size,size,o.radius);ctx.clip();
        if(img)cover(ctx,img,cx,top,size,size);
        else{ctx.fillStyle="#efe6dd";ctx.fillRect(cx,top,size,size);ctx.fillStyle=C.muted;ctx.font="600 "+Math.round(o.font*.8)+"px "+SANS;ctx.textAlign="center";ctx.fillText("Sin foto",cx+size/2,top+size/2+8);ctx.textAlign="left"}
        ctx.restore();
        if(o.noNames){cx+=size+o.gap;continue}
        ctx.fillStyle=C.text;ctx.textAlign="center";
        let fs=o.font;ctx.font="700 "+fs+"px "+SANS;
        const lines=wrap(ctx,c.name,size+o.gap-6,2);
        while(lines.length===1&&ctx.measureText(lines[0]).width>size+o.gap-6&&fs>14){fs-=1;ctx.font="700 "+fs+"px "+SANS}
        lines.forEach((l,i)=>ctx.fillText(l,cx+size/2,top+size+fs+8+i*(fs+4)));
        if(conTallas){
          const t=c.tallas&&c.tallas.length?(c.tallas.length===1?"Talla ":"Tallas ")+c.tallas.join(" · "):"";
          let ts=Math.round(fs*.95);ctx.font="800 "+ts+"px "+SANS;
          while(ctx.measureText(t).width>size+o.gap-6&&ts>11){ts-=1;ctx.font="800 "+ts+"px "+SANS}
          ctx.fillStyle=C.accent;ctx.fillText(t,cx+size/2,top+size+fs+8+lines.length*(fs+4)+ts*.15);
        }
        ctx.textAlign="left";
        cx+=size+o.gap;
      }
      top+=rowH+o.gap;
    }
  }

  async function drawModel(m,opt){
    const [W,H]=SIZES[opt.format];
    const cv=document.createElement("canvas");cv.width=W;cv.height=H;const ctx=cv.getContext("2d");
    ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);
    const main=await loadImg(m.photo);
    const tag=TAGS[opt.tag]||"";
    const nColors=m.colors.length+(m.colors.length===1?" COLOR":" COLORES");
    if(opt.format==="estado"){
      await header(ctx,W,70,88,"center");
      ctx.fillStyle=C.muted;ctx.font="700 26px "+SANS;spaced(ctx,tx("CALZADO DE MAYOREO · LEÓN, GTO."),W/2,212,5,"center");
      // Espacio para los colores según cuántos son (la foto principal cede lo necesario).
      const n=m.colors.length,colsMax=n<=4?n:n<=8?4:n<=10?5:6;
      const rows=Math.ceil(n/colsMax);
      const areaH=rows===1?330:rows===2?560:780;
      const colorsBottom=1752,colorsTop=colorsBottom-areaH;
      const photoTop=250,photoBottom=colorsTop-175;
      photoBox(ctx,main,70,photoTop,940,photoBottom-photoTop,44);
      chip(ctx,tag,110,photoTop+40,30);
      sello(ctx,m,W-70-120,photoTop+130,118,opt.price);
      ctx.fillStyle=C.text;ctx.textAlign="center";
      fitFont(ctx,"Modelo "+m.modelo,"400",96,SERIF,900);ctx.fillText("Modelo "+m.modelo,W/2,colorsTop-80);
      ctx.fillStyle=C.muted;ctx.font="600 32px "+SANS;spaced(ctx,(m.categoria?m.categoria.toUpperCase()+" · ":"")+nColors,W/2,colorsTop-30,5,"center");
      ctx.textAlign="left";
      await drawColors(ctx,m,70,colorsTop,940,areaH,{maxCols:colsMax,labelH:rows===1?78:70,gap:22,maxSize:240,radius:26,font:28});
      ctx.strokeStyle=C.line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(140,1772);ctx.lineTo(W-140,1772);ctx.stroke();
      ctx.fillStyle=C.text;ctx.font="800 38px "+SANS;ctx.textAlign="center";
      ctx.fillText(opt.price&&m.price?money(m.price)+tx(" el par · desde 6 pares"):tx("Desde 6 pares por color"),W/2,1830);
      ctx.fillStyle=C.accent;ctx.font="700 30px "+SANS;ctx.fillText(tx("Pide por WhatsApp · calzadocarola.com"),W/2,1878);
      ctx.textAlign="left";
    }else{
      photoBox(ctx,main,48,48,500,984,34);
      chip(ctx,tag,76,76,22);
      sello(ctx,m,548-96,48+104,92,opt.price);
      const x=584,cw=W-x-44;
      await header(ctx,W,56,58,"left",x);
      ctx.fillStyle=C.muted;ctx.font="700 18px "+SANS;spaced(ctx,tx("MAYOREO · LEÓN, GTO."),x,148,4,"left");
      ctx.fillStyle=C.text;fitFont(ctx,"Modelo "+m.modelo,"400",68,SERIF,cw);ctx.fillText("Modelo "+m.modelo,x,236);
      ctx.fillStyle=C.muted;ctx.font="600 21px "+SANS;spaced(ctx,(m.categoria?m.categoria.toUpperCase()+" · ":"")+nColors,x,276,3,"left");
      const n=m.colors.length;
      await drawColors(ctx,m,x,304,cw,578,{maxCols:n<=4?2:n<=9?3:4,labelH:n<=4?62:52,gap:16,maxSize:210,radius:18,font:n<=9?21:18});
      ctx.strokeStyle=C.line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,912);ctx.lineTo(W-44,912);ctx.stroke();
      ctx.fillStyle=C.text;ctx.font="800 28px "+SANS;
      ctx.fillText(opt.price&&m.price?money(m.price)+" el par":tx("Desde 6 pares"),x,960);
      ctx.fillStyle=C.accent;ctx.font="700 23px "+SANS;ctx.fillText(opt.price&&m.price?tx("Desde 6 pares · calzadocarola.com"):tx("por color · calzadocarola.com"),x,1002);
    }
    return cv;
  }

  async function drawCollage(list,opt){
    const [W,H]=SIZES[opt.format];
    const cv=document.createElement("canvas");cv.width=W;cv.height=H;const ctx=cv.getContext("2d");
    ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);
    const est=opt.format==="estado";
    const title=tagTitle(opt.tag,2)||"Disponible ahora";
    await header(ctx,W,est?70:40,est?84:56,"center");
    ctx.fillStyle=C.text;ctx.textAlign="center";fitFont(ctx,title,"400",est?92:60,SERIF,W-120);ctx.fillText(title,W/2,est?280:160);
    ctx.fillStyle=C.muted;ctx.font="700 "+(est?26:19)+"px "+SANS;spaced(ctx,tx("CALZADO DE MAYOREO · LEÓN, GTO."),W/2,est?334:198,5,"center");
    // Cada modelo: foto a la izquierda; a la derecha su nombre y las fotos de sus colores.
    const n=list.length,cols=est||n<=2?1:2,rows=Math.ceil(n/cols);
    const pad=est?56:44,gap=est?22:18,top=est?372:226,bottom=est?136:86;
    const tw=(W-pad*2-gap*(cols-1))/cols,th=(H-top-bottom-gap*(rows-1))/rows;
    const big=cols===1;
    for(let i=0;i<n;i++){
      const m=list[i],c=i%cols,r=Math.floor(i/cols);
      const x=pad+c*(tw+gap),y=top+r*(th+gap);
      ctx.save();ctx.shadowColor="rgba(60,40,30,.08)";ctx.shadowBlur=24;ctx.shadowOffsetY=8;rr(ctx,x,y,tw,th,big?30:22);ctx.fillStyle="#fffdfa";ctx.fill();ctx.restore();
      const ip=big?14:10;
      const pw=Math.min(th-ip*2,tw*(big?.4:.42)),ph=th-ip*2;
      photoBox(ctx,await loadImg(m.photo),x+ip,y+ip,pw,ph,big?22:16);
      {const r=Math.max(34,Math.min(pw,ph)*.2);sello(ctx,m,x+ip+pw-r*.78,y+ip+r*.82,r,false)}
      const rx=x+ip+pw+(big?26:14),rw=x+tw-rx-(big?20:12);
      const nameSize=big?(est?54:44):30,metaSize=big?(est?24:20):15;
      ctx.fillStyle=C.text;ctx.textAlign="left";fitFont(ctx,"Modelo "+m.modelo,"400",nameSize,SERIF,rw);ctx.fillText("Modelo "+m.modelo,rx,y+ip+nameSize*.95);
      ctx.fillStyle=C.muted;ctx.font="700 "+metaSize+"px "+SANS;
      spaced(ctx,(m.categoria?m.categoria.toUpperCase()+" · ":"")+m.colors.length+(m.colors.length===1?" COLOR":" COLORES")+(opt.price&&m.price?" · "+money(m.price):""),rx,y+ip+nameSize*.95+metaSize+12,2,"left");
      const cy=y+ip+nameSize*.95+metaSize+(big?34:22);
      await drawColors(ctx,m,rx,cy,rw,y+th-ip-cy,{maxCols:8,labelH:big?(est?46:40):0,gap:big?12:8,maxSize:big?170:110,radius:big?14:10,font:big?(est?20:18):12,minNamed:big?(est?92:84):9999,align:"left"});
    }
    ctx.textAlign="center";ctx.fillStyle=C.text;ctx.font="800 "+(est?36:26)+"px "+SANS;ctx.fillText(tx("Desde 6 pares por color"),W/2,H-(est?82:48));
    ctx.fillStyle=C.accent;ctx.font="700 "+(est?30:21)+"px "+SANS;ctx.fillText(tx("Pide por WhatsApp · calzadocarola.com"),W/2,H-(est?36:18));
    ctx.textAlign="left";
    return cv;
  }

  /* ---------- Video para estados ----------
   * Dibuja una animación en <canvas> (mismo diseño que las imágenes) y la graba
   * con MediaRecorder, con música instrumental generada en el momento (Web Audio).
   * Estilos: elegante (suave), dinamico (cortes al ritmo) y pasarela (carrusel).
   * Las escenas duran un número exacto de tiempos musicales para que los cambios
   * caigan con el ritmo. La grabación dura lo mismo que el video. */
  const VW=720,VH=1280,VS=VW/1080;
  const ease=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
  const clamp01=t=>t<0?0:t>1?1:t;
  const BPM={elegante:96,alegre:118,boutique:90,pop:122,chill:80,tropical:104,country:112,cumbia:96,reggaeton:94,romantica:72,disco:120,house:124,ninguna:104};
  const FADES={dinamico:.14,boutique:.6,minimal:.35,pastel:.3,revista:.3,noche:.6,polaroid:.25,vaquero:.35,neon:.2};
  function videoMime(withAudio){
    if(typeof MediaRecorder==="undefined"||!HTMLCanvasElement.prototype.captureStream)return "";
    const list=withAudio
      ?["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4;codecs=avc1,mp4a.40.2","video/mp4;codecs=avc1.42E01E,opus","video/mp4;codecs=avc1,opus","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]
      :["video/mp4;codecs=avc1.42E01E","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"];
    return list.find(t=>{try{return MediaRecorder.isTypeSupported(t)}catch(_){return false}})||"";
  }
  function videoTitle(tag,n){return tagTitle(tag,n)}

  async function buildScenes(list,opt){
    const style=opt.style||"elegante",beat=60/(BPM[opt.music]||104);
    const q=(d,min)=>Math.max(min||1,Math.round(d/beat))*beat; // duración en tiempos exactos
    const fade=FADES[style]??.45;
    // Fotos de colores. El color de la foto principal se presenta junto con el modelo
    // y no se repite: con 1 color solo sale el modelo; con 2, el modelo y el otro color.
    const prepared=[];
    for(const m of list){
      const cs=[];
      for(const c of m.colors.filter(c=>c.img)){const im=await loadImg(c.img);if(im)cs.push({...c,_img:im})}
      const hero=cs.find(c=>c.img===m.photo)||cs[0]||null;
      m._img=hero?hero._img:await loadImg(m.photo);
      prepared.push({m,cs,hero,rest:cs.filter(c=>c!==hero)});
    }
    const nColors=prepared.reduce((s,p)=>s+p.rest.length,0);
    let intro,modelDur,colorDur,outro;
    if(style==="dinamico"){
      intro=q(1.6,4);modelDur=q(2,4);outro=q(2.6,4);
      colorDur=(intro+outro+list.length*modelDur+nColors*3*beat<=30)?3*beat:2*beat;
    }else{
      const slow=(style==="boutique"||style==="noche")?1.25:1;
      intro=q(1.6*slow);modelDur=q((list.length>2?2.3:2.8)*slow);outro=q(2.6*slow);
      colorDur=q(Math.max(.8,Math.min(1.35*slow,(30-intro-outro-list.length*modelDur)/Math.max(1,nColors))),2);
    }
    const scenes=[{type:"intro",dur:intro}];
    let k=0;
    for(const {m,cs,hero,rest} of prepared){
      const n=Math.max(1,cs.length);
      scenes.push({type:"model",m,hero,n,k:k++,dur:rest.length?modelDur:modelDur+q(1)});
      if(!rest.length)continue;
      if(style==="pasarela")scenes.push({type:"runway",m,cs:rest,offset:1,total:n,slot:colorDur,dur:colorDur*rest.length});
      else rest.forEach((c,j)=>scenes.push({type:"color",m,c,i:j+1,n,k:k++,dur:colorDur}));
    }
    scenes.push({type:"outro",dur:outro,k:k++});
    let t=0;for(const s of scenes){s.start=t;t+=s.dur}
    return {scenes,total:t,logo:videoLogo(await logo()),list,opt,style,fade,beat};
  }

  let textOut=1; // el texto de la escena que se va se desvanece antes de que entre la siguiente
  function vText(ctx,text,x,y,font,color,lt,delay,align){
    const k=ease((lt-delay)/.5)*textOut;if(k<=0)return;
    ctx.save();ctx.globalAlpha*=k;ctx.fillStyle=color;ctx.font=font;ctx.textAlign=align||"center";ctx.fillText(text,x,y+(1-k)*30);ctx.restore();
  }
  // Texto que entra deslizándose desde la izquierda (estilo dinámico).
  function slideText(ctx,text,x,y,font,color,lt,delay,align){
    const k=ease((lt-delay)/.28)*textOut;if(k<=0)return;
    ctx.save();ctx.globalAlpha*=Math.min(1,k*1.4);ctx.fillStyle=color;ctx.font=font;ctx.textAlign=align||"left";ctx.fillText(text,x-(1-k)*260,y);ctx.restore();
  }
  function metaOf(m,opt){return (m.categoria?m.categoria.toUpperCase()+" · ":"")+m.colors.length+(m.colors.length===1?" COLOR":" COLORES")+(opt.price&&m.price?" · "+money(m.price)+" EL PAR":"")}
  function logoBadge(ctx,v,W,y,h){
    if(!v.logo)return;const w=v.logo.width*(h/v.logo.height);
    ctx.save();ctx.globalAlpha*=.95;rr(ctx,(W-w)/2-14,y,w+28,h+28,20);ctx.fillStyle=C.bg;ctx.fill();ctx.drawImage(v.logo,(W-w)/2,y+14,w,h);ctx.restore();
  }
  function zoomCover(ctx,img,x,y,w,h,z){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x+w/2,y+h/2);ctx.scale(z,z);ctx.translate(-(x+w/2),-(y+h/2));cover(ctx,img,x,y,w,h);ctx.restore()}
  function dotsRow(ctx,W,y,n,cur){
    const dots=Math.min(n,12),gap=30,sx=W/2-(dots-1)*gap/2;
    for(let d=0;d<dots;d++){ctx.beginPath();ctx.arc(sx+d*gap,y,d===cur%12?9:6,0,Math.PI*2);ctx.fillStyle=d===cur%12?C.accent:"#d9cdc2";ctx.fill()}
  }

  /* --- Estilo elegante (y base de pasarela) --- */
  function sceneElegant(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt;
    ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);
    if(s.type==="intro"){
      const k=ease(lt/.7);
      if(v.logo){const h=230*(0.9+0.1*k),w=v.logo.width*(h/v.logo.height);ctx.save();ctx.globalAlpha=k;ctx.drawImage(v.logo,(W-w)/2,620-h/2,w,h);ctx.restore()}
      const title=videoTitle(opt.tag,v.list.length);
      if(title)vText(ctx,title,W/2,900,"400 96px "+SERIF,C.text,lt,.25);
      ctx.save();ctx.globalAlpha=ease((lt-.45)/.5);ctx.fillStyle=C.muted;ctx.font="700 30px "+SANS;spaced(ctx,tx("CALZADO DE MAYOREO · LEÓN, GTO."),W/2,title?980:860,6,"center");ctx.restore();
    }else if(s.type==="model"){
      const m=s.m;
      zoomCover(ctx,m._img,0,0,W,H,1.02+.08*(lt/s.dur));
      const g=ctx.createLinearGradient(0,H*.5,0,H);g.addColorStop(0,"rgba(20,14,10,0)");g.addColorStop(1,"rgba(20,14,10,.82)");ctx.fillStyle=g;ctx.fillRect(0,H*.5,W,H*.5);
      logoBadge(ctx,v,W,60,86);
      const tag=TAGS[opt.tag]||"";
      if(tag){ctx.save();ctx.globalAlpha=ease((lt-.2)/.4);chip(ctx,tag,80,1420,32);ctx.restore()}
      ctx.save();fitFont(ctx,"Modelo "+m.modelo,"400",120,SERIF,920);const f=ctx.font;ctx.restore();
      vText(ctx,"Modelo "+m.modelo,80,1640,f,"#fff",lt,.15,"left");
      const k=ease((lt-.35)/.5)*textOut;if(k>0){ctx.save();ctx.globalAlpha=k;ctx.fillStyle="rgba(255,255,255,.88)";ctx.font="700 34px "+SANS;spaced(ctx,metaOf(m,opt),80,1710+(1-k)*30,4,"left");ctx.restore()}
      if(s.hero)vText(ctx,"Color "+s.hero.name,80,1810,"400 46px "+SERIF,"rgba(255,255,255,.95)",lt,.5,"left");
    }else if(s.type==="color"){
      ctx.fillStyle=C.muted;ctx.font="700 28px "+SANS;spaced(ctx,"MODELO "+s.m.modelo.toUpperCase()+" · COLOR "+(s.i+1)+" DE "+s.n,W/2,150,5,"center");
      const x=70,y=210,w=940,h=1330;
      ctx.save();ctx.shadowColor="rgba(60,40,30,.14)";ctx.shadowBlur=44;ctx.shadowOffsetY=14;rr(ctx,x,y,w,h,48);ctx.fillStyle="#fff";ctx.fill();ctx.restore();
      ctx.save();rr(ctx,x,y,w,h,48);ctx.clip();zoomCover(ctx,s.c._img,x,y,w,h,1+.05*(lt/s.dur));ctx.restore();
      ctx.save();fitFont(ctx,s.c.name,"400",104,SERIF,940);const f=ctx.font;ctx.restore();
      vText(ctx,s.c.name,W/2,1700,f,C.text,lt,.1);
      dotsRow(ctx,W,1790,s.n,s.i);
    }else if(s.type==="runway"){
      sceneRunway(ctx,s,lt,v);
    }else{
      if(v.logo){const h=170,w=v.logo.width*(h/v.logo.height);ctx.drawImage(v.logo,(W-w)/2,560,w,h)}
      const one=v.list.length===1?v.list[0]:null;
      vText(ctx,tx("Desde 6 pares por color"),W/2,880,"800 64px "+SANS,C.text,lt,.1);
      if(one&&opt.price&&one.price)vText(ctx,money(one.price)+" el par",W/2,970,"400 70px "+SERIF,C.text,lt,.25);
      vText(ctx,"Pide por WhatsApp",W/2,1090,"700 52px "+SANS,C.accent,lt,.4);
      vText(ctx,tx("calzadocarola.com"),W/2,1170,"400 60px "+SERIF,C.text,lt,.55);
      ctx.save();ctx.globalAlpha=ease((lt-.7)/.5);ctx.fillStyle=C.muted;ctx.font="700 28px "+SANS;spaced(ctx,tx("CALZADO DE MAYOREO · LEÓN, GTO."),W/2,1290,6,"center");ctx.restore();
    }
  }

  /* --- Estilo pasarela: los colores pasan de lado como carrusel --- */
  function sceneRunway(ctx,s,lt,v){
    const W=1080,cs=s.cs,n=cs.length;
    const p=Math.max(0,lt)/s.slot;let idx=Math.min(n-1,Math.floor(p));
    const frac=p-idx,move=idx<n-1?ease(clamp01((frac-.62)/.38)):0;
    const pos=idx+move;
    ctx.fillStyle=C.muted;ctx.font="700 28px "+SANS;spaced(ctx,"MODELO "+s.m.modelo.toUpperCase()+" · "+s.total+" COLORES",W/2,150,5,"center");
    const cw=760,ch=1180,cy=250,step=820;
    const order=cs.map((c,i)=>i).sort((a,b)=>Math.abs(b-pos)-Math.abs(a-pos));
    for(const i of order){
      const d=i-pos;if(Math.abs(d)>1.6)continue;
      const sc=1-.14*Math.min(1,Math.abs(d)),w=cw*sc,h=ch*sc;
      const x=W/2+d*step-w/2,y=cy+(ch-h)/2;
      ctx.save();ctx.globalAlpha=1-.45*Math.min(1,Math.abs(d));
      ctx.save();ctx.shadowColor="rgba(60,40,30,.16)";ctx.shadowBlur=44;ctx.shadowOffsetY=14;rr(ctx,x,y,w,h,44);ctx.fillStyle="#fff";ctx.fill();ctx.restore();
      ctx.save();rr(ctx,x,y,w,h,44);ctx.clip();cover(ctx,cs[i]._img,x,y,w,h);ctx.restore();
      ctx.restore();
    }
    const near=Math.round(pos),k=1-Math.min(1,Math.abs(pos-near)*2.2);
    ctx.save();ctx.globalAlpha=k*textOut;fitFont(ctx,cs[near].name,"400",104,SERIF,940);ctx.fillStyle=C.text;ctx.textAlign="center";ctx.fillText(cs[near].name,W/2,1610+(1-k)*20);ctx.restore();
    dotsRow(ctx,W,1720,s.total,near+s.offset);
  }

  /* --- Estilo dinámico: cortes al ritmo, zoom marcado y texto grande --- */
  function sceneDynamic(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,beat=v.beat;
    const punch=1+.16*(1-ease(lt/(beat*1.2))); // "golpe" de zoom al entrar
    if(s.type==="intro"){
      ctx.fillStyle=C.accent;ctx.fillRect(0,0,W,H);
      const k=ease(lt/.35),b=1+.25*Math.sin(Math.min(1,lt/.35)*Math.PI);
      if(v.logo){const h=260*b,w=v.logo.width*(h/v.logo.height);ctx.save();ctx.globalAlpha=k;rr(ctx,(W-w)/2-20,560-h/2-20,w+40,h+40,30);ctx.fillStyle=C.bg;ctx.fill();ctx.drawImage(v.logo,(W-w)/2,560-h/2,w,h);ctx.restore()}
      const title=(videoTitle(opt.tag,v.list.length)||"Calzado "+BRAND()).toUpperCase();
      const words=title.split(" ");
      ctx.save();ctx.font="900 120px "+SANS;let size=120;while(Math.max(...words.map(w=>ctx.measureText(w).width))>960&&size>60){size-=6;ctx.font="900 "+size+"px "+SANS}ctx.restore();
      words.forEach((w,i)=>slideText(ctx,w,W/2,900+i*(size*1.05),"900 "+size+"px "+SANS,"#fff",lt,.18+i*.1,"center"));
      ctx.save();ctx.globalAlpha=ease((lt-.6)/.3)*textOut;ctx.fillStyle="rgba(255,255,255,.85)";ctx.font="800 30px "+SANS;spaced(ctx,tx("MAYOREO · LEÓN, GTO."),W/2,900+words.length*size*1.05+40,6,"center");ctx.restore();
    }else if(s.type==="model"){
      const m=s.m;
      zoomCover(ctx,m._img,0,0,W,H,punch+.04*(lt/s.dur));
      const g=ctx.createLinearGradient(0,H*.45,0,H);g.addColorStop(0,"rgba(15,10,8,0)");g.addColorStop(1,"rgba(15,10,8,.9)");ctx.fillStyle=g;ctx.fillRect(0,H*.45,W,H*.55);
      logoBadge(ctx,v,W,60,80);
      const tag=TAGS[opt.tag]||"";
      if(tag){const k=ease((lt-.08)/.25)*textOut;if(k>0){ctx.save();ctx.globalAlpha=k;ctx.translate(-(1-k)*200,0);chip(ctx,tag,70,1350,36);ctx.restore()}}
      ctx.save();fitFont(ctx,String(m.modelo).toUpperCase(),"900",230,SANS,940);const f=ctx.font;ctx.restore();
      slideText(ctx,"MODELO",72,1540,"800 46px "+SANS,"rgba(255,255,255,.8)",lt,.05);
      slideText(ctx,String(m.modelo).toUpperCase(),64,1740,f,"#fff",lt,.12);
      const k=ease((lt-.3)/.25)*textOut;if(k>0){ctx.save();ctx.globalAlpha=k;ctx.fillStyle=C.pink;ctx.font="800 34px "+SANS;spaced(ctx,metaOf(m,opt),72,1820,4,"left");ctx.restore()}
      if(s.hero){const name=s.hero.name.toUpperCase(),k2=ease((lt-.4)/.25)*textOut;if(k2>0){ctx.save();ctx.globalAlpha=k2;ctx.font="900 44px "+SANS;const tw=Math.min(900,ctx.measureText(name).width);const bx=-(1-k2)*(tw+120);rr(ctx,bx+60,1240,tw+64,80,18);ctx.fillStyle=C.accent;ctx.fill();ctx.fillStyle="#fff";ctx.textAlign="left";ctx.fillText(name,bx+92,1296);ctx.restore()}}
    }else if(s.type==="color"){
      zoomCover(ctx,s.c._img,0,0,W,H,punch);
      // barras de progreso tipo historias
      const segW=(W-120-(s.n-1)*10)/s.n;
      for(let d=0;d<s.n;d++){rr(ctx,60+d*(segW+10),70,segW,10,5);ctx.fillStyle=d<=s.i?"#fff":"rgba(255,255,255,.4)";ctx.fill()}
      ctx.save();ctx.font="800 26px "+SANS;ctx.fillStyle="#fff";ctx.shadowColor="rgba(0,0,0,.45)";ctx.shadowBlur=12;spaced(ctx,"MODELO "+s.m.modelo.toUpperCase(),60,140,5,"left");ctx.restore();
      ctx.save();fitFont(ctx,s.c.name.toUpperCase(),"900",96,SANS,900);const f=ctx.font;const tw=Math.min(960,ctx.measureText(s.c.name.toUpperCase()).width);ctx.restore();
      const k=ease((lt-.04)/.22)*textOut;
      if(k>0){ctx.save();ctx.globalAlpha=Math.min(1,k*1.3);const bx=-(1-k)*(tw+120);rr(ctx,bx+20,1560,tw+100,150,24);ctx.fillStyle=C.accent;ctx.fill();ctx.fillStyle="#fff";ctx.font=f;ctx.textAlign="left";ctx.fillText(s.c.name.toUpperCase(),bx+70,1668);ctx.restore()}
    }else{
      ctx.fillStyle=C.text;ctx.fillRect(0,0,W,H);
      if(v.logo){const b=1+.12*(1-ease(lt/.4)),h=170*b,w=v.logo.width*(h/v.logo.height);rr(ctx,(W-w)/2-18,470-h/2-18,w+36,h+36,26);ctx.fillStyle=C.bg;ctx.fill();ctx.drawImage(v.logo,(W-w)/2,470-h/2,w,h)}
      const one=v.list.length===1?v.list[0]:null;
      slideText(ctx,"DESDE 6 PARES",W/2,800,"900 96px "+SANS,"#fff",lt,.08,"center");
      slideText(ctx,"POR COLOR",W/2,900,"900 96px "+SANS,C.pink,lt,.16,"center");
      if(one&&opt.price&&one.price)slideText(ctx,money(one.price)+" EL PAR",W/2,1010,"800 60px "+SANS,"#fff",lt,.24,"center");
      const k=ease((lt-.32)/.3)*textOut;
      if(k>0){ctx.save();ctx.globalAlpha=k;ctx.font="900 50px "+SANS;const t="PIDE POR WHATSAPP",tw=ctx.measureText(t).width;rr(ctx,(W-tw)/2-50,1110,tw+100,110,55);ctx.fillStyle=C.accent;ctx.fill();ctx.fillStyle="#fff";ctx.textAlign="center";ctx.fillText(t,W/2,1182);ctx.restore()}
      slideText(ctx,tx("calzadocarola.com"),W/2,1330,"700 52px "+SANS,"rgba(255,255,255,.9)",lt,.42,"center");
    }
  }
  /* --- Estilo Boutique: marfil, arco con marco fino, serif espaciada --- */
  const GOLD="#b89b72";
  function arch(ctx,x,y,w,h){const r=w/2;ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x,y+r);ctx.arc(x+r,y+r,r,Math.PI,0);ctx.lineTo(x+w,y+h);ctx.closePath()}
  function archPhoto(ctx,img,x,y,w,h,z){
    ctx.save();arch(ctx,x-14,y-14,w+28,h+28);ctx.strokeStyle=GOLD;ctx.lineWidth=2;ctx.stroke();ctx.restore();
    ctx.save();arch(ctx,x,y,w,h);ctx.clip();ctx.fillStyle="#efe7dc";ctx.fillRect(x,y,w,h);ctx.translate(x+w/2,y+h/2);ctx.scale(z,z);ctx.translate(-(x+w/2),-(y+h/2));cover(ctx,img,x,y,w,h);ctx.restore();
  }
  function sceneBoutique(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,bg="#fbf8f3";
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    const line=(y,k)=>{if(k<=0)return;ctx.save();ctx.strokeStyle=GOLD;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W/2-200*k,y);ctx.lineTo(W/2+200*k,y);ctx.stroke();ctx.restore()};
    const caps=(t,y,size,col,delay)=>{const k=ease((lt-delay)/.6)*textOut;if(k<=0)return;ctx.save();ctx.globalAlpha=k;ctx.fillStyle=col||C.text;ctx.font="400 "+size+"px "+SERIF;spaced(ctx,t.toUpperCase(),W/2,y,size*.32,"center");ctx.restore()};
    const ital=(t,y,size,delay)=>{ctx.save();fitFont(ctx,t,"italic 400",size,SERIF,940);const f=ctx.font;ctx.restore();vText(ctx,t,W/2,y,f,C.text,lt,delay)};
    if(s.type==="intro"){
      caps("Calzado "+BRAND(),820,52,C.text,.1);
      line(890,ease((lt-.2)/.8));
      ital(videoTitle(opt.tag,v.list.length)||"Nueva colección",1000,84,.45);
      caps(tx("Mayoreo · León, Gto."),1080,24,C.muted,.7);
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,name=s.type==="model"?(s.hero?s.hero.name:""):s.c.name;
      caps(BRAND(),120,36,C.text,0);
      const k=ease(lt/.8);
      ctx.save();ctx.globalAlpha=k;archPhoto(ctx,img,170,220+(1-k)*30,740,1120,1.03+.04*(lt/s.dur));ctx.restore();
      if(s.type==="model"){
        ctx.save();fitFont(ctx,"Modelo "+s.m.modelo,"400",88,SERIF,900);const f=ctx.font;ctx.restore();
        vText(ctx,"Modelo "+s.m.modelo,W/2,1500,f,C.text,lt,.2);
        caps((s.m.categoria?s.m.categoria+" · ":"")+(s.n>1?s.n+" colores":"1 color"),1565,30,C.muted,.35);
        if(name)ital(name,1650,58,.5);
      }else{
        ital(name,1510,84,.15);
        caps("Modelo "+s.m.modelo+" · "+(s.i+1)+" / "+s.n,1590,30,C.muted,.3);
      }
      line(1740,ease((lt-.3)/.7));
      if(s.type==="model"&&TAGS[opt.tag])caps(TAGS[opt.tag],1810,32,GOLD,.6);
    }else{
      if(v.logo){const h=150,w=v.logo.width*(h/v.logo.height),k=ease(lt/.6);ctx.save();ctx.globalAlpha=k;ctx.drawImage(v.logo,(W-w)/2,560,w,h);ctx.restore()}
      line(790,ease((lt-.15)/.7));
      ital(tx("Pedidos desde 6 pares por color"),900,64,.25);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)caps(money(one.price)+" el par",980,34,C.text,.4);
      caps(tx("WhatsApp · calzadocarola.com"),1080,28,C.accent,.55);
      caps(tx("Mayoreo · León, Gto."),1150,22,C.muted,.7);
    }
  }

  /* --- Estilo Minimal: blanco, mucho aire, texto pequeño --- */
  function sceneMinimal(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,ink="#1c1a19",soft="#9a928c";
    ctx.fillStyle="#ffffff";ctx.fillRect(0,0,W,H);
    const t=(txt,x,y,font,col,delay,align)=>{const k=ease((lt-delay)/.45)*textOut;if(k<=0)return;ctx.save();ctx.globalAlpha=k;ctx.fillStyle=col;ctx.font=font;ctx.textAlign=align||"left";ctx.fillText(txt,x,y+(1-k)*14);ctx.restore()};
    const top=(right)=>{ctx.save();ctx.fillStyle=ink;ctx.font="700 26px "+SANS;spaced(ctx,BRAND().toUpperCase(),90,130,8,"left");ctx.fillStyle=soft;ctx.font="500 26px "+SANS;ctx.textAlign="right";if(right)ctx.fillText(right,W-90,130);ctx.restore()};
    if(s.type==="intro"){
      if(v.logo){const h=120,w=v.logo.width*(h/v.logo.height),k=ease(lt/.5);ctx.save();ctx.globalAlpha=k;ctx.drawImage(v.logo,(W-w)/2,800,w,h);ctx.restore()}
      t((videoTitle(opt.tag,v.list.length)||"Colección").toLowerCase(),W/2,1010,"300 56px "+SANS,ink,.2,"center");
      t(tx("mayoreo · león, gto."),W/2,1070,"400 26px "+SANS,soft,.4,"center");
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,idx=s.type==="model"?0:s.i;
      top(String(s.m.modelo).toUpperCase()+"  —  "+String(idx+1).padStart(2,"0")+"/"+String(s.n).padStart(2,"0"));
      const k=ease(lt/.55),x=90,y=260+(1-k)*40,w=900,h=1200;
      ctx.save();ctx.globalAlpha=k;ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle="#f4f2f0";ctx.fillRect(x,y,w,h);zoomCover(ctx,img,x,y,w,h,1.02+.03*(lt/s.dur));ctx.restore();
      const name=s.type==="model"?(s.hero?s.hero.name:""):s.c.name;
      if(s.type==="model"){
        t("Modelo "+s.m.modelo,90,1580,"500 64px "+SANS,ink,.15);
        t([s.m.categoria,s.n>1?s.n+" colores":"",name].filter(Boolean).join("  ·  ").toLowerCase(),90,1640,"400 32px "+SANS,soft,.3);
        if(TAGS[opt.tag])t(TAGS[opt.tag].toLowerCase(),W-90,1580,"600 30px "+SANS,C.accent,.4,"right");
      }else{
        t(name.toLowerCase(),90,1580,"500 64px "+SANS,ink,.1);
        t("modelo "+String(s.m.modelo).toLowerCase(),90,1640,"400 32px "+SANS,soft,.25);
      }
      // barra de avance fina
      ctx.fillStyle="#ece9e6";ctx.fillRect(90,1720,900,3);ctx.fillStyle=ink;ctx.fillRect(90,1720,900*((idx+Math.min(1,lt/s.dur))/s.n),3);
    }else{
      top("");
      const one=v.list.length===1?v.list[0]:null;
      t(tx("desde 6 pares por color"),W/2,880,"300 60px "+SANS,ink,.1,"center");
      if(one&&opt.price&&one.price)t(money(one.price)+" el par",W/2,960,"500 40px "+SANS,ink,.25,"center");
      t("pide por whatsapp",W/2,1080,"600 36px "+SANS,C.accent,.4,"center");
      t(tx("calzadocarola.com"),W/2,1140,"400 32px "+SANS,soft,.5,"center");
    }
  }

  /* --- Estilo Pastel: fondos de color suave, foto redonda que rebota, alegre --- */
  const PASTEL=["#fde2e4","#e2f0cb","#fff1c1","#dcd3ff","#cdeffd","#ffdfc8"];
  const bounce=t=>{if(t<=0)return 0;if(t>=1)return 1;const c=1.70158*1.4;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)};
  function scenePastel(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,ink="#3a2e39";
    const bg=PASTEL[(s.k||0)%PASTEL.length];
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    // burbujas que flotan
    for(let i=0;i<7;i++){const r=40+((i*53)%90),x=(i*197+40)%W,y=(H+200-((lt*60+i*260)%(H+400)));ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,.35)";ctx.fill()}
    const pill=(txt,y,size,fill,col,delay)=>{const k=bounce((lt-delay)/.5)*textOut;if(k<=0)return;ctx.save();ctx.font="800 "+size+"px "+SANS;const tw=Math.min(900,ctx.measureText(txt).width);ctx.translate(W/2,y);ctx.scale(k,k);rr(ctx,-tw/2-44,-size*1.05,tw+88,size*1.75,size*.9);ctx.fillStyle=fill;ctx.fill();ctx.fillStyle=col;ctx.textAlign="center";ctx.fillText(txt,0,size*.32);ctx.restore()};
    const pop=(txt,y,font,col,delay)=>{const k=bounce((lt-delay)/.5)*textOut;if(k<=0)return;ctx.save();ctx.translate(W/2,y);ctx.scale(k,k);ctx.font=font;ctx.fillStyle=col;ctx.textAlign="center";ctx.fillText(txt,0,0);ctx.restore()};
    if(s.type==="intro"){
      if(v.logo){const k=bounce(lt/.55),h=220*k,w=v.logo.width*(h/v.logo.height);if(h>0){ctx.save();ctx.beginPath();ctx.ellipse(W/2,640,Math.max(h/2+40,w/2+28),h/2+40,0,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.drawImage(v.logo,W/2-w/2,640-h/2,w,h);ctx.restore()}}
      const title=videoTitle(opt.tag,v.list.length);
      pop(title?"¡"+title+"!":"¡Hola!",960,"800 92px "+SANS,ink,.25);
      pill(tx("Mayoreo · León, Gto."),1110,34,"#fff",ink,.45);
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img;
      const k=bounce(lt/.6),R=430*Math.max(0,k);
      if(R>0){ctx.save();ctx.beginPath();ctx.arc(W/2,820,R+18,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.beginPath();ctx.arc(W/2,820,R,0,Math.PI*2);ctx.clip();zoomCover(ctx,img,W/2-R,820-R,R*2,R*2,1.02+.05*(lt/s.dur));ctx.restore()}
      if(s.type==="model"){
        if(TAGS[opt.tag])pill(TAGS[opt.tag],260,30,C.accent,"#fff",.3);
        ctx.save();fitFont(ctx,"Modelo "+s.m.modelo,"800",96,SANS,940);const f=ctx.font;ctx.restore();
        pop("Modelo "+s.m.modelo,1420,f,ink,.15);
        pop([s.m.categoria,s.n>1?s.n+" colores":""].filter(Boolean).join(" · "),1490,"600 38px "+SANS,"rgba(58,46,57,.7)",.25);
        if(s.hero)pill(s.hero.name,1640,46,"#fff",ink,.35);
      }else{
        pill(s.c.name,1440,58,"#fff",ink,.12);
        pop("Modelo "+s.m.modelo+" · "+(s.i+1)+" de "+s.n,1580,"600 34px "+SANS,"rgba(58,46,57,.7)",.25);
      }
    }else{
      if(v.logo){const k=bounce(lt/.5),h=150*k,w=v.logo.width*(h/v.logo.height);if(h>0){ctx.save();ctx.beginPath();ctx.ellipse(W/2,560,Math.max(h/2+34,w/2+24),h/2+34,0,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();ctx.drawImage(v.logo,W/2-w/2,560-h/2,w,h);ctx.restore()}}
      pop(tx("Desde 6 pares"),820,"800 84px "+SANS,ink,.1);
      pop(tx("por color"),910,"800 84px "+SANS,ink,.18);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)pop(money(one.price)+" el par",1000,"700 52px "+SANS,ink,.26);
      pill("Pide por WhatsApp",1140,44,C.accent,"#fff",.35);
      pop(tx("calzadocarola.com"),1270,"700 40px "+SANS,ink,.45);
    }
  }

  /* --- Estilo Revista: editorial, cabecera grande y foto a todo lo ancho --- */
  function sceneRevista(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,ink="#141414",soft="#7c756e";
    ctx.fillStyle="#f2efe9";ctx.fillRect(0,0,W,H);
    const caps=(t,x,y,size,col,delay,align)=>{const k=ease((lt-delay)/.5)*textOut;if(k<=0)return;ctx.save();ctx.globalAlpha=k;ctx.fillStyle=col||ink;ctx.font="700 "+size+"px "+SANS;spaced(ctx,t.toUpperCase(),x,y,size*.28,align||"left");ctx.restore()};
    const rule=(y)=>{ctx.fillStyle=ink;ctx.fillRect(70,y,W-140,3)};
    const year=new Date().getFullYear();
    if(s.type==="intro"){
      ctx.save();fitFont(ctx,BRAND().toUpperCase(),"400",250,SERIF,940);const f=ctx.font;ctx.restore();
      vText(ctx,BRAND().toUpperCase(),W/2,820,f,ink,lt,0);
      rule(870);
      const title=videoTitle(opt.tag,v.list.length)||"La colección";
      ctx.save();fitFont(ctx,title,"italic 400",92,SERIF,940);const f2=ctx.font;ctx.restore();
      vText(ctx,title,W/2,990,f2,ink,lt,.25);
      caps("Edición "+year+tx(" · Calzado de mayoreo"),W/2,1070,26,soft,.45,"center");
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,idx=s.type==="model"?0:s.i;
      ctx.fillStyle=ink;ctx.font="400 64px "+SERIF;spaced(ctx,BRAND().toUpperCase(),70,170,10,"left");
      ctx.font="700 26px "+SANS;ctx.fillStyle=soft;spaced(ctx,"N° "+String(idx+1).padStart(2,"0")+" / "+String(s.n).padStart(2,"0"),W-70,165,4,"right");
      rule(205);
      zoomCover(ctx,img,0,240,W,1260,1.02+.05*(lt/s.dur));
      rule(1530);
      if(s.type==="model"){
        ctx.save();fitFont(ctx,String(s.m.modelo),"400",230,SERIF,640);const f=ctx.font;ctx.restore();
        vText(ctx,String(s.m.modelo),70,1760,f,ink,lt,.1,"left");
        caps(metaOf(s.m,opt),70,1820,26,soft,.3);
        if(s.hero){ctx.save();fitFont(ctx,s.hero.name,"italic 400",64,SERIF,380);const f3=ctx.font;ctx.restore();vText(ctx,s.hero.name,W-70,1700,f3,ink,lt,.4,"right")}
        if(TAGS[opt.tag])caps(TAGS[opt.tag],W-70,1630,26,C.accent,.5,"right");
      }else{
        ctx.save();fitFont(ctx,s.c.name,"italic 400",150,SERIF,940);const f=ctx.font;ctx.restore();
        vText(ctx,s.c.name,70,1720,f,ink,lt,.1,"left");
        caps("Modelo "+s.m.modelo,70,1810,26,soft,.3);
      }
    }else{
      ctx.save();fitFont(ctx,BRAND().toUpperCase(),"400",200,SERIF,900);const f=ctx.font;ctx.restore();
      vText(ctx,BRAND().toUpperCase(),W/2,760,f,ink,lt,0);
      rule(810);
      ctx.save();fitFont(ctx,tx("Pedidos desde 6 pares por color"),"italic 400",70,SERIF,940);const f2=ctx.font;ctx.restore();
      vText(ctx,tx("Pedidos desde 6 pares por color"),W/2,930,f2,ink,lt,.2);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)caps(money(one.price)+" el par",W/2,1010,30,ink,.3,"center");
      caps(tx("WhatsApp · calzadocarola.com"),W/2,1100,30,C.accent,.45,"center");
      caps(tx("León, Gto. · Mayoreo"),W/2,1160,24,soft,.6,"center");
    }
  }

  /* --- Estilo Noche: fondo negro, dorado y destellos --- */
  function sceneNoche(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,gold="#c9a96e",cream="#f3ece2";
    ctx.fillStyle="#0f0e0d";ctx.fillRect(0,0,W,H);
    for(let i=0;i<16;i++){const x=(i*271+90)%W,y=(i*613+140)%H,a=.25+.75*Math.abs(Math.sin(lt*2+i));ctx.beginPath();ctx.arc(x,y,2+(i%3),0,Math.PI*2);ctx.fillStyle="rgba(201,169,110,"+(a*.6)+")";ctx.fill()}
    const caps=(t,y,size,col,delay)=>{const k=ease((lt-delay)/.6)*textOut;if(k<=0)return;ctx.save();ctx.globalAlpha=k;ctx.fillStyle=col||gold;ctx.font="400 "+size+"px "+SERIF;spaced(ctx,t.toUpperCase(),W/2,y,size*.3,"center");ctx.restore()};
    const ital=(t,y,size,delay,col)=>{ctx.save();fitFont(ctx,t,"italic 400",size,SERIF,940);const f=ctx.font;ctx.restore();vText(ctx,t,W/2,y,f,col||cream,lt,delay)};
    const line=(y,k)=>{if(k<=0)return;ctx.fillStyle=gold;ctx.fillRect(W/2-180*k,y,360*k,2)};
    if(s.type==="intro"){
      if(v.logo){const h=140,w=v.logo.width*(h/v.logo.height),k=ease(lt/.8);ctx.save();ctx.globalAlpha=k;ctx.drawImage(v.logo,(W-w)/2,600,w,h);ctx.restore()}
      caps("Calzado "+BRAND(),850,48,gold,.15);line(890,ease((lt-.3)/.7));
      ital(videoTitle(opt.tag,v.list.length)||"Colección exclusiva",1000,80,.45);
      caps(tx("Mayoreo · León, Gto."),1080,24,"#9c8f80",.65);
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,k=ease(lt/.8);
      ctx.save();ctx.globalAlpha=k;ctx.strokeStyle=gold;ctx.lineWidth=2;ctx.strokeRect(102,242,876,1216);
      zoomCover(ctx,img,120,260,840,1180,1.02+.04*(lt/s.dur));ctx.restore();
      if(s.type==="model"){
        ctx.save();fitFont(ctx,"Modelo "+s.m.modelo,"400",92,SERIF,940);const f=ctx.font;ctx.restore();
        vText(ctx,"Modelo "+s.m.modelo,W/2,1590,f,cream,lt,.2);
        caps(metaOf(s.m,opt),1650,26,gold,.35);
        if(s.hero)ital(s.hero.name,1740,60,.5);
        if(TAGS[opt.tag])caps(TAGS[opt.tag],170,30,gold,.3);
      }else{
        ital(s.c.name,1600,100,.15);
        caps("Modelo "+s.m.modelo+" · "+(s.i+1)+" / "+s.n,1680,26,gold,.3);
      }
    }else{
      if(v.logo){const h=130,w=v.logo.width*(h/v.logo.height);ctx.drawImage(v.logo,(W-w)/2,600,w,h)}
      line(800,ease(lt/.7));
      ital(tx("Pedidos desde 6 pares por color"),910,66,.2);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)caps(money(one.price)+" el par",990,34,cream,.3);
      caps(tx("WhatsApp · calzadocarola.com"),1090,30,gold,.45);
    }
  }

  /* --- Estilo Polaroid: fotos instantáneas que caen, letra a mano --- */
  const HAND='"Bradley Hand","Noteworthy","Segoe Print","Comic Sans MS",cursive';
  function polaroid(ctx,img,cx,cy,w,rot,k,caption){
    const h=w*1.2,pad=w*.05;
    ctx.save();ctx.translate(cx,cy-(1-k)*500);ctx.rotate(rot+(1-k)*.35);ctx.globalAlpha*=Math.min(1,k*1.5);
    ctx.save();ctx.shadowColor="rgba(60,40,20,.25)";ctx.shadowBlur=30;ctx.shadowOffsetY=12;ctx.fillStyle="#fffdf8";ctx.fillRect(-w/2,-h/2,w,h);ctx.restore();
    if(img){ctx.save();ctx.beginPath();ctx.rect(-w/2+pad,-h/2+pad,w-pad*2,w-pad*2);ctx.clip();cover(ctx,img,-w/2+pad,-h/2+pad,w-pad*2,w-pad*2);ctx.restore()}
    ctx.fillStyle="rgba(230,214,170,.75)";ctx.save();ctx.rotate(-.06);ctx.fillRect(-90,-h/2-26,180,52);ctx.restore();
    if(caption){ctx.fillStyle="#3b3029";ctx.textAlign="center";let fs=w*.085;ctx.font="700 "+fs+"px "+HAND;while(ctx.measureText(caption).width>w-pad*2&&fs>20){fs-=2;ctx.font="700 "+fs+"px "+HAND}ctx.fillText(caption,0,h/2-pad*1.6)}
    ctx.restore();
  }
  function scenePolaroid(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,ink="#3b3029";
    ctx.fillStyle="#efe6d8";ctx.fillRect(0,0,W,H);
    ctx.fillStyle="rgba(120,90,60,.07)";for(let y=30;y<H;y+=60)for(let x=(y/60%2)*30;x<W;x+=60){ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill()}
    const hand=(t,y,size,delay,col)=>{ctx.save();fitFont(ctx,t,"700",size,HAND,960);const f=ctx.font;ctx.restore();vText(ctx,t,W/2,y,f,col||ink,lt,delay)};
    if(s.type==="intro"){
      polaroid(ctx,v.list[0]&&v.list[0]._img,W/2+60,700,520,.06,ease(lt/.7),"");
      polaroid(ctx,null,W/2-80,720,520,-.08,0,"");
      hand(videoTitle(opt.tag,v.list.length)?"¡"+videoTitle(opt.tag,v.list.length)+"!":"¡Mira lo que llegó!",1240,88,.35);
      hand("Calzado "+BRAND()+" · León, Gto.",1320,44,.55,"#8a6f5a");
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,idx=s.type==="model"?0:s.i;
      const rot=(idx%2?.05:-.045);
      // foto anterior debajo, como pila
      ctx.save();ctx.translate(W/2+30,830);ctx.rotate(-rot*1.4);ctx.fillStyle="#fbf7ef";ctx.shadowColor="rgba(60,40,20,.18)";ctx.shadowBlur=20;ctx.fillRect(-400,-480,800,960);ctx.restore();
      const cap=s.type==="model"?("Modelo "+s.m.modelo+(s.hero?" · "+s.hero.name:"")):s.c.name;
      polaroid(ctx,img,W/2,830,800,rot,ease(lt/.55),cap);
      if(s.type==="model"){
        hand([s.m.categoria,s.n>1?s.n+" colores":"1 color"].filter(Boolean).join(" · "),1500,56,.35);
        if(TAGS[opt.tag]){const k=ease((lt-.45)/.4)*textOut;if(k>0){ctx.save();ctx.globalAlpha=k;ctx.translate(880,300);ctx.rotate(.18);ctx.beginPath();ctx.arc(0,0,120,0,Math.PI*2);ctx.fillStyle=C.accent;ctx.fill();ctx.fillStyle="#fff";ctx.textAlign="center";let fs=40;ctx.font="700 "+fs+"px "+HAND;const t=TAGS[opt.tag];while(ctx.measureText(t).width>200&&fs>18){fs-=2;ctx.font="700 "+fs+"px "+HAND}ctx.fillText(t,0,fs*.35);ctx.restore()}}
      }else{
        hand("Modelo "+s.m.modelo+" · "+(s.i+1)+" de "+s.n,1500,50,.3,"#8a6f5a");
      }
    }else{
      polaroid(ctx,null,W/2,560,360,-.05,1,"");
      if(v.logo){ctx.save();ctx.translate(W/2,560);ctx.rotate(-.05);const h=200,w=v.logo.width*(h/v.logo.height);ctx.drawImage(v.logo,-w/2,-h/2-20,w,h);ctx.restore()}
      hand(tx("Pedidos desde 6 pares por color"),900,70,.15);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)hand(money(one.price)+" el par",990,60,.25);
      hand("Escríbenos por WhatsApp",1100,60,.35,C.accent);
      hand(tx("calzadocarola.com"),1180,52,.45,"#8a6f5a");
    }
  }

  /* --- Estilo Vaquero: papel, doble marco, estrellas y listón --- */
  const SLAB='Rockwell,"American Typewriter","Roboto Slab","Courier New",serif';
  function sceneVaquero(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,brown="#5b3a22",rust="#a2532c";
    ctx.fillStyle="#f0e2c6";ctx.fillRect(0,0,W,H);
    ctx.strokeStyle=brown;ctx.lineWidth=6;ctx.strokeRect(36,36,W-72,H-72);ctx.lineWidth=2;ctx.strokeRect(56,56,W-112,H-112);
    ctx.fillStyle=brown;ctx.font="40px "+SANS;ctx.textAlign="center";[[78,98],[W-78,98],[78,H-62],[W-78,H-62]].forEach(([x,y])=>ctx.fillText("★",x,y));ctx.textAlign="left";
    const slab=(t,y,size,col,delay)=>{ctx.save();fitFont(ctx,t.toUpperCase(),"700",size,SLAB,920);const f=ctx.font;ctx.restore();vText(ctx,t.toUpperCase(),W/2,y,f,col||brown,lt,delay)};
    const ribbon=(t,y,delay)=>{const k=ease((lt-delay)/.4)*textOut;if(k<=0)return;ctx.save();ctx.globalAlpha=k;ctx.font="700 64px "+SLAB;let fs=64;while(ctx.measureText(t).width>760&&fs>30){fs-=2;ctx.font="700 "+fs+"px "+SLAB}const tw=ctx.measureText(t).width+120,x=W/2-tw/2*k,w=tw*k;
      ctx.fillStyle="#7d3a1c";ctx.beginPath();ctx.moveTo(x-60,y-10);ctx.lineTo(x+20,y-10);ctx.lineTo(x+20,y+100);ctx.lineTo(x-60,y+100);ctx.lineTo(x-30,y+45);ctx.closePath();ctx.fill();
      ctx.beginPath();ctx.moveTo(x+w+60,y-10);ctx.lineTo(x+w-20,y-10);ctx.lineTo(x+w-20,y+100);ctx.lineTo(x+w+60,y+100);ctx.lineTo(x+w+30,y+45);ctx.closePath();ctx.fill();
      ctx.fillStyle=rust;ctx.fillRect(x,y-30,w,110);ctx.fillStyle="#fff";ctx.textAlign="center";ctx.fillText(t,W/2,y+fs*.55);ctx.restore()};
    if(s.type==="intro"){
      slab("★ Calzado "+BRAND()+" ★",700,64,brown,.05);
      ctx.fillStyle=brown;ctx.fillRect(W/2-260*ease(lt/.6),750,520*ease(lt/.6),4);
      slab(videoTitle(opt.tag,v.list.length)||"Puro estilo",890,110,rust,.25);
      slab(tx("Mayoreo · León, Gto."),980,36,brown,.45);
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,k=ease(lt/.6);
      ctx.save();ctx.globalAlpha=k;ctx.fillStyle=brown;ctx.fillRect(112,162,856,1176);zoomCover(ctx,img,124,174,832,1152,1.02+.04*(lt/s.dur));ctx.strokeStyle="#f0e2c6";ctx.lineWidth=3;ctx.strokeRect(136,186,808,1128);ctx.restore();
      if(s.type==="model"){
        ribbon("MODELO "+String(s.m.modelo).toUpperCase(),1440,.15);
        slab(metaOf(s.m,opt),1620,34,brown,.3);
        if(s.hero)slab(s.hero.name,1710,64,rust,.4);
        if(TAGS[opt.tag])slab("★ "+TAGS[opt.tag]+" ★",125,38,rust,.3);
      }else{
        ribbon(s.c.name.toUpperCase(),1440,.1);
        slab("Modelo "+s.m.modelo+" · "+(s.i+1)+" de "+s.n,1620,36,brown,.3);
      }
    }else{
      if(v.logo){const h=150,w=v.logo.width*(h/v.logo.height);ctx.drawImage(v.logo,(W-w)/2,480,w,h)}
      slab("Pedidos desde",760,80,brown,.05);
      slab(tx("6 pares por color"),860,80,rust,.15);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)slab(money(one.price)+" el par",950,50,brown,.25);
      ribbon("PIDE POR WHATSAPP",1060,.35);
      slab(tx("calzadocarola.com"),1260,44,brown,.5);
    }
  }

  /* --- Estilo Neón: fondo oscuro con letreros brillantes --- */
  function sceneNeon(ctx,s,lt,v){
    const W=1080,H=1920,opt=v.opt,pink="#ff4fa3",cyan="#5ef0ff";
    ctx.fillStyle="#0b0a12";ctx.fillRect(0,0,W,H);
    const g=ctx.createRadialGradient(W/2,H*.45,50,W/2,H*.45,900);g.addColorStop(0,"rgba(255,79,163,.16)");g.addColorStop(1,"rgba(0,0,0,0)");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    const flick=t=>t<.6?([.1,1,.3,1,.6,1][Math.floor(t*10)%6]):1;
    const glow=(t,y,font,col,delay,fl)=>{const k=ease((lt-delay)/.4)*textOut*(fl?flick(lt-delay):1);if(k<=0)return;ctx.save();ctx.globalAlpha=k;ctx.font=font;ctx.textAlign="center";ctx.shadowColor=col;ctx.shadowBlur=36;ctx.fillStyle=col;ctx.fillText(t,W/2,y);ctx.shadowBlur=12;ctx.fillStyle="#fff";ctx.globalAlpha=k*.55;ctx.fillText(t,W/2,y);ctx.restore()};
    const fit=(t,weight,size,max)=>{ctx.save();fitFont(ctx,t,weight,size,SANS,max);const f=ctx.font;ctx.restore();return f};
    if(s.type==="intro"){
      glow(BRAND().toUpperCase(),820,"900 190px "+SANS,pink,.05,true);
      glow((videoTitle(opt.tag,v.list.length)||tx("Calzado de mayoreo")).toUpperCase(),960,fit((videoTitle(opt.tag,v.list.length)||tx("Calzado de mayoreo")).toUpperCase(),"800",70,940),cyan,.5,true);
      glow("LEÓN, GTO.",1050,"700 34px "+SANS,"#c9b8ff",.8);
    }else if(s.type==="model"||s.type==="color"){
      const img=s.type==="model"?s.m._img:s.c._img,k=ease(lt/.5);
      ctx.save();ctx.globalAlpha=k;rr(ctx,110,200,860,1200,40);ctx.shadowColor=pink;ctx.shadowBlur=40;ctx.strokeStyle=pink;ctx.lineWidth=6;ctx.stroke();ctx.restore();
      ctx.save();ctx.globalAlpha=k;rr(ctx,120,210,840,1180,34);ctx.clip();zoomCover(ctx,img,120,210,840,1180,1.02+.05*(lt/s.dur));ctx.restore();
      if(s.type==="model"){
        if(TAGS[opt.tag])glow(TAGS[opt.tag],140,fit(TAGS[opt.tag],"800",44,900),cyan,.2,true);
        glow(String(s.m.modelo).toUpperCase(),1580,fit(String(s.m.modelo).toUpperCase(),"900",150,940),pink,.1,true);
        glow(metaOf(s.m,opt),1660,fit(metaOf(s.m,opt),"700",34,940),cyan,.3);
        if(s.hero)glow(s.hero.name,1760,fit(s.hero.name,"800",62,940),"#ffffff",.4);
      }else{
        glow(s.c.name.toUpperCase(),1580,fit(s.c.name.toUpperCase(),"900",110,940),pink,.05,true);
        glow("MODELO "+String(s.m.modelo).toUpperCase()+" · "+(s.i+1)+"/"+s.n,1670,"700 34px "+SANS,cyan,.25);
      }
    }else{
      glow("DESDE 6 PARES",780,"900 100px "+SANS,pink,.05,true);
      glow("POR COLOR",890,"900 100px "+SANS,pink,.15);
      const one=v.list.length===1?v.list[0]:null;
      if(one&&opt.price&&one.price)glow(money(one.price)+" EL PAR",990,"800 56px "+SANS,"#ffffff",.25);
      glow("PIDE POR WHATSAPP",1110,"800 60px "+SANS,cyan,.35,true);
      glow(tx("calzadocarola.com"),1200,"700 44px "+SANS,"#c9b8ff",.5);
    }
  }

  const STYLE_FN={dinamico:sceneDynamic,boutique:sceneBoutique,minimal:sceneMinimal,pastel:scenePastel,revista:sceneRevista,noche:sceneNoche,polaroid:scenePolaroid,vaquero:sceneVaquero,neon:sceneNeon};
  function drawScene(ctx,s,lt,v){(STYLE_FN[v.style]||sceneElegant)(ctx,s,lt,v)}

  function drawVideoFrame(ctx,v,t){
    const sc=v.scenes,F=v.fade;let i=sc.findIndex(s=>t<s.start+s.dur);if(i<0)i=sc.length-1;
    // Cada escena empieza a animarse desde que aparece en la transición (F antes de su inicio).
    const s=sc[i],lt=t-s.start,vis=lt+(i>0?F:0);
    ctx.save();ctx.scale(VS,VS);
    const nx=sc[i+1];
    textOut=nx&&lt>s.dur-F?1-ease((lt-(s.dur-F))/(F*.5)):1;
    drawScene(ctx,s,vis,v);
    textOut=1;
    if(nx&&lt>s.dur-F){const f=lt-(s.dur-F);ctx.save();ctx.globalAlpha=ease(f/F);drawScene(ctx,nx,f,v);ctx.restore()}
    // destello breve en cada corte del estilo dinámico
    if(v.style==="dinamico"&&i>0&&lt<.12){ctx.fillStyle="rgba(255,255,255,"+(.35*(1-lt/.12))+")";ctx.fillRect(0,0,1080,1920)}
    ctx.restore();
  }

  /* --- Música instrumental generada (sin derechos de autor) --- */
  const midi=m=>440*Math.pow(2,(m-69)/12);
  function scheduleMusic(ac,out,kind,start,total,beat){
    const vol=({boutique:1.25,chill:1.25,romantica:1.3,country:1.05,cumbia:1.05})[kind]||.9; // las músicas suaves van un poco más fuertes
    const master=ac.createGain();master.gain.setValueAtTime(0,start);master.gain.linearRampToValueAtTime(vol,start+.25);
    const endFade=start+total-1.6;master.gain.setValueAtTime(vol,Math.max(start+.3,endFade));master.gain.linearRampToValueAtTime(0,start+total);
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;
    master.connect(comp);comp.connect(out);
    const noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const nd=noise.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;
    const tone=(type,f,t,dur,gain,attack,cutoff,dest)=>{
      const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
      let node=o;if(cutoff){const lp=ac.createBiquadFilter();lp.type="lowpass";lp.frequency.value=cutoff;o.connect(lp);node=lp}
      node.connect(g);g.connect(dest||master);o.start(t);o.stop(t+dur+.05);
    };
    const kick=(t,gain)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.13);g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(g);g.connect(master);o.start(t);o.stop(t+.32)};
    const hit=(t,type,freq,dur,gain)=>{const src=ac.createBufferSource();src.buffer=noise;src.loop=true;const f=ac.createBiquadFilter();f.type=type;f.frequency.value=freq;const g=ac.createGain();g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);src.connect(f);f.connect(g);g.connect(master);src.start(t,Math.random()*.5);src.stop(t+dur+.02)};
    // instrumentos
    const epiano=(n,t,dur,gain)=>{tone("sine",midi(n),t,dur,gain,.01);tone("sine",midi(n)*2,t,dur*.35,gain*.25,.005);tone("triangle",midi(n),t,dur*.6,gain*.2,.01,1800)};
    const bell=(n,t,gain)=>{tone("sine",midi(n),t,1.2,gain,.005);tone("sine",midi(n)*3.01,t,.4,gain*.3,.003)};
    const marimba=(n,t,gain)=>{tone("sine",midi(n),t,.45,gain,.004);tone("sine",midi(n)*4,t,.08,gain*.35,.002)};
    const pluck=(n,t,gain,cut)=>tone("triangle",midi(n),t,.28,gain,.004,cut||3000);
    const bass=(n,t,dur,gain)=>tone("sine",midi(n),t,dur,gain,.02);
    const bars=Math.ceil(total/(beat*4))+1;
    for(let b=0;b<bars;b++){
      const t=start+b*beat*4,B=beat,first=b===0;
      if(kind==="elegante"){
        // Fmaj7 · Em7 · Dm7 · Cmaj7, pad suave, arpegio tranquilo y bajo
        const ch=[[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]][b%4];
        ch.forEach(n=>tone("triangle",midi(n),t,B*4+.6,.025,.5,1400));
        bass(ch[0]-12,t,B*3.6,.16);bass(ch[0]-12,t+B*2,B*1.8,.1);
        [ch[0]+12,ch[1]+12,ch[2]+12,ch[3]+12,ch[2]+12,ch[1]+12,ch[2]+12,ch[3]+12].forEach((n,i)=>tone("sine",midi(n),t+i*B/2,.55,.06,.01));
        if(!first){kick(t,.35);kick(t+B*2,.25)}
        hit(t+B,"highpass",8000,.05,.03);hit(t+B*3,"highpass",8000,.05,.03);
      }else if(kind==="alegre"){
        // C · G · Am · F: bombo a cada tiempo, palmas, hi-hat, bajo y arpegio
        const ch=[[48,52,55],[43,47,50],[45,48,52],[41,45,48]][b%4];
        for(let k=0;k<4;k++){const tb=t+k*B;kick(tb,.55);if(k%2)hit(tb,"bandpass",1500,.16,.28);hit(tb+B/2,"highpass",7000,.05,.09);
          tone("sawtooth",midi(ch[0]-12),tb,B*.45,.13,.01,520);tone("sawtooth",midi(ch[0]-12),tb+B/2,B*.4,.1,.01,520)}
        const arp=[ch[0]+24,ch[1]+24,ch[2]+24,ch[1]+24];
        for(let i=0;i<8;i++)tone("square",midi(arp[i%4]),t+i*B/2,.2,.035,.005,2600);
        ch.forEach(n=>tone("triangle",midi(n+12),t,B*4,.03,.08,1800));
      }else if(kind==="boutique"){
        // lounge: piano eléctrico con swing, bajo y escobillas. Gmaj7 · F#m7 · Em7 · A7sus
        const ch=[[55,59,62,66],[54,57,61,64],[52,55,59,62],[57,62,64,67]][b%4],sw=B*.66;
        ch.forEach(n=>epiano(n,t,B*1.6,.045));ch.forEach(n=>epiano(n,t+B+sw,B*1.2,.03));
        bass(ch[0]-24,t,B*1.8,.18);bass(ch[0]-17,t+B*2,B*1.4,.13);bass(ch[0]-24,t+B*3+sw,B*.6,.1);
        for(let k=0;k<4;k++){hit(t+k*B,"highpass",6500,.09,.035);hit(t+k*B+sw,"highpass",6500,.05,.02)}
        if(!first){hit(t+B,"bandpass",900,.06,.08);hit(t+B*3,"bandpass",900,.06,.08);kick(t,.22)}
        if(b%2===1)[ch[3]+12,ch[2]+12,ch[1]+12].forEach((n,i)=>bell(n,t+B*2+i*B/2,.03));
      }else if(kind==="pop"){
        // pop brillante: C · G · Am · F, palmas, plucks y campanitas
        const ch=[[60,64,67],[55,59,62],[57,60,64],[53,57,60]][b%4];
        for(let k=0;k<4;k++){const tb=t+k*B;kick(tb,.45);if(k%2){hit(tb,"bandpass",1800,.14,.25);hit(tb+.012,"bandpass",2200,.1,.15)}hit(tb+B/2,"highpass",8000,.04,.07);
          bass(ch[0]-24,tb,B*.4,.2);bass(ch[0]-12,tb+B/2,B*.3,.1);
          ch.forEach(n=>pluck(n+12,tb+B/2,.022,2400))}
        const mel=[[0,2],[1,1],[2,0],[3,1]][b%4];
        [ch[mel[1]]+24,ch[(mel[1]+1)%3]+24,ch[(mel[1]+2)%3]+24,ch[mel[1]]+24].forEach((n,i)=>bell(n,t+i*B+(i%2?B/2:0),.04));
      }else if(kind==="chill"){
        // lofi tranquilo: Cmaj7 · Am7 · Dm7 · G7, piano suave, bombo y caja ligeros, crujido de vinilo
        const ch=[[60,64,67,71],[57,60,64,67],[62,65,69,72],[55,59,62,65]][b%4];
        ch.forEach((n,i)=>tone("triangle",midi(n),t+i*.03,B*3.5,.03,.02,1100));
        [ch[3]+12,ch[2]+12,ch[1]+12].forEach((n,i)=>tone("sine",midi(n),t+B*2+i*B*.66,B,.035,.01));
        bass(ch[0]-24,t,B*2,.17);bass(ch[0]-24,t+B*2.5,B*1.2,.12);
        if(!first){kick(t,.38);kick(t+B*2.5,.3);hit(t+B,"bandpass",1200,.12,.12);hit(t+B*3,"bandpass",1200,.12,.12)}
        for(let k=0;k<8;k++)hit(t+k*B/2,"highpass",7500,.03,.025);
        for(let k=0;k<6;k++)hit(t+Math.random()*B*4,"highpass",3000,.008,.05);
      }else if(kind==="tropical"){
        // marimba alegre con shaker: F · C · Dm · Bb
        const ch=[[53,57,60],[48,52,55],[50,53,57],[46,50,53]][b%4];
        const pat=[0,1,2,1,0,2,1,2],hits=[0,.75,1.5,2,2.75,3.5,3.75,4.5].map(x=>x*B/1.25);
        hits.forEach((h,i)=>{if(h<B*4)marimba(ch[pat[i]]+12,t+h,.09)});
        for(let k=0;k<16;k++)hit(t+k*B/4,"bandpass",6000,.04,k%4===2?.07:.035);
        if(!first){kick(t,.42);kick(t+B*1.5,.3);kick(t+B*2,.42);hit(t+B*3,"bandpass",1400,.1,.15)}
        bass(ch[0]-12,t,B*.8,.16);bass(ch[0]-12,t+B*1.5,B*.5,.12);bass(ch[2]-12,t+B*2,B*.8,.14);
        if(b%2)[ch[2]+24,ch[1]+24,ch[0]+24].forEach((n,i)=>bell(n,t+B*2+i*B/2,.03));
      }else if(kind==="country"){
        // country: G · C · D · G, bajo "bum-chick", rasgueo, banjo y ritmo de tren
        const ch=[[55,59,62],[48,52,55],[50,54,57],[55,59,62]][b%4];
        const strum=(tt,g)=>ch.concat([ch[0]+12]).forEach((n,i)=>tone("sawtooth",midi(n),tt+i*.012,.22,g,.004,1700));
        for(let k=0;k<4;k++){const tb=t+k*B;
          if(k%2===0){kick(tb,.4);bass((k===0?ch[0]:ch[2])-24,tb,B*.8,.2)}else{strum(tb,.03);hit(tb,"bandpass",2200,.1,.16)}
          hit(tb+B/2,"bandpass",2600,.05,.06);hit(tb+B*.25,"bandpass",2600,.03,.03);hit(tb+B*.75,"bandpass",2600,.03,.03)}
        const roll=[ch[0]+12,ch[1]+12,ch[2]+12,ch[0]+24,ch[2]+12,ch[1]+12,ch[0]+24,ch[2]+12];
        if(!first)roll.forEach((n,i)=>pluck(n,t+B*2+i*B/4,.035,4200));
      }else if(kind==="cumbia"){
        // cumbia: Am · G · F · E, güiro, bajo alternado, congas y acordeón
        const ch=[[57,60,64],[55,59,62],[53,57,60],[52,56,59]][b%4];
        for(let k=0;k<4;k++){const tb=t+k*B;
          hit(tb,"bandpass",3800,.13,.09);hit(tb+B*.5,"bandpass",3800,.05,.06);hit(tb+B*.75,"bandpass",3800,.05,.06);
          bass((k%2?ch[2]:ch[0])-24,tb,B*.7,.2);
          tone("sine",k%2?330:220,tb+B/2,.12,.12,.003);
          if(k%2)kick(tb,.25)}
        if(!first){const mel=[ch[2]+12,ch[1]+12,ch[0]+12,ch[1]+12,ch[2]+12,ch[2]+12,ch[1]+12,ch[0]+12];
          mel.forEach((n,i)=>{if(i!==3){tone("square",midi(n),t+i*B/2,B*.42,.03,.01,2200);tone("square",midi(n)*1.004,t+i*B/2,B*.42,.02,.01,2200)}})}
      }else if(kind==="reggaeton"){
        // reggaetón: ritmo dembow, bajo 808 y acordes menores Am · F · C · G
        const ch=[[57,60,64],[53,57,60],[60,64,67],[55,59,62]][b%4];
        for(let k=0;k<4;k+=1){const tb=t+k*B;kick(tb,.55);hit(tb+B*.75,"bandpass",1700,.12,.22);if(k%2===0)hit(tb+B*1.5,"bandpass",1700,.12,.22);hit(tb+B/2,"highpass",8000,.03,.05)}
        bass(ch[0]-24,t,B*1.9,.24);bass(ch[0]-24,t+B*2,B*1.9,.22);
        ch.forEach(n=>{tone("triangle",midi(n+12),t+B*.5,.25,.03,.005,2600);tone("triangle",midi(n+12),t+B*2.5,.25,.03,.005,2600)});
      }else if(kind==="romantica"){
        // romántica: piano arpegiado y cuerdas suaves, C · G · Am · F
        const ch=[[48,55,60,64],[47,55,59,62],[45,52,57,60],[41,53,57,60]][b%4];
        ch.concat([ch[2]+12]).forEach((n,i)=>{epiano(n+12,t+i*B*.75,B*2.4,.05)});
        ch.slice(1).forEach(n=>tone("sawtooth",midi(n+12),t,B*4+.5,.012,.9,900));
        bass(ch[0]-12,t,B*3.8,.14);
        if(b%2)[ch[3]+24,ch[2]+24].forEach((n,i)=>bell(n,t+B*2+i*B,.025));
      }else if(kind==="disco"){
        // disco: bombo a cada tiempo, hi-hat abierto, bajo de octavas, Dm7 · G7 · Cmaj7 · A7
        const ch=[[50,53,57,60],[55,59,62,65],[48,52,55,59],[57,61,64,67]][b%4];
        for(let k=0;k<4;k++){const tb=t+k*B;kick(tb,.5);if(k%2)hit(tb,"bandpass",1600,.14,.24);hit(tb+B/2,"highpass",6500,.14,.09);
          tone("sawtooth",midi(ch[0]-24),tb,B*.4,.12,.005,900);tone("sawtooth",midi(ch[0]-12),tb+B/2,B*.35,.1,.005,900)}
        ch.forEach(n=>{tone("sawtooth",midi(n+12),t+B*1.5,.18,.02,.005,2800);tone("sawtooth",midi(n+12),t+B*3.5,.18,.02,.005,2800)});
        if(!first)ch.forEach(n=>tone("triangle",midi(n+12),t,B*4,.015,.6,2200));
      }else if(kind==="house"){
        // house: bombo constante, hi-hat a contratiempo, acordes con "bombeo" y piano, Am7 · Fmaj7 · C · G
        const ch=[[57,60,64,67],[53,57,60,64],[48,55,60,64],[55,59,62,67]][b%4];
        const pad=ac.createGain();pad.connect(master);
        for(let k=0;k<4;k++){const tb=t+k*B;kick(tb,.6);hit(tb+B/2,"highpass",7500,.06,.1);if(k%2)hit(tb,"bandpass",1500,.12,.18);
          pad.gain.setValueAtTime(.2,tb);pad.gain.linearRampToValueAtTime(1,tb+B*.6)}
        ch.forEach(n=>tone("sawtooth",midi(n),t,B*4,.02,.1,1500,pad));
        [B*.5,B*1.5,B*2.75,B*3.5].forEach(o=>ch.forEach(n=>epiano(n+12,t+o,.3,.02)));
        bass(ch[0]-24,t+B*.5,B*.4,.16);bass(ch[0]-24,t+B*2.5,B*.4,.16);
      }
    }
    return master;
  }

  async function makeVideo(list,opt,onProgress,ac){
    const wantAudio=!!ac&&opt.music!=="ninguna";
    const v=await buildScenes(list,opt);
    const cv=document.createElement("canvas");cv.width=VW;cv.height=VH;const ctx=cv.getContext("2d");
    drawVideoFrame(ctx,v,0);
    const stream=cv.captureStream(30);
    let dest=null;
    if(wantAudio){try{if(ac.state!=="running")await ac.resume();dest=ac.createMediaStreamDestination();stream.addTrack(dest.stream.getAudioTracks()[0])}catch(e){console.warn("Sin audio",e);dest=null}}
    let mime=videoMime(!!dest),rec;
    if(!mime)throw new Error("sin-video");
    try{rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000,audioBitsPerSecond:128000})}
    catch(e){
      // si el teléfono no puede grabar con audio, graba solo el video
      stream.getAudioTracks().forEach(t=>{stream.removeTrack(t);t.stop()});dest=null;
      mime=videoMime(false);if(!mime)throw new Error("sin-video");
      rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000});
    }
    const chunks=[];rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    const done=new Promise(ok=>{rec.onstop=ok});
    rec.start(250);
    let t0;
    if(dest){
      const aStart=ac.currentTime+.12;
      scheduleMusic(ac,dest,opt.music,aStart,v.total,v.beat);
      // arrancar la animación justo cuando empieza la música
      const wait=()=>new Promise(ok=>{const w=()=>{if(ac.currentTime>=aStart)ok();else requestAnimationFrame(w)};w()});
      await Promise.race([wait(),new Promise(ok=>setTimeout(ok,600))]);
    }
    t0=performance.now();
    await new Promise(ok=>{
      const tick=()=>{
        const t=(performance.now()-t0)/1000;
        drawVideoFrame(ctx,v,Math.min(t,v.total));
        if(onProgress)onProgress(t,v.total);
        if(t<v.total+.15)requestAnimationFrame(tick);else ok();
      };
      requestAnimationFrame(tick);
    });
    rec.stop();await done;stream.getTracks().forEach(tr=>tr.stop());
    const type=mime.split(";")[0];
    return {blob:new Blob(chunks,{type}),ext:type==="video/mp4"?"mp4":"webm",total:v.total,audio:!!dest};
  }

  /* ---------- Vista previa (sin grabar) ----------
   * "Escuchar" toca 10 s de la música elegida; "Vista previa" reproduce el video
   * en vivo dentro de la hoja, con su música, sin grabarlo. */
  let pv=null;
  function stopPreview(){
    if(pv){pv.stop=true;clearTimeout(pv.timer);try{pv.ac&&pv.ac.close()}catch(_){}pv=null}
    const box=$("waPreviewBox");if(box)box.style.display="none";
    $("waListen").textContent="▶ Escuchar música";$("waPreview").textContent="▶ Vista previa";
  }
  function newAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;const ac=new AC();ac.resume();return ac}catch(_){return null}}
  function listenMusic(){
    const was=pv&&pv.kind==="music";stopPreview();if(was)return;
    const music=$("waMusic").value;if(music==="ninguna")return;
    const ac=newAudio();if(!ac)return;
    pv={kind:"music",ac,stop:false};
    scheduleMusic(ac,ac.destination,music,ac.currentTime+.08,10,60/(BPM[music]||104));
    $("waListen").textContent="■ Detener música";
    pv.timer=setTimeout(stopPreview,10300);
  }
  async function previewVideo(){
    const was=pv&&pv.kind==="video";stopPreview();if(was)return;
    const opt={format:"estado",tag:$("waTag").value,price:$("waPrice").checked,style:$("waStyle").value,music:$("waMusic").value};
    const ac=opt.music!=="ninguna"?newAudio():null;
    const me={kind:"video",ac,stop:false};pv=me;
    $("waPreview").textContent="■ Detener vista previa";
    const all=models();let list=all.filter(m=>selected.has(m.id)).slice(0,2);
    if(!list.length)list=all.slice(0,1);
    if(!list.length){stopPreview();return}
    const box=$("waPreviewBox"),cv=$("waPreviewCanvas"),ctx=cv.getContext("2d");
    box.style.display="";ctx.fillStyle=C.bg;ctx.fillRect(0,0,cv.width,cv.height);
    const v=await buildScenes(list,opt);
    if(me.stop)return;
    let start=performance.now()+120;
    if(ac){const a=ac.currentTime+.12;scheduleMusic(ac,ac.destination,opt.music,a,v.total,v.beat)}
    const tick=()=>{
      if(me.stop)return;
      const t=Math.max(0,(performance.now()-start)/1000);
      drawVideoFrame(ctx,v,Math.min(t,v.total));
      if(t<v.total+.3)requestAnimationFrame(tick);else stopPreview();
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Compartir ---------- */
  function caption(item){
    if(isAraly()){
      const pide=isMenudeo()?"Compra desde un par. ¡Pídelo por WhatsApp!":"Desde 6 pares por color. ¡Pídelo por WhatsApp!";
      if(item.video)return item.models.length===1?"Modelo "+item.models[0].modelo+" en Calzado Araly. "+pide:"Lo nuevo en Calzado Araly. "+pide;
      if(item.collage)return item.title+" en Calzado Araly. "+pide;
      const m=item.model;
      return "Modelo "+m.modelo+" · "+(m.colors.length===1?"1 color":m.colors.length+" colores")+" disponibles. "+pide;
    }
    if(isMenudeo()){
      const L=SITE+"/menudeo/";
      if(item.video)return item.models.length===1?"Modelo "+item.models[0].modelo+" en Calzado "+BRAND()+". Compra desde un par: "+L:"Lo nuevo en Calzado "+BRAND()+". Mira todos los modelos y colores: "+L;
      if(item.collage)return item.title+" en Calzado "+BRAND()+". Mira todos los modelos y colores: "+L;
      const m=item.model;
      return "Modelo "+m.modelo+" · "+(m.colors.length===1?"1 color":m.colors.length+" colores")+" disponibles. Compra desde un par: "+L;
    }
    if(item.video)return (item.models.length===1?"Modelo "+item.models[0].modelo+" en Calzado "+BRAND()+". Desde 6 pares por color: "+SITE+"/producto.html?modelo="+encodeURIComponent(item.models[0].modelo):"Lo nuevo en Calzado "+BRAND()+". Mira todos los modelos y colores: "+SITE+"/");
    if(item.collage)return item.title+" en Calzado "+BRAND()+". Mira todos los modelos y colores: "+SITE+"/";
    const m=item.model;
    return "Modelo "+m.modelo+" · "+(m.colors.length===1?"1 color":m.colors.length+" colores")+" disponibles. Desde 6 pares por color: "+SITE+"/producto.html?modelo="+encodeURIComponent(m.modelo);
  }
  const toBlob=cv=>new Promise(ok=>cv.toBlob(ok,"image/jpeg",.9));
  function download(item){const a=document.createElement("a");a.href=URL.createObjectURL(item.blob);a.download=item.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
  async function share(items){
    const files=items.map(i=>new File([i.blob],i.name,{type:i.blob.type||"image/jpeg"}));
    if(navigator.canShare&&navigator.canShare({files})){
      try{await navigator.share({files,text:items.length===1?caption(items[0]):isAraly()?"Calzado Araly · Pide por WhatsApp":"Calzado Carola · "+SITE+(isMenudeo()?"/menudeo/":"/")});return}
      catch(e){if(e&&e.name==="AbortError")return}
    }
    items.forEach((i,k)=>setTimeout(()=>download(i),k*350));
    if(navigator.clipboard&&items.length===1)navigator.clipboard.writeText(caption(items[0])).catch(()=>{});
  }

  let made=[];
  async function generate(){
    const opt={format:$("waFormat").value,tag:$("waTag").value,price:$("waPrice").checked,style:$("waStyle").value,music:$("waMusic").value};
    const mode=$("waMode").value;
    stopPreview();
    // El audio debe crearse dentro del toque del botón (requisito de iPhone).
    let ac=null;
    if(mode==="video"&&opt.music!=="ninguna"){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){ac=new AC();ac.resume()}}catch(_){ac=null}}
    const chosen=models().filter(m=>selected.has(m.id));
    if(!chosen.length)return;
    const btn=$("waGenerate");btn.disabled=true;btn.textContent="Generando…";
    const out=$("waOut");out.innerHTML="";made=[];
    try{
      if(mode==="video"){
        const list=chosen.slice(0,4);
        let res;
        try{res=await makeVideo(list,opt,(t,total)=>{btn.textContent="Grabando video… "+Math.min(Math.ceil(t),Math.ceil(total))+" de "+Math.ceil(total)+" s"},ac)}
        finally{if(ac)ac.close().catch(()=>{})}
        made.push({video:true,models:list,blob:res.blob,name:"carola-video"+(list.length===1?"-"+list[0].modelo.replace(/[^\w-]+/g,"_"):"")+"."+res.ext});
        out.innerHTML='<figure style="grid-column:1/-1;max-width:320px"><video src="'+URL.createObjectURL(res.blob)+'" controls playsinline loop style="width:100%;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.12);background:#000"></video><button type="button" class="wa-btn" data-share="0">Compartir</button><button type="button" class="wa-btn alt" data-dl="0">Descargar</button>'+(opt.music!=="ninguna"&&!res.audio?'<p class="wa-hint">Este teléfono no permitió grabar la música; el video salió sin sonido.</p>':'')+(res.ext!=="mp4"?'<p class="wa-hint">Este teléfono grabó el video en formato WebM; si WhatsApp no lo acepta, descárgalo o usa las imágenes.</p>':'')+(chosen.length>4?'<p class="wa-hint">El video incluye los primeros 4 modelos elegidos.</p>':'')+'</figure>';
        $("waShareAll").style.display="none";
        out.scrollIntoView({behavior:"smooth",block:"start"});
        return;
      }
      if(mode==="collage"){
        for(let i=0;i<chosen.length;i+=4){
          if(chosen.length>4)btn.textContent="Generando collage "+(i/4+1)+" de "+Math.ceil(chosen.length/4)+"…";
          const part=chosen.slice(i,i+4),cv=await drawCollage(part,opt);
          made.push({collage:true,title:(tagTitle(opt.tag,2)||"Disponible ahora"),blob:await toBlob(cv),name:"carola-collage-"+(i/4+1)+".jpg"});
        }
      }else{
        for(const [k,m] of chosen.entries()){if(chosen.length>1)btn.textContent="Generando "+(k+1)+" de "+chosen.length+"…";const cv=await drawModel(m,opt);made.push({model:m,blob:await toBlob(cv),name:"carola-modelo-"+m.modelo.replace(/[^\w-]+/g,"_")+".jpg"})}
      }
      out.innerHTML=made.map((it,k)=>'<figure><img src="'+URL.createObjectURL(it.blob)+'" alt=""><button type="button" class="wa-btn" data-share="'+k+'">Compartir</button><button type="button" class="wa-btn alt" data-dl="'+k+'">Descargar</button></figure>').join("");
      $("waShareAll").style.display=made.length>1?"":"none";
      out.scrollIntoView({behavior:"smooth",block:"start"});
    }catch(e){
      console.error(e);out.innerHTML='<p class="wa-hint">'+(e&&e.message==="sin-video"?"Este navegador no puede grabar video. Prueba desde Safari o Chrome actualizados, o usa las imágenes.":"No se pudo generar. Intenta de nuevo.")+'</p>';
    }finally{updateBar()}
  }

  /* ---------- Eventos ---------- */
  window.carolaWaRefresh=(reset)=>{
    if(reset){selected.clear();$("waOut").innerHTML="";$("waShareAll").style.display="none";$("waSearch").value="";$("waCategory").value=""}
    const all=models();fillCategories(all);renderList();
  };
  $("waSearch").addEventListener("input",renderList);
  $("waCategory").addEventListener("change",renderList);
  $("waSelectAll").onclick=()=>{
    const allOn=shownNow.length&&shownNow.every(m=>selected.has(m.id));
    shownNow.forEach(m=>allOn?selected.delete(m.id):selected.add(m.id));
    renderList();
  };
  // Al cambiar el estilo se sugiere la música que mejor le queda (se puede cambiar).
  const MUSIC_FOR={elegante:"elegante",dinamico:"alegre",pasarela:"elegante",boutique:"boutique",minimal:"chill",pastel:"pop",revista:"house",noche:"romantica",polaroid:"pop",vaquero:"country",neon:"reggaeton"};
  $("waStyle").addEventListener("change",()=>{const m=MUSIC_FOR[$("waStyle").value];if(m)$("waMusic").value=m});
  $("waMode").addEventListener("change",updateBar);
  $("waList").addEventListener("change",e=>{const id=Number(e.target.dataset.id);if(!id)return;e.target.checked?selected.add(id):selected.delete(id);updateBar()});
  $("waClear").onclick=()=>{selected.clear();renderList();$("waOut").innerHTML="";$("waShareAll").style.display="none"};
  $("waGenerate").onclick=generate;
  $("waListen").onclick=listenMusic;
  $("waPreview").onclick=previewVideo;
  $("waMusic").addEventListener("change",()=>{if(pv)stopPreview()});
  $("waStyle").addEventListener("change",()=>{if(pv)stopPreview()});
  modal.addEventListener("click",e=>{if(e.target===modal||e.target.closest("[data-close]"))stopPreview()});
  $("waShareAll").onclick=()=>share(made);
  $("waOut").addEventListener("click",e=>{
    const s=e.target.closest("[data-share]"),d=e.target.closest("[data-dl]");
    if(s)share([made[Number(s.dataset.share)]]);
    if(d)download(made[Number(d.dataset.dl)]);
  });
  window.carolaWaCards={drawModel,drawCollage,models,makeVideo,buildScenes,drawVideoFrame,scheduleMusic};
};
