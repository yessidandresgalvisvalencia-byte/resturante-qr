"use strict";
const {evaluarOperaciones}=require("./auditoriaOperativa.service");
const {evaluarLaboral}=require("./auditoriaOperativaLaboral.service");
const {evaluarProcesos}=require("./auditoriaOperativaProcesos.service");
const {evaluarAnalitica}=require("./auditoriaOperativaAnalitica.service");
const {diagnosticarOperaciones}=require("./auditoriaOperativaDiagnostico.service");
const {evaluarOptimizacion}=require("./auditoriaOperativaOptimizacion.service");
const {evaluarConfianza}=require("./auditoriaOperativaConfianza.service");
const {evaluarIntervencion}=require("./auditoriaOperativaAprendizaje.service");
const {evaluarIntervencionesRegistradas}=require("./auditoriaOperativaIntervencion.service");
const {evaluarEjecutivo}=require("./auditoriaOperativaEjecutivo.service");
const {leerHistoricos}=require("./auditoriaOperativaHistorico.service");
const SOURCES=Object.freeze({
 Inventario:Object.freeze({campos:"_id empresaId sedeId anulado cantidad estado fechaVencimiento",actual:true}),
 MovimientoInventario:Object.freeze({campos:"_id empresaId sedeId fecha tipo motivo cantidad stockAnterior stockNuevo costoUnitario"}),
 Venta:Object.freeze({campos:"_id empresaId sedeId fecha estado total"}),
 Compra:Object.freeze({campos:"_id empresaId sedeId fecha estado proveedor numeroDocumento subtotal impuestos total"}),
 AsistenciaLaboral:Object.freeze({campos:"_id empresaId sedeId empleadoId entradaReal salidaReal",laboral:true})
});
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
const MAX_ACTIVAS=5;
let activas=0;
function models(){
 return {connection:require("mongoose").connection,Sede:require("../../models/sede"),Inventario:require("../../models/Inventario"),MovimientoInventario:require("../../models/MovimientoInventario"),Venta:require("../../models/Venta"),Compra:require("../../models/Compra"),AsistenciaLaboral:require("../../models/AsistenciaLaboral"),Pedido:require("../../models/pedido")};
}
function iso(v){return v instanceof Date&&Number.isFinite(+v)?v.toISOString():null;}
function scopeFrom({auth,desde,hasta,limite},now){
 if(!auth||!oid(auth.empresaId)||!oid(auth.sedeId)||!["DUEÑO","ADMIN_SEDE"].includes(auth.rol)||!["ADMIN","PERSONAL","RESTAURANTE","USUARIO"].includes(auth.identityType))return null;
 if(!iso(desde)||!iso(hasta)||!iso(now)||desde>=hasta||hasta>now||hasta-desde>32*86400000||!Number.isInteger(limite)||limite<1||limite>5000)return null;
 return {empresaId:auth.empresaId,sedeId:auth.sedeId,desde:iso(desde),hasta:iso(hasta),corte:iso(now)};
}
// Internal service only. auth must be populated by existing authenticated middleware.
async function leerEvidenciaOperativa({auth,desde,hasta,limite=2000}={},deps,clock=()=>new Date()){
 const scope=scopeFrom({auth,desde,hasta,limite},clock());
 const fail=codigo=>({completo:false,codigo,snapshots:{}});
 if(!scope)return fail("ALCANCE_NO_AUTORIZADO_O_INVALIDO");
 if(activas>=MAX_ACTIVAS)return fail("CAPACIDAD_OPERATIVA_AGOTADA");
 activas++;
 let session;
 try{
  const d=deps||models(),connection=d.connection;
  if(!connection||(d.Pedido&&d.Pedido.db!==connection)||[d.Sede,...Object.keys(SOURCES).filter(k=>k!=="AsistenciaLaboral"||d[k]).map(k=>d[k])].some(m=>!m||m.db!==connection))return fail("CONEXION_INCONSISTENTE");
  session=await connection.startSession();
  let resultado;
  await session.withTransaction(async()=>{
   const base={empresaId:scope.empresaId,sedeId:scope.sedeId};
   const sede=await d.Sede.findOne({_id:base.sedeId,empresaId:base.empresaId}).select("_id").maxTimeMS(5000).session(session).lean().exec();
   if(!sede){resultado=fail("SEDE_NO_DISPONIBLE");return;}
   const snapshots={};
   for(const [nombre,config] of Object.entries(SOURCES)){
    if(config.laboral&&!d[nombre]){snapshots[nombre]={...scope,completo:false,codigo:"FUENTE_NO_DISPONIBLE"};continue;}
    const filtro=config.laboral?{...base,$or:[{entradaReal:{$gte:scope.desde,$lt:scope.hasta}},{entradaReal:{$lt:scope.desde},salidaReal:{$gt:scope.desde}},{entradaReal:{$lt:scope.desde},salidaReal:{$in:[null,""]}}]}:config.actual?{...base,anulado:false}:{...base,fecha:{$gte:desde,$lt:hasta}};
    const rows=await d[nombre].find(filtro).select(config.campos).sort({_id:1}).limit(limite+1).maxTimeMS(5000).session(session).lean().exec();
    if(rows.length>limite){snapshots[nombre]={...scope,completo:false,codigo:"LIMITE_EXCEDIDO"};continue;}
    const registros=rows.map(v=>{
     const {_id,empresaId,sedeId,fecha,fechaVencimiento,...campos}=v;
     return {...campos,id:String(_id),empresaId:String(empresaId),sedeId:String(sedeId),...(config.laboral?{}:config.actual?{fechaVencimiento:fechaVencimiento==null?null:iso(fechaVencimiento)||"INVALIDA"}:{fecha:iso(fecha)||"INVALIDA"})};
    });
    if(registros.some(v=>v.empresaId!==scope.empresaId||v.sedeId!==scope.sedeId)){resultado=fail("EVIDENCIA_FUERA_ALCANCE");return;}
    snapshots[nombre]={...scope,completo:true,registros};
   }
   if(d.Pedido){
    const pedidos=await d.Pedido.find({empresaId:base.empresaId,sedeId:base.sedeId,"trazaOperativa.version":1,"trazaOperativa.eventos.0.fecha":{$gte:scope.desde,$lt:scope.hasta}}).select("_id empresaId sedeId estado +trazaOperativa").sort({_id:1}).limit(limite+1).maxTimeMS(5000).session(session).lean().exec();
    const eventos=[];
    let valido=pedidos.length<=limite;
    if(valido)for(const p of pedidos){
     const t=p.trazaOperativa;
     if(String(p.empresaId)!==base.empresaId||String(p.sedeId)!==base.sedeId||t?.empresaId!==base.empresaId||t?.sedeId!==base.sedeId||t?.completa!==true||!Array.isArray(t.eventos)||t.eventos.length<1||t.eventos.length>4||["pendiente","preparando","listo","entregado"][t.eventos.length-1]!==p.estado){valido=false;break;}
     for(const e of t.eventos)eventos.push({...e,empresaId:base.empresaId,sedeId:base.sedeId,casoId:String(p._id)});
     if(eventos.length>limite){valido=false;break;}
    }
    snapshots.EventosProceso=valido?{...scope,completo:true,registros:eventos,alcance:"SOLO_PEDIDOS_CON_TRAZA_CAPTURADA"}:{...scope,completo:false,codigo:"TRAZA_INCOMPLETA_O_LIMITE_EXCEDIDO"};
   }
   resultado={scope,snapshots,completo:Object.values(snapshots).every(s=>s.completo),codigo:"LECTURA_OPERATIVA_REGISTRADA",alcance:"FUENTES_INTERNAS_NO_CERTIFICACION_FISICA"};
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
  return resultado||fail("LECTURA_INCOMPLETA");
 }catch{return fail("LECTURA_OPERATIVA_NO_DISPONIBLE");}
 finally{try{if(session)await session.endSession();}finally{activas--;}}
}
async function ejecutarAuditoriaOperativa(args,deps,clock){
 const evidencia=await leerEvidenciaOperativa(args,deps,clock);
 if(!evidencia.scope)return {completo:false,codigo:evidencia.codigo,controles:[]};
 const controles=[...evaluarOperaciones(evidencia),...evaluarLaboral(evidencia),...evaluarProcesos(evidencia)];
 // Only load trusted internal history, never accept client-provided reports.
 let historicos=[];
 let historicoCodigo="FUENTE_NO_DISPONIBLE";
 if(!deps||deps.AuditoriaOperativaHistorico){
  try{historicos=await leerHistoricos(evidencia.scope,deps?.AuditoriaOperativaHistorico);historicoCodigo="HISTORICO_LEIDO";}catch{historicoCodigo="HISTORICO_NO_ACREDITADO";}
 }
 const analitica=evaluarAnalitica({actual:{scope:evidencia.scope,completo:evidencia.completo,controles},historicos});
 controles.push(...analitica);
 controles.push(...diagnosticarOperaciones({scope:evidencia.scope,controles}));
 controles.push(...evaluarOptimizacion({scope:evidencia.scope,controles}));
 const fuentes=Object.fromEntries(Object.entries(evidencia.snapshots).map(([k,v])=>[k,{completo:v.completo,codigo:v.codigo||"REGISTROS_LEIDOS"}]));
 // Trusted database sources only, no HTTP-supplied historical or intervention records.
 let aprendizaje=evaluarIntervencion(),intervencionesCodigo="FUENTE_NO_DISPONIBLE";
 if(!deps||(deps.AuditoriaOperativaIntervencion&&deps.AuditoriaOperativaHistorico)){
  try{
   const Intervencion=deps?.AuditoriaOperativaIntervencion||require("../../models/AuditoriaOperativaIntervencion");
   const Historico=deps?.AuditoriaOperativaHistorico||require("../../models/AuditoriaOperativaHistorico");
   if(deps&&(Intervencion.db!==deps.connection||Historico.db!==deps.connection))throw Error("CONEXION_INCONSISTENTE");
   aprendizaje=await evaluarIntervencionesRegistradas({scope:evidencia.scope,completo:evidencia.completo,controles},{Intervencion,Historico});
   intervencionesCodigo="CONSULTA_INTERVENCIONES_REALIZADA";
  }catch{intervencionesCodigo="INTERVENCIONES_NO_ACREDITADAS";}
 }
 controles.push(...aprendizaje);
 fuentes.Intervenciones={completo:intervencionesCodigo==="CONSULTA_INTERVENCIONES_REALIZADA",codigo:intervencionesCodigo};
 controles.push(...evaluarConfianza({scope:evidencia.scope,controles,fuentes}));
 controles.push(...evaluarEjecutivo({scope:evidencia.scope,controles}));
 fuentes.Historico={completo:historicoCodigo==="HISTORICO_LEIDO",codigo:historicoCodigo};
 return {scope:evidencia.scope,completo:evidencia.completo,codigo:evidencia.codigo,controles,fuentes};
}
module.exports={leerEvidenciaOperativa,ejecutarAuditoriaOperativa};
