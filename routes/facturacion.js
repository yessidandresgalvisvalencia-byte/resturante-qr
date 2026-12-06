const express = require("express");
const router = express.Router();
const auth = require("../core/auth/auth.middleware");
const { ROLES_GRUK, roleCheck } = require("../core/auth/roleCheck.middleware");

const { generarFacturaElectronica } = require("../services/factusService");

const cajaCentral=require("../core/finanzas/pagoCajaManual.service");
const permisos=[auth,roleCheck(ROLES_GRUK.DUENO,ROLES_GRUK.ADMIN_SEDE)];
function errorCaja(res,e){return res.status(e.statusCode||503).json({ok:false,error:e.statusCode?e.message:"No pudimos confirmar el pago. Intenta nuevamente con la misma operación."});}
router.get("/caja/pagos",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{return res.json({ok:true,pagos:await cajaCentral.historial(req.auth)});}catch(e){return errorCaja(res,e);}
});
router.post("/caja/pagos",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{const r=await cajaCentral.registrar(req.auth,req.body);return res.status(r.repetido?200:201).json({ok:true,...r});}catch(e){return errorCaja(res,e);}
});
router.post("/caja/pagos/:id/asignar",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{if(!req.body||Object.keys(req.body).length!==1)return res.status(400).json({ok:false,error:"Selecciona una cuenta"});return res.json({ok:true,pago:await cajaCentral.asignar(req.auth,req.params.id,req.body.cuentaId)});}catch(e){return errorCaja(res,e);}
});
router.post("/caja/pagos/:id/anular",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{if(!req.body||Object.keys(req.body).length!==1||typeof req.body.motivo!=="string")return res.status(400).json({ok:false,error:"Indica el motivo de devolución"});return res.json({ok:true,pago:await cajaCentral.anular(req.auth,req.params.id,req.body.motivo)});}catch(e){return errorCaja(res,e);}
});
router.post("/caja/pagos/:id/devolver",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  const b=req.body;
  if(!b||typeof b!=="object"||Array.isArray(b)||Object.keys(b).length!==3||!["motivo","monto","operacionId"].every(k=>typeof b[k]==="string"))return res.status(400).json({ok:false,error:"Indica el monto, motivo e identificador de devolución"});
  return res.json({ok:true,pago:await cajaCentral.devolver(req.auth,req.params.id,b)});
 }catch(e){return errorCaja(res,e);}
});
// Disabled by default until the mixed-payment flow passes its release gate.
function pagosMixtosHabilitados(req,res,next){
 if(process.env.GRUK_CAJA_PAGOS_MIXTOS!=="true")return res.status(503).json({ok:false,error:"Los pagos mixtos aún no están habilitados"});
 next();
}
const cuerpoExacto=(b,keys)=>b&&typeof b==="object"&&!Array.isArray(b)&&Object.keys(b).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k));
router.post("/caja/pagos-mixtos",...permisos,pagosMixtosHabilitados,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  const b=req.body;
  if(!cuerpoExacto(b,["operacionId","cliente","descripcion","total","componentes"]))return res.status(400).json({ok:false,error:"Datos de pago mixto incompletos"});
  const r=await cajaCentral.registrarMixto(req.auth,b);
  return res.status(r.repetido?200:201).json({ok:true,...r});
 }catch(e){return errorCaja(res,e);}
});
router.post("/caja/pagos-mixtos/:id/componentes/:componenteId/asignar",...permisos,pagosMixtosHabilitados,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  if(!cuerpoExacto(req.body,["cuentaId"])||typeof req.body.cuentaId!=="string")return res.status(400).json({ok:false,error:"Selecciona una cuenta"});
  return res.json({ok:true,componente:await cajaCentral.asignarComponente(req.auth,req.params.id,req.params.componenteId,req.body.cuentaId)});
 }catch(e){return errorCaja(res,e);}
});
router.post("/caja/pagos-mixtos/:id/componentes/:componenteId/devolver",...permisos,pagosMixtosHabilitados,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{
  const b=req.body;
  if(!cuerpoExacto(b,["motivo","monto","operacionId"])||!["motivo","monto","operacionId"].every(k=>typeof b[k]==="string"))return res.status(400).json({ok:false,error:"Datos de devolución incompletos"});
  return res.json({ok:true,pago:await cajaCentral.devolverMixto(req.auth,req.params.id,{...b,componenteId:req.params.componenteId})});
 }catch(e){return errorCaja(res,e);}
});
router.get("/caja/contexto",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{const s=await cajaCentral.scope(req.auth);return res.json({ok:true,...s,restaurantId:req.auth.restaurantId||null,pagosMixtosHabilitados:process.env.GRUK_CAJA_PAGOS_MIXTOS==="true"});}catch(e){return errorCaja(res,e);}
});

router.post("/caja", auth, roleCheck(ROLES_GRUK.DUENO, ROLES_GRUK.ADMIN_SEDE), async (req, res) => {
  try {
    const pago = req.body;

    const respuestaFactura = await generarFacturaElectronica(pago);

    res.json({
      ok: true,
      mensaje: "Factura procesada en modo GRUK",
      factura: respuestaFactura,
    });
  } catch (error) {
    console.error("Error facturación caja:", error);

    res.status(500).json({
      ok: false,
      mensaje: "Error generando factura",
      error: "Error generando factura",
    });
  }
});

module.exports = router;