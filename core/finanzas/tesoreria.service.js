"use strict";

const mongoose = require("mongoose");

const CuentaTesoreria = require("./models/CuentaTesoreria");
const TransferenciaTesoreria = require("./models/TransferenciaTesoreria");
const MovimientoCaja = require("./models/MovimientoCaja");
const eventBus = require("../eventos/eventBus");
const { cents, safeCents } = require("./dineroExacto");

function serviceError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function objectId(valor, nombre = "id") {
  if (!mongoose.Types.ObjectId.isValid(valor)) {
    throw serviceError(
      400,
      `${nombre} invalido`
    );
  }

  return new mongoose.Types.ObjectId(
    String(valor)
  );
}

function normalizarMetodoPago(valor) {
  const texto = String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (!texto) return "otro";

  if (
    texto.includes("efectivo") ||
    texto.includes("cash")
  ) return "efectivo";

  if (
    texto.includes("transfer") ||
    texto.includes("banco")
  ) return "transferencia";

  if (
    texto.includes("tarjeta") ||
    texto.includes("datafono") ||
    texto.includes("dataphone")
  ) return "tarjeta";

  if (texto.includes("nequi")) {
    return "nequi";
  }

  if (texto.includes("daviplata")) {
    return "daviplata";
  }

  return "otro";
}

async function resolverCuentaPorMetodo({
  empresaId,
  sedeId = null,
  metodoPago,
  session = null
}) {
  if (
    !String(
      metodoPago || ""
    ).trim()
  ) {
    return null;
  }

  const metodo =
    normalizarMetodoPago(
      metodoPago
    );

  const empresaObjectId =
    objectId(
      empresaId,
      "empresaId"
    );

  const consultaCuentas =
    CuentaTesoreria.find({
      empresaId:
        empresaObjectId,
      estado: "activa",
      deletedAt: null,
      metodosPagoAsociados:
        metodo
    })
      .select("_id sedeId");

  const cuentas = await (
    session
      ? consultaCuentas.session(session)
      : consultaCuentas
  ).lean();

  if (!cuentas.length) {
    return null;
  }

  if (sedeId) {
    const sedeTexto =
      String(sedeId);

    const exactas =
      cuentas.filter(
        (cuenta) =>
          cuenta.sedeId &&
          String(
            cuenta.sedeId
          ) === sedeTexto
      );

    if (exactas.length === 1) {
      return exactas[0]._id;
    }

    if (exactas.length > 1) {
      return null;
    }
  }

  const globales =
    cuentas.filter(
      (cuenta) =>
        !cuenta.sedeId
    );

  return globales.length === 1
    ? globales[0]._id
    : null;
}

function pipelineConfirmacionesActivas({
  empresaId,
  cuentaTesoreriaId = null,
  sedeId = null,
  desde = null,
  hasta = null
}) {
  const match = {
    empresaId:
      objectId(
        empresaId,
        "empresaId"
      ),
    tipoAsiento:
      "CONFIRMACION",
    deletedAt: null
  };

  if (cuentaTesoreriaId) {
    match.cuentaTesoreriaId =
      objectId(
        cuentaTesoreriaId,
        "cuentaTesoreriaId"
      );
  }

  if (sedeId) {
    match.sedeId =
      objectId(
        sedeId,
        "sedeId"
      );
  }

  if (desde) {
    match.confirmadoAt = {
      $gte: desde
    };
  }

  if (hasta) match.confirmadoAt = {...match.confirmadoAt, $lte: hasta};

  return [
    { $match: match },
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
                  ...(hasta ? [{ $lte: ["$confirmadoAt", hasta] }] : []),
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
                  }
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
    { $match: { monto: { $ne: 0 } } }
  ];
}

