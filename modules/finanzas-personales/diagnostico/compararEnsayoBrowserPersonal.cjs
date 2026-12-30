"use strict";
const TITULO="Chromium contra rutas HTTP y Mongo autorizado: autenticación, recuperación y aislamiento";
function extraer(log){
 if(typeof log!=="string"||Buffer.byteLength(log)>32*1024*1024)throw TypeError("LOG_BROWSER_NO_VERIFICABLE");
 const lineas=log.split(/\r?\n/).map(x=>x.replace(/^\d{4}-\d\d-\d\dT\S+Z /,""));
 const inicio=lineas.indexOf("# Subtest: "+TITULO);if(inicio<0)throw Error("ENSAYO_BROWSER_AUSENTE");
 let fin=-1;for(let i=inicio+1;i<lineas.length;i++)if(new RegExp("^(?:not )?ok \\d+ - "+TITULO+"$").test(lineas[i])){fin=i;break;}
 if(fin<0)throw Error("ENSAYO_BROWSER_INCOMPLETO");
 const duracion=lineas.slice(fin+1,fin+5).find(x=>/^  duration_ms: /.test(x));
 const ms=Number(duracion?.slice(15));if(!Number.isFinite(ms)||ms<0)throw Error("DURACION_BROWSER_INVALIDA");
 let aprobados=0,noAprobados=0,cancelados=0;const indices=new Set();
 for(const l of lineas.slice(inicio+1,fin)){const m=/^    (not ok|ok) (\d+) - /.exec(l);if(m){if(indices.has(m[2]))throw Error("INDICE_BROWSER_DUPLICADO");indices.add(m[2]);if(m[1]==="ok")aprobados++;else noAprobados++;}if(/^      failureType: 'cancelledByParent'$/.test(l))cancelados++;}
 return{duracionMs:ms,estadoPadre:lineas[fin].startsWith("not ok")?"NO_APROBADO":"APROBADO",hijos:{total:indices.size,aprobados,noAprobados,cancelados},perfilCpuPresente:lineas.some(l=>/^(?:# )?FP_BROWSER_PERFIL_MUESTREO /.test(l))};
}
function comparar(primero,segundo){return{version:1,primero:extraer(primero),segundo:extraer(segundo),duracionesSolapadas:true,atribuyeCausa:false,certificaPruebas:false,autorizaProduccion:false};}
module.exports={extraer,comparar,TITULO};
