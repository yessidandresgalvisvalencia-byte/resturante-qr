"use strict";
(function(root){
 const Base=typeof module!=="undefined"&&module.exports?require("./finanzas-personales-solicitud-base-v81"):root.SolicitudBaseV81Personal;
 const ruta="/v81/movimientos/cierres",MAX=32768,CATALOGO_MAX=4*1024*1024;
 const fallo=()=>Error("Cierre local no verificable; conserva solicitud, decisión y recibos originales");
 const bytes=s=>new TextEncoder().encode(s).length;
 const exacto=(x,ks)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===ks;
 const hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 const canon=x=>x&&typeof x==="object"?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
 function capturar(x,limite=MAX){const s=JSON.stringify(x);if(typeof s!=="string"||bytes(s)>limite)throw fallo();return JSON.parse(s);}
 const formatoBogota=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"});
 function diaBogota(t){const p=formatoBogota.formatToParts(new Date(t));return ["year","month","day"].map(k=>p.find(x=>x.type===k).value).join("-");}
 function validarDecision(d,f,ahora=null){try{
  if(!exacto(d,"confirmacionCierre,fechaContable,motivoCierre,solicitud,timestamp")||d.confirmacionCierre!==true||!Base.validar({path:Base.ruta,body:d.solicitud},ahora)||JSON.stringify(d.solicitud)!==f.cuerpo||typeof d.motivoCierre!=="string"||d.motivoCierre!==d.motivoCierre.trim()||d.motivoCierre.length<8||d.motivoCierre.length>240||/[\x00-\x1f\x7f]/.test(d.motivoCierre)||typeof d.timestamp!=="string")return false;
  // Reutiliza la gramática estricta RFC3339 y calendario del contrato base.
  const temporal={...d.solicitud,timestamp:d.timestamp,fechaContable:d.fechaContable};
  return Base.validar({path:Base.ruta,body:temporal})&&d.fechaContable===diaBogota(d.timestamp)&&Date.parse(d.timestamp)>=Date.parse(d.solicitud.timestamp)&&(ahora===null||Number.isFinite(ahora)&&Date.parse(d.timestamp)<=ahora);
 }catch{return false;}}
 function filaCapturada(f){f=capturar(f,16384);if(!exacto(f,"cuerpo,huella,id,solicitud")||!Base.validar(f.solicitud)||f.id!==f.solicitud.body.id||!hex(f.huella)||typeof f.cuerpo!=="string"||bytes(f.cuerpo)>4096||JSON.stringify(f.solicitud.body)!==f.cuerpo)throw fallo();return f;}
 async function reciboValido(u,r,f,d,digerir){try{
  f=filaCapturada(f);d=capturar(d);r=capturar(r,16384);
  if(typeof u!=="string"||!/^[a-f0-9]{24}$/.test(u)||!validarDecision(d,f)||!exacto(r,"cerrada,certificaEstadoActual,confirmado,evento,modificaCaja,noAplicada,usuarioId,version")||r.version!==1||r.usuarioId!==u||r.cerrada!==true||r.noAplicada!==true||r.confirmado!==false||r.modificaCaja!==false||r.certificaEstadoActual!==false)return false;
  const e=r.evento;
  if(!exacto(e,"auditoriaCompromiso,confirmacion,fechaContable,hashActual,hashAnterior,id,montoCentavos,motivoCierre,solicitudBaseOriginal,timestamp,tipo,version")||e.id!==f.id||e.tipo!=="CIERRE_BASE"||e.montoCentavos!=="0"||e.confirmacion!==true||e.solicitudBaseOriginal!==f.cuerpo||e.motivoCierre!==d.motivoCierre||e.fechaContable!==d.fechaContable||e.timestamp!==d.timestamp||!Number.isSafeInteger(e.version)||e.version<1||!hex(e.hashActual)||!hex(e.hashAnterior)||!hex(e.auditoriaCompromiso)||e.version===1&&e.hashAnterior!=="0".repeat(64))return false;
  if(await digerir(JSON.stringify(canon({metodo:"POST",path:Base.ruta,cuerpo:f.solicitud.body})))!==f.huella)return false;
  const c=[e.id,u,"CIERRE_BASE","0",e.fechaContable,e.timestamp,null,null,null,e.version,["FP_CIERRE_BASE_V81_V1",f.cuerpo,true,e.motivoCierre],["FP_LEDGER_BASE_V81_CTX_V1",e.auditoriaCompromiso]];
  return await digerir(e.hashAnterior+":"+JSON.stringify(c))===e.hashActual;
 }catch{return false;}}
 function crearArchivo({almacenamiento,digerir,ahora=()=>Date.now()}){
  function claves(u,id){if(typeof u!=="string"||!/^[a-f0-9]{24}$/.test(u)||typeof id!=="string"||!/^[A-Za-z0-9_-]{8,100}$/.test(id))throw fallo();return{decision:"gruk.fp.baseCierre.decision.v1:"+u+":"+id,recibo:"gruk.fp.baseCierre.recibo.v1:"+u+":"+id,catalogo:"gruk.fp.baseCierre.catalogo.v1:"+u};}
  const comprobar=(vigente,pares=[])=>{if(!vigente()||pares.some(([k,s])=>almacenamiento.getItem(k)!==s))throw fallo();};
  function parse(raw){if(typeof raw!=="string"||bytes(raw)>MAX)throw fallo();return JSON.parse(raw);}
  const selloD=a=>JSON.stringify(["FP_DECISION_CIERRE_BASE_ARCHIVO_V1",a.usuarioId,a.huellaSolicitud,a.solicitudOriginal,a.decisionOriginal]);
  const selloR=a=>JSON.stringify(["FP_RECIBO_CIERRE_BASE_ARCHIVO_V1",a.usuarioId,a.decisionOriginal,a.reciboOriginal]);
  async function verificarD(u,raw,vigente){
   const a=parse(raw);if(!exacto(a,"decisionOriginal,huella,huellaSolicitud,solicitudOriginal,usuarioId,version")||a.version!==1||a.usuarioId!==u||typeof a.solicitudOriginal!=="string"||typeof a.decisionOriginal!=="string"||!hex(a.huella)||!hex(a.huellaSolicitud))throw fallo();
   const body=JSON.parse(a.solicitudOriginal),f=filaCapturada({id:body.id,huella:a.huellaSolicitud,cuerpo:a.solicitudOriginal,solicitud:{path:Base.ruta,body}}),d=parse(a.decisionOriginal);claves(u,f.id);
   if(!validarDecision(d,f)||await digerir(JSON.stringify(canon({metodo:"POST",path:Base.ruta,cuerpo:body})))!==f.huella||await digerir(selloD(a))!==a.huella)throw fallo();comprobar(vigente);return{fila:f,decision:d,decisionOriginal:a.decisionOriginal,original:raw};
  }
  async function verificarR(u,raw,vigente){
   const a=parse(raw);if(!exacto(a,"decisionOriginal,huella,reciboOriginal,usuarioId,version")||a.version!==1||a.usuarioId!==u||typeof a.decisionOriginal!=="string"||typeof a.reciboOriginal!=="string"||!hex(a.huella))throw fallo();
   const d=await verificarD(u,a.decisionOriginal,vigente),r=parse(a.reciboOriginal);
   if(!await reciboValido(u,r,d.fila,d.decision,digerir)||await digerir(selloR(a))!==a.huella)throw fallo();comprobar(vigente);return{...d,decisionSobreOriginal:a.decisionOriginal,recibo:r,reciboOriginal:a.reciboOriginal,original:raw};
  }
  async function leerCatalogo(u,vigente=()=>true){
   const k=claves(u,"validar_0001").catalogo,raw=almacenamiento.getItem(k);if(raw!==null&&(typeof raw!=="string"||bytes(raw)>CATALOGO_MAX))throw fallo();
   const a=raw===null?{version:1,usuarioId:u,entradas:[]}:JSON.parse(raw);if(!exacto(a,"entradas,usuarioId,version")||a.version!==1||a.usuarioId!==u||!Array.isArray(a.entradas)||a.entradas.length>200)throw fallo();
   const decisiones=new Map(),recibos=new Set(),filas=[];
   for(const e of a.entradas){if(!exacto(e,"id,original,tipo")||!["DECISION","RECIBO"].includes(e.tipo))throw fallo();claves(u,e.id);
    const d=await(e.tipo==="DECISION"?verificarD(u,e.original,vigente):verificarR(u,e.original,vigente));
    if(d.fila.id!==e.id)throw fallo();
    if(e.tipo==="DECISION"){if(decisiones.has(e.id)||decisiones.size>=100)throw fallo();decisiones.set(e.id,e.original);}
    else{if(recibos.has(e.id)||decisiones.get(e.id)!==d.decisionSobreOriginal)throw fallo();recibos.add(e.id);}
    filas.push({tipo:e.tipo,id:e.id,original:e.original,...d});
   }
   comprobar(vigente,[[k,raw]]);return{original:raw,filas,estable:()=>vigente()&&almacenamiento.getItem(k)===raw};
  }
  async function indexar(u,tipo,id,original,vigente){
   const ks=claves(u,id),c=await leerCatalogo(u,vigente),existe=c.filas.find(x=>x.tipo===tipo&&x.id===id),k=tipo==="DECISION"?ks.decision:ks.recibo;
   if(existe&&existe.original!==original||tipo==="RECIBO"&&!c.filas.some(x=>x.tipo==="DECISION"&&x.id===id))throw fallo();
   const pares=[[k,original],[ks.catalogo,c.original]];comprobar(vigente,pares);let nuevo=c.original;
   if(!existe){if(c.filas.length>=200||tipo==="DECISION"&&c.filas.filter(x=>x.tipo==="DECISION").length>=100)throw fallo();nuevo=JSON.stringify({version:1,usuarioId:u,entradas:[...c.filas.map(x=>({tipo:x.tipo,id:x.id,original:x.original})),{tipo,id,original}]});if(bytes(nuevo)>CATALOGO_MAX)throw fallo();comprobar(vigente,pares);almacenamiento.setItem(ks.catalogo,nuevo);}
   comprobar(vigente,[[k,original],[ks.catalogo,nuevo]]);return{estable:()=>vigente()&&almacenamiento.getItem(k)===original&&almacenamiento.getItem(ks.catalogo)===nuevo};
  }
  async function leer(u,id,vigente=()=>true){
   const ks=claves(u,id),dr=almacenamiento.getItem(ks.decision),rr=almacenamiento.getItem(ks.recibo);if(dr===null&&rr!==null)throw fallo();
   const d=dr===null?null:await verificarD(u,dr,vigente),r=rr===null?null:await verificarR(u,rr,vigente);
   if(d&&d.fila.id!==id||r&&(r.fila.id!==id||r.decisionSobreOriginal!==dr))throw fallo();comprobar(vigente,[[ks.decision,dr],[ks.recibo,rr]]);return d?{...d,reciboOriginal:r?.reciboOriginal??null}:null;
  }
  async function preparar(u,f,decision,confirmado=false,vigente=()=>true){
   f=filaCapturada(f);const original=JSON.stringify(capturar(decision,8192)),d=JSON.parse(original),ks=claves(u,f.id),previo=almacenamiento.getItem(ks.decision);if(confirmado!==true)throw fallo();comprobar(vigente);
   let raw=previo;
   if(previo!==null){const a=await verificarD(u,previo,vigente);if(a.fila.cuerpo!==f.cuerpo||a.fila.huella!==f.huella||JSON.stringify(canon(a.decision))!==JSON.stringify(canon(d)))throw fallo();}
   else{
    if(!validarDecision(d,f,ahora())||await digerir(JSON.stringify(canon({metodo:"POST",path:Base.ruta,cuerpo:f.solicitud.body})))!==f.huella)throw fallo();
    const a={version:1,usuarioId:u,huellaSolicitud:f.huella,solicitudOriginal:f.cuerpo,decisionOriginal:original};a.huella=await digerir(selloD(a));raw=JSON.stringify(a);await verificarD(u,raw,vigente);
    // No reemplazar un recibo huérfano, ni una decisión creada durante un await.
    comprobar(vigente,[[ks.decision,previo],[ks.recibo,null]]);almacenamiento.setItem(ks.decision,raw);
   }
   comprobar(vigente,[[ks.decision,raw]]);const c=await indexar(u,"DECISION",f.id,raw,vigente),a=await leer(u,f.id,vigente);if(!c.estable())throw fallo();
   return{...a,estable:c.estable};
  }
  async function conservar(u,id,recibo,vigente=()=>true){
   const original=JSON.stringify(capturar(recibo,16384)),r=JSON.parse(original),ks=claves(u,id),dr=almacenamiento.getItem(ks.decision),previo=almacenamiento.getItem(ks.recibo),d=await verificarD(u,dr,vigente);
   if(d.fila.id!==id||!await reciboValido(u,r,d.fila,d.decision,digerir))throw fallo();
   let raw=previo;if(previo!==null){const a=await verificarR(u,previo,vigente);if(a.decisionSobreOriginal!==dr||JSON.stringify(canon(a.recibo))!==JSON.stringify(canon(r)))throw fallo();}
   else{const a={version:1,usuarioId:u,decisionOriginal:dr,reciboOriginal:original};a.huella=await digerir(selloR(a));raw=JSON.stringify(a);await verificarR(u,raw,vigente);comprobar(vigente,[[ks.decision,dr],[ks.recibo,previo]]);almacenamiento.setItem(ks.recibo,raw);}
   comprobar(vigente,[[ks.decision,dr],[ks.recibo,raw]]);await indexar(u,"DECISION",id,dr,vigente);const c=await indexar(u,"RECIBO",id,raw,vigente),a=await leer(u,id,vigente);if(!c.estable()||almacenamiento.getItem(ks.decision)!==dr)throw fallo();return{...a,estable:()=>c.estable()&&almacenamiento.getItem(ks.decision)===dr};
  }
  // Incorpora evidencia literal recuperada, nunca el control de operaciones.
  // El llamador obtiene el recibo propio en esta acción y mantiene su sesión/destino estables.
  async function incorporar(u,decisionSobre,reciboSobre,reciboFresco,vigente=()=>true){
   const fresco=capturar(reciboFresco,16384),d=await verificarD(u,decisionSobre,vigente),ks=claves(u,d.fila.id);
   if(!await reciboValido(u,fresco,d.fila,d.decision,digerir))throw fallo();
   let rr=reciboSobre;
   if(rr!==null){const r=await verificarR(u,rr,vigente);if(r.decisionSobreOriginal!==decisionSobre||JSON.stringify(canon(r.recibo))!==JSON.stringify(canon(fresco)))throw fallo();}
   else{const a={version:1,usuarioId:u,decisionOriginal:decisionSobre,reciboOriginal:JSON.stringify(fresco)};a.huella=await digerir(selloR(a));rr=JSON.stringify(a);await verificarR(u,rr,vigente);}
   const cat=await leerCatalogo(u,vigente),prevD=almacenamiento.getItem(ks.decision),prevR=almacenamiento.getItem(ks.recibo),entradas=cat.filas.map(x=>({tipo:x.tipo,id:x.id,original:x.original}));
   if(prevD!==null&&prevD!==decisionSobre||prevR!==null&&prevR!==rr)throw fallo();
   for(const [tipo,original]of [["DECISION",decisionSobre],["RECIBO",rr]]){const e=entradas.find(x=>x.tipo===tipo&&x.id===d.fila.id);if(e&&e.original!==original)throw fallo();if(!e)entradas.push({tipo,id:d.fila.id,original});}
   if(entradas.length>200||entradas.filter(x=>x.tipo==="DECISION").length>100||bytes(JSON.stringify({version:1,usuarioId:u,entradas}))>CATALOGO_MAX)throw fallo();
   // Preflight de ambas claves y catálogo antes de la primera escritura. Una cuota
   // posterior conserva el parcial; reintentar coteja otro GET sin sobrescribirlo.
   comprobar(vigente,[[ks.decision,prevD],[ks.recibo,prevR],[ks.catalogo,cat.original]]);
   if(prevD===null)almacenamiento.setItem(ks.decision,decisionSobre);
   comprobar(vigente,[[ks.decision,decisionSobre],[ks.recibo,prevR],[ks.catalogo,cat.original]]);
   if(prevR===null)almacenamiento.setItem(ks.recibo,rr);
   comprobar(vigente,[[ks.decision,decisionSobre],[ks.recibo,rr],[ks.catalogo,cat.original]]);
   await indexar(u,"DECISION",d.fila.id,decisionSobre,vigente);const c=await indexar(u,"RECIBO",d.fila.id,rr,vigente),a=await leer(u,d.fila.id,vigente);
   if(!c.estable()||almacenamiento.getItem(ks.decision)!==decisionSobre)throw fallo();
   return{...a,yaConservado:prevD===decisionSobre&&prevR===rr&&cat.filas.some(x=>x.tipo==="RECIBO"&&x.id===d.fila.id),instalaControl:false,resuelvePendientes:false,modificaCaja:false,autorizaGasto:false};
  }
  return{preparar,conservar,leer,leerCatalogo,incorporar};
 }
 const api={ruta,validarDecision,reciboValido,crearArchivo};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CierreBaseV81Personal=api;
})(typeof window!=="undefined"?window:globalThis);
