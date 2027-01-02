"use strict";
const S=require("./reciboMovimientoBaseV81.service"),{resolverUsuarioAutorizadoV81}=require("./autorizacionV81.service");
function crear(consultar=S.consultar){return async(req,res)=>{
 res.set("Cache-Control","private, no-store, max-age=0");
 try{const usuario=resolverUsuarioAutorizadoV81({autenticado:req.personalAuth?.verificado===true,usuarioId:req.personalAuth?.userId});if(Object.keys(req.query||{}).length||Object.keys(req.body||{}).length)throw Object.assign(Error("Sin filtros ni cuerpo"),{statusCode:400});return res.json({ok:true,recibo:await consultar(usuario,S.validarId(req.params?.id))});}
 catch(e){const status=[400,401,403,404,409,422,503].includes(e?.statusCode)?e.statusCode:500;return res.status(status).json({ok:false,codigo:status===422?"CAPACIDAD_LEDGER_V81_NO_VERIFICADA":status===503?"DEPENDENCIA_NO_VERIFICADA":status===404?"RECIBO_NO_ENCONTRADO":status===401?"NO_AUTENTICADO":status===403?"ACCESO_DENEGADO":status===400?"DATOS_INVALIDOS":status===409?"INTEGRIDAD_NO_VERIFICADA":"ERROR_INTERNO",error:"No se pudo verificar el recibo propio. Conserva solicitud y clave; su ausencia no prueba rechazo definitivo."});}
};}
module.exports={crear};
