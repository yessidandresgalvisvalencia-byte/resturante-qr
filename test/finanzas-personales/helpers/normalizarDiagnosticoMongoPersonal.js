"use strict";
// Solo verifica equivalencia estática; nunca se ejecuta para transformar CI.
function normalizar(s){
 return s.replace('async function probarMigracionAutorizada(db,uri,password,t,diagnostico){','async function probarMigracionAutorizada(db,uri,password,t){')
 .replaceAll('await diagnostico.probar(t,','await t.test(')
 .replace(/^ const shaFuente=require\("node:child_process"\).*finPreparacion=diagnostico\.fase\("PREPARACION"\);\n/m,'')
 .replace('  finPreparacion();\n  const finFlujos=diagnostico.fase("MIGRACION_Y_FLUJOS");\n  await probarMigracionAutorizada(db,uri,password,t,diagnostico);\n  finFlujos();\n  diagnostico.exigirCobertura();','  await probarMigracionAutorizada(db,uri,password,t);')
 .replace('  const finLimpieza=diagnostico.fase("LIMPIEZA");diagnostico.corte("ANTES_CIERRE");try{\n','')
 .replace('  }finally{finLimpieza();diagnostico.finalizar();}\n','');
}
module.exports={normalizar};