async function calcularSaldoCuenta(
  cuenta,
  session = null,
  {hasta = null, modelo = MovimientoCaja} = {}
) {
  if (hasta !== null && (!(hasta instanceof Date) || !Number.isFinite(+hasta) || +hasta < +new Date(cuenta.saldoInicialAt))) throw new Error("CORTE_TESORERIA_INVALIDO");
  const pipeline = [
    ...pipelineConfirmacionesActivas({
      empresaId:
        cuenta.empresaId,
      cuentaTesoreriaId:
        cuenta._id,
      desde:
        cuenta.saldoInicialAt,
      hasta
    }),
    {
      $group: {
        _id: null,
        entradas: {
          $sum: {
            $cond: [
              {
                $eq: [
                  "$direccion",
                  "ENTRADA"
                ]
              },
              { $toDecimal: "$monto" },
              { $toDecimal: "0" }
            ]
          }
        },
        salidas: {
          $sum: {
            $cond: [
              {
                $eq: [
                  "$direccion",
                  "SALIDA"
                ]
              },
              { $toDecimal: "$monto" },
              { $toDecimal: "0" }
            ]
          }
        }
      }
    }
  ];

  let aggregate =
    modelo.aggregate(
      pipeline
    );

  if (session) {
    aggregate =
      aggregate.session(
        session
      );
  }

  const [row] =
    await aggregate;

  // Decimal128 accumulation is converted back to exact integer centavos.
  // A legacy sub-cent movement fails visibly rather than distorting the balance.
  const inicialCent = cents(cuenta.saldoInicial ?? 0, "saldoInicial");
  const entradaCent = cents(row?.entradas == null ? "0" : String(row.entradas), "entradasTesoreria");
  const salidaCent = cents(row?.salidas == null ? "0" : String(row.salidas), "salidasTesoreria");
  return {
    saldoInicial: safeCents(inicialCent, "saldoInicial"),
    entradas: safeCents(entradaCent, "entradasTesoreria"),
    salidas: safeCents(salidaCent, "salidasTesoreria"),
    saldoDisponible: safeCents(inicialCent + entradaCent - salidaCent, "saldoDisponible")
  };
}

async function crearCuenta({
  empresaId,
  sedeId = null,
  nombre,
  tipo,
  saldoInicial = 0,
  saldoInicialAt = new Date(),
  metodosPagoAsociados = [],
  esPrincipal = false,
  permiteSaldoNegativo = false,
  createdBy
}) {
  const empresaObjectId =
    objectId(
      empresaId,
      "empresaId"
    );

  const sedeObjectId =
    sedeId
      ? objectId(
          sedeId,
          "sedeId"
        )
      : null;

  const usuarioObjectId =
    objectId(
      createdBy,
      "createdBy"
    );

  const fecha =
    new Date(
      saldoInicialAt
    );

  if (
    Number.isNaN(
      fecha.getTime()
    )
  ) {
    throw serviceError(
      400,
      "saldoInicialAt invalido"
    );
  }

  const maximoFuturo =
    Date.now() +
    5 * 60 * 1000;

  if (
    fecha.getTime() >
    maximoFuturo
  ) {
    throw serviceError(
      400,
      "El saldo inicial no puede fecharse en el futuro"
    );
  }

  const metodos = [
    ...new Set(
      (metodosPagoAsociados || [])
        .map(
          normalizarMetodoPago
        )
    )
  ];

  const cuenta =
    await CuentaTesoreria.create({
      empresaId:
        empresaObjectId,
      sedeId:
        sedeObjectId,
      nombre:
        String(nombre || "")
          .trim(),
      tipo,
      moneda: "COP",
      saldoInicial: safeCents(cents(saldoInicial, "saldoInicial"), "saldoInicial"),
      saldoInicialAt:
        fecha,
      metodosPagoAsociados:
        metodos,
      esPrincipal:
        Boolean(esPrincipal),
      permiteSaldoNegativo:
        Boolean(
          permiteSaldoNegativo
        ),
      createdBy:
        usuarioObjectId,
      deletedAt: null
    });

  eventBus.emit(
    "TESORERIA_CUENTA_CREADA",
    {
      empresaId:
        cuenta.empresaId,
      sedeId:
        cuenta.sedeId,
      cuentaTesoreriaId:
        cuenta._id,
      saldoInicial:
        cuenta.saldoInicial,
      saldoInicialAt:
        cuenta.saldoInicialAt
    }
  );

  return cuenta.toObject();
}

async function listarCuentas({
  empresaId,
  sedeId = null
}) {
  const filtro = {
    empresaId:
      objectId(
        empresaId,
        "empresaId"
      ),
    estado: "activa",
    deletedAt: null
  };

  if (sedeId) {
    filtro.sedeId =
      objectId(
        sedeId,
        "sedeId"
      );
  }

  const cuentas =
    await CuentaTesoreria.find(
      filtro
    )
      .sort({
        esPrincipal: -1,
        nombre: 1
      })
      .lean();

  return Promise.all(
    cuentas.map(
      async (cuenta) => ({
        ...cuenta,
        saldo:
          await calcularSaldoCuenta(
            cuenta
          )
      })
    )
  );
}

