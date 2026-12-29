"use strict";
(function(root){
 const falla=()=>Error("Cierre no verificado; conserva la solicitud original.");
 function crear({almacenamiento,api,sesion,locks=globalThis.navigator?.locks}={}){
  if(!almacenamiento||typeof api!=="function"||typeof sesion!=="function")throw falla();
  const id=x=>typeof x==="string"&&/^cs_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
  const contexto=()=>{const s=sesion();if(!s||typeof s.usuario!=="string"||! /^[a-f0-9]{24}$/.test(s.usuario)||typeof s.token!=="string"||!s.token)throw falla();return{usuario:s.usuario,token:s.token,revision:s.revision};};
  const clave=u=>"gruk.fp.cierreSesion.v1:"+u;
  function validar(r,u){if(!r||Object.keys(r).sort().join(",")!=="clave,enviado,sesionId,usuario,version"||r.version!==1||r.usuario!==u||!id(r.sesionId)||typeof r.clave!=="string"||!/^cierre_[A-Za-z0-9_-]{8,80}$/.test(r.clave)||typeof r.enviado!=="boolean")throw falla();return r;}
  function leer(s){const raw=almacenamiento.getItem(clave(s.usuario));return raw===null?null:{raw,r:validar(JSON.parse(raw),s.usuario)};}
  function guardar(s,r){const raw=JSON.stringify(r);almacenamiento.setItem(clave(s.usuario),raw);if(almacenamiento.getItem(clave(s.usuario))!==raw)throw falla();return raw;}
  function vigente(s,raw){const actual=contexto();return actual.usuario===s.usuario&&actual.token===s.token&&actual.revision===s.revision&&almacenamiento.getItem(clave(s.usuario))===raw;}
  async function exclusivo(s,fn){
   if(typeof locks?.request!=="function")throw falla();
   return locks.request(clave(s.usuario),{mode:"exclusive"},()=>{
    const actual=contexto();
    if(actual.usuario!==s.usuario||actual.token!==s.token||actual.revision!==s.revision)throw falla();
    return fn();
   });
  }
  async function preparar(sesionId,solicitud){const s=contexto();return exclusivo(s,()=>{
   const r=validar({version:1,usuario:s.usuario,sesionId,clave:solicitud,enviado:false},s.usuario),anterior=leer(s);
   if(anterior){if(anterior.r.sesionId!==sesionId||anterior.r.clave!==solicitud)throw falla();return Object.freeze({...anterior.r});}
   guardar(s,r);return Object.freeze({...r});
  });}
  async function operar(s,enviar){
   const p=leer(s);if(!p)throw falla();let raw=p.raw;
   if(enviar){if(p.r.enviado)throw falla();p.r.enviado=true;raw=guardar(s,p.r);}
   const base="/conversaciones/sesiones/"+p.r.sesionId+"/cierres";
   if(!vigente(s,raw))throw falla();
   const respuesta=await api(enviar?base:base+"/recibos/"+p.r.clave,enviar?{method:"POST",body:JSON.stringify({confirmacion:"CERRAR_SESION",solicitudId:p.r.clave})}:{method:"GET"},Object.freeze({...s}));
   if(!vigente(s,raw))throw falla();
   const r=respuesta?.recibo;
   if(respuesta?.ok!==true||!r||r.usuarioId!==s.usuario||r.sesionId!==p.r.sesionId||r.cerrada!==true||!id(r.cierreId)||typeof r.creadoEn!=="string"||!Number.isFinite(Date.parse(r.creadoEn)))throw falla();
   // El recibo no modifica saldos, permisos de gasto ni otras intenciones.
   return Object.freeze({...r});
  }
  async function ejecutar(enviar){const s=contexto();return enviar?exclusivo(s,()=>operar(s,true)):operar(s,false);}
  return Object.freeze({preparar,leer:()=>{const s=contexto(),p=leer(s);return p?Object.freeze({...p.r}):null;},enviar:()=>ejecutar(true),recuperar:()=>ejecutar(false)});
 }
 if(typeof module!=="undefined"&&module.exports)module.exports={crear};
 if(root)root.crearRecuperacionCierreSesionPersonal=crear;
})(typeof window!=="undefined"?window:null);
