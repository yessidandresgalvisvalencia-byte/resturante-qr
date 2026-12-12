"use strict";
const Base=require("../../../public/finanzas-personales-solicitud-base-v81"),{fechaVerificable,diaCivilBogota}=require("./fechaPersonal.service");
const error=()=>Object.assign(Error("Confirma solicitud original, fecha y motivo exactos para cerrar sin aplicar"),{statusCode:400}),campos=(x,s)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join(",")===s;
function validarEvento(e){
 if(e?.tipo!=="CIERRE_BASE"||e.montoCentavos!==0n||e.confirmacion!==true||[e.corrigeId,e.motivo,e.tipoCorregido].some(x=>x!==undefined&&x!==null)||e.anulacionHash!==undefined||typeof e.timestamp!=="string"||typeof e.solicitudBaseOriginal!=="string"||Buffer.byteLength(e.solicitudBaseOriginal,"utf8")>4096||typeof e.motivoCierre!=="string"||e.motivoCierre.trim()!==e.motivoCierre||e.motivoCierre.length<8||e.motivoCierre.length>240||/[\x00-\x1f\x7f]/.test(e.motivoCierre))throw error();
 let b;try{b=JSON.parse(e.solicitudBaseOriginal);}catch{throw error();}const f=fechaVerificable(e.timestamp);if(!Base.validar({path:Base.ruta,body:b})||JSON.stringify(b)!==e.solicitudBaseOriginal||b.id!==e.id||!f||e.fechaContable!==new Date(diaCivilBogota(f)).toISOString().slice(0,10)||+f<Date.parse(b.timestamp))throw error();return b;
}
function validar(input,ahora=Date.now()){
 if(!campos(input,"confirmacionCierre,fechaContable,motivoCierre,solicitud,timestamp")||input.confirmacionCierre!==true||!Number.isFinite(ahora)||!Base.validar({path:Base.ruta,body:input.solicitud},ahora))throw error();
 const e={id:input.solicitud.id,tipo:"CIERRE_BASE",montoCentavos:0n,fechaContable:input.fechaContable,timestamp:input.timestamp,solicitudBaseOriginal:JSON.stringify(input.solicitud),motivoCierre:input.motivoCierre,confirmacion:true};validarEvento(e);if(Date.parse(e.timestamp)>ahora)throw error();return Object.freeze(e);
}
module.exports={validar,validarEvento};
