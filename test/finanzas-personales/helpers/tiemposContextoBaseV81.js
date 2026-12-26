"use strict";
const {performance}=require('node:perf_hooks');
const FASES=Object.freeze(['INICIO','IDENTIDADES','LEGADO','SERVIDOR','VALIDACIONES','CARRERA','REPLAY','ROTACION','COMPENSACIONES','ROLLBACK','INTEGRIDAD','TAMPER','FIN','CIERRE']);
function crear({ahora=()=>performance.now(),emitir=r=>console.log('FP_M009_FASE',JSON.stringify(r))}={}){
 const inicio=ahora();let previo=inicio,secuencia=0;
 return fase=>{if(!FASES.includes(fase))throw TypeError('Fase inválida');const fin=ahora();if(!Number.isFinite(fin)||fin<previo)throw Error('Reloj inválido');const r={version:1,caso:'M009',fase,secuencia:++secuencia,ms:fin-inicio,tramoMs:fin-previo,certificaPruebas:false,autorizaProduccion:false};previo=fin;try{emitir(r);}catch{}return r;};
}
module.exports={crear,FASES};
