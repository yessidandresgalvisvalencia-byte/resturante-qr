"use strict";
// Solo coteja bytes previos: no ejecuta ni transforma la suite en CI.
function normalizar(s){
 const cabecera=' const recursos=crearCierreEnsayo(t.signal),medicion=require("../helpers/medicionBrowserPersonal").crearMedicion(),shaFuente=require("node:child_process").execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();';
 return s.replace(/^ const medicion=require\("\.\.\/helpers\/medicionBrowserPersonal"\).*;$/m,cabecera).replace('  finPreparacion();\n','').replace('  diagnostico.exigirCobertura();\n','').replaceAll('await probar(','await t.test(').replaceAll('push(probar(','push(t.test(').replaceAll('=>probar(','=>t.test(').replace(' }finally{const finLimpieza=diagnostico.fase("LIMPIEZA");try{diagnostico.corte("ANTES_CIERRE");}finally{try{await recursos.cerrar();}finally{finLimpieza();diagnostico.finalizar();console.log("FP_BROWSER_RENDIMIENTO",JSON.stringify(medicion.resumen({shaFuente,abortada:t.signal.aborted})));}}}',' }finally{try{await recursos.cerrar();}finally{console.log("FP_BROWSER_RENDIMIENTO",JSON.stringify(medicion.resumen({shaFuente,abortada:t.signal.aborted})));}}');
}
module.exports={normalizar};
