"use strict";
// Estado puro por propietario. La restauración repone el estado inmediatamente anterior
// a la anulación exacta; conserva el original y no afecta cuentas financieras.
const TIPOS=new Set(["INGRESO","GASTO","CORRECCION","ANULACION","RESTAURACION","CIERRE_RESTITUCION","CIERRE_BASE"]);
function montoValido(v,cero=false){if(typeof v!=="bigint"||v<0n||!cero&&v===0n)throw new TypeError("El monto debe ser BigInt positivo en centavos");}
function reconstruirEstado(eventos,usuarioId){
 if(!Array.isArray(eventos)||typeof usuarioId!=="string"||!usuarioId)throw new TypeError("Entrada inválida");
 const actuales=new Map(),ciclos=new Map(),anulaciones=new Map(),ids=new Set();
 for(const e of eventos){
  if(!e||e.userId!==usuarioId||typeof e.id!=="string"||!e.id||ids.has(e.id)||!TIPOS.has(e.tipo))throw new TypeError("Evento duplicado, ajeno o inválido");ids.add(e.id);
  if(e.tipo==="CIERRE_BASE"){require("./contratoCierreBaseV81.service").validarEvento(e);continue;}
  if(e.tipo==="INGRESO"||e.tipo==="GASTO"){montoValido(e.montoCentavos);actuales.set(e.id,{tipo:e.tipo,montoCentavos:e.montoCentavos,cicloId:e.id});ciclos.set(e.id,e.id);continue;}
  if(typeof e.corrigeId!=="string"||typeof e.motivo!=="string"||!e.motivo.trim())throw new TypeError("Referencia o motivo inválidos");
  if(e.tipo==="CORRECCION"){
   const actual=actuales.get(e.corrigeId);if(!actual||!["INGRESO","GASTO"].includes(e.tipoCorregido))throw new TypeError("Referencia de corrección inexistente o inactiva");montoValido(e.montoCentavos);actuales.set(e.corrigeId,{...actual,tipo:e.tipoCorregido,montoCentavos:e.montoCentavos});continue;
  }
  montoValido(e.montoCentavos,true);if(e.montoCentavos!==0n)throw new TypeError("La anulación/restauración no debe crear importes");
  if(e.tipo==="ANULACION"){
   const original=ciclos.get(e.corrigeId),actual=actuales.get(original);if(!actual||actual.cicloId!==e.corrigeId)throw new TypeError("Anulación inexistente, repetida o referencia de ciclo obsoleta");
   anulaciones.set(e.id,{original,anterior:{...actual},hash:e.hashActual,timestamp:e.timestamp,activa:true});actuales.delete(original);continue;
  }
  const anulacion=anulaciones.get(e.corrigeId);
  if(e.tipo==="CIERRE_RESTITUCION"){
   if(!anulacion||e.confirmacion!==true||e.anulacionHash!==anulacion.hash||typeof e.motivoCierre!=="string"||e.motivoCierre.trim()!==e.motivoCierre||e.motivoCierre.length<8||e.motivoCierre.length>240||/[\x00-\x1f\x7f]/.test(e.motivoCierre)||!Number.isFinite(Date.parse(e.timestamp))||Date.parse(e.timestamp)<Date.parse(anulacion.timestamp))throw new TypeError("Cierre sin solicitud de restitución propia verificable");
   continue;
  }
  if(!anulacion?.activa||!Number.isFinite(Date.parse(e.timestamp))||!Number.isFinite(Date.parse(anulacion.timestamp))||Date.parse(e.timestamp)<Date.parse(anulacion.timestamp)||actuales.has(anulacion.original)||e.confirmacion!==true||typeof e.anulacionHash!=="string"||!/^[a-f0-9]{64}$/.test(e.anulacionHash)||anulacion.hash!==e.anulacionHash)throw new TypeError("Restauración sin anulación exacta vigente o confirmación");
  actuales.set(anulacion.original,{...anulacion.anterior,cicloId:e.id});ciclos.set(e.id,anulacion.original);anulacion.activa=false;
 }
 return {actuales,anulaciones};
}
function proyectarLedger(eventos,usuarioId){
 const {actuales}=reconstruirEstado(eventos,usuarioId);
 let ingresosCentavos=0n,gastosCentavos=0n;for(const e of actuales.values()){if(e.tipo==="INGRESO")ingresosCentavos+=e.montoCentavos;else gastosCentavos+=e.montoCentavos;}
 return Object.freeze({ingresosCentavos,gastosCentavos,saldoCentavos:ingresosCentavos-gastosCentavos,movimientosActivos:actuales.size});
}
// Solo C2: el servicio debe verificar antes hashes/cabeza/snapshot del propietario.
function seleccionarAnulacionesRestaurables(eventos,usuarioId){
 const {anulaciones}=reconstruirEstado(eventos,usuarioId),porId=new Map(eventos.map(e=>[e.id,e]));
 return Object.freeze([...anulaciones.entries()].filter(([,a])=>a.activa).map(([id,a])=>{
  const e=porId.get(id);
  return Object.freeze({anulacionId:id,anulacionHash:e.hashActual,versionAnulacion:e.version,originalId:a.original,tipoRestituido:a.anterior.tipo,montoCentavos:a.anterior.montoCentavos.toString(),fechaAnulacion:e.fechaContable,timestampAnulacion:e.timestamp,motivoAnulacion:e.motivo});
 }).sort((a,b)=>b.versionAnulacion-a.versionAnulacion));
}
module.exports={proyectarLedger,seleccionarAnulacionesRestaurables};
