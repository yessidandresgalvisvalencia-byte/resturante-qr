"use strict";

const mongoose = require("mongoose");

const Venta = require("../../models/Venta");
const Compra = require("../../models/Compra");
const Gasto = require("../../models/Gasto");
const MovimientoCaja = require("./models/MovimientoCaja");
const {
  resolverCuentaPorMetodo
} = require("./tesoreria.service");
const eventBus = require("../eventos/eventBus");
const { cents, safeCents } = require("./dineroExacto");

const TIPOS_SOPORTADOS = Object.freeze([
  "VENTA_COMPLETADA",
  "GASTO_REGISTRADO",
  "GASTO_PAGO_ACTUALIZADO",
  "COMPRA_REGISTRADA",
  "COMPRA_PAGO_ACTUALIZADO"
]);

function numeroPositivo(valor) {
  if (valor == null || valor === "") return null;
  // Fail closed on fractional-cent values, overflow and unsafe numeric input.
  // Do not silently coerce a malformed financial event into a valid asiento.
  const centavos = cents(valor, "montoCaja");
  return centavos > 0n ? safeCents(centavos, "montoCaja") : null;
}

function fechaSegura(valor, fallback = new Date()) {
  const fecha = valor
    ? new Date(valor)
    : fallback;

  return Number.isNaN(fecha.getTime())
    ? fallback
    : fecha;
}

function idValido(valor) {
  return Boolean(
    valor &&
    mongoose.Types.ObjectId.isValid(valor)
  );
}

function referenciaEconomica(payload) {
  const valor =
    payload?.cajaReferencia ||
    payload?.metadata?.cajaReferencia ||
    null;

  if (!valor) return null;

  return String(valor)
    .trim()
    .slice(0, 200) || null;
}

function claveEstadoFuente({
  origenTipo,
  origenId,
  tipoAsiento,
  sourceUpdatedAt,
  occurredAt
}) {
  const marca =
    fechaSegura(
      sourceUpdatedAt,
      fechaSegura(occurredAt)
    ).toISOString();

  return [
    origenTipo,
    String(origenId),
    tipoAsiento,
    marca
  ].join(":");
}

