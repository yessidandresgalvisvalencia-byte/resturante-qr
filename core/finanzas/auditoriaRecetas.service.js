"use strict";
const {cents}=require("./dineroExacto");
function auditarRecetas({scope,snapshot}={}){
 const r=(estado,codigo,evidencia={})=>({control:"AF-C015",version:"1.0.0",estado,codigo,evidencia});
 if(!scope||snapshot?.completo!==true||!Array.isArray(snapshot.registros)||!Array.isArray(snapshot.sedes))return r("NO_EVALUABLE","RECETAS_NO_ACREDITADAS");
 const keys=["empresaId","sedeId","restaurantId","corte"];
 if(keys.some(k=>typeof scope[k]!=="string"||!scope[k]||snapshot[k]!==scope[k])||!Number.isFinite(Date.parse(scope.corte)))return r("ERROR","SCOPE_INVALIDO");
 if(snapshot.sedes.length!==1||snapshot.sedes[0]?.empresaId!==scope.empresaId||snapshot.sedes[0]?.sedeId!==scope.sedeId||snapshot.sedes[0]?.restaurantId!==scope.restaurantId)return r("NO_EVALUABLE","RESTAURANTE_SIN_SEDE_EXCLUSIVA");
 const ids=new Set(),hallazgos=[],pendientes=[];
 for(const v of snapshot.registros){
  if(!v||v.restaurantId!==scope.restaurantId||v.activa!==true||typeof v.id!=="string"||!v.id||ids.has(v.id))return r("ERROR","REGISTRO_INVALIDO");
  ids.add(v.id);
  try{
   const [mp,mo,ci,total]=[v.materiaPrima,v.manoObra,v.cis,v.costoTotal].map(x=>cents(x));
   if([mp,mo,ci,total].some(x=>x<0n)){hallazgos.push({id:v.id,codigo:"COSTO_NEGATIVO"});continue;}
   if(mp+mo+ci!==total)hallazgos.push({id:v.id,codigo:"TOTAL_COMPONENTES_INCONSISTENTE",diferenciaCentavos:String(total-mp-mo-ci)});
   if(!Number.isSafeInteger(v.porciones)||v.porciones<=0){pendientes.push({id:v.id,codigo:"PORCIONES_NO_ACREDITADAS"});continue;}
   const porcion=cents(v.costoPorPorcion),n=BigInt(v.porciones);
   if(porcion<0n)hallazgos.push({id:v.id,codigo:"COSTO_PORCION_NEGATIVO"});
   else if(total%n===0n&&porcion!==total/n)hallazgos.push({id:v.id,codigo:"COSTO_PORCION_INCONSISTENTE"});
   else if(total%n!==0n)pendientes.push({id:v.id,codigo:"POLITICA_REDONDEO_NO_ACREDITADA"});
  }catch{pendientes.push({id:v.id,codigo:"PRECISION_O_COSTO_NO_ACREDITADO"});}
 }
 return r(hallazgos.length?"HALLAZGO":"NO_EVALUABLE",hallazgos.length?"INCONSISTENCIAS_COSTOS_REGISTRADOS":"COSTO_REAL_NO_CERTIFICADO",{alcance:"ARITMETICA_DE_RECETAS_REGISTRADAS_NO_COSTO_REAL_PRODUCCION",registros:ids.size,hallazgos,pendientes});
}
module.exports={auditarRecetas};
