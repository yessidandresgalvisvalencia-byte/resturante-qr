"use strict";
(function(root){
 const portable=typeof module!=="undefined"&&module.exports?require("./finanzas-personales-diario-portable"):root.CopiaDiarioManualPersonal;
 const falla=()=>Error("Copia de cierres no verificable; conserva archivo y originales.");
 function crear({cierres,sesion,crypto=root.crypto}={}){
  if(!portable?.crear||typeof sesion!=="function"||!["extraerArchivos","planRecuperacionArchivos","recuperarArchivos"].every(k=>typeof cierres?.[k]==="function"))throw falla();
  const preparados=new WeakMap();
  function contexto(){const s=sesion();if(!s||! /^[a-f0-9]{24}$/.test(s.usuario)||typeof s.usuario!=="string"||typeof s.token!=="string"||!s.token||!Number.isSafeInteger(s.revision)||s.revision<0)throw falla();return{usuario:s.usuario,token:s.token,revision:s.revision};}
  function vigente(s){try{const a=contexto();return a.usuario===s.usuario&&a.token===s.token&&a.revision===s.revision;}catch{return false;}}
  function exigir(s){if(!vigente(s))throw falla();}
  function motor(s){return portable.crear({crypto,diario:{
   extraer:()=>{exigir(s);const p=cierres.extraerArchivos();if(p.usuarioId!==s.usuario)throw falla();return p;},
   planRecuperacion:(t,p)=>{exigir(s);if(p.usuarioId!==s.usuario)throw falla();return cierres.planRecuperacionArchivos(p);},
   recuperar:(t,p,plan,confirmacion)=>{exigir(s);return cierres.recuperarArchivos(p,plan,confirmacion);}
  }});}
  async function exportar(frase){const s=contexto();return motor(s).exportar(s.token,frase,()=>vigente(s));}
  async function abrir(archivo,frase){
   const s=contexto(),dato=await motor(s).abrir(s.token,archivo,frase,()=>vigente(s));exigir(s);
   const vista=Object.freeze({usuarioId:s.usuario,archivos:dato.plan.archivos,soloReferencias:true});
   preparados.set(vista,{s,dato});return vista;
  }
  async function recuperar(vista,confirmacion){
   const v=vista&&preparados.get(vista);if(!v||confirmacion!=="RECUPERAR_ARCHIVOS_SIN_REENVIAR")throw falla();
   exigir(v.s);const r=await motor(v.s).recuperar(v.s.token,v.dato,confirmacion,()=>vigente(v.s));exigir(v.s);return r;
  }
  return Object.freeze({exportar,abrir,recuperar});
 }
 const api={crear};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CopiaCierresPersonal=api;
})(typeof window!=="undefined"?window:globalThis);
