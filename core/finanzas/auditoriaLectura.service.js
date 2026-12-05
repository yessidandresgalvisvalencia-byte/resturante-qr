"use strict";
const {adaptarFuentesFinancieras}=require("./auditoriaFuentes.adapter");
const {adaptarMovimientosCaja}=require("./auditoriaCaja.adapter");
// Internal reader: scope must come from authorized server context, never directly from HTTP input.
// Reuses existing models and connection. Snapshot transaction is read-only.
// Process-local admission control: bounded FIFO, no database session while waiting.
const MAX_ACTIVAS=10,MAX_ESPERA=100,ESPERA_MS=15000;
let activas=0;
const pendientes=[];
function admitir(){
 if(activas<MAX_ACTIVAS){activas++;return Promise.resolve(true);}
 if(pendientes.length>=MAX_ESPERA)return Promise.resolve(false);
 return new Promise(resolve=>{
  const item={resolve,timer:null};
  item.timer=setTimeout(()=>{const i=pendientes.indexOf(item);if(i>=0){pendientes.splice(i,1);resolve(false);}},ESPERA_MS);
  pendientes.push(item);
 });
}
function liberar(){
 const siguiente=pendientes.shift();
 if(siguiente){clearTimeout(siguiente.timer);siguiente.resolve(true);}
 else activas--;
}
async function leerEvidenciaFinanciera(args,deps){
 if(!await admitir())return {completo:false,codigo:"CAPACIDAD_AUDITORIA_AGOTADA"};
 try{return await leerSnapshotFinanciero(args,deps);}
 finally{liberar();}
}
async function leerSnapshotFinanciero({scope,desde,hasta,limite=2000,incluirMulticuenta=false}={},deps) {
 const fail=codigo=>({completo:false,codigo});
 if(!scope||!["empresaId","sedeId","cuentaId"].every(k=>typeof scope[k]==="string"&&/^[a-f0-9]{24}$/i.test(scope[k]))||scope.moneda!=="COP")return fail("SCOPE_INVALIDO");
 if(!(desde instanceof Date)||!(hasta instanceof Date)||!Number.isFinite(+desde)||!Number.isFinite(+hasta)||desde>=hasta||hasta-desde>32*86400000||!Number.isInteger(limite)||limite<1||limite>5000)return fail("PERIODO_O_LIMITE_INVALIDO");
 const periodo=desde.toISOString()+"/"+hasta.toISOString();
 const alcance={...scope,periodo};
 const {Venta,Gasto,MovimientoCaja,CuentaTesoreria,connection}=deps||{Venta:require("../../models/Venta"),Gasto:require("../../models/Gasto"),MovimientoCaja:require("./models/MovimientoCaja"),CuentaTesoreria:require("./models/CuentaTesoreria"),connection:require("mongoose").connection};
 if([Venta,Gasto,MovimientoCaja,CuentaTesoreria].some(m=>!m||m.db!==connection))return fail("CONEXION_INCONSISTENTE");
 let session;
 try {
  session=await connection.startSession();
  let salida;
  await session.withTransaction(async()=>{
   const base={empresaId:scope.empresaId,sedeId:scope.sedeId};
   const cuenta=await CuentaTesoreria.findOne({...base,_id:scope.cuentaId,moneda:"COP",deletedAt:null}).select("_id").maxTimeMS(5000).session(session).lean().exec();
   if(!cuenta){salida=fail("CUENTA_NO_DISPONIBLE");return;}
   const rango={$gte:desde,$lt:hasta};
   const leer=async(model,filtro,campos)=>model.find(filtro).select(campos).sort({_id:1}).limit(limite+1).maxTimeMS(5000).session(session).lean().exec();
   const ventas=await leer(Venta,{...base,fecha:rango},"_id empresaId sedeId estado total origen origenId fecha precioUnitario costoUnitario cantidad costoTotal utilidadBruta margenBruto");
   const gastos=await leer(Gasto,{...base,fecha:rango},"_id empresaId sedeId estado estadoPago monto fecha");
   const caja=await leer(MovimientoCaja,{...base,cuentaTesoreriaId:scope.cuentaId,confirmadoAt:rango,deletedAt:null},"_id empresaId sedeId cuentaTesoreriaId moneda direccion monto tipoAsiento movimientoOriginalId estadoAsignacionCuenta deletedAt confirmadoAt origenTipo origenId");
   if([ventas,gastos,caja].some(a=>a.length>limite)){salida=fail("LIMITE_EXCEDIDO");return;}
   const etiquetar=rows=>rows.map(r=>({...r,periodo}));
   const fuentes=adaptarFuentesFinancieras({scope:alcance,ventas:etiquetar(ventas),gastos:etiquetar(gastos),completo:true});
   const movimientos=adaptarMovimientosCaja({scope:alcance,registros:etiquetar(caja),completo:true});
   // Optional multicuenta evidence shares the same snapshot transaction.
   let multicuenta=null;
   if(incluirMulticuenta===true){
    const cuentas=await CuentaTesoreria.find({...base,moneda:"COP",deletedAt:null}).select("_id").sort({_id:1}).limit(101).maxTimeMS(5000).session(session).lean().exec();
    if(cuentas.length>0&&cuentas.length<=100){
     const ids=cuentas.map(c=>String(c._id));
     const todos=await leer(MovimientoCaja,{...base,cuentaTesoreriaId:{$in:ids},confirmadoAt:rango,deletedAt:null},"_id empresaId sedeId cuentaTesoreriaId moneda direccion monto tipoAsiento movimientoOriginalId estadoAsignacionCuenta deletedAt confirmadoAt origenTipo origenId");
     if(todos.length<=limite){
      const porCuenta=new Map(ids.map(id=>[id,[]]));
      for(const r of todos)porCuenta.get(String(r.cuentaTesoreriaId)).push({...r,periodo});
      const snapshots=ids.map(cuentaId=>adaptarMovimientosCaja({scope:{...alcance,cuentaId},registros:porCuenta.get(cuentaId),completo:true}));
      multicuenta={cuentas:ids,snapshots};
     }
    }
   }
   let obligaciones=null,obligacionesScope=null;
   const Compra=deps?.Compra||(!deps?require("../../models/Compra"):null);
   if(Compra?.db===connection){
    obligacionesScope={...base,moneda:"COP",corte:new Date().toISOString()};
    const compras=await leer(Compra,{...base,estado:"registrada",estadoPago:{$in:["pendiente","parcial"]}},"_id empresaId sedeId total saldoPendientePago estadoPago fechaVencimientoPago");
    const pendientes=await leer(Gasto,{...base,estado:"registrado",estadoPago:{$in:["pendiente","desconocido"]}},"_id empresaId sedeId monto estadoPago fechaVencimientoPago");
    if(compras.length<=limite&&pendientes.length<=limite){
     const adaptar=(r,tipo)=>{const monto=tipo==="COMPRA"?(r.estadoPago==="parcial"?r.saldoPendientePago:r.total):r.monto;return {...obligacionesScope,empresaId:String(r.empresaId),sedeId:String(r.sedeId),origenTipo:tipo,origenId:String(r._id),estadoPago:r.estadoPago,fechaVencimiento:r.fechaVencimientoPago??null,cuantificable:r.estadoPago!=="desconocido"&&typeof monto==="number"&&Number.isFinite(monto),montoPendiente:monto};};
     obligaciones={...obligacionesScope,completo:true,alcance:"COMPRAS_Y_GASTOS_REGISTRADOS_NO_INCLUYE_PROYECCIONES",registros:[...compras.map(r=>adaptar(r,"COMPRA")),...pendientes.map(r=>adaptar(r,"GASTO"))]};
    }
   }
   if(obligaciones){
    const Recurrente=deps?.ObligacionRecurrente||(!deps?require("./models/ObligacionRecurrente"):null);
    if(Recurrente?.db===connection){
     const {generarVencimientos}=require("./obligacionesRecurrentes.service");
     const inicio=new Date(obligacionesScope.corte);inicio.setUTCHours(0,0,0,0);
     const fin=new Date(+inicio+8*86400000);
     const recurrentes=await leer(Recurrente,{...base,estado:"activa",deletedAt:null,proximoVencimiento:{$lt:fin}},"_id empresaId sedeId monto frecuencia proximoVencimiento fechaFin");
     if(recurrentes.length<=limite&&recurrentes.every(r=>String(r.empresaId)===base.empresaId&&String(r.sedeId)===base.sedeId&&Number.isFinite(+new Date(r.proximoVencimiento))&&+new Date(r.proximoVencimiento)>=+inicio-90*86400000&&["SEMANAL","QUINCENAL","MENSUAL","BIMESTRAL","TRIMESTRAL","SEMESTRAL","ANUAL"].includes(r.frecuencia))){
      const proyecciones=recurrentes.flatMap(r=>generarVencimientos({obligacion:r,desde:inicio,hasta:fin}).map(v=>({...obligacionesScope,...v,origenId:String(r._id),sedeId:String(r.sedeId)})));
      if(proyecciones.length+obligaciones.registros.length<=limite){obligaciones.registros.push(...proyecciones);obligaciones.alcance="COMPRAS_GASTOS_Y_PROYECCIONES_REGISTRADAS";}
     }
    }
   }
   let tesoreria=null,obligacionesLiquidez=null;
   if(obligaciones?.alcance==="COMPRAS_GASTOS_Y_PROYECCIONES_REGISTRADAS"){
    const {auditarObligaciones}=require("./auditoriaObligaciones.service");
    const {cents}=require("./dineroExacto");
    const evaluacion=auditarObligaciones({scope:obligacionesScope,snapshot:obligaciones});
    if(evaluacion.estado!=="ERROR"){
     obligacionesLiquidez={...obligacionesScope,completo:true,...evaluacion.evidencia};
     const cuentas=await CuentaTesoreria.find({...base,estado:"activa",moneda:"COP",deletedAt:null}).select("_id empresaId sedeId saldoInicial saldoInicialAt").sort({_id:1}).limit(21).maxTimeMS(5000).session(session).lean().exec();
     const sinAsignar=await leer(MovimientoCaja,{...base,deletedAt:null,$or:[{cuentaTesoreriaId:null},{estadoAsignacionCuenta:"SIN_ASIGNAR"}]},"_id");
     if(cuentas.length>0&&cuentas.length<=20&&sinAsignar.length===0&&cuentas.every(c=>String(c.empresaId)===base.empresaId&&String(c.sedeId)===base.sedeId&&c.saldoInicial!=null&&Number.isFinite(+new Date(c.saldoInicialAt))&&c.saldoInicialAt!=null&&+new Date(c.saldoInicialAt)<=Date.parse(obligacionesScope.corte))){
      const {calcularSaldoCuenta}=require("./tesoreria.service");
      let saldo=0n;
      for(const c of cuentas){const s=await calcularSaldoCuenta(c,session,{hasta:new Date(obligacionesScope.corte),modelo:MovimientoCaja});saldo+=cents(s.saldoDisponible,"saldoDisponible");}
      tesoreria={...obligacionesScope,completo:true,saldoCentavos:String(saldo),alcance:"SALDO_INTERNO_REGISTRADO_NO_CONCILIADO_CON_BANCOS"};
     }
    }
   }
   let inventario=null,inventarioScope=null;
   const Inventario=deps?.Inventario||(!deps?require('../../models/Inventario'):null);
   if(Inventario?.db===connection){
    inventarioScope={...base,corte:new Date().toISOString()};
    const items=await leer(Inventario,{...base,anulado:false},'_id empresaId sedeId cantidad costo estado fechaVencimiento anulado');
    if(items.length<=limite)inventario={...inventarioScope,completo:true,registros:items.map(v=>({...inventarioScope,...v,id:String(v._id),empresaId:String(v.empresaId),sedeId:String(v.sedeId)}))};
   }
   let recetas=null,recetasScope=null;
   const Sede=deps?.Sede||(!deps?require("../../models/sede"):null);
   const Restaurante=deps?.Restaurante||(!deps?require("../../models/restaurante"):null);
   const Receta=deps?.Receta||(!deps?require("../../models/Receta"):null);
   if([Sede,Restaurante,Receta].every(m=>m?.db===connection)){
    const sede=await Sede.findOne({_id:base.sedeId,empresaId:base.empresaId}).select("_id empresaId restauranteId").maxTimeMS(5000).session(session).lean().exec();
    if(sede&&typeof sede.restauranteId==="string"&&sede.restauranteId){
     const restaurantId=sede.restauranteId;
     const restaurante=await Restaurante.findOne({restaurantId,empresaId:base.empresaId}).select("_id empresaId restaurantId").maxTimeMS(5000).session(session).lean().exec();
     const sedes=await Sede.find({restauranteId:restaurantId}).select("_id empresaId restauranteId").limit(2).maxTimeMS(5000).session(session).lean().exec();
     if(restaurante&&String(restaurante.empresaId)===base.empresaId&&restaurante.restaurantId===restaurantId&&sedes.length===1&&String(sedes[0]._id)===base.sedeId&&String(sedes[0].empresaId)===base.empresaId){
      recetasScope={...base,restaurantId,corte:new Date().toISOString()};
      const rows=await leer(Receta,{restaurantId,activa:true},"_id restaurantId activa materiaPrima manoObra cis costoTotal porciones costoPorPorcion");
      if(rows.length<=limite)recetas={...recetasScope,completo:true,sedes:sedes.map(s=>({empresaId:String(s.empresaId),sedeId:String(s._id),restaurantId:s.restauranteId})),registros:rows.map(v=>({...v,id:String(v._id)}))};
     }
    }
   }
   const rentabilidad={...alcance,completo:true,registros:ventas.map(v=>({...v,...alcance,id:String(v._id),empresaId:String(v.empresaId),sedeId:String(v.sedeId)}))};
   let mermas=null;
   const MovimientoInventario=deps?.MovimientoInventario||(!deps?require("../../models/MovimientoInventario"):null);
   if(MovimientoInventario?.db===connection){
    const rows=await leer(MovimientoInventario,{...base,fecha:rango},"_id empresaId sedeId tipo motivo cantidad stockAnterior stockNuevo costoUnitario");
    if(rows.length<=limite)mermas={...alcance,completo:true,registros:rows.map(v=>({...v,...alcance,id:String(v._id),empresaId:String(v.empresaId),sedeId:String(v.sedeId)}))};
   }
   let fiscal=null;
   const FacturacionDocumento=deps?.FacturacionDocumento||(!deps?require("../facturacion/FacturacionDocumento"):null);
   if(FacturacionDocumento?.db===connection){
    const rows=await leer(FacturacionDocumento,{...base,createdAt:rango,deletedAt:null},"_id empresaId sedeId ventaId tipoDocumento estado proveedor numero cufe");
    if(rows.length<=limite)fiscal={...alcance,completo:true,registros:rows.map(v=>({...v,...alcance,id:String(v._id),ventaId:v.ventaId?String(v.ventaId):null,empresaId:String(v.empresaId),sedeId:String(v.sedeId)}))};
   }
   salida={fiscal,mermas,rentabilidad,recetas,recetasScope,inventario,inventarioScope,tesoreria,obligacionesLiquidez,obligaciones,obligacionesScope,multicuenta,completo:fuentes.completo&&movimientos.completo,scope:alcance,fuentes,movimientos,cobertura:"REGISTROS_CON_FECHA_EN_PERIODO_NO_CERTIFICA_LIQUIDACION_NI_SALDOS",capturadoAt:new Date().toISOString()};
  },{readConcern:{level:"snapshot"},readPreference:"primary"});
  return salida||fail("LECTURA_INCOMPLETA");
 }catch{return fail("LECTURA_CONSISTENTE_NO_DISPONIBLE");}
 finally{if(session)await session.endSession();}
}
module.exports={leerEvidenciaFinanciera};