function construirCandidatoDesdeEvento(event) {
  const eventName =
    String(event?.eventName || "");

  if (!TIPOS_SOPORTADOS.includes(eventName)) {
    return null;
  }

  const payload =
    event?.payload || {};

  if (eventName === "VENTA_COMPLETADA") {
    if (
      !idValido(payload.ventaId) ||
      !idValido(payload.empresaId)
    ) {
      return null;
    }

    const monto =
      numeroPositivo(payload.total);

    if (!monto) return null;

    return {
      accion: "CONFIRMAR",
      origenTipo: "VENTA",
      origenId: payload.ventaId,
      empresaId: payload.empresaId,
      sedeId:
        idValido(payload.sedeId)
          ? payload.sedeId
          : null,
      direccion: "ENTRADA",
      monto,
      concepto:
        String(
          payload.concepto ||
          "Venta pagada"
        ),
      metodoPago:
        String(
          payload.metodoPago || ""
        ),
      referenciaEconomica:
        referenciaEconomica(payload),
      confirmadoAt:
        fechaSegura(
          payload.fecha,
          fechaSegura(event.occurredAt)
        ),
      claveIdempotencia:
        claveEstadoFuente({
          origenTipo: "VENTA",
          origenId: payload.ventaId,
          tipoAsiento: "CONFIRMACION",
          sourceUpdatedAt:
            payload.sourceUpdatedAt,
          occurredAt:
            event.occurredAt
        }),
      metadata: {
        eventName,
        estadoPago: "pagado"
      }
    };
  }

  const esGasto =
    eventName.startsWith("GASTO_");

  const origenTipo =
    esGasto
      ? "GASTO"
      : "COMPRA";

  const origenId =
    esGasto
      ? payload.gastoId
      : payload.compraId;

  if (
    !idValido(origenId) ||
    !idValido(payload.empresaId)
  ) {
    return null;
  }

  const monto =
    numeroPositivo(
      esGasto
        ? payload.monto
        : payload.total
    );

  if (!monto) return null;

  const estadoPago =
    String(
      payload.estadoPago ||
      "desconocido"
    );

  const estadoAnterior =
    String(
      payload.estadoPagoAnterior ||
      ""
    );

  let accion = "IGNORAR";

  if (estadoPago === "pagado") {
    accion = "CONFIRMAR";
  } else if (
    estadoAnterior === "pagado"
  ) {
    accion = "REVERSAR";
  }

  if (accion === "IGNORAR") {
    return null;
  }

  const tipoAsiento =
    accion === "CONFIRMAR"
      ? "CONFIRMACION"
      : "REVERSION";

  return {
    accion,
    origenTipo,
    origenId,
    empresaId: payload.empresaId,
    sedeId:
      idValido(payload.sedeId)
        ? payload.sedeId
        : null,
    direccion: "SALIDA",
    monto,
    concepto:
      String(
        esGasto
          ? payload.concepto ||
            "Gasto pagado"
          : payload.proveedor
            ? `Compra pagada a ${payload.proveedor}`
            : "Compra pagada"
      ),
    metodoPago:
      String(
        payload.metodoPago || ""
      ),
    referenciaEconomica:
      referenciaEconomica(payload),
    confirmadoAt:
      eventName.endsWith(
        "_PAGO_ACTUALIZADO"
      )
        ? fechaSegura(
            payload.sourceUpdatedAt,
            fechaSegura(
              event.occurredAt
            )
          )
        : fechaSegura(
            payload.fecha,
            fechaSegura(
              event.occurredAt
            )
          ),
    claveIdempotencia:
      claveEstadoFuente({
        origenTipo,
        origenId,
        tipoAsiento,
        sourceUpdatedAt:
          payload.sourceUpdatedAt,
        occurredAt:
          event.occurredAt
      }),
    metadata: {
      eventName,
      estadoPago,
      estadoPagoAnterior:
        estadoAnterior || null
    }
  };
}

function consultaCajaConSesion(query, session) {
  return session ? query.session(session) : query;
}

async function buscarConfirmacionActiva({
  empresaId,
  origenTipo,
  origenId,
  referenciaEconomica: referencia = null,
  direccion = null,
  session = null
}) {
  const filtroOrigen = {
    empresaId,
    origenTipo,
    origenId,
    tipoAsiento: "CONFIRMACION",
    deletedAt: null
  };

  const confirmaciones =
    await consultaCajaConSesion(MovimientoCaja.find(
      filtroOrigen
    )
      .sort({
        confirmadoAt: -1,
        createdAt: -1
      })
      , session).lean();

  for (const confirmacion of confirmaciones) {
    const reversada =
      await consultaCajaConSesion(MovimientoCaja.exists({
        empresaId,
        tipoAsiento: "REVERSION",
        movimientoOriginalId:
          confirmacion._id,
        deletedAt: null
      }), session);

    if (!reversada) {
      return confirmacion;
    }
  }

  if (!referencia) {
    return null;
  }

  const candidatasReferencia =
    await consultaCajaConSesion(MovimientoCaja.find({
      empresaId,
      referenciaEconomica:
        referencia,
      tipoAsiento: "CONFIRMACION",
      ...(direccion
        ? { direccion }
        : {}),
      deletedAt: null
    })
      .sort({
        confirmadoAt: -1,
        createdAt: -1
      })
      , session).lean();

  for (
    const confirmacion of
    candidatasReferencia
  ) {
    const reversada =
      await consultaCajaConSesion(MovimientoCaja.exists({
        empresaId,
        tipoAsiento: "REVERSION",
        movimientoOriginalId:
          confirmacion._id,
        deletedAt: null
      }), session);

    if (!reversada) {
      return confirmacion;
    }
  }

  return null;
}