async function resumenNoAsignados({
  empresaId,
  sedeId = null,
  desde
}) {
  const match = {
    empresaId:
      objectId(
        empresaId,
        "empresaId"
      ),
    cuentaTesoreriaId: null,
    estadoAsignacionCuenta:
      "SIN_ASIGNAR",
    origenTipo: {
      $in: [
        "VENTA",
        "COMPRA",
        "GASTO"
      ]
    },
    tipoAsiento:
      "CONFIRMACION",
    deletedAt: null,
    ...(desde ? { confirmadoAt: { $gte: desde } } : {})
  };

  if (sedeId) {
    match.sedeId =
      objectId(
        sedeId,
        "sedeId"
      );
  }

  const rows =
    await MovimientoCaja.aggregate([
      { $match: match },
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
                    }
                  ]
                }
              }
            },
            {
              $limit: 1
            }
          ],
          as: "reversiones"
        }
      },
      {
        $match: {
          "reversiones.0": {
            $exists: false
          }
        }
      },
      {
        $group: {
          _id: "$direccion",
          cantidad: {
            $sum: 1
          },
          monto: {
            $sum: { $toDecimal: "$monto" }
          }
        }
      }
    ]);

  const resultado = {
    entradas: {
      cantidad: 0,
      monto: 0
    },
    salidas: {
      cantidad: 0,
      monto: 0
    }
  };

  for (const row of rows) {
    if (
      row._id ===
      "ENTRADA"
    ) {
      resultado.entradas = {
        cantidad:
          Number(
            row.cantidad || 0
          ),
        monto: safeCents(
          cents(row.monto == null ? "0" : String(row.monto), "sinAsignar"),
          "sinAsignar"
        )
      };
    }

    if (
      row._id ===
      "SALIDA"
    ) {
      resultado.salidas = {
        cantidad:
          Number(
            row.cantidad || 0
          ),
        monto: safeCents(
          cents(row.monto == null ? "0" : String(row.monto), "sinAsignar"),
          "sinAsignar"
        )
      };
    }
  }

  return resultado;
}

async function obtenerResumenTesoreria({
  empresaId,
  sedeId = null
}) {
  const cuentas =
    await listarCuentas({
      empresaId,
      sedeId
    });

  if (!cuentas.length) {
    return {
      estadoConfiabilidad:
        "SIN_CONFIGURAR",
      saldoDisponible: null,
      cuentas: [],
      movimientosSinAsignar: await resumenNoAsignados({
        empresaId,
        sedeId,
        desde: null
      }),
      advertencia:
        "No existen cuentas de tesoreria configuradas. Los movimientos confirmados sin cuenta requieren conciliacion."
    };
  }

  const desde =
    cuentas.reduce(
      (minimo, cuenta) => {
        const fecha =
          new Date(
            cuenta.saldoInicialAt
          );

        return !minimo ||
          fecha < minimo
          ? fecha
          : minimo;
      },
      null
    );

  const sinAsignar =
    await resumenNoAsignados({
      empresaId,
      sedeId,
      desde
    });

  const totalSinAsignar =
    sinAsignar.entradas.cantidad +
    sinAsignar.salidas.cantidad;

  const saldoDisponible = safeCents(
    cuentas.reduce(
      (total, cuenta) => total +
        cents(cuenta.saldo?.saldoDisponible ?? 0, "saldoCuenta"),
      0n
    ),
    "saldoTesoreria"
  );

  return {
    estadoConfiabilidad:
      totalSinAsignar > 0
        ? "PARCIAL"
        : "COMPLETO",
    saldoDisponible,
    cuentas,
    movimientosSinAsignar:
      sinAsignar,
    advertencia:
      totalSinAsignar > 0
        ? "Existen movimientos confirmados posteriores al saldo inicial que aun no tienen cuenta asignada."
        : null
  };
}

async function obtenerCuentaAutorizada({
  cuentaId,
  empresaId,
  sedeScopeId = null,
  session = null
}) {
  const filtro = {
    _id:
      objectId(
        cuentaId,
        "cuentaId"
      ),
    empresaId:
      objectId(
        empresaId,
        "empresaId"
      ),
    estado: "activa",
    deletedAt: null
  };

  if (sedeScopeId) {
    filtro.sedeId =
      objectId(
        sedeScopeId,
        "sedeId"
      );
  }

  let query =
    CuentaTesoreria.findOne(
      filtro
    );

  if (session) {
    query =
      query.session(
        session
      );
  }

  const cuenta =
    await query;

  if (!cuenta) {
    throw serviceError(
      404,
      "Cuenta de tesoreria no encontrada o fuera del alcance autorizado"
    );
  }

  return cuenta;
}

