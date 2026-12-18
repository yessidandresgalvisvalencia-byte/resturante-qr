"use strict";

// GRUK Movilidad · Orquestación de finanzas del conductor.
// Todo está acotado por empresaId + sedeId + usuarioId tomados del token,
// nunca del cuerpo de la petición.

const mongoose = require("mongoose");

const {
  normalizarPorcentajes,
  repartir,
  explicarDistribucion,
  recomendarDistribucion
} = require("./reparto.service");
const { calcularTarifa, cotizarViaje } = require("./tarifa.service");
const { validarPunto, distanciaMetros } = require("./geo.service");
const {
  classifyReplay
} = require("../offline/offlineMovilidadIdentity.contract");

const {
  proyectarOperacion
} = require("./proyeccion-operativa.service");

const DIAS_GASTOS_TARIFA = 30;

function fallar(codigo, estado = 400) {
  const error = new Error(codigo);
  error.code = codigo;
  error.estado = estado;
  throw error;
}

const oid = valor => new mongoose.Types.ObjectId(String(valor));

const filtroAlcance = scope => ({
  empresaId: oid(scope.empresaId),
  sedeId: oid(scope.sedeId),
  usuarioId: oid(scope.usuarioId)
});

function crearServicio({ models }) {
  const { MovilidadPerfil, MovilidadIngreso, MovilidadGasto } = models;

  /* -------------------------------- PERFIL -------------------------------- */
  async function obtenerPerfil(scope) {
    return MovilidadPerfil.findOne(filtroAlcance(scope)).lean();
  }

  async function exigirPerfil(scope) {
    const perfil = await obtenerPerfil(scope);
    if (!perfil) fallar("PERFIL_FINANCIERO_REQUERIDO", 404);
    return perfil;
  }

  async function guardarPerfil(scope, datos) {
    // Valida porcentajes (ganancia >= 10 %) antes de escribir nada.
    if (datos.porcentajes) {
      normalizarPorcentajes({
        ...datos.porcentajes
      });
    }

    return MovilidadPerfil.findOneAndUpdate(
      filtroAlcance(scope),
      // PUT reemplaza la configuración completa (los objetos anidados llegan
      // completos y con valores por defecto desde la validación Joi).
      { $set: { ...datos, moneda: scope.moneda } },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true
      }
    ).lean();
  }

  /* ---------------------- IDEMPOTENCIA (offline first) ---------------------- */
  async function buscarRepetida(Modelo, scope, operacion) {
    if (!operacion) return null;
    const previa = await Modelo.findOne({
      ...filtroAlcance(scope),
      operationKey: operacion.operationKey
    }).lean();
    if (!previa) return null;
    classifyReplay(previa, operacion); // lanza si el payload cambió
    return previa;
  }

  async function crearIdempotente(Modelo, scope, operacion, documento) {
    const previa = await buscarRepetida(Modelo, scope, operacion);
    if (previa) return { documento: previa, repetida: true };

    try {
      const creado = await Modelo.create({
        ...documento,
        ...(operacion
          ? {
              operationKey: operacion.operationKey,
              payloadHash: operacion.payloadHash
            }
          : {})
      });
      return { documento: creado.toObject(), repetida: false };
    } catch (error) {
      if (error?.code === 11000 && operacion) {
        const concurrente = await buscarRepetida(Modelo, scope, operacion);
        if (concurrente) return { documento: concurrente, repetida: true };
      }
      throw error;
    }
  }

  /* -------------------------------- INGRESOS -------------------------------- */

  // GRUK_V2000_FECHA_CONTABLE_12QR2
  // Una fecha omitida utiliza el reloj del servidor.
  // Una fecha explicita invalida nunca se sustituye.
  function normalizarFechaRegistro(datos) {
    const original = datos.fecha;

    if (original === undefined) {
      return { ...datos, fecha: new Date() };
    }

    if (
      original === null ||
      (typeof original !== "string" &&
       !(original instanceof Date)) ||
      (typeof original === "string" &&
       !original.trim())
    ) {
      fallar("FECHA_CONTABLE_INVALIDA", 400);
    }

    const fecha = new Date(original);

    if (!Number.isFinite(fecha.getTime())) {
      fallar("FECHA_CONTABLE_INVALIDA", 400);
    }

    return { ...datos, fecha };
  }

  async function registrarIngreso(scope, datos, operacion) {
    datos = normalizarFechaRegistro(datos);
    const perfil = await exigirPerfil(scope);
    const porcentajes = normalizarPorcentajes(perfil.porcentajes);
    const reparto = repartir({ montoMinor: datos.montoMinor, porcentajes });

    // GRUK_V2000_INGRESOS_12B
    const {
      verificarDistribucion,
      prepararIngresoContable
    } = require("./ingreso-contable.contract");

    // Verificar la integridad de todas las reservas
    // antes de persistir el ingreso.
    verificarDistribucion(
      datos.montoMinor,
      reparto,
      porcentajes
    );

    // Activacion controlada del contrato contable.
    // No genera ventas ni movimientos bancarios.
    if (
      process.env.GRUK_MOVILIDAD_INGRESOS_ENABLED
        === "true"
    ) {
      if (!operacion) {
        fallar("IDENTIDAD_CONTABLE_REQUERIDA", 400);
      }

      prepararIngresoContable({
        scope,
        datos,
        operacion,
        porcentajes
      });
    }



    const { documento, repetida } = await crearIdempotente(
      MovilidadIngreso,
      scope,
      operacion,
      {
        ...filtroAlcance(scope),
        moneda: scope.moneda,
        montoMinor: reparto.montoMinor,
        tipo: datos.tipo,
        descripcion: datos.descripcion,
        fecha: datos.fecha,
        porcentajes,
        distribucion: {
          gananciaMinor: reparto.gananciaMinor,
          compensacionDuenoMinor: reparto.compensacionDuenoMinor,
          impuestosMinor: reparto.impuestosMinor,
          operacionMinor: reparto.operacionMinor
        }
      }
    );

    return {
      ingreso: documento,
      repetida,
      explicacion: explicarDistribucion(documento.porcentajes)
    };
  }

  /* --------------------------------- GASTOS --------------------------------- */
  async function registrarGasto(scope, datos, operacion) {
    datos = normalizarFechaRegistro(datos);

    // GRUK V2000: integracion contable controlada.
    // Mantener el flujo anterior mientras no se autorice
    // la activacion empresarial.
    if (
      process.env.GRUK_MOVILIDAD_CONTABILIDAD_ENABLED
        === "true"
    ) {
      if (!operacion) {
        fallar("IDENTIDAD_CONTABLE_REQUERIDA", 400);
      }

      await exigirPerfil(scope);

      const {
        crearIntegradorGasto
      } = require("./gasto-contable.service");

      const integrador = crearIntegradorGasto({
        MovilidadGasto
      });

      return integrador.registrar(
        scope,
        datos,
        operacion
      );
    }


    const { documento, repetida } = await crearIdempotente(
      MovilidadGasto,
      scope,
      operacion,
      {
        ...filtroAlcance(scope),
        moneda: scope.moneda,
        categoria: datos.categoria,
        valorMinor: datos.valorMinor,
        descripcion: datos.descripcion,
        fecha: datos.fecha
      }
    );
    return { gasto: documento, repetida };
  }

  const listar = (Modelo, scope, limite) =>
    Modelo.find(filtroAlcance(scope)).sort({ fecha: -1 }).limit(limite).lean();

  /* ------------------------------ CUENTA VIRTUAL ------------------------------ */
  // "Cómo debería estar su banco" si todo estuviera bien repartido.
  async function obtenerCuenta(scope) {
    const perfil = await exigirPerfil(scope);
    const porcentajes = normalizarPorcentajes(perfil.porcentajes);
    const filtro = filtroAlcance(scope);

    const [ingresos] = await MovilidadIngreso.aggregate([
      { $match: filtro },
      {
        $group: {
          _id: null,
          cantidad: { $sum: 1 },
          total: { $sum: "$montoMinor" },
          ganancia: { $sum: "$distribucion.gananciaMinor" },
          dueno: { $sum: "$distribucion.compensacionDuenoMinor" },
          impuestos: { $sum: "$distribucion.impuestosMinor" },
          operacion: { $sum: "$distribucion.operacionMinor" }
        }
      }
    ]);

    const [gastos] = await MovilidadGasto.aggregate([
      { $match: filtro },
      { $group: { _id: null, cantidad: { $sum: 1 }, total: { $sum: "$valorMinor" } } }
    ]);

    const totalGastos = gastos?.total || 0;
    const operacionNeta = (ingresos?.operacion || 0) - totalGastos;

    const saldos = {
      gananciaMinor: ingresos?.ganancia || 0,
      compensacionDuenoMinor: ingresos?.dueno || 0,
      impuestosMinor: ingresos?.impuestos || 0,
      operacionMinor: operacionNeta // negativo = déficit
    };

    const deficitOperativoMinor = Math.max(0, -operacionNeta);

    const saldoVirtualNetoMinor =
      (ingresos?.total || 0) - totalGastos;

    const reservasProtegidasMinor =
      saldos.gananciaMinor +
      saldos.compensacionDuenoMinor +
      saldos.impuestosMinor;

    const alertas = [];
    if (operacionNeta < 0) {
      alertas.push(
        "Tus gastos superan lo reservado para operación. Revisa tu tarifa por " +
        "kilómetro o tus costos. Existe un déficit operativo pendiente. " +
        "GRUK no descontará automáticamente la ganancia protegida."
      );
    }

    return {
      naturaleza: "DISTRIBUCION_VIRTUAL",
      moneda: perfil.moneda,
      totalIngresosMinor: ingresos?.total || 0,
      totalGastosMinor: totalGastos,
      cantidadIngresos: ingresos?.cantidad || 0,
      cantidadGastos: gastos?.cantidad || 0,
      saldos,
      controlFinanciero: {
        naturaleza: "RESERVAS_VIRTUALES_NO_BANCARIAS",
        saldoVirtualNetoMinor,
        reservasProtegidasMinor,
        deficitOperativoMinor,
        gananciaProtegidaMinor: saldos.gananciaMinor,
        operacionDisponibleMinor: Math.max(0, operacionNeta),
        estado: deficitOperativoMinor > 0
          ? "DEFICIT_OPERATIVO"
          : "SIN_DEFICIT_OPERATIVO",
        requiereConciliacionBancaria: true
      },
      porcentajes,
      explicacion: explicarDistribucion(porcentajes),
      recomendacionDistribucion: {
        ...recomendarDistribucion({
          ingresosMinor: ingresos?.total || 0,
          necesidadesOperacionMinor: totalGastos,
          porcentajes
        }),
        alcanceEvidencia: "HISTORICO_REGISTRADO",
        incluyeObligacionesFuturas: false,
        requiereValidarObligacionesPendientes: true
      },
      alertas
    };
  }


  /* -------------------- PROYECCION OPERATIVA -------------------- */
  async function obtenerProyeccion(scope) {
    const perfil = await exigirPerfil(scope);

    const hasta = new Date();
    const desde = new Date(
      hasta.getTime() - 30 * 24 * 60 * 60 * 1000
    );

    const filtro = {
      ...filtroAlcance(scope),
      moneda: scope.moneda,
      fecha: { $gte: desde, $lte: hasta }
    };

    const [ingresos] = await MovilidadIngreso.aggregate([
      { $match: filtro },
      {
        $group: {
          _id: null,
          total: { $sum: "$montoMinor" }
        }
      }
    ]);

    const [gastos] = await MovilidadGasto.aggregate([
      { $match: filtro },
      {
        $group: {
          _id: null,
          total: { $sum: "$valorMinor" },
          combustible: {
            $sum: {
              $cond: [
                { $eq: ["$categoria", "combustible"] },
                "$valorMinor",
                0
              ]
            }
          }
        }
      }
    ]);

    return {
      desde: desde.toISOString(),
      hasta: hasta.toISOString(),
      moneda: scope.moneda,
      ...proyectarOperacion({
        perfil,
        ingresos30dMinor: ingresos?.total ?? 0,
        gastos30dMinor: gastos?.total ?? 0,
        gastosCombustible30dMinor:
          gastos?.combustible ?? 0
      })
    };
  }

  /* ---------------------------------- TARIFA ---------------------------------- */
  async function gastosVariablesRecientes(scope) {
    const desde = new Date(Date.now() - DIAS_GASTOS_TARIFA * 24 * 60 * 60 * 1000);
    const [fila] = await MovilidadGasto.aggregate([
      {
        $match: {
          ...filtroAlcance(scope),
          fecha: { $gte: desde },
          categoria: { $ne: "combustible" } // el combustible ya va por km
        }
      },
      { $group: { _id: null, total: { $sum: "$valorMinor" } } }
    ]);
    return fila?.total || 0;
  }

  async function obtenerTarifa(scope) {
    const perfil = await exigirPerfil(scope);
    const gastosVariables30dMinor = await gastosVariablesRecientes(scope);
    return calcularTarifa({ perfil, gastosVariables30dMinor });
  }

  /* -------------------------------- COTIZACIÓN -------------------------------- */
  async function cotizar(scope, datos, { origenEnVivo = null, distancia = distanciaMetros } = {}) {
    const tarifa = await obtenerTarifa(scope);

    const origenBruto = datos.origen || origenEnVivo;
    if (!origenBruto) fallar("UBICACION_ACTUAL_REQUERIDA", 409);

    const origen = validarPunto(origenBruto, "ubicación actual");
    const recogida = validarPunto(datos.recogida, "recogida");
    const destinos = datos.destinos.map((d, i) => validarPunto(d, `destino ${i + 1}`));

    const metrosRecogida = await distancia(origen, recogida);

    let opciones;
    if (datos.modo === "ruta") {
      let metros = 0;
      let anterior = recogida;
      for (const destino of destinos) {
        metros += await distancia(anterior, destino);
        anterior = destino;
      }
      opciones = [
        cotizarViaje({
          tarifa,
          metrosRecogida,
          metrosPaquete: metros,
          etiqueta: "Ruta con paradas",
          extra: { paradas: destinos.map(d => d.nombre || `${d.lat},${d.lng}`) }
        })
      ];
    } else {
      opciones = [];
      for (const destino of destinos) {
        const metrosPaquete = await distancia(recogida, destino);
        opciones.push(
          cotizarViaje({
            tarifa,
            metrosRecogida,
            metrosPaquete,
            etiqueta: destino.nombre || `${destino.lat.toFixed(4)}, ${destino.lng.toFixed(4)}`,
            extra: { destino }
          })
        );
      }
    }

    return {
      naturaleza: "COTIZACION_NO_CONTABLE",
      moneda: scope.moneda,
      modo: datos.modo,
      tarifas: {
        tarifaKmMinor: tarifa.tarifaKmMinor,
        tarifaKmRecogidaMinor: tarifa.tarifaKmRecogidaMinor
      },
      opciones
    };
  }

  return Object.freeze({
    obtenerPerfil,
    guardarPerfil,
    registrarIngreso,
    registrarGasto,
    listarIngresos: (scope, limite) => listar(MovilidadIngreso, scope, limite),
    listarGastos: (scope, limite) => listar(MovilidadGasto, scope, limite),
    obtenerCuenta,
    obtenerProyeccion,
    obtenerTarifa,
    cotizar
  });
}

module.exports = { crearServicio };
