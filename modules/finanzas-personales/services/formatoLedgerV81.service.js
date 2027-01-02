"use strict";
const error=()=>Object.assign(Error("Formato persistido del ledger V81 no compatible; conserva originales y revisa el lector"),{statusCode:409,codigo:"FORMATO_LEDGER_V81_NO_COMPATIBLE"});
const EVENTO=new Set(["_id","usuarioId","eventId","version","tipo","montoCentavos","fechaContable","timestamp","corrigeId","motivo","tipoCorregido","hashAnterior","hashActual","anulacionHash","confirmacion","motivoCierre","auditoriaContexto","solicitudBaseOriginal","id","userId"]);
const CABEZA=new Set(["_id","usuarioId","version","hashActual","createdAt","updatedAt","__v"]);
function campos(x,admitidos){if(!x||typeof x!=="object"||Array.isArray(x)||![Object.prototype,null].includes(Object.getPrototypeOf(x))||Object.keys(x).some(k=>!admitidos.has(k)))throw error();}
function exigirEvento(x){campos(x,EVENTO);
 // Alias de eventos usados por lectores anteriores/fixtures: solo duplicados exactos, nunca otra identidad.
 if(Object.hasOwn(x,"id")&&x.id!==x.eventId||Object.hasOwn(x,"userId")&&String(x.userId)!==String(x.usuarioId))throw error();
}
function exigirCabeza(x){campos(x,CABEZA);}
module.exports={exigirEvento,exigirCabeza};