async function transferir({
  empresaId,
  sedeScopeId = null,
  cuentaOrigenId,
  cuentaDestinoId,
  monto,
  concepto = "Transferencia interna",
  createdBy
}) {
  if (
    String(cuentaOrigenId) ===
    String(cuentaDestinoId)
  ) {
    throw serviceError(
      400,
      "La cuenta origen y destino deben ser diferentes"
    );
  }

  let montoCent;
  try {
    montoCent = cents(monto, "transferencia");
    if (montoCent <= 0n) throw new Error("DINERO_INVALIDO_TRANSFERENCIA");
  } catch {
    throw serviceError(400, "Monto de transferencia invalido o no representable en centavos");
  }
  const montoNumero = safeCents(montoCent, "transferencia");

  const usuarioObjectId =
    objectId(
      createdBy,
      "createdBy"
    );

  const session =
    await mongoose.startSession();

  let transferenciaCreada = null;

  try {
    await session.withTransaction(
      async () => {
        const origen =
          await obtenerCuentaAutorizada({
            cuentaId:
              cuentaOrigenId,
            empresaId,
            sedeScopeId,
            session
          });

        const destino =
          await obtenerCuentaAutorizada({
            cuentaId:
              cuentaDestinoId,
            empresaId,
            sedeScopeId,
            session
          });

        await CuentaTesoreria.updateOne(
          {
            _id: origen._id
          },
          {
            $inc: {
              versionSaldo: 1
            }
          },
          { session }
        );

        const saldoOrigen =
          await calcularSaldoCuenta(
            origen,
            session
          );

        if (
          !origen.permiteSaldoNegativo &&
          cents(saldoOrigen.saldoDisponible, "saldoOrigen") <
            montoCent
        ) {
          throw serviceError(
            409,
            "Saldo insuficiente en la cuenta origen"
          );
        }

        const [transferencia] =
          await TransferenciaTesoreria.create(
            [
              {
                empresaId:
                  origen.empresaId,
                sedeId:
                  origen.sedeId || null,
                cuentaOrigenId:
                  origen._id,
                cuentaDestinoId:
                  destino._id,
                monto:
                  montoNumero,
                concepto:
                  String(
                    concepto ||
                    "Transferencia interna"
                  )
                    .trim()
                    .slice(0, 500),
                fecha:
                  new Date(),
                estado:
                  "completada",
                createdBy:
                  usuarioObjectId,
                deletedAt: null
              }
            ],
            { session }
          );

        const base = {
          empresaId:
            origen.empresaId,
          moneda: "COP",
          origenTipo:
            "TRANSFERENCIA",
          origenId:
            transferencia._id,
          tipoAsiento:
            "CONFIRMACION",
          movimientoOriginalId:
            null,
          referenciaEconomica:
            `TRANSFERENCIA:${transferencia._id}`,
          confirmadoAt:
            transferencia.fecha,
          createdBy:
            usuarioObjectId,
          deletedAt: null,
          estadoAsignacionCuenta:
            "TRANSFERENCIA",
          metodoPago:
            "transferencia",
          metadata: {
            transferenciaId:
              String(
                transferencia._id
              )
          }
        };

        await MovimientoCaja.insertMany(
          [
            {
              ...base,
              sedeId:
                origen.sedeId || null,
              cuentaTesoreriaId:
                origen._id,
              direccion:
                "SALIDA",
              monto:
                montoNumero,
              concepto:
                transferencia.concepto,
              claveIdempotencia:
                `TRANSFERENCIA:${transferencia._id}:SALIDA`
            },
            {
              ...base,
              sedeId:
                destino.sedeId || null,
              cuentaTesoreriaId:
                destino._id,
              direccion:
                "ENTRADA",
              monto:
                montoNumero,
              concepto:
                transferencia.concepto,
              claveIdempotencia:
                `TRANSFERENCIA:${transferencia._id}:ENTRADA`
            }
          ],
          { session }
        );

        transferenciaCreada =
          transferencia.toObject();
      }
    );
  } finally {
    await session.endSession();
  }

  eventBus.emit(
    "TESORERIA_TRANSFERENCIA_COMPLETADA",
    {
      empresaId:
        transferenciaCreada.empresaId,
      sedeId:
        transferenciaCreada.sedeId,
      transferenciaId:
        transferenciaCreada._id,
      cuentaOrigenId:
        transferenciaCreada.cuentaOrigenId,
      cuentaDestinoId:
        transferenciaCreada.cuentaDestinoId,
      monto:
        transferenciaCreada.monto,
      fecha:
        transferenciaCreada.fecha
    }
  );

  return transferenciaCreada;
}

module.exports = {
  normalizarMetodoPago,
  resolverCuentaPorMetodo,
  calcularSaldoCuenta,
  crearCuenta,
  listarCuentas,
  obtenerResumenTesoreria,
  transferir
};
