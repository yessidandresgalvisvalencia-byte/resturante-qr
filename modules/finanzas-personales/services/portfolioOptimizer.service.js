"use strict";
// Métricas estimadas no son dinero: su representación decimal se usa sólo como peso.
function decimal(n){const [m,e='0']=n.toString().split('e'),[a,b='']=m.split('.');return{coef:BigInt(a+b),exp:Number(e)-b.length};}
function optimize(rows,{capitalMinor,maxAssets=4}){
 if(!Number.isSafeInteger(capitalMinor)||capitalMinor<=0)throw new Error('Capital inválido');
 if(!Array.isArray(rows)||!Number.isSafeInteger(maxAssets)||maxAssets<1)throw new Error('Selección inválida');
 const no=razon=>({estado:'NO_CALCULABLE',razon,asignaciones:[]});
 const eligible=rows.filter(x=>x?.elegible===true&&x.invertible!==false);
 if(!eligible.length)return no('No hay instrumentos invertibles que cumplan las restricciones');
 const ranked=[];
 for(const x of eligible){
  const retorno=x.metricas?.retorno_real_estimado_anual_pct,sharpe=x.metricas?.sharpe_estimado??0;
  if(!Number.isFinite(retorno)||!Number.isFinite(sharpe))return no('Métricas no finitas; no se asigna capital');
  const score=Math.max(0,sharpe+Math.max(0,retorno)/100);
  if(!Number.isFinite(score))return no('Score fuera de rango; no se asigna capital');
  if(score>0)ranked.push({x,score});
 }
 const selected=ranked.sort((a,b)=>b.score-a.score).slice(0,maxAssets);
 if(!selected.length)return no('Ningún instrumento presenta score riesgo-retorno positivo bajo los supuestos actuales');
 const pesos=selected.map(r=>decimal(r.score)),exp=Math.min(...pesos.map(p=>p.exp));
 const enteros=pesos.map(p=>p.coef*10n**BigInt(p.exp-exp)),sum=enteros.reduce((a,b)=>a+b,0n),capital=BigInt(capitalMinor);let used=0n;
 const asignaciones=selected.map(({x},i)=>{
  const minor=i===selected.length-1?capital-used:capital*enteros[i]/sum;used+=minor;
  // Porcentaje de presentación redondeado a dos decimales, también con enteros.
  const centesimas=(minor*10000n*2n+capital)/(capital*2n);
  return{activoId:x.activoId,activo:x.activo,capitalMinor:Number(minor),pesoPct:Number(centesimas)/100};
 });
 return{estado:'CALCULADO',metodologia:'Asignación proporcional a score estimado; reparto monetario entero con residuo al último instrumento. No modela covarianzas ni constituye ejecución automática.',asignaciones};
}
module.exports={optimize};
