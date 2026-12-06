"use strict";
// Pure lifecycle evaluation. Persistence and scheduling are separate concerns.
function evaluarSeguimiento(anterior,actual){
 const keys=["empresaId","sedeId","cuentaId","periodo","moneda","control","version","identidadHallazgo"];
 const conservar=codigo=>({estado:"PENDIENTE_VERIFICACION",codigo});
 if(!anterior||anterior.estado!=="HALLAZGO"||!actual)return conservar("EVIDENCIA_NO_DISPONIBLE");
 if(keys.some(k=>typeof anterior[k]!=="string"||!anterior[k]||anterior[k]!==actual[k]))return conservar("EVIDENCIA_NO_COMPARABLE");
 const antes=Date.parse(anterior.capturadoAt),despues=Date.parse(actual.capturadoAt);
 if(!Number.isFinite(antes)||!Number.isFinite(despues)||despues<=antes)return conservar("EVIDENCIA_NO_POSTERIOR");
 if(actual.estado==="HALLAZGO")return {estado:"PERSISTE",codigo:"HALLAZGO_REITERADO"};
 if(actual.estado!=="SATISFACTORIO"||actual.coberturaCompleta!==true||actual.verificacionEspecifica!==true||typeof actual.referenciaEvidencia!=="string"||!actual.referenciaEvidencia)return conservar("RESOLUCION_NO_ACREDITADA");
 return {estado:"RESOLUCION_VERIFICADA_EN_ALCANCE",codigo:"CONTROL_ESPECIFICO_SATISFACTORIO",referenciaEvidencia:actual.referenciaEvidencia};
}
module.exports={evaluarSeguimiento};
