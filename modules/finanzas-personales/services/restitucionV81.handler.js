"use strict";
const {resolverUsuarioAutorizadoV81}=require("./autorizacionV81.service"),R=require("./reciboRestitucionV81.service"),S=require("./persistenciaLedgerV81.service");
function crear({operacion="RESTAURAR",restaurar=S.restaurarEventoV81,consultar=R.consultar,elegibles=R.consultarElegibles}={}){
 if(!["RESTAURAR","RECIBO","ELEGIBLES"].includes(operacion))throw new TypeError("Operación inválida");
 return async(req,res)=>{
  res.set("Cache-Control","private, no-store, max-age=0");
  try{
   const usuarioId=resolverUsuarioAutorizadoV81({autenticado:req.personalAuth?.verificado===true,usuarioId:req.personalAuth?.userId});
   if(Object.keys(req.query||{}).length)throw Object.assign(new Error("Sin filtros"),{statusCode:400});
   let recibo;
   if(operacion!=="RESTAURAR"){
    if(req.body&&Object.keys(req.body).length)throw Object.assign(new Error("Sin cuerpo"),{statusCode:400});
    recibo=operacion==="ELEGIBLES"?await elegibles(usuarioId):await consultar(usuarioId,R.validarClave(req.params?.id));
   }else{
    R.validarClave(req.body?.id);R.validarClave(req.body?.anulacionId);
    const peer=req.socket?.remoteAddress,ua=req.get?.("user-agent"),observada={socket:{remoteAddress:peer},get:()=>ua};
    recibo=R.publico((await restaurar(usuarioId,req.body,{capturarContexto:()=>require("../security/contextoAuditoriaRestitucionV81.service").capturar(observada,usuarioId)})).evento);
   }
   return res.status(200).json({ok:true,...recibo});
  }catch(e){
   const status=[400,401,403,404,409,422,503].includes(e?.statusCode)?e.statusCode:500,incierto=status===409&&e.codigo==="REINTENTAR_MISMO_ID";
   return res.status(status).json({ok:false,codigo:status===422&&e.codigo==="CAPACIDAD_LEDGER_V81_NO_VERIFICADA"?"CAPACIDAD_LEDGER_V81_NO_VERIFICADA":incierto?"CONSULTAR_MISMO_ID":status===409?"INTEGRIDAD_O_CONFLICTO":status===404?"RECIBO_NO_ENCONTRADO":status===401?"NO_AUTENTICADO":status===403?"ACCESO_DENEGADO":status===400?"DATOS_INVALIDOS":status===422?"SELECCION_REQUIERE_REVISION":status===503?"DEPENDENCIA_NO_VERIFICADA":"ERROR_INTERNO",error:status===422&&e.codigo==="CAPACIDAD_LEDGER_V81_NO_VERIFICADA"?"Capacidad del ledger no verificada; conserva la solicitud y la misma clave. No borres originales para reintentar.":incierto?"Conserva la solicitud y consulta el recibo con el mismo ID; no crees otra clave.":status===404?"No se encontró una restitución propia con esa clave; no confirma que una solicitud pendiente haya fallado.":status===400?"Confirma la anulación exacta y los datos de restitución.":status===401?"Autenticación requerida.":status===422?"La selección requiere revisar capacidad o compatibilidad de referencias; no se entregó una lista parcial.":"No se pudo verificar la restitución; conserva la solicitud y su clave."});
  }
 };
}
module.exports={crear};
