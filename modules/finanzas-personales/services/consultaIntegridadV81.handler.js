"use strict";
const {resolverUsuarioAutorizadoV81}=require("./autorizacionV81.service");
const {verificarLedgerPersistidoV81}=require("./verificacionLedgerV81.service");

function crearConsultaIntegridadV81(verificador=verificarLedgerPersistidoV81) {
 if(typeof verificador!=="function")throw new TypeError("Verificador obligatorio");
 return async function consultarIntegridadV81(req,res) {
  try {
   // personalAuth solo lo fija el middleware tras validar JWT, estado y versión de sesión.
   const usuarioId=resolverUsuarioAutorizadoV81({
    autenticado:req.personalAuth?.verificado===true,
    usuarioId:req.personalAuth?.userId
   });
   const auditoria=await verificador(usuarioId);
   return res.set("Cache-Control","no-store").json({ok:true,auditoria});
  } catch(e) {
   const status=e?.statusCode===401?401:[409,422,503].includes(e?.statusCode)&&["CAPACIDAD_LEDGER_V81_NO_VERIFICADA","LECTURA_LEDGER_V81_NO_VERIFICADA"].includes(e?.codigo)?e.statusCode:500;
   return res.set("Cache-Control","no-store").status(status).json({ok:false,...(status===422?{codigo:"CAPACIDAD_LEDGER_V81_NO_VERIFICADA"}:status===503?{codigo:"DEPENDENCIA_NO_VERIFICADA"}:{}),error:status===401?"Autenticación requerida":status===422?"No se verificó el ledger completo por su tamaño; conserva sus originales. No se calculó un saldo parcial.":"No se pudo verificar el ledger completo; conserva sus originales."});
  }
 };
}
module.exports={crearConsultaIntegridadV81};
