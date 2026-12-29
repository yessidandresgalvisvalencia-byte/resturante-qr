"use strict";
(function(root){
 const falla=()=>Error("Cierre no verificado; conserva la solicitud original.");
 const campos=(x,esperados)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===esperados;
 const esId=x=>typeof x==="string"&&/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
 const esClave=x=>typeof x==="string"&&/^cierre_[A-Za-z0-9_-]{8,80}$/.test(x);
 const copiar=x=>JSON.parse(JSON.stringify(x));
 function crear({almacenamiento,api,sesion,locks=globalThis.navigator?.locks}={}){
  if(!almacenamiento||typeof api!=="function"||typeof sesion!=="function")throw falla();
  const contexto=()=>{const s=sesion();if(!s||typeof s.usuario!=="string"||! /^[a-f0-9]{24}$/.test(s.usuario)||typeof s.token!=="string"||!s.token)throw falla();return{usuario:s.usuario,token:s.token,revision:s.revision};};
  const clave=u=>"gruk.fp.cierreSesion.v1:"+u;
  const claveArchivo=(u,k)=>clave(u)+":archivo:"+k;
  function validar(r,u){if(!campos(r,"clave,enviado,sesionId,usuario,version")||r.version!==1||r.usuario!==u||!esId(r.sesionId)||!esClave(r.clave)||typeof r.enviado!=="boolean")throw falla();return r;}
  function raiz(raw,u){
   if(raw===null)return{raw,r:null,archivos:[]};
   const x=JSON.parse(raw);
   if(x?.version===1)return{raw,r:validar(x,u),archivos:[]};
   if(!campos(x,"activo,archivos,usuario,version")||x.version!==2||x.usuario!==u||!Array.isArray(x.archivos)||!x.archivos.length||x.archivos.length>100||x.archivos.some(k=>!esClave(k))||new Set(x.archivos).size!==x.archivos.length)throw falla();
   const r=x.activo===null?null:validar(x.activo,u);
   if(r&&x.archivos.includes(r.clave))throw falla();
   return{raw,r,archivos:x.archivos};
  }
  function validarRecibo(respuesta,s,r){
   const v=respuesta?.recibo;
   if(respuesta?.ok!==true||!v||v.usuarioId!==s.usuario||v.sesionId!==r.sesionId||v.cerrada!==true||!esId(v.cierreId)||typeof v.creadoEn!=="string"||!Number.isFinite(Date.parse(v.creadoEn)))throw falla();
   return Object.freeze({...v});
  }
  function reciboMinimo(v){return{usuarioId:v.usuarioId,sesionId:v.sesionId,cierreId:v.cierreId,cerrada:v.cerrada,creadoEn:v.creadoEn};}
  function leer(s){
   const p=raiz(almacenamiento.getItem(clave(s.usuario)),s.usuario);p.paginas=[];
   for(const [i,k] of p.archivos.entries()){
    const raw=almacenamiento.getItem(claveArchivo(s.usuario,k));
    if(typeof raw!=="string")throw falla();const x=JSON.parse(raw);
    if(!campos(x,"raizOriginal,recibo,usuario,version")||x.version!==1||x.usuario!==s.usuario||typeof x.raizOriginal!=="string"||!campos(x.recibo,"cerrada,cierreId,creadoEn,sesionId,usuarioId"))throw falla();
    const anterior=raiz(x.raizOriginal,s.usuario);
    if(!anterior.r||!anterior.r.enviado||anterior.r.clave!==k||JSON.stringify(anterior.archivos)!==JSON.stringify(p.archivos.slice(0,i)))throw falla();
    validarRecibo({ok:true,recibo:x.recibo},s,anterior.r);
    p.paginas.push({clave:k,raw,x,r:anterior.r});
   }
   return p;
  }
  function guardar(s,r,archivos=[]){
   const raw=JSON.stringify(archivos.length?{version:2,usuario:s.usuario,activo:r,archivos}:r);
   almacenamiento.setItem(clave(s.usuario),raw);if(almacenamiento.getItem(clave(s.usuario))!==raw)throw falla();return raw;
  }
  function mismaSesion(s){const a=contexto();return a.usuario===s.usuario&&a.token===s.token&&a.revision===s.revision;}
  function vigente(s,raw,paginas=[]){return mismaSesion(s)&&almacenamiento.getItem(clave(s.usuario))===raw&&paginas.every(p=>almacenamiento.getItem(claveArchivo(s.usuario,p.clave))===p.raw);}
  async function exclusivo(s,fn){
   if(typeof locks?.request!=="function")throw falla();
   return locks.request(clave(s.usuario),{mode:"exclusive"},()=>{if(!mismaSesion(s))throw falla();return fn();});
  }
  async function preparar(sesionId,solicitud){const s=contexto();return exclusivo(s,()=>{
   const r=validar({version:1,usuario:s.usuario,sesionId,clave:solicitud,enviado:false},s.usuario),anterior=leer(s);
   if(anterior.archivos.includes(solicitud))throw falla();
   if(anterior.r){if(anterior.r.sesionId!==sesionId||anterior.r.clave!==solicitud)throw falla();return Object.freeze({...anterior.r});}
   if(almacenamiento.getItem(claveArchivo(s.usuario,solicitud))!==null)throw falla();
   if(anterior.archivos.length>=100)throw Error("Conservas 100 cierres archivados; no se borrará ninguno para abrir otra intención.");
   guardar(s,r,anterior.archivos);return Object.freeze({...r});
  });}
  const ruta=r=>"/conversaciones/sesiones/"+r.sesionId+"/cierres";
  async function consultar(s,p,r){
   if(!vigente(s,p.raw,p.paginas))throw falla();
   const respuesta=await api(ruta(r)+"/recibos/"+r.clave,{method:"GET"},Object.freeze({...s}));
   if(!vigente(s,p.raw,p.paginas))throw falla();
   return validarRecibo(respuesta,s,r);
  }
  async function operar(s,enviar){
   const p=leer(s);if(!p.r)throw falla();let raw=p.raw;
   if(!enviar)return consultar(s,p,p.r);
   if(p.r.enviado)throw falla();p.r.enviado=true;raw=guardar(s,p.r,p.archivos);
   if(!vigente(s,raw,p.paginas))throw falla();
   const respuesta=await api(ruta(p.r),{method:"POST",body:JSON.stringify({confirmacion:"CERRAR_SESION",solicitudId:p.r.clave})},Object.freeze({...s}));
   if(!vigente(s,raw,p.paginas))throw falla();
   // El recibo no modifica saldos, permisos de gasto ni otras intenciones.
   return validarRecibo(respuesta,s,p.r);
  }
  const acuse=r=>Object.freeze({archivada:true,sesionId:r.sesionId,clave:r.clave});
  async function archivar(sesionId,solicitud,confirmacion){
   if(!esId(sesionId)||!esClave(solicitud)||confirmacion!=="ARCHIVAR_CIERRE_VERIFICADO")throw falla();
   const s=contexto();return exclusivo(s,async()=>{
    const p=leer(s),previa=p.paginas.find(x=>x.clave===solicitud);
    if(previa){if(previa.r.sesionId!==sesionId)throw falla();return acuse(previa.r);}
    if(!p.r||!p.r.enviado||p.r.sesionId!==sesionId||p.r.clave!==solicitud||p.archivos.length>=100)throw falla();
    // Archivar requiere una consulta autorizada nueva; nunca acepta un recibo aportado por el llamador.
    const r=await consultar(s,p,p.r);
    const k=claveArchivo(s.usuario,solicitud),raw=JSON.stringify({version:1,usuario:s.usuario,raizOriginal:p.raw,recibo:reciboMinimo(r)});
    const anterior=almacenamiento.getItem(k);
    if(anterior!==null&&anterior!==raw)throw falla();
    if(!vigente(s,p.raw,p.paginas))throw falla();
    // Copia antes de cambiar la referencia activa. Una interrupción conserva la intención original.
    if(anterior===null)almacenamiento.setItem(k,raw);
    if(almacenamiento.getItem(k)!==raw||!vigente(s,p.raw,p.paginas))throw falla();
    const nueva=guardar(s,null,[...p.archivos,solicitud]);
    if(!vigente(s,nueva))throw falla();
    leer(s);return acuse(p.r);
   });
  }
  function buscarArchivo(s,k){if(!esClave(k))throw falla();const p=leer(s),v=p.paginas.find(x=>x.clave===k);if(!v)throw falla();return{p,v};}
  function archivo(k){const s=contexto(),{v}=buscarArchivo(s,k);return copiar({intencion:v.r,raizOriginal:v.x.raizOriginal,recibo:v.x.recibo});}
  async function recuperarArchivo(k){const s=contexto(),{p,v}=buscarArchivo(s,k);return consultar(s,p,v.r);}

  const versionPaquete="FP_CIERRES_ARCHIVADOS_V1";
  function validarPaquete(s,paquete){
   if(!campos(paquete,"archivos,raiz,usuarioId,version")||paquete.version!==versionPaquete||paquete.usuarioId!==s.usuario||typeof paquete.raiz!=="string"||paquete.raiz.length>1048576||!Array.isArray(paquete.archivos)||!paquete.archivos.length||paquete.archivos.length>100||JSON.stringify(paquete).length>8*1024*1024)throw falla();
   const mapa=new Map([[clave(s.usuario),paquete.raiz]]);
   for(const a of paquete.archivos){
    if(!campos(a,"clave,original")||!esClave(a.clave)||typeof a.original!=="string"||a.original.length>1048576||mapa.has(claveArchivo(s.usuario,a.clave)))throw falla();
    mapa.set(claveArchivo(s.usuario,a.clave),a.original);
   }
   const p=raiz(paquete.raiz,s.usuario);
   if(p.r||JSON.stringify(p.archivos)!==JSON.stringify(paquete.archivos.map(a=>a.clave)))throw falla();
   const lector=crear({almacenamiento:{getItem:k=>mapa.get(k)??null},api:()=>{throw falla();},sesion:()=>s,locks:null});
   lector.archivos();
   if(!mismaSesion(s))throw falla();
   return mapa;
  }
  function extraerArchivos(){
   const s=contexto(),p=leer(s);
   if(p.r||!p.paginas.length)throw Error("Archiva el cierre verificado antes de transferir sus referencias; conserva cualquier intención pendiente.");
   const paquete={version:versionPaquete,usuarioId:s.usuario,raiz:p.raw,archivos:p.paginas.map(p=>({clave:p.clave,original:p.raw}))};
   validarPaquete(s,paquete);if(!vigente(s,p.raw,p.paginas))throw falla();return copiar(paquete);
  }
  function planRecuperacionArchivos(paquete){
   paquete=copiar(paquete);const s=contexto();validarPaquete(s,paquete);
   // Vinculación literal, no firma ni checksum criptográfico.
   return{usuarioId:s.usuario,archivos:paquete.archivos.length,paqueteOriginal:JSON.stringify(paquete)};
  }
  async function recuperarArchivos(paquete,plan,confirmacion){
   if(confirmacion!=="RECUPERAR_ARCHIVOS_SIN_REENVIAR")throw falla();
   paquete=copiar(paquete);plan=copiar(plan);const s=contexto();return exclusivo(s,()=>{
    const mapa=validarPaquete(s,paquete);
    if(!campos(plan,"archivos,paqueteOriginal,usuarioId")||plan.usuarioId!==s.usuario||plan.archivos!==paquete.archivos.length||plan.paqueteOriginal!==JSON.stringify(paquete))throw falla();
    // Rechaza todos los conflictos conocidos antes de la primera escritura.
    for(const [k,v] of mapa){const actual=almacenamiento.getItem(k);if(actual!==null&&actual!==v)throw falla();}
    const entradas=[...mapa].filter(([k])=>k!==clave(s.usuario));entradas.push([clave(s.usuario),paquete.raiz]);
    for(const [k,v] of entradas){
     if(!mismaSesion(s))throw falla();
     const actual=almacenamiento.getItem(k);if(actual!==null&&actual!==v)throw falla();
     if(actual===null)almacenamiento.setItem(k,v);
     if(almacenamiento.getItem(k)!==v)throw falla();
    }
    const p=leer(s);if(!vigente(s,paquete.raiz,p.paginas))throw falla();
    return Object.freeze({recuperados:p.paginas.length,soloReferencias:true});
   });
  }
  async function ejecutar(enviar){const s=contexto();return enviar?exclusivo(s,()=>operar(s,true)):operar(s,false);}
  return Object.freeze({
   preparar,leer:()=>{const p=leer(contexto());return p.r?Object.freeze({...p.r}):null;},
   enviar:()=>ejecutar(true),recuperar:()=>ejecutar(false),archivar,extraerArchivos,planRecuperacionArchivos,recuperarArchivos,
   archivos:()=>leer(contexto()).paginas.map(p=>Object.freeze({sesionId:p.r.sesionId,clave:p.clave})),archivo,recuperarArchivo
  });
 }
 if(typeof module!=="undefined"&&module.exports)module.exports={crear};
 if(root)root.crearRecuperacionCierreSesionPersonal=crear;
})(typeof window!=="undefined"?window:null);
