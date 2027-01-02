"use strict";
const {fechaVerificable}=require("./fechaPersonal.service");
// Selectores civiles de Colombia; instantes/Date conservan el contrato histórico.
function periodoHistorial({desde,hasta}={}){
 const leer=v=>{const civil=typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v);const d=civil?fechaVerificable(v):typeof v==="string"||v instanceof Date?new Date(v):null;if(!d||!Number.isFinite(+d))throw new TypeError("Fecha de historial inválida");return d;};
 const inicio=desde===undefined?null:leer(desde),fin=hasta===undefined?null:leer(hasta);
 if(inicio&&fin&&+inicio>+fin)throw new TypeError("Rango de fechas inválido");
 if(fin){if(typeof hasta==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(hasta))fin.setUTCDate(fin.getUTCDate()+1);
 else{fin.setUTCHours(23,59,59,999);fin.setTime(+fin+1);}}
 return {desde:inicio?inicio.toISOString():"0001-01-01T00:00:00.000Z",hasta:fin?fin.toISOString():"9999-12-31T23:59:59.999Z"};
}
module.exports={periodoHistorial};
