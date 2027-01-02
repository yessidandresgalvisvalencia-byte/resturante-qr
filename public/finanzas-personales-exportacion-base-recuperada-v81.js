"use strict";
(function(root){
 const fallo=()=>Error("Recuperación sin revalidar: conserva o descarga la copia original antes de exportar evidencias activas"),hex=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x),campos=(x,s)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).sort().join(",")===s,bytes=s=>new TextEncoder().encode(s).length;
 function crear({almacenamiento,control,usuarioDeToken,digerir}){
  const usuario=t=>{const u=usuarioDeToken(t);if(typeof u!=="string"||!/^[a-f0-9]{24}$/.test(u))throw fallo();return u;},raiz=u=>"gruk.fp.baseCuarentena.v1:"+u;
  const comprobar=(v,pares)=>{if(!v()||pares.some(([k,r])=>almacenamiento.getItem(k)!==r))throw fallo();};
  async function original(t,v=()=>true){
   const u=usuario(t),k=raiz(u),marca=almacenamiento.getItem(k),raw=almacenamiento.getItem(k+":original");if(typeof marca!=="string"||bytes(marca)>4096||typeof raw!=="string"||bytes(raw)>8*1024*1024)throw fallo();const m=JSON.parse(marca);
   if(!campos(m,"huella,usuarioId,version")||m.version!==1||m.usuarioId!==u||!hex(m.huella)||await digerir(raw)!==m.huella)throw fallo();const pares=[[k,marca],[k+":original",raw]];comprobar(v,pares);return{usuarioId:u,raw,huella:m.huella,estable:()=>v()&&pares.every(([k,r])=>almacenamiento.getItem(k)===r)};
  }
  async function preparar(t,v=()=>true){
   const u=usuario(t),k=raiz(u),pares=[k,k+":original",k+":instalacion",k+":acuse"].map(k=>[k,almacenamiento.getItem(k)]);
   if(pares.every(([,r])=>r===null)){comprobar(v,pares);return()=>v()&&pares.every(([k,r])=>almacenamiento.getItem(k)===r);}
   if(pares.some(([,r])=>typeof r!=="string")||bytes(pares[2][1])>4096||bytes(pares[3][1])>4096)throw fallo();
   const o=await original(t,v),i=JSON.parse(pares[2][1]),a=JSON.parse(pares[3][1]),p=JSON.parse(o.raw),version=p.version==="FP_BASE_CIERRES_PORTABLE_V2"?2:p.version==="FP_BASE_PORTABLE_V1"?1:null;
   if(version===null||p.usuarioId!==u||p.alcance!==(version===2?"SOLICITUDES_RECIBOS_Y_CIERRES_BASE_V81":"SOLO_SOLICITUDES_RECIBOS_BASE_V81")||!campos(i,"controlAntes,estado,huellaPaquete,huellaPlan,usuarioId,version")||!campos(a,"estado,huellaPaquete,huellaPlan,usuarioId,version")||i.version!==version||a.version!==version||i.usuarioId!==u||a.usuarioId!==u||i.huellaPaquete!==o.huella||a.huellaPaquete!==o.huella||!hex(i.huellaPlan)||a.huellaPlan!==i.huellaPlan||i.estado!=="INCIERTA"||a.estado!=="INSTALADA"||![null,"[]"].includes(i.controlAntes))throw fallo();
   const estable=()=>v()&&o.estable()&&pares.every(([k,r])=>almacenamiento.getItem(k)===r)&&control().hayCuarentenaBase(t)===false;
   if(!estable())throw fallo();return estable;
  }
  return{preparar,original};
 }
 const api={crear};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ExportacionBaseRecuperadaV81Personal=api;
})(typeof window!=="undefined"?window:globalThis);
