"use strict";
const assert=require("node:assert/strict");
// Las metas coordinan escritores mediante el cursor mutable, sin anexar ledger ni mover caja.
function afirmarMetaSinCaja(actual,antes,usuarioId,operaciones){
 assert.ok(Number.isSafeInteger(operaciones)&&operaciones>0);
 const previo=antes.cursor||{_id:String(usuarioId),revisionCompatibilidad:0,secuencia:0,hashActual:"0".repeat(64)};
 assert.equal(previo._id,String(usuarioId));assert.ok(Number.isSafeInteger(previo.revisionCompatibilidad));
 assert.deepEqual(actual.cursor,{...previo,revisionCompatibilidad:previo.revisionCompatibilidad+operaciones});
 const {cursor:controlActual,...finanzasActuales}=actual,{cursor:controlAnterior,...finanzasAnteriores}=antes;
 assert.deepEqual(finanzasActuales,finanzasAnteriores);
}
module.exports={afirmarMetaSinCaja};