async function crearIdempotente(documento, session = null) {
  if (session) {
    const [creado] = await MovimientoCaja.create(
      [documento], { session }
    );
    return {
      movimiento: creado.toObject(),
      creado: true
    };
  }

  try {
    const creado =
      await MovimientoCaja.create(
        documento
      );

    return {
      movimiento:
        creado.toObject(),
      creado: true
    };
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }

    const existente =
      await MovimientoCaja.findOne({
        claveIdempotencia:
          documento.claveIdempotencia
      }).lean();

    if (!existente) {
      throw error;
    }

    return {
      movimiento: existente,
      creado: false
    };
  }
}

async function confirmarMovimiento(candidato, session = null) {
  // A manual receipt is written atomically with its sale. A delayed or
  // replayed completion event must never recreate a reversed receipt.
  if (candidato.origenTipo === "VENTA") {
    const venta = await Venta.findOne({
      _id: candidato.origenId,
      empresaId: candidato.empresaId,
      sedeId: candidato.sedeId
    }).select("estado origen").lean();
    if (!venta || venta.estado !== "pagada") {
      return { movimiento: null, creado: false, deduplicado: true };
    }
    if (venta.origen === "caja_manual") {
      const original = await MovimientoCaja.findOne({
        empresaId: candidato.empresaId,
        sedeId: candidato.sedeId,
        origenTipo: "VENTA",
        origenId: candidato.origenId,
        tipoAsiento: "CONFIRMACION",
        deletedAt: null
      }).lean();
      if (!original) throw Error("CAJA_MANUAL_REQUIERE_CONCILIACION");
      return { movimiento: original, creado: false, deduplicado: true };
    }
  }
  const existente =
    await buscarConfirmacionActiva({
      session,
      empresaId:
        candidato.empresaId,
      origenTipo:
        candidato.origenTipo,
      origenId:
        candidato.origenId,
      referenciaEconomica:
        candidato.referenciaEconomica,
      direccion:
        candidato.direccion
    });

  if (existente) {
    return {
      movimiento: existente,
      creado: false,
      deduplicado: true
    };
  }

  const cuentaTesoreriaId =
    await resolverCuentaPorMetodo({
      session,
      empresaId:
        candidato.empresaId,
      sedeId:
        candidato.sedeId,
      metodoPago:
        candidato.metodoPago
    });

  return crearIdempotente({
    empresaId:
      candidato.empresaId,
    sedeId:
      candidato.sedeId,
    cuentaTesoreriaId,
    estadoAsignacionCuenta:
      cuentaTesoreriaId
        ? "ASIGNADA"
        : "SIN_ASIGNAR",
    direccion:
      candidato.direccion,
    monto:
      candidato.monto,
    moneda: "COP",
    origenTipo:
      candidato.origenTipo,
    origenId:
      candidato.origenId,
    tipoAsiento:
      "CONFIRMACION",
    movimientoOriginalId: null,
    concepto:
      candidato.concepto,
    metodoPago:
      candidato.metodoPago,
    claveIdempotencia:
      candidato.claveIdempotencia,
    referenciaEconomica:
      candidato.referenciaEconomica,
    confirmadoAt:
      candidato.confirmadoAt,
    metadata:
      candidato.metadata,
    createdBy: null,
    deletedAt: null
  }, session);
}

async function reversarMovimiento(candidato, session = null) {
  const original =
    await buscarConfirmacionActiva({
      session,
      empresaId:
        candidato.empresaId,
      origenTipo:
        candidato.origenTipo,
      origenId:
        candidato.origenId
    });

  if (!original) {
    return {
      movimiento: null,
      creado: false,
      deduplicado: true
    };
  }

  return crearIdempotente({
    empresaId:
      candidato.empresaId,
    sedeId:
      original.sedeId || null,
    cuentaTesoreriaId:
      original.cuentaTesoreriaId || null,
    estadoAsignacionCuenta:
      original.estadoAsignacionCuenta ||
      (
        original.cuentaTesoreriaId
          ? "ASIGNADA"
          : "SIN_ASIGNAR"
      ),
    direccion:
      original.direccion,
    monto:
      original.monto,
    moneda:
      original.moneda || "COP",
    origenTipo:
      candidato.origenTipo,
    origenId:
      candidato.origenId,
    tipoAsiento:
      "REVERSION",
    movimientoOriginalId:
      original._id,
    concepto:
      `Reversion: ${original.concepto || candidato.concepto}`,
    metodoPago:
      original.metodoPago || "",
    claveIdempotencia:
      candidato.claveIdempotencia,
    referenciaEconomica:
      original.referenciaEconomica ||
      null,
    confirmadoAt:
      fechaSegura(
        candidato.confirmadoAt
      ),
    metadata: {
      ...candidato.metadata,
      revierte:
        String(original._id)
    },
    createdBy: null,
    deletedAt: null
  }, session);
}


