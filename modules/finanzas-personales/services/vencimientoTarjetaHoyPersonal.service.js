"use strict";
const formato=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Bogota",year:"numeric",month:"2-digit",day:"2-digit"});
function partes(ahora){if(!(ahora instanceof Date)||!Number.isFinite(+ahora))throw new TypeError("Corte inválido");const p=Object.fromEntries(formato.formatToParts(ahora).map(x=>[x.type,x.value]));return{y:+p.year,m:+p.month,d:+p.day};}
function fecha(t,y,m){return new Date(Date.UTC(y,m-1,Math.min(t.diaPago,new Date(Date.UTC(y,m,0)).getUTCDate()),5));}
function vencimientoTarjeta(t,ahora){if(!Number.isSafeInteger(t?.diaPago)||t.diaPago<1||t.diaPago>31)throw new TypeError("Día de tarjeta inválido");const p=partes(ahora),f=fecha(t,p.y,p.m);return +f<Date.UTC(p.y,p.m-1,p.d,5)?fecha(t,p.m===12?p.y+1:p.y,p.m===12?1:p.m+1):f;}
function tarjetasVencenHoySinConfirmar(tarjetas,ahora){if(!Array.isArray(tarjetas))throw new TypeError("Listado de tarjetas inválido");const p=partes(ahora),hoy=Date.UTC(p.y,p.m-1,p.d,5);return tarjetas.filter(t=>t?.tipo==="TARJETA_CREDITO"&&t.activa===true&&Number.isSafeInteger(t.saldoMinor)&&t.saldoMinor>0&&Number.isSafeInteger(t.diaPago)&&t.diaPago>=1&&t.diaPago<=31&&+fecha(t,p.y,p.m)===hoy).map(t=>({id:String(t._id),concepto:"Pago tarjeta "+t.nombre,motivo:"CICLO_DE_HOY_NO_CONFIRMADO"}));}
module.exports={vencimientoTarjeta,tarjetasVencenHoySinConfirmar};
