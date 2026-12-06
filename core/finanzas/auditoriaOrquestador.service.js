"use strict";
const {auditarLedger,auditarDuplicados,auditarConciliacionCaja,auditarSaldo,auditarEcuacionContable}=require("./auditoriaFinanciera.service");
const {auditarReversiones}=require("./auditoriaReversiones.service");
const {auditarConciliacionInterna}=require("./auditoriaConciliacionInterna.service");
const {auditarMulticuenta}=require("./auditoriaMulticuenta.service");
const {auditarIngresosGastos}=require("./auditoriaIngresosGastos.service");
const {auditarCartera,auditarObligaciones,auditarLiquidez}=require("./auditoriaObligaciones.service");
const {auditarInventario,auditarValoracion}=require("./auditoriaInventario.service");
const {auditarRecetas}=require("./auditoriaRecetas.service");
const {auditarRentabilidad}=require('./auditoriaRentabilidad.service');
const {auditarMermas}=require('./auditoriaMermas.service');
const {auditarAnomalias}=require('./auditoriaAnomalias.service');
const {auditarFiscal}=require('./auditoriaFiscal.service');
const {auditarCierre}=require('./auditoriaCierre.service');
const {generarTratamiento}=require("./auditoriaTratamiento.service");
const {generarInformeEjecutivo}=require("./auditoriaInforme.service");
const {generarDiagnostico}=require("./auditoriaDiagnostico.service");
const {evaluarMaterialidadHallazgo}=require("./auditoriaMaterialidad.service");
const {clasificarControl}=require("./auditoriaRiesgo.service");
const {leerEvidenciaFinanciera}=require("./auditoriaLectura.service");
const pendiente=(control,codigo)=>({control,version:"1.0.0",estado:"NO_EVALUABLE",codigo,evidencia:{}});
// Never infer independent balances, settlement or ledger coverage from operational rows.
async function ejecutarAuditoriaFinanciera(args,leer=leerEvidenciaFinanciera){
 const lectura=await leer(args);
 const controles=[
 pendiente("AF-C001","LEDGER_COBERTURA_NO_ACREDITADA"),
 pendiente("AF-C002","LIQUIDACION_INDEPENDIENTE_NO_DISPONIBLE"),
 pendiente("AF-C003","REFERENCIAS_ECONOMICAS_NO_ACREDITADAS"),
 pendiente("AF-C004","SALDO_FINAL_INDEPENDIENTE_NO_DISPONIBLE"),
 pendiente("AF-C005","ESTADOS_CONTABLES_NO_DISPONIBLES")
 ];
 if(lectura.completo===true){
  const registros=lectura.fuentes.registros.filter(r=>r.origen==="Venta"&&r.estadoPago!=="ANULADO");
  if(registros.length&&registros.every(r=>r.referenciaOrigen)){
   const resultado=auditarDuplicados({scope:lectura.scope,snapshot:{...lectura.scope,completo:true,registros:registros.map(r=>({...r,origen:r.referenciaOrigen.tipo,referencia:r.referenciaOrigen.id}))}});
   controles[2]={...resultado,evidencia:{...resultado.evidencia,alcance:"VENTAS_VIGENTES_DEL_PERIODO_Y_SEDE"}};
  }
 }
 controles.push(auditarReversiones({scope:lectura.scope,snapshot:lectura.movimientos}));
 controles.push(auditarConciliacionInterna({scope:lectura.scope,fuentes:lectura.fuentes,movimientos:lectura.movimientos}));
 if(args?.incluirMulticuenta===true)controles.push(auditarMulticuenta({scope:lectura.scope,fuentes:lectura.fuentes,cuentas:lectura.multicuenta?.cuentas,snapshots:lectura.multicuenta?.snapshots}));
 controles.push(auditarIngresosGastos({scope:lectura.scope,fuentes:lectura.fuentes}));
 controles.push(auditarCartera({scope:lectura.scope,fuentes:lectura.fuentes}));
 controles.push(auditarObligaciones({scope:lectura.obligacionesScope,snapshot:lectura.obligaciones}));
 controles.push(auditarLiquidez({scope:lectura.obligacionesScope,obligaciones:lectura.obligacionesLiquidez,tesoreria:lectura.tesoreria}));
 controles.push(auditarInventario({scope:lectura.inventarioScope,snapshot:lectura.inventario}));
 controles.push(auditarValoracion({scope:lectura.inventarioScope,snapshot:lectura.inventario}));
 controles.push(auditarRecetas({scope:lectura.recetasScope,snapshot:lectura.recetas}));
 controles.push(auditarRentabilidad({scope:lectura.scope,snapshot:lectura.rentabilidad}));
 controles.push(auditarMermas({scope:lectura.scope,snapshot:lectura.mermas}));
 controles.push(auditarAnomalias({scope:lectura.scope,fuentes:lectura.fuentes}));
 controles.push(auditarFiscal({scope:lectura.scope,snapshot:lectura.fiscal}));
 controles.push(auditarCierre({scope:lectura.scope,controles,capturadoAt:lectura.capturadoAt}));
 const resumen={SATISFACTORIO:0,HALLAZGO:0,NO_EVALUABLE:0,ERROR:0};
 for(const c of controles)resumen[c.estado]++;
 const informe={version:"1.0.0",scope:lectura.scope||null,capturadoAt:lectura.capturadoAt||null,cobertura:lectura.cobertura||lectura.codigo||"INSUFICIENTE",estado:resumen.ERROR?"ERROR":resumen.HALLAZGO?"HALLAZGOS":resumen.NO_EVALUABLE?"INCOMPLETA":"CONTROLES_SATISFACTORIOS",resumen,controles:controles.map(c=>({...c,clasificacion:clasificarControl(c),materialidad:evaluarMaterialidadHallazgo({scope:lectura.scope,hallazgo:c})}))};
 return {...informe,diagnostico:generarDiagnostico(informe),informeEjecutivo:generarInformeEjecutivo(informe),tratamiento:generarTratamiento(informe)};
}
module.exports={ejecutarAuditoriaFinanciera};