async function acreditarOrigenGasto(event, session) {
  const payload = event?.payload || {};

  if (
    !idValido(payload.gastoId) ||
    !idValido(payload.empresaId) ||
    (payload.sedeId != null && !idValido(payload.sedeId))
  ) {
    return false;
  }

  if (!payload.sourceUpdatedAt) return false;

  const version = new Date(payload.sourceUpdatedAt);

  if (!Number.isFinite(version.getTime())) {
    return false;
  }

  const gasto = await consultaCajaConSesion(Gasto.findOne({
    _id: payload.gastoId,
    empresaId: payload.empresaId,
    sedeId: payload.sedeId || null,
    estado: "registrado",
    updatedAt: version
  }), session).lean();

  if (!gasto) return false;

  try {
    const valido = (
      cents(gasto.monto) === cents(payload.monto) &&
      cents(gasto.monto) > 0n &&
      (gasto.estadoPago || "desconocido") ===
        (payload.estadoPago || "desconocido") &&
      String(gasto.metodoPago || "") ===
        String(payload.metodoPago || "") &&
      String(gasto.metadata?.cajaReferencia || "") ===
        String(payload.cajaReferencia || "")
    );
    return valido ? gasto : false;
  } catch {
    return false;
  }
}

async function registrarMovimientoDesdeEvento(
  event,
  opciones = {}
) {
  const {
    emitirEvento = true,
    session: externa = null
  } = opciones;
  const candidato =
    construirCandidatoDesdeEvento(
      event
    );

  if (!candidato) {
    return {
      movimiento: null,
      creado: false,
      ignorado: true
    };
  }

  let resultado;

  if (externa && (
    !externa.inTransaction() ||
    emitirEvento ||
    candidato.origenTipo !== "GASTO"
  )) {
    throw Error("CAJA_SESION_EXTERNA_INVALIDA");
  }

  if (candidato.origenTipo === "GASTO") {
    const session = externa || await mongoose.startSession();

    try {
      const procesar = async () => {
        const gasto = await acreditarOrigenGasto(event, session);

        if (!gasto) {
          return {
            movimiento: null,
            creado: false,
            ignorado: true,
            motivo: "GASTO_ORIGEN_NO_ACREDITADO"
          };
        }

        const fence = await Gasto.collection.updateOne({
          _id: gasto._id,
          empresaId: gasto.empresaId,
          sedeId: gasto.sedeId ?? null,
          estado: "registrado",
          updatedAt: gasto.updatedAt,
          monto: gasto.monto,

        $expr: {
          $cond: [
            {
              $eq: [
                { $type: "$_grukCostosFence" },
                "missing"
              ]
            },
            true,
            {
              $cond: [
                { $isNumber: "$_grukCostosFence" },
                {
                  $and: [
                    { $gte: ["$_grukCostosFence", 0] },
                    { $lt: [
                        "$_grukCostosFence",
                        Number.MAX_SAFE_INTEGER
                    ]},
                    { $eq: [
                        "$_grukCostosFence",
                        { $trunc: "$_grukCostosFence" }
                    ]}
                  ]
                },
                false
              ]
            }
          ]
        },

          $or: [
            { _grukCostosFence: { $exists: false } },
            { _grukCostosFence: {
                $type: "number",
                $gte: 0,
                $lt: Number.MAX_SAFE_INTEGER
            }}
          ]
        }, {
          $inc: { _grukCostosFence: 1 }
        }, { session });

        if (fence.matchedCount !== 1 ||
            fence.modifiedCount !== 1) {
          throw Error("CAJA_ORIGEN_MODIFICADO");
        }

        return candidato.accion === "REVERSAR"
          ? reversarMovimiento(candidato, session)
          : confirmarMovimiento(candidato, session);
      };

      resultado = externa
        ? await procesar()
        : await session.withTransaction(procesar, {
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" },
            readPreference: "primary"
          });
    } finally {
      if (!externa) await session.endSession();
    }

    if (resultado.ignorado) return resultado;
  } else {
    resultado = candidato.accion === "REVERSAR"
      ? await reversarMovimiento(candidato)
      : await confirmarMovimiento(candidato);
  }

  if (
    emitirEvento &&
    resultado.creado &&
    resultado.movimiento
  ) {
    eventBus.emit(
      "CAJA_MOVIMIENTO_REGISTRADO",
      {
        empresaId:
          resultado.movimiento
            .empresaId,
        sedeId:
          resultado.movimiento
            .sedeId,
        movimientoId:
          resultado.movimiento._id,
        origenTipo:
          resultado.movimiento
            .origenTipo,
        origenId:
          resultado.movimiento
            .origenId,
        direccion:
          resultado.movimiento
            .direccion,
        tipoAsiento:
          resultado.movimiento
            .tipoAsiento,
        monto:
          resultado.movimiento.monto,
        fecha:
          resultado.movimiento
            .confirmadoAt
      }
    );
  }

  return {
    ...resultado,
    ignorado: false
  };
}

