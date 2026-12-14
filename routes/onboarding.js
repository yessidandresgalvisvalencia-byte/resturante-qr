"use strict";
const express=require("express");const mongoose=require("mongoose");const bcrypt=require("bcrypt");const Joi=require("joi");const crypto=require("crypto");const axios=require("axios");
const Empresa=require("../models/Empresa");const Usuario=require("../models/usuario");const Sede=require("../models/sede");const SuscripcionEmpresa=require("../models/SuscripcionEmpresa");const IntentoCobroSuscripcion=require("../models/IntentoCobroSuscripcion");
const jwt=require("jsonwebtoken");
const authMiddleware=require("../core/auth/auth.middleware");
const {accesoEmpresarialGratis,suspenderCobroSuscripcion}=require("../core/comercial/grukFreeAccess.service");
const {
  passwordCompatible,
  joiBcryptPassword
}=require("../core/auth/passwordPolicy");
const router=express.Router();
const schema=Joi.object({nombreEmpresa:Joi.string().trim().min(2).max(160).required(),tipoNegocio:Joi.string().valid("restaurante","retail","servicios","otro").required(),actividadEconomica:Joi.when("tipoNegocio",{is:"servicios",then:Joi.string().valid("mensajeria_movilidad").allow(null).default(null),otherwise:Joi.valid(null).default(null)}),correo:Joi.string().trim().lowercase().email().max(254).required(),nombreDueno:Joi.string().trim().min(2).max(120).required(),usuario:Joi.string().trim().min(3).max(120).pattern(/^[a-zA-Z0-9._-]+$/).required(),password:Joi.string().min(12).max(200).custom(joiBcryptPassword).required(),nombreSede:Joi.string().trim().min(2).max(120).default("Principal"),direccion:Joi.string().trim().max(300).allow("").default(""),empleadosActuales:Joi.number().integer().min(0).max(100000).default(0)}).required();
function publicId(prefix){return prefix+"_"+crypto.randomBytes(12).toString("hex")}
router.post("/empresa",async(req,res)=>{const {value,error}=schema.validate(req.body,{abortEarly:false,stripUnknown:true});if(error)return res.status(400).json({ok:false,error:"Datos de registro inválidos",detalles:error.details.map(x=>x.message)});const session=await mongoose.startSession();try{let result;await session.withTransaction(async()=>{const exists=await Usuario.findOne({usuario:value.usuario}).select("_id").session(session).lean();if(exists){const e=new Error("El usuario ya está registrado");e.statusCode=409;throw e}const emailExists=await Empresa.findOne({correo:value.correo}).select("_id").session(session).lean();if(emailExists){const e=new Error("Ya existe una empresa con ese correo");e.statusCode=409;throw e}const empresaPublicId=publicId("emp"),codigoSede=publicId("sede");const [empresa]=await Empresa.create([{empresaId:empresaPublicId,nombre:value.nombreEmpresa,tipoNegocio:value.tipoNegocio,actividadEconomica:value.actividadEconomica,correo:value.correo,configuracion:{moneda:"COP",pais:"CO",zonaHoraria:"America/Bogota",idioma:"es",empleados_actuales:value.empleadosActuales},modulos:{restaurante:value.tipoNegocio==="restaurante",inventario:true,finanzas:true,inteligencia:true}}],{session});const password=await bcrypt.hash(value.password,12);const [sede]=await Sede.create([{empresaId:empresa._id,restauranteId:null,nombreSede:value.nombreSede,codigoSede,direccion:value.direccion}],{session});const [dueno]=await Usuario.create([{empresaId:empresa._id,restauranteId:null,sedeId:sede._id,nombre:value.nombreDueno,usuario:value.usuario,password,rol:"admin_general",estado:"activo"}],{session});await SuscripcionEmpresa.create([{empresaId:empresa._id,plan:"MENSUAL",precioMensualMinor:22000000,moneda:"COP",estado:accesoEmpresarialGratis()?"ACTIVA":"PENDIENTE",customerEmail:value.correo}],{session});result={empresaId:empresa.empresaId,empresaObjectId:String(empresa._id),sedeId:String(sede._id),usuarioId:String(dueno._id),tipoNegocio:empresa.tipoNegocio,actividadEconomica:empresa.actividadEconomica||null,estado:accesoEmpresarialGratis()?"ACCESO_GRATIS":"PENDIENTE_SUSCRIPCION"};},{readConcern:{level:"snapshot"},writeConcern:{w:"majority"},readPreference:"primary"});return res.status(201).json({ok:true,onboarding:result,siguientePaso:accesoEmpresarialGratis()?"INICIAR_SESION":"SUSCRIPCION",gratis:accesoEmpresarialGratis()});}catch(e){console.error("[ONBOARDING_EMPRESA]",e.message);return res.status(e.statusCode||((e?.code===11000)?409:500)).json({ok:false,error:e.statusCode?e.message:e?.code===11000?"Registro duplicado":"No fue posible crear la empresa"});}finally{await session.endSession();}});
router.post("/empresa/:empresaPublicId/preparar-pago",suspenderCobroSuscripcion,async(req,res)=>{try{const empresa=await Empresa.findOne({empresaId:req.params.empresaPublicId}).lean();if(!empresa)return res.status(404).json({ok:false,error:"Empresa no encontrada"});const sub=await SuscripcionEmpresa.findOne({empresaId:empresa._id}).lean();if(!sub)return res.status(404).json({ok:false,error:"Suscripción no encontrada"});if(sub.estado==="ACTIVA")return res.status(409).json({ok:false,error:"La suscripción ya está activa"});if(!process.env.WOMPI_PUBLIC_KEY||!process.env.WOMPI_INTEGRITY_KEY)return res.status(500).json({ok:false,error:"Pasarela no configurada"});const periodo=new Date().toISOString().slice(0,7);let intento=await IntentoCobroSuscripcion.findOne({empresaId:empresa._id,periodo});if(!intento){try{intento=await IntentoCobroSuscripcion.create({empresaId:empresa._id,restaurantId:null,periodo,reference:"gruk_empresa_"+empresa.empresaId+"_"+periodo.replace("-","")+"_"+crypto.randomBytes(8).toString("hex"),amountInCents:sub.precioMensualMinor,currency:sub.moneda,estado:"CREADO"})}catch(e){if(e.code===11000)intento=await IntentoCobroSuscripcion.findOne({empresaId:empresa._id,periodo});else throw e}}const merchant=await axios.get("https://production.wompi.co/v1/merchants/"+encodeURIComponent(process.env.WOMPI_PUBLIC_KEY));const acceptanceToken=merchant.data?.data?.presigned_acceptance?.acceptance_token;if(!acceptanceToken)throw new Error("ACCEPTANCE_TOKEN_NO_DISPONIBLE");const raw=""+intento.reference+intento.amountInCents+intento.currency+process.env.WOMPI_INTEGRITY_KEY;const signature=crypto.createHash("sha256").update(raw).digest("hex");return res.json({ok:true,pago:{amountInCents:intento.amountInCents,currency:intento.currency,reference:intento.reference,acceptanceToken,signature,publicKey:process.env.WOMPI_PUBLIC_KEY,customerEmail:sub.customerEmail,customerData:{fullName:empresa.nombre}}})}catch(e){console.error("[ONBOARDING_PAGO]",e?.response?.data||e.message);return res.status(500).json({ok:false,error:"No fue posible preparar el pago"})}});

