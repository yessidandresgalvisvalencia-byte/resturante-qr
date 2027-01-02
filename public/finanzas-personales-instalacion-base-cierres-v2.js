"use strict";
(function(root){
 const node=typeof module!=="undefined"&&module.exports,B=node?require("./finanzas-personales-solicitud-base-v81"):root.SolicitudBaseV81Personal,A=node?require("./finanzas-personales-cierre-base-v81"):root.CierreBaseV81Personal;
 const fallo=()=>Error("Instalación V2 no verificable; conserva ambos paquetes y destinos parciales"),campos=(x,s)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===s;
 async function planificar({usuarioId:u,paquete:p,plan,leerFuente,digerir,vigente}){
  if(p?.version!=="FP_BASE_CIERRES_PORTABLE_V2"||plan?.incluyeCierres!==true||plan.usuarioId!==u||!plan.filas.length||plan.filas.length>100)throw fallo();
  const base=JSON.parse(p.baseOriginal),cierre=JSON.parse(p.cierresOriginal),m=new Map(),local={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},ka="gruk.fp.recibosBase.catalogo.v81:"+u,kc="gruk.fp.baseCierre.catalogo.v1:"+u,kr=id=>"gruk.fp.recibosBase.v81:"+u+":"+id,kd=id=>"gruk.fp.baseCierre.decision.v1:"+u+":"+id,krr=id=>"gruk.fp.baseCierre.recibo.v1:"+u+":"+id;
  if(base.catalogoOriginal!==null)m.set(ka,base.catalogoOriginal);if(cierre.catalogoOriginal!==null)m.set(kc,cierre.catalogoOriginal);
  const archivo=B.crearArchivo({almacenamiento:local,digerir}),ar=A.crearArchivo({almacenamiento:local,digerir}),entradas=base.catalogoOriginal===null?[]:JSON.parse(base.catalogoOriginal).entradas.map(e=>({...e})),cierres=cierre.catalogoOriginal===null?[]:JSON.parse(cierre.catalogoOriginal).entradas,deseados=[],loteCierres=[],canon=x=>x&&typeof x==="object"?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
  for(const f of plan.filas){
   const raw=leerFuente(f.id);if(typeof raw!=="string"||new TextEncoder().encode(raw).length>32768)throw fallo();const j=JSON.parse(raw);if(!campos(j,"ok,recibo")||j.ok!==true||f.reciboOriginal&&JSON.stringify(j.recibo)!==f.reciboOriginal)throw fallo();
   const body=JSON.parse(f.cuerpo),fila={id:f.id,cuerpo:f.cuerpo,solicitud:{path:B.ruta,body},huella:await digerir(JSON.stringify(canon({metodo:"POST",path:B.ruta,cuerpo:body})))};if(!vigente())throw fallo();
   if(f.tipoRecibo==="CIERRE"){
    const e=cierre.entradas.find(x=>x.id===f.id),ds=e?.decisionOriginal??cierres.find(x=>x.id===f.id&&x.tipo==="DECISION")?.original,rs=e?.reciboOriginal??cierres.find(x=>x.id===f.id&&x.tipo==="RECIBO")?.original??null;
    if(typeof ds!=="string")throw fallo();loteCierres.push({decisionSobre:ds,reciboSobre:rs,reciboFresco:j.recibo});deseados.push([kd(f.id),null],[krr(f.id),null]);
   }else{
    if(f.tipoRecibo!=="APLICADO"||!await B.reciboValido(u,j.recibo,fila.solicitud,digerir))throw fallo();
    const original=entradas.find(x=>x.id===f.id)?.original??base.recibosOriginales.find(x=>x.id===f.id)?.original;
    if(original!==null&&original!==undefined){m.set(kr(f.id),original);if(!await archivo.leer(u,fila,vigente))throw fallo();}else await archivo.conservar(u,fila,j.recibo,vigente);
    if(!entradas.some(x=>x.id===f.id))entradas.push({id:f.id,original:m.get(kr(f.id))});deseados.push([kr(f.id),m.get(kr(f.id))]);
   }
   if(!vigente())throw fallo();
  }
  if(loteCierres.length){const lote=await ar.planificarIncorporacionLote(u,loteCierres,vigente);for(const [k,raw]of lote.deseados)m.set(k,raw);m.set(kc,lote.catalogoOriginal);for(const par of deseados)if(par[1]===null)par[1]=m.get(par[0]);}
  const catalogos=[];
  if(entradas.length||base.catalogoOriginal!==null){const raw=base.catalogoOriginal!==null&&entradas.length===JSON.parse(base.catalogoOriginal).entradas.length?base.catalogoOriginal:JSON.stringify({version:1,usuarioId:u,entradas});m.set(ka,raw);await archivo.leerCatalogo(u,vigente);deseados.push([ka,raw]);catalogos.push({key:ka,tipo:"APLICADO",entradas});}
  const cat=await ar.leerCatalogo(u,vigente);if(!cat.original)throw fallo();deseados.push([kc,cat.original]);catalogos.push({key:kc,tipo:"CIERRE",entradas:JSON.parse(cat.original).entradas});
  if(!vigente()||deseados.some(([,r])=>typeof r!=="string"))throw fallo();return{deseados,catalogos};
 }
 // Guardado en memoria: admite únicamente anexos, nunca la pérdida/cambio de
 // una entrada recuperada. No autentica escritores ni sustituye validación C1.
 function catalogosConservados(u,catalogos,almacenamiento){try{return catalogos.every(c=>{const raw=almacenamiento.getItem(c.key);if(typeof raw!=="string"||new TextEncoder().encode(raw).length>4*1024*1024)return false;const a=JSON.parse(raw);return campos(a,"entradas,usuarioId,version")&&a.version===1&&a.usuarioId===u&&Array.isArray(a.entradas)&&a.entradas.length<=(c.tipo==="CIERRE"?200:100)&&c.entradas.every((e,i)=>{const x=a.entradas[i];return campos(x,c.tipo==="CIERRE"?"id,original,tipo":"id,original")&&x.id===e.id&&x.original===e.original&&(c.tipo!=="CIERRE"||x.tipo===e.tipo);});});}catch{return false;}}
 const api={planificar,catalogosConservados};if(node)module.exports=api;else root.InstalacionBaseCierresV2Personal=api;
})(typeof window!=="undefined"?window:globalThis);