// Atomic sale receipt: caller must own the transaction that writes Venta.
async function confirmarVentaEnTransaccion({venta,cuentaId=null,usuarioId,session,metodoCuenta=venta.metodoPago}) {
  if(!session?.inTransaction())throw Error("CAJA_TRANSACCION_REQUERIDA");
  const candidato=construirCandidatoDesdeEvento({eventName:"VENTA_COMPLETADA",payload:{
    ventaId:venta._id,empresaId:venta.empresaId,sedeId:venta.sedeId,total:venta.total,
    metodoPago:venta.metodoPago,concepto:venta.concepto,fecha:venta.fecha,sourceUpdatedAt:venta.updatedAt
  }});
  if(!candidato||!idValido(venta.sedeId)||!idValido(usuarioId)||venta.estado!=="pagada")throw Error("CAJA_VENTA_INVALIDA");
  const filtro={empresaId:venta.empresaId,sedeId:venta.sedeId,origenTipo:"VENTA",origenId:venta._id,tipoAsiento:"CONFIRMACION",deletedAt:null};
  const existente=await MovimientoCaja.findOne(filtro).session(session).lean();
  if(existente){
    if(cents(existente.monto)!==cents(venta.total)||String(existente.cuentaTesoreriaId||"")!==String(cuentaId||"")){const e=Error("El pago ya tiene un registro diferente");e.statusCode=409;throw e;}
    if(await MovimientoCaja.exists({empresaId:venta.empresaId,movimientoOriginalId:existente._id,tipoAsiento:"REVERSION",deletedAt:null}).session(session)){const e=Error("El pago fue revertido");e.statusCode=409;throw e;}
    return existente;
  }
  let cuenta=null;
  if(cuentaId){
    const Cuenta=require("./models/CuentaTesoreria");
    cuenta=await Cuenta.findOne({_id:cuentaId,empresaId:venta.empresaId,sedeId:venta.sedeId,estado:"activa",deletedAt:null,moneda:"COP",metodosPagoAsociados:metodoCuenta}).session(session).lean();
    if(!cuenta||+new Date(cuenta.saldoInicialAt)>+new Date(venta.fecha)){const e=Error("La cuenta no está disponible para este método o fecha");e.statusCode=409;throw e;}
  }
  const [mov]=await MovimientoCaja.create([{...filtro,cuentaTesoreriaId:cuenta?._id||null,estadoAsignacionCuenta:cuenta?"ASIGNADA":"SIN_ASIGNAR",direccion:"ENTRADA",monto:candidato.monto,moneda:"COP",concepto:candidato.concepto,metodoPago:candidato.metodoPago,claveIdempotencia:candidato.claveIdempotencia,confirmadoAt:candidato.confirmadoAt,metadata:{...candidato.metadata,registroCentral:true},createdBy:usuarioId}],{session});
  return mov.toObject();
}