// First-party login for enterprise owners created through /empresa.
// Authentication still requires correct bcrypt credentials and a revocable JWT.
router.post("/login",async(req,res)=>{
 try{
  const usuario=String(req.body?.usuario||"").trim();
  const password=req.body?.password;
  if(!usuario||usuario.length>120||!passwordCompatible(password))
   return res.status(400).json({ok:false,error:"Credenciales inválidas"});
  const identity=await Usuario.findOne({usuario,estado:"activo"}).select("+password empresaId sedeId restauranteId rol usuario estado tokenVersion password");
  if(!identity||!identity.empresaId||!identity.sedeId||
     !identity.password?.startsWith("$2")||
     !(await bcrypt.compare(password,identity.password)))
   return res.status(401).json({ok:false,error:"Usuario o contraseña incorrectos"});
  const secret=process.env.JWT_SECRET;
  if(!secret)return res.status(503).json({ok:false,error:"Autenticación temporalmente no disponible"});
  const empresa=await Empresa.findById(identity.empresaId).select("_id estado empresaId nombre").lean();
  if(!empresa||empresa.estado==="inactiva")return res.status(403).json({ok:false,error:"Empresa no disponible"});
  const rol=identity.rol==="admin_general"?"DUEÑO":
   identity.rol==="admin_sede"?"ADMIN_SEDE":"EMPLEADO";
  const token=jwt.sign({
   empresaId:String(identity.empresaId),sedeId:String(identity.sedeId),
   restaurantId:identity.restauranteId||null,rol,identityType:"USUARIO",
   tokenVersion:Number(identity.tokenVersion||0)
  },secret,{algorithm:"HS256",subject:String(identity._id),expiresIn:"8h"});
  return res.json({ok:true,token,usuario:identity.usuario,rol,
   empresaId:String(identity.empresaId),sedeId:String(identity.sedeId),
   restaurantId:identity.restauranteId||null,gratis:accesoEmpresarialGratis()});
 }catch(e){console.error("[LOGIN_EMPRESA]",e.message);
  return res.status(500).json({ok:false,error:"No fue posible iniciar sesión"});}
});
router.get("/me",authMiddleware,async(req,res)=>{
 res.set("Cache-Control","no-store");
 // Legacy owners are admitted only with a verified identity and unique linked branch.
 if (["ADMIN","RESTAURANTE"].includes(req.auth.identityType)) {
  if (req.auth.rol!=="DUEÑO" || !req.auth.restaurantId || !mongoose.Types.ObjectId.isValid(req.auth.empresaId) || !mongoose.Types.ObjectId.isValid(req.auth.sedeId)) return res.status(403).json({ok:false,error:"Cuenta antigua requiere vinculación empresarial verificada"});
  const Restaurante=require("../models/restaurante");
  const restaurante=await Restaurante.findOne({restaurantId:req.auth.restaurantId,empresaId:req.auth.empresaId}).select("_id restaurantId nombreRestaurante usuarioAdmin").lean();
  if (!restaurante) return res.status(403).json({ok:false,error:"Restaurante no autorizado"});
  const actor=req.auth.identityType==="ADMIN" ? await require("../models/admin").findOne({_id:req.auth.usuarioId,restaurantId:req.auth.restaurantId}).select("_id usuario").lean() : String(restaurante._id)===req.auth.usuarioId ? {_id:restaurante._id,usuario:restaurante.usuarioAdmin} : null;
  const sedes=await Sede.find({empresaId:req.auth.empresaId,restauranteId:req.auth.restaurantId}).select("_id").limit(2).lean();
  const empresa=await Empresa.findById(req.auth.empresaId).select("nombre tipoNegocio actividadEconomica estado modulos").lean();
  if (!actor || sedes.length!==1 || String(sedes[0]._id)!==req.auth.sedeId || empresa?.estado!=="activa" || empresa.tipoNegocio!=="restaurante") return res.status(403).json({ok:false,error:"Vinculación empresarial antigua no verificable"});
  return res.json({ok:true,usuario:actor.usuario,rol:req.auth.rol,empresaId:req.auth.empresaId,sedeId:req.auth.sedeId,empresaNombre:empresa.nombre,tipoNegocio:empresa.tipoNegocio,restaurantId:req.auth.restaurantId,gratis:accesoEmpresarialGratis(),modulos:{restaurante:empresa.modulos?.restaurante===true,inventario:empresa.modulos?.inventario===true,finanzas:empresa.modulos?.finanzas===true,inteligencia:true}});
 }
 if(req.auth.identityType!=="USUARIO")return res.status(403).json({ok:false,error:"Acceso de empresa requerido"});
 const identity=await Usuario.findOne({_id:req.auth.usuarioId,empresaId:req.auth.empresaId,estado:"activo"})
  .select("_id empresaId sedeId restauranteId nombre usuario rol").lean();
 if(!identity||String(identity.sedeId)!==req.auth.sedeId)return res.status(403).json({ok:false,error:"Acceso no autorizado"});
 const empresa=await Empresa.findById(identity.empresaId).select("nombre tipoNegocio actividadEconomica estado modulos").lean();
 if(!empresa||empresa.estado!=="activa")return res.status(403).json({ok:false,error:"Empresa no disponible"});
 const sede=await Sede.findOne({_id:identity.sedeId,empresaId:identity.empresaId}).select("_id restauranteId").lean();
 if(!sede)return res.status(403).json({ok:false,error:"Sede no autorizada"});
 const tipoNegocio=["restaurante","retail","servicios","otro"].includes(empresa.tipoNegocio)?empresa.tipoNegocio:null;
 return res.json({ok:true,usuario:identity.usuario,usuarioId:String(identity._id),nombre:identity.nombre,rol:req.auth.rol,
  empresaId:req.auth.empresaId,sedeId:req.auth.sedeId,gratis:accesoEmpresarialGratis(),
  empresaNombre:empresa.nombre,tipoNegocio,actividadEconomica:tipoNegocio==="servicios"&&empresa.actividadEconomica==="mensajeria_movilidad"?"mensajeria_movilidad":null,restaurantId:tipoNegocio==="restaurante"&&identity.restauranteId&&String(identity.restauranteId)===String(sede.restauranteId)&&String(identity.restauranteId)===req.auth.restaurantId?String(identity.restauranteId):null,modulos:{restaurante:tipoNegocio==="restaurante"&&empresa.modulos?.restaurante===true,inventario:empresa.modulos?.inventario===true,finanzas:empresa.modulos?.finanzas===true,inteligencia:true}});
});
module.exports=router;