"use strict";
const mongoose=require("mongoose");
const falla=m=>Object.assign(new Error(m),{statusCode:409});
const normalizar=s=>s.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();
function nombre(v){if(typeof v!=="string"||!v.trim()||v.length>100||/[\x00-\x1f\x7f]/.test(v))throw falla("Indica explícitamente las dos cuentas propias del traspaso; no se usa efectivo ni ahorro por defecto.");return normalizar(v);}
// Solo extrae dirección expresada con preposiciones. Orden del catálogo no es dirección.
function interpretar(texto){
 const t=String(texto).normalize("NFKC").replace(/\s+/g," ").trim();
 const cuenta="(?:nequi|daviplata|bancolombia|efectivo|cuenta(?: de)? ahorros?|ahorro)";
 const menciones=[...t.matchAll(new RegExp("\\b"+cuenta+"\\b","gi"))];
 if(menciones.length!==2)return{cuentaOrigen:"",cuentaDestino:"",estado:"REQUIERE_REVISION",razonRevision:"Indica de qué cuenta propia salió y a cuál llegó; no infiero cuentas ni su dirección."};
 const patron=new RegExp("\\b(?:de|desde)\\s+(?:(?:mi|la)\\s+)?("+cuenta+")\\s+(?:a|hacia|para|en)\\s+(?:(?:mi|la)\\s+)?("+cuenta+")\\b","i"),m=patron.exec(t);
 if(!m||normalizar(m[1])===normalizar(m[2]))return{cuentaOrigen:"",cuentaDestino:"",estado:"REQUIERE_REVISION",razonRevision:"Indica dos cuentas propias distintas con origen y destino explícitos."};
 return{cuentaOrigen:normalizar(m[1]),cuentaDestino:normalizar(m[2]),estado:"LISTO",razonRevision:""};
}
function validar(x){
 if(!x||!["TRANSFERENCIA_PROPIA","AHORRO_ACTIVO"].includes(x.tipo)||!Number.isSafeInteger(x.montoMinor)||x.montoMinor<=0)throw falla("Traspaso requiere importe positivo entero exacto.");
 const origen=nombre(x.cuentaOrigen),destino=nombre(x.cuentaDestino);
 if(origen===destino)throw falla("El traspaso requiere cuentas propias distintas.");
 return{origen,destino,montoMinor:x.montoMinor};
}
function seleccionar(u,datos,cuentas){
 if(!mongoose.isObjectIdOrHexString(u)||!Array.isArray(cuentas)||cuentas.length>500)throw falla("No pude verificar las cuentas propias dentro de la capacidad admitida.");
 if(cuentas.some(c=>String(c.usuarioId)!==String(u)))throw falla("Las cuentas del traspaso no corresponden al propietario.");
 const buscar=n=>{const xs=cuentas.filter(c=>typeof c.nombre==="string"&&normalizar(c.nombre)===n);if(xs.length!==1)throw falla("Cada cuenta debe existir y quedar identificada sin ambigüedad; créala o revísala por su flujo propio.");return xs[0];};
 const cuentaOrigen=buscar(datos.origen),cuentaDestino=buscar(datos.destino);
 for(const c of [cuentaOrigen,cuentaDestino])if(!mongoose.isObjectIdOrHexString(c._id)||c.activa!==true||c.moneda!=="COP"||!Number.isSafeInteger(c.saldoMinor)||c.saldoMinor<0)throw falla("Cuenta inactiva o saldo no conciliable para traspaso.");
 if(String(cuentaOrigen._id)===String(cuentaDestino._id)||cuentaOrigen.saldoMinor<datos.montoMinor||BigInt(cuentaDestino.saldoMinor)+BigInt(datos.montoMinor)>BigInt(Number.MAX_SAFE_INTEGER))throw falla("Saldo insuficiente o fuera de rango para el traspaso.");
 return{cuentaOrigen,cuentaDestino};
}
function segmentos(texto){return String(texto).split(/\n+|;|\s+y\s+(?=(?:hoy|ayer|tambi[eé]n|despu[eé]s|luego|gast[eé]|gan[eé]|recib[ií]|pagu[eé]|compr[eé]|prest[eé]))/i).map(x=>x.trim()).filter(Boolean);}
function verificarProcedencia(texto,x){
 if(typeof texto!=="string"||!texto.trim()||texto.length>5000)throw falla("Conserva el texto original del traspaso para revisar su dirección.");
 const interpretarSegmento=require("./interpreteFinanciero.service").interpretarSegmento;
 const xs=segmentos(texto).map(interpretarSegmento).filter(r=>r&&r.tipo===x.tipo&&r.montoMinor===x.montoMinor);
 if(xs.length!==1||xs[0].estado!=="LISTO"||normalizar(xs[0].cuentaOrigen)!==nombre(x.cuentaOrigen)||normalizar(xs[0].cuentaDestino)!==nombre(x.cuentaDestino))throw falla("Origen y destino no coinciden inequívocamente con el texto original; conserva el borrador y revisa el traspaso.");
}
async function resolver(u,x,session,textoOriginal){
 const datos=validar(x);
 verificarProcedencia(textoOriginal,x);
 if(!session?.inTransaction())throw falla("Las cuentas del traspaso requieren una transacción verificable.");
 const cuentas=await require("../models/cuentaFinanciera.model").find({usuarioId:u}).limit(501).maxTimeMS(5000).session(session).lean();
 const seleccion=seleccionar(u,datos,cuentas),ciclo=require("./cicloCuentaPersonal.service");
 await ciclo.verificarCuenta(u,seleccion.cuentaOrigen,{session});await ciclo.verificarCuenta(u,seleccion.cuentaDestino,{session});
 return seleccion;
}
module.exports={interpretar,validar,seleccionar,resolver,normalizar,segmentos,verificarProcedencia};