// Mixed receipts use the same ledger and caller-owned transaction as single receipts.
// No public route should call this until component-level refunds and history are ready.
async function confirmarPagoMixtoEnTransaccion({venta,componentes,usuarioId,session}) {
  if(!session?.inTransaction())throw Error("CAJA_TRANSACCION_REQUERIDA");
  if(!idValido(venta._id)||!idValido(venta.empresaId)||!idValido(venta.sedeId)||!idValido(usuarioId)||venta.estado!=="pagada"||venta.metodoPago!=="mixto"||venta.origen!=="caja_manual")throw Error("CAJA_VENTA_INVALIDA");
  const {validarComponentesPago}=require("./pagoMixto.validacion");
  const partes=validarComponentesPago(String(venta.total),componentes);
  const Cuenta=require("./models/CuentaTesoreria");
  const filtro={empresaId:venta.empresaId,sedeId:venta.sedeId,origenTipo:"VENTA",origenId:venta._id,tipoAsiento:"CONFIRMACION",deletedAt:null};
  const existentes=await MovimientoCaja.find(filtro).session(session).lean();
  if(existentes.length){
    // Never append to a partial or differently allocated existing receipt.
    const conflicto=()=>Object.assign(Error("El pago mixto requiere conciliación"),{statusCode:409});
    if(existentes.length!==partes.length)throw conflicto();
    const ordenados=[];
    for(let i=0;i<partes.length;i++){
      const p=partes[i],m=existentes.find(x=>x.claveIdempotencia==="CAJA_MIXTO:"+venta._id+":"+i);
      if(!m||cents(m.monto)!==cents(p.monto)||m.metodoPago!==p.metodo||String(m.metadata?.cuentaSolicitada||"")!==String(p.cuentaId||""))throw conflicto();
      ordenados.push(m);
    }
    return ordenados;
  }
  const docs=[];
  for(let i=0;i<partes.length;i++){
    const p=partes[i];
    const scope={empresaId:venta.empresaId,sedeId:venta.sedeId,estado:"activa",deletedAt:null,moneda:"COP",metodosPagoAsociados:p.metodo,saldoInicialAt:{$lte:venta.fecha}};
    let cuenta=null;
    if(p.cuentaId){
      cuenta=await Cuenta.findOne({...scope,_id:p.cuentaId}).session(session).lean();
      if(!cuenta)throw Object.assign(Error("Cuenta no autorizada para este componente"),{statusCode:409});
    }else{
      const candidatas=await Cuenta.find(scope).limit(2).session(session).lean();
      if(candidatas.length>1)throw Object.assign(Error("Elige la cuenta de cada componente"),{statusCode:409});
      cuenta=candidatas[0]||null;
    }
    docs.push({...filtro,cuentaTesoreriaId:cuenta?._id||null,estadoAsignacionCuenta:cuenta?"ASIGNADA":"SIN_ASIGNAR",direccion:"ENTRADA",monto:p.monto,moneda:"COP",concepto:venta.concepto,metodoPago:p.metodo,claveIdempotencia:"CAJA_MIXTO:"+venta._id+":"+i,confirmadoAt:venta.fecha,createdBy:usuarioId,metadata:{registroCentral:true,componentePago:i,cuentaSolicitada:p.cuentaId}});
  }
  const movimientos=await MovimientoCaja.insertMany(docs,{session,ordered:true});
  return movimientos.map(m=>m.toObject());
}

