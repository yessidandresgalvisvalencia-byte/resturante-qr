"use strict";
const {evaluarMaterialidad}=require("./auditoriaRiesgo.service");
function evaluarMaterialidadHallazgo({scope,hallazgo,politica}={}){
 const no=(codigo)=>({estado:"NO_DETERMINADA",codigo,prioridadCualitativa:hallazgo?.control==="AF-C001"&&hallazgo?.estado==="HALLAZGO"?"ALTA":"NO_DETERMINADA"});
 if(!scope||!hallazgo||hallazgo.estado!=="HALLAZGO"||!politica)return no("POLITICA_O_HALLAZGO_NO_DISPONIBLE");
 const keys=["empresaId","sedeId","periodo","moneda"];
 if(keys.some(k=>typeof scope[k]!=="string"||!scope[k]||politica[k]!==scope[k]||hallazgo[k]!==scope[k])||scope.moneda!=="COP")return no("ALCANCE_NO_COINCIDE");
 if(politica.autorizada!==true||typeof politica.referencia!=="string"||!politica.referencia.trim()||typeof hallazgo.referenciaEvidencia!=="string"||!hallazgo.referenciaEvidencia.trim()||hallazgo.baseTipo!==politica.baseTipo||!["INGRESOS","ACTIVOS","GASTOS"].includes(politica.baseTipo))return no("EVIDENCIA_O_POLITICA_NO_ACREDITADA");
 const resultado=evaluarMaterialidad({diferenciaCentavos:hallazgo.diferenciaCentavos,baseCentavos:politica.baseCentavos,umbralPuntosBasicos:politica.umbralPuntosBasicos});
 if(resultado.estado==="NO_DETERMINADA")return no("DATOS_CUANTITATIVOS_INVALIDOS");
 return {...resultado,prioridadCualitativa:hallazgo.control==="AF-C001"?"ALTA":"REVISION_REQUERIDA",referenciaPolitica:politica.referencia,referenciaEvidencia:hallazgo.referenciaEvidencia,baseTipo:politica.baseTipo,permiteCerrarHallazgo:false};
}
module.exports={evaluarMaterialidadHallazgo};
