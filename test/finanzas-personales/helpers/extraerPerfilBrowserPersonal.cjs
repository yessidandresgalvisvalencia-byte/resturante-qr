"use strict";
const {ventanaCpuSegura}=require("./ventanaCpuPerfilBrowserPersonal");
function extraerPerfil(log,shaEsperado){
 if(typeof log!=="string"||Buffer.byteLength(log)>32*1024*1024||typeof shaEsperado!=="string"||!/^[a-f0-9]{40}$/.test(shaEsperado))throw Error("PERFIL_LOG_INVALIDO");
 const filas=log.split(/\r?\n/).map(x=>x.replace(/^\d{4}-\d\d-\d\dT\S+Z /,"")).filter(x=>/^(?:# )?FP_BROWSER_PERFIL_MUESTREO /.test(x));
 if(filas.length!==1)throw Error("PERFIL_LOG_NO_UNICO");
 const p=JSON.parse(filas[0].replace(/^(?:# )?FP_BROWSER_PERFIL_MUESTREO /,""));
 if(p.version!==1||p.disponible!==true||p.shaFuente!==shaEsperado||p.ambito!=="AISLADO_V8_PRINCIPAL_SIN_HILOS_NATIVOS_NI_HIJOS"||!(p.corte==="VENTANA_30S"||p.corte==="FIN_CASO"&&p.caso==="ARCHIVO_DIARIO_MANUAL_CAPACIDAD"&&p.atribuyeCaso===false)||p.abarcaTodoEnsayo!==false||p.pesosSonCpu!==false||p.pilasSonAditivas!==false||p.certificaPruebas!==false||p.autorizaProduccion!==false)throw Error("PERFIL_LOG_NO_VERIFICABLE");
 return{shaFuente:p.shaFuente,corte:p.corte,...(p.corte==="FIN_CASO"?{caso:p.caso,atribuyeCaso:false}:{}),abarcaTodoEnsayo:false,ventanaCpuProceso:ventanaCpuSegura(p.ventanaCpuProceso),atribuyeCausa:false,certificaPruebas:false,autorizaProduccion:false};
}
module.exports={extraerPerfil};
