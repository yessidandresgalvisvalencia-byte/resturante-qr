"use strict";
// Aggregate attendance evidence only; no employee identifiers or biometrics in reports.
const CATALOG_LABORAL=Object.freeze([
 ["AO-C013","Marcaciones de asistencia completas"],
 ["AO-C014","Duración de presencia registrada"],
 ["AO-C015","Intervalos de asistencia superpuestos"],
 ["AO-C016","Operaciones de venta por hora de presencia"]
].map(([id,nombre])=>Object.freeze({id,nombre,fuente:"AsistenciaLaboral"})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v.replace(/Z$/,v.includes(".")?"Z":".000Z");
function evaluarLaboral({scope,snapshots}={}){
 const result=(c,estado,codigo,evidencia={})=>({control:c.id,version:"1.0.0",fuente:c.fuente,estado,codigo,evidencia});
 const all=(estado,codigo)=>CATALOG_LABORAL.map(c=>result(c,estado,codigo));
 const s=snapshots?.AsistenciaLaboral;
 if(!scope||!oid(scope.empresaId)||!oid(scope.sedeId)||!["desde","hasta","corte"].every(k=>iso(scope[k]))||Date.parse(scope.desde)>=Date.parse(scope.hasta)||Date.parse(scope.hasta)>Date.parse(scope.corte)||Date.parse(scope.hasta)-Date.parse(scope.desde)>32*86400000)return all("ERROR","ALCANCE_INVALIDO");
 if(s?.completo!==true||!Array.isArray(s.registros))return all("NO_EVALUABLE","ASISTENCIA_NO_ACREDITADA");
 const keys=["empresaId","sedeId","desde","hasta","corte"];
 if(keys.some(k=>scope[k]!==s[k])||s.registros.length>5000)return all("ERROR","SNAPSHOT_INVALIDO");
 const inicio=Date.parse(scope.desde),fin=Date.parse(scope.hasta),corte=Date.parse(scope.corte),ids=new Set(),grupos=new Map();
 let incompletas=0,invalidas=0,intervalos=0,superpuestos=0,ms=0;
 for(const v of s.registros){
  if(!v||v.empresaId!==scope.empresaId||v.sedeId!==scope.sedeId||!oid(v.id)||ids.has(v.id)||!oid(v.empleadoId))return all("ERROR","REGISTRO_INVALIDO");
  ids.add(v.id);
  if(!iso(v.entradaReal)){invalidas++;continue;}
  const entrada=Date.parse(v.entradaReal);
  if(entrada>=fin||entrada>corte){invalidas++;continue;}
  if(v.salidaReal==null||v.salidaReal===""){incompletas++;continue;}
  if(!iso(v.salidaReal)){invalidas++;continue;}
  const salida=Date.parse(v.salidaReal);
  if(salida<=entrada||salida>corte){invalidas++;continue;}
  if(salida<=inicio)continue;
  const a=Math.max(inicio,entrada),b=Math.min(fin,salida);
  if(b<=a)continue;
  const g=grupos.get(v.empleadoId)||[];g.push([a,b]);grupos.set(v.empleadoId,g);intervalos++;
 }
 for(const g of grupos.values()){
  g.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  let a=g[0][0],b=g[0][1];
  for(const [x,y] of g.slice(1)){if(x<b){superpuestos++;b=Math.max(b,y);}else{ms+=b-a;a=x;b=y;}}
  ms+=b-a;
 }
 if(!ids.size)return all("NO_EVALUABLE","SIN_REGISTROS");
 const base={registros:ids.size,intervalosValidos:intervalos,incompletas,invalidas,superpuestos,alcance:"PRESENCIA_REGISTRADA_NO_TRABAJO_EFECTIVO_NI_NOMINA"};
 const c=CATALOG_LABORAL;
 const out=[result(c[0],incompletas||invalidas?"OBSERVACION":"MEDIDO","INTEGRIDAD_MARCACIONES",base),
  result(c[1],incompletas||invalidas?"NO_EVALUABLE":intervalos?"MEDIDO":"NO_EVALUABLE","PRESENCIA_REGISTRADA",{...base,milisegundosPresenciaParcial:String(ms)}),
  result(c[2],superpuestos?"OBSERVACION":incompletas||invalidas?"NO_EVALUABLE":"MEDIDO","SUPERPOSICION_REGISTRADA",base)];
 const v=snapshots?.Venta;
 if(incompletas||invalidas||superpuestos||ms===0||v?.completo!==true||!Array.isArray(v.registros)||v.registros.length>5000||keys.some(k=>v[k]!==scope[k]))return [...out,result(c[3],"NO_EVALUABLE","BASE_DE_PRESENCIA_O_VENTAS_INSUFICIENTE")];
 const vids=new Set();
 for(const row of v.registros){if(!row||row.empresaId!==scope.empresaId||row.sedeId!==scope.sedeId||!oid(row.id)||vids.has(row.id)||!iso(row.fecha)||Date.parse(row.fecha)<inicio||Date.parse(row.fecha)>=fin||!["pagada","pendiente","anulada"].includes(row.estado))return [...out,result(c[3],"ERROR","VENTA_INVALIDA")];vids.add(row.id);}
 const ventas=v.registros.filter(row=>row.estado==="pagada").length;
 return [...out,result(c[3],"MEDIDO","RAZON_DESCRIPTIVA_SIN_OBJETIVO",{ventasPagadasRegistradas:ventas,milisegundosPresencia:String(ms),ventasPorHoraMilesimas:String(BigInt(ventas)*3600000000n/BigInt(ms)),alcance:"RAZON_AGREGADA_NO_PRODUCTIVIDAD_INDIVIDUAL_NI_CAUSALIDAD"})];
}
module.exports={CATALOG_LABORAL,evaluarLaboral};
