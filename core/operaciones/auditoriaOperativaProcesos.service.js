"use strict";
// Process mining foundation: no inference from generic updatedAt timestamps.
// Events must originate from an independently authorized, complete event snapshot.
const CATALOG_PROCESOS=Object.freeze([
 ["AO-C017","Integridad de secuencia operativa"],
 ["AO-C018","Tiempo de espera hasta inicio"],
 ["AO-C019","Tiempo de preparación"],
 ["AO-C020","Tiempo de entrega después de preparación"],
 ["AO-C021","Tiempo total de ciclo"],
 ["AO-C022","Cumplimiento de plazo registrado"],
 ["AO-C023","Etapa con mayor duración acumulada observada"],
 ["AO-C024","Casos con secuencia incompleta"]
].map(([id,nombre])=>Object.freeze({id,nombre,fuente:"EventosProceso"})));
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const iso=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const etapas=["CREADO","PREPARANDO","LISTO","ENTREGADO"];
function evaluarProcesos({scope,snapshots}={}){
 const result=(i,estado,codigo,evidencia={})=>({control:CATALOG_PROCESOS[i].id,version:"1.0.0",fuente:"EventosProceso",estado,codigo,evidencia});
 const all=(e,c)=>CATALOG_PROCESOS.map((_,i)=>result(i,e,c));
 if(!scope||!oid(scope.empresaId)||!oid(scope.sedeId)||!["desde","hasta","corte"].every(k=>iso(scope[k]))||Date.parse(scope.desde)>=Date.parse(scope.hasta)||Date.parse(scope.hasta)>Date.parse(scope.corte)||Date.parse(scope.hasta)-Date.parse(scope.desde)>32*86400000)return all("ERROR","ALCANCE_INVALIDO");
 const s=snapshots?.EventosProceso;
 if(s?.completo!==true||!Array.isArray(s.registros))return all("NO_EVALUABLE","EVENTOS_NO_ACREDITADOS");
 if(["empresaId","sedeId","desde","hasta","corte"].some(k=>s[k]!==scope[k])||s.registros.length>5000)return all("ERROR","SNAPSHOT_INVALIDO");
 const desde=Date.parse(scope.desde),hasta=Date.parse(scope.hasta),corte=Date.parse(scope.corte),ids=new Set(),casos=new Map();
 for(const e of s.registros){
  if(!e||e.empresaId!==scope.empresaId||e.sedeId!==scope.sedeId||!oid(e.id)||ids.has(e.id)||!oid(e.casoId)||!etapas.includes(e.etapa)||!iso(e.fecha)||Date.parse(e.fecha)>corte||!Number.isSafeInteger(e.secuencia)||e.secuencia<0)return all("ERROR","EVENTO_INVALIDO");
  ids.add(e.id);const list=casos.get(e.casoId)||[];list.push(e);casos.set(e.casoId,list);
 }
 if(!casos.size)return all("NO_EVALUABLE","SIN_CASOS");
 const duraciones=[[],[],[],[]];let invalidos=0,incompletos=0,completos=0,fuera=0,plazos=0,incumplidos=0;
 for(const list of casos.values()){
  list.sort((a,b)=>a.secuencia-b.secuencia);
  if(list[0].etapa!=="CREADO"||list[0].secuencia!==0){invalidos++;continue;}
  const inicio=Date.parse(list[0].fecha);
  if(inicio<desde||inicio>=hasta){fuera++;continue;}
  if(list.length>4||list.some((e,i)=>e.secuencia!==i||e.etapa!==etapas[i]||(i>0&&Date.parse(e.fecha)<Date.parse(list[i-1].fecha)))){invalidos++;continue;}
  if(list.length!==4){incompletos++;continue;}
  completos++;
  const tiempos=list.map(e=>Date.parse(e.fecha));
  for(let i=0;i<3;i++)duraciones[i].push(tiempos[i+1]-tiempos[i]);
  const ciclo=tiempos[3]-tiempos[0];duraciones[3].push(ciclo);
  const plazo=list[0].plazoMs;
  if(Number.isSafeInteger(plazo)&&plazo>0){plazos++;if(ciclo>plazo)incumplidos++;}
 }
 const base={casos:casos.size,completos,incompletos,invalidos,fuera,alcance:"COHORTE_CREADA_EN_PERIODO_OBSERVADA_HASTA_CORTE"};
 const out=[result(0,invalidos?"OBSERVACION":"MEDIDO","SECUENCIA_REGISTRADA",base)];
 for(let i=0;i<4;i++){
  if(!completos||invalidos||fuera){out.push(result(i+1,"NO_EVALUABLE","COHORTE_NO_VALIDADA",base));continue;}
  const a=duraciones[i].sort((x,y)=>x-y),sum=a.reduce((x,y)=>x+BigInt(y),0n);
  out.push(result(i+1,"MEDIDO","DURACION_CASOS_COMPLETOS",{...base,sumaMs:String(sum),promedioMs:String(sum/BigInt(a.length)),p50Ms:a[Math.ceil(a.length*.5)-1],p95Ms:a[Math.ceil(a.length*.95)-1]}));
 }
 out.push(plazos&&plazos===completos&&!invalidos&&!fuera&&!incompletos?result(5,incumplidos?"OBSERVACION":"MEDIDO","PLAZO_REGISTRADO",{...base,plazos,incumplidos}):result(5,"NO_EVALUABLE","PLAZO_O_COHORTE_INCOMPLETA",base));
 const sums=duraciones.slice(0,3).map(a=>a.reduce((x,y)=>x+BigInt(y),0n));
 const max=sums.reduce((a,b)=>a>b?a:b,0n);
 out.push(completos&&!invalidos&&!fuera?result(6,"MEDIDO","MAYOR_DURACION_NO_CAUSALIDAD",{...base,etapas:["ESPERA","PREPARACION","ENTREGA"].filter((_,i)=>sums[i]===max),duracionesMs:sums.map(String)}):result(6,"NO_EVALUABLE","COHORTE_NO_VALIDADA",base));
 out.push(result(7,incompletos?"OBSERVACION":invalidos||fuera?"NO_EVALUABLE":"MEDIDO","CASOS_INCOMPLETOS_AL_CORTE",base));
 return out;
}
module.exports={CATALOG_PROCESOS,evaluarProcesos};