async function obtenerResumenCaja({
  empresaId,
  sedeId = null,
  desde,
  hasta
}) {
  if (!idValido(empresaId)) {
    throw new Error(
      "CAJA_EMPRESA_ID_INVALIDO"
    );
  }

  if (
    !(desde instanceof Date) ||
    Number.isNaN(desde.getTime()) ||
    !(hasta instanceof Date) ||
    Number.isNaN(hasta.getTime()) ||
    desde >= hasta
  ) {
    throw new Error(
      "CAJA_PERIODO_INVALIDO"
    );
  }

  const match = {
    empresaId:
      new mongoose.Types.ObjectId(
        String(empresaId)
      ),
    deletedAt: null,
    confirmadoAt: {
      $gte: desde,
      $lt: hasta
    }
  };

  if (sedeId) {
    if (!idValido(sedeId)) {
      throw new Error(
        "CAJA_SEDE_ID_INVALIDO"
      );
    }

    match.sedeId =
      new mongoose.Types.ObjectId(
        String(sedeId)
      );
  }

  const rows =
    await MovimientoCaja.aggregate([
      {
        $match: {
          ...match,
          tipoAsiento:
            "CONFIRMACION"
        }
      },
      {
        $lookup: {
          from:
            "movimientos_caja",
          let: {
            confirmacionId:
              "$_id",
            empresa:
              "$empresaId"
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    {
                      $eq: [
                        "$empresaId",
                        "$$empresa"
                      ]
                    },
                    {
                      $eq: [
                        "$tipoAsiento",
                        "REVERSION"
                      ]
                    },
                    {
                      $eq: [
                        "$movimientoOriginalId",
                        "$$confirmacionId"
                      ]
                    },
                    {
                      $eq: [
                        "$deletedAt",
                        null
                      ]
                    },
                    { $or: [
                      { $ne: ["$metadata.registroCentral", true] },
                      { $lt: ["$confirmadoAt", hasta] }
                    ] }
                  ]
                }
              }
            },
            { $group: { _id: null, monto: { $sum: { $toDecimal: "$monto" } } } }
          ],
          as: "reversiones"
        }
      },
      {
        $set: {
          monto: { $subtract: [
            { $toDecimal: "$monto" },
            { $ifNull: [{ $arrayElemAt: ["$reversiones.monto", 0] }, { $toDecimal: "0" }] }
          ] }
        }
      },
      // Count economic origins, not payment components.
      { $group: {
        _id: { tipo: "$origenTipo", origen: "$origenId" },
        monto: { $sum: "$monto" }
      } },
      { $match: { monto: { $ne: 0 } } },
      {
        $group: {
          _id: "$_id.tipo",
          cantidad: {
            $sum: 1
          },
          // Historical storage remains Number. Cast each document to Decimal128
          // before summing to prevent binary floating accumulation in reports.
          monto: {
            $sum: { $toDecimal: "$monto" }
          }
        }
      }
    ]);

  const porTipo =
    new Map(
      rows.map((row) => [
        row._id,
        {
          cantidad:
            Math.max(
              0,
              Number(row.cantidad || 0)
            ),
          monto: safeCents(
            cents(row.monto == null ? "0" : String(row.monto), "montoResumen"),
            "montoResumen"
          )
        }
      ])
    );

  const ventasPagadas =
    porTipo.get("VENTA") || {
      cantidad: 0,
      monto: 0
    };

  const comprasPagadas =
    porTipo.get("COMPRA") || {
      cantidad: 0,
      monto: 0
    };

  const gastosPagados =
    porTipo.get("GASTO") || {
      cantidad: 0,
      monto: 0
    };

  return {
    desde,
    hasta,
    ventasPagadas,
    comprasPagadas,
    gastosPagados,
    entradasConfirmadas:
      ventasPagadas.monto,
    salidasConfirmadas: safeCents(
      cents(comprasPagadas.monto, "compras") +
      cents(gastosPagados.monto, "gastos"),
      "salidasConfirmadas"
    ),
    flujoConfirmadoParcial: safeCents(
      cents(ventasPagadas.monto, "ventas") -
      cents(comprasPagadas.monto, "compras") -
      cents(gastosPagados.monto, "gastos"),
      "flujoConfirmadoParcial"
    )
  };
}

