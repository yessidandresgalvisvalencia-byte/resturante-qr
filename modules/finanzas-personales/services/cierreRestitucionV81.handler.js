"use strict";
const {resolverUsuarioAutorizadoV81}=require("./autorizacionV81.service"),S=require("./persistenciaLedgerV81.service"),R=require("./reciboRestitucionV81.service"),A=require("../security/contextoAuditoriaCierreRestitucionV81.service");
function crear({operacion="CERRAR",cerrar=S.cerrarRestitucionV81,consultar=R.consultarCierre}={}){
 if(!["CERRAR","RECIBO"].includes(operacion))throw TypeError("Operación de cierre inválida");
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  try{
   const usuarioId=resolverUsuarioAutorizadoV81({autenticado:req.personalAuth?.verificado===true,usuarioId:req.personalAuth?.userId});
   if(Object.keys(req.query||{}).length)throw Object.assign(Error("Sin filtros"),{statusCode:400});
   let resultado;
   if(operacion==="RECIBO"){
    if(req.body&&Object.keys(req.body).length)throw Object.assign(Error("Sin cuerpo"),{statusCode:400});
    resultado=await consultar(usuarioId,R.validarClave(req.params?.id));
   }else{
    const peer=req.socket?.remoteAddress,ua=req.get?.("user-agent"),observada={socket:{remoteAddress:peer},get:()=>ua};
    resultado=R.publicoCierre((await cerrar(usuarioId,req.body,{capturarContexto:()=>A.capturar(observada,usuarioId)})).evento);
   }
   return res.status(200).json({ok:true,...resultado});
  }catch(e){
   const status=[400,401,403,404,409,422,503].includes(e?.statusCode)?e.statusCode:500;
   return res.status(status).json({ok:false,codigo:status===422&&e.codigo==="CAPACIDAD_LEDGER_V81_NO_VERIFICADA"?"CAPACIDAD_LEDGER_V81_NO_VERIFICADA":status===409?"CONSULTAR_RECIBOS_MISMA_CLAVE":status===404?"CIERRE_NO_ENCONTRADO":status===401?"NO_AUTENTICADO":status===403?"ACCESO_DENEGADO":status===400?"DATOS_INVALIDOS":status===503?"DEPENDENCIA_NO_VERIFICADA":"ERROR_INTERNO",error:status===422&&e.codigo==="CAPACIDAD_LEDGER_V81_NO_VERIFICADA"?"Capacidad del ledger no verificada; conserva la solicitud y la misma clave. No borres originales para reintentar.":status===409?"Conserva la solicitud y consulta los recibos de restitución y cierre con la misma clave; no se acredita no aplicación.":status===404?"No hay constancia propia de cierre con esa clave; no prueba rechazo definitivo.":"No se pudo verificar el cierre; conserva la solicitud y sus originales."});
  }
 };
}
module.exports={crear};
