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
router.get("/caja/contexto",...permisos,async(req,res)=>{
 res.set("Cache-Control","no-store");
 try{const s=await cajaCentral.scope(req.auth);return res.json({ok:true,...s,restaurantId:req.auth.restaurantId||null});}catch(e){return errorCaja(res,e);}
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