async function reconciliarDocumento({
  origenTipo,
  documento
}) {
  const esPagado =
    origenTipo === "VENTA"
      ? documento.estado === "pagada"
      : (
          documento.estado !== "anulado" &&
          documento.estadoPago === "pagado"
        );

  const payloadBase = {
    empresaId:
      documento.empresaId,
    sedeId:
      documento.sedeId || null,
    metodoPago:
      documento.metodoPago || "",
    fecha:
      documento.fecha,
    sourceUpdatedAt:
      documento.updatedAt,
    cajaReferencia:
      documento.metadata
        ?.cajaReferencia ||
      null
  };

  let event = null;

  if (origenTipo === "VENTA") {
    event = {
      eventName:
        "VENTA_COMPLETADA",
      occurredAt:
        documento.updatedAt ||
        documento.createdAt ||
        documento.fecha ||
        new Date(),
      payload: {
        ...payloadBase,
        ventaId:
          documento._id,
        total:
          documento.total,
        concepto:
          documento.concepto
      }
    };
  }

  if (origenTipo === "COMPRA") {
    event = {
      eventName:
        "COMPRA_PAGO_ACTUALIZADO",
      occurredAt:
        documento.updatedAt ||
        documento.createdAt ||
        documento.fecha ||
        new Date(),
      payload: {
        ...payloadBase,
        compraId:
          documento._id,
        total:
          documento.total,
        proveedor:
          documento.proveedor,
        estadoPagoAnterior:
          esPagado
            ? "pendiente"
            : "pagado",
        estadoPago:
          documento.estadoPago ||
          "pendiente"
      }
    };
  }

  if (origenTipo === "GASTO") {
    event = {
      eventName:
        "GASTO_PAGO_ACTUALIZADO",
      occurredAt:
        documento.updatedAt ||
        documento.createdAt ||
        documento.fecha ||
        new Date(),
      payload: {
        ...payloadBase,
        gastoId:
          documento._id,
        monto:
          documento.monto,
        concepto:
          documento.concepto,
        estadoPagoAnterior:
          esPagado
            ? "pendiente"
            : "pagado",
        estadoPago:
          documento.estadoPago ||
          "desconocido"
      }
    };
  }

  if (!event) return null;

  return registrarMovimientoDesdeEvento(
    event,
    {
      emitirEvento: false
    }
  );
}

async function reconciliarPeriodoCaja({
  empresaId,
  desde,
  hasta
}) {
  if (!idValido(empresaId)) {
    throw new Error(
      "CAJA_EMPRESA_ID_INVALIDO"
    );
  }

  const empresaObjectId =
    new mongoose.Types.ObjectId(
      String(empresaId)
    );

  const enPeriodo = {
    $gte: desde,
    $lt: hasta
  };

  const filtroFecha = {
    empresaId: empresaObjectId,
    fecha: enPeriodo
  };

  const filtroActividad = {
    empresaId: empresaObjectId,
    $or: [
      { fecha: enPeriodo },
      { updatedAt: enPeriodo }
    ]
  };

  const [ventas, compras, gastos] =
    await Promise.all([
      Venta.find({
        ...filtroFecha,
        estado: "pagada"
      }).lean(),
      Compra.find({
        ...filtroActividad,
        estado: "registrada"
      }).lean(),
      Gasto.find({
        ...filtroActividad,
        estado: "registrado"
      }).lean()
    ]);

  const resultados = [];

  for (const venta of ventas) {
    resultados.push(
      await reconciliarDocumento({
        origenTipo: "VENTA",
        documento: venta
      })
    );
  }

  for (const compra of compras) {
    resultados.push(
      await reconciliarDocumento({
        origenTipo: "COMPRA",
        documento: compra
      })
    );
  }

  for (const gasto of gastos) {
    resultados.push(
      await reconciliarDocumento({
        origenTipo: "GASTO",
        documento: gasto
      })
    );
  }

  return {
    revisados:
      ventas.length +
      compras.length +
      gastos.length,
    creados:
      resultados.filter(
        (item) => item?.creado
      ).length
  };
}

module.exports = {
  confirmarVentaEnTransaccion,
  confirmarPagoMixtoEnTransaccion,
  TIPOS_SOPORTADOS,
  construirCandidatoDesdeEvento,
  registrarMovimientoDesdeEvento,
  obtenerResumenCaja,
  reconciliarPeriodoCaja
};
