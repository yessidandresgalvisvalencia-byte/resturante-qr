"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");

const { buildOperationIdentity } = require(
  "../../core/offline/offlineMovilidadIdentity.contract"
);

const offline = require(
  "../../public/js/gruk-movilidad-finanzas-offline"
);

const transport = require(
  "../../public/js/gruk-movilidad-finanzas-transport"
);

const context = {
  empresaId: "a".repeat(24),
  sedeId: "b".repeat(24),
  actorId: "c".repeat(24)
};

function operacion(tipo = "INGRESO") {
  return offline.crearOperacion({
    context,
    tipo,
    payload: tipo === "INGRESO"
      ? {
          montoMinor: 10000000,
          tipo: "viaje",
          descripcion: "Servicio"
        }
      : {
          valorMinor: 500000,
          categoria: "combustible",
          descripcion: "Gasolina"
        },
    isSessionCurrent: () => true,
    cryptoSource: webcrypto
  });
}

async function respuesta(o) {
  const registro = {
    _id: "d".repeat(24),
    empresaId: context.empresaId,
    sedeId: context.sedeId,
    usuarioId: context.actorId,
    moneda: "COP",
    ...o.payload,
    operationKey: buildOperationIdentity({
      context,
      eventId: o.eventId,
      payload: o.payload
    }).operationKey,
    payloadHash: await transport.sha256(
      o.payload,
      webcrypto
    )
  };

  if (o.tipo === "INGRESO") {
    registro.distribucion = {
      gananciaMinor: 1000000,
      compensacionDuenoMinor: 600000,
      impuestosMinor: 600000,
      operacionMinor: 7800000
    };
  }

  return {
    ok: true,
    replayed: false,
    [o.tipo === "INGRESO" ? "ingreso" : "gasto"]:
      registro
  };
}

async function enviar(o, cambios = {}) {
  const data = await respuesta(o);

  return transport.sendOperation({
    context,
    operation: o,
    isSessionCurrent: () => true,
    isOnline: () => true,
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    }),
    cryptoSource: webcrypto,
    ...cambios
  });
}

test("01. Ingreso con recibo criptográfico válido", async () => {
  const r = await enviar(operacion());

  assert.equal(r.status, "SERVER_CONFIRMED");
  assert.equal(r.serverConfirmed, true);
});

test("02. Gasto enviado correctamente", async () => {
  const r = await enviar(operacion("GASTO"));

  assert.equal(r.status, "SERVER_CONFIRMED");
});

test("03. Conserva clave, fecha e importe", async () => {
  const o = operacion();
  const data = await respuesta(o);

  await enviar(o, {
    authenticatedFetch: async (url, options) => {
      assert.equal(
        url,
        "/api/movilidad/finanzas/ingresos"
      );

      assert.equal(
        options.headers["Idempotency-Key"],
        o.eventId
      );

      assert.deepEqual(
        JSON.parse(options.body),
        o.payload
      );

      assert.equal(options.cache, "no-store");
      assert.equal(options.redirect, "error");

      return {
        status: 201,
        json: async () => data
      };
    }
  });
});

test("04. Sin conexión no realiza solicitudes", async () => {
  let llamadas = 0;

  const r = await enviar(operacion(), {
    isOnline: () => false,
    authenticatedFetch: async () => {
      llamadas++;
    }
  });

  assert.equal(llamadas, 0);
  assert.equal(r.status, "OFFLINE");
});

test("05. Error de red conserva estado pendiente", async () => {
  const r = await enviar(operacion(), {
    authenticatedFetch: async () => {
      throw Error("NETWORK_ERROR");
    }
  });

  assert.equal(r.status, "PENDING_RETRY");
  assert.equal(r.serverConfirmed, false);
});

test("06. Sesión revocada antes del envío", async () => {
  await assert.rejects(
    enviar(operacion(), {
      isSessionCurrent: () => false
    }),
    /FINANZAS_SESSION_CHANGED/
  );
});

test("07. Sesión revocada durante el envío", async () => {
  let activa = true;

  await assert.rejects(
    enviar(operacion(), {
      isSessionCurrent: () => activa,
      authenticatedFetch: async () => {
        activa = false;
        return { status: 201 };
      }
    }),
    /FINANZAS_SESSION_CHANGED/
  );
});

test("08. Sesión revocada durante lectura JSON", async () => {
  let activa = true;
  const o = operacion();
  const data = await respuesta(o);

  await assert.rejects(
    enviar(o, {
      isSessionCurrent: () => activa,
      authenticatedFetch: async () => ({
        status: 201,
        json: async () => {
          activa = false;
          return data;
        }
      })
    }),
    /FINANZAS_SESSION_CHANGED/
  );
});

for (const [status, esperado] of [
  [401, "SESSION_BLOCKED"],
  [403, "SESSION_BLOCKED"],
  [409, "CONFLICT_REVIEW"],
  [400, "VALIDATION_REVIEW"],
  [422, "VALIDATION_REVIEW"],
  [429, "PENDING_RETRY"],
  [500, "PENDING_RETRY"],
  [503, "PENDING_RETRY"],
  [202, "PENDING_RETRY"]
]) {
  test(`HTTP ${status}: ${esperado}`, async () => {
    const r = await enviar(operacion(), {
      authenticatedFetch: async () => ({ status })
    });

    assert.equal(r.status, esperado);
    assert.equal(r.serverConfirmed, false);
  });
}

for (const [campo, valor] of [
  ["empresaId", "f".repeat(24)],
  ["sedeId", "f".repeat(24)],
  ["usuarioId", "f".repeat(24)],
  ["moneda", "USD"],
  ["montoMinor", 99999999],
  ["payloadHash", "0".repeat(64)],
  ["operationKey", "invalida"],
  ["_id", "invalido"],
  ["tipo", "propina"],
  ["descripcion", "Alterada"],
  ["fecha", "2020-01-01T00:00:00.000Z"]
]) {
  test(`Rechaza respuesta alterada: ${campo}`, async () => {
    const o = operacion();
    const data = await respuesta(o);

    data.ingreso[campo] = valor;

    const r = await enviar(o, {
      authenticatedFetch: async () => ({
        status: 201,
        json: async () => data
      })
    });

    assert.equal(r.status, "CONFIRMATION_INVALID");
    assert.equal(r.serverConfirmed, false);
  });
}

test("29. Rechaza ganancia inferior al 10%", async () => {
  const o = operacion();
  const data = await respuesta(o);

  data.ingreso.distribucion.gananciaMinor = 900000;
  data.ingreso.distribucion.operacionMinor = 7900000;

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.status, "CONFIRMATION_INVALID");
});

test("30. Rechaza distribución descuadrada", async () => {
  const o = operacion();
  const data = await respuesta(o);

  data.ingreso.distribucion.operacionMinor++;

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.status, "CONFIRMATION_INVALID");
});

test("31. Reintento conserva identidad original", async () => {
  const o = operacion();
  const claves = [];

  const authenticatedFetch = async (url, options) => {
    claves.push(options.headers["Idempotency-Key"]);
    throw Error("NETWORK_ERROR");
  };

  await enviar(o, { authenticatedFetch });
  await enviar(o, { authenticatedFetch });

  assert.deepEqual(claves, [o.eventId, o.eventId]);
});

test("32. Repetición HTTP 200 verificable", async () => {
  const o = operacion();
  const data = await respuesta(o);

  data.replayed = true;

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 200,
      json: async () => data
    })
  });

  assert.equal(r.status, "SERVER_CONFIRMED");
  assert.equal(r.replayed, true);
});

test("33. HTTP 200 sin evidencia de repetición", async () => {
  const o = operacion();
  const data = await respuesta(o);

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 200,
      json: async () => data
    })
  });

  assert.equal(r.status, "CONFIRMATION_INVALID");
});

test("34. JSON inválido conserva operación pendiente", async () => {
  const r = await enviar(operacion(), {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => {
        throw Error("INVALID_JSON");
      }
    })
  });

  assert.equal(r.status, "PENDING_RETRY");
});

test("35. Rechaza categoría de gasto alterada", async () => {
  const o = operacion("GASTO");
  const data = await respuesta(o);

  data.gasto.categoria = "otro";

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.status, "CONFIRMATION_INVALID");
});

test("36. Canonicalización independiente del orden", async () => {
  assert.equal(
    await transport.sha256({ a: 1, b: 2 }, webcrypto),
    await transport.sha256({ b: 2, a: 1 }, webcrypto)
  );
});

test("37. Prohíbe confirmar cobros mediante transporte offline", async () => {
  await assert.rejects(
    enviar({
      ...operacion(),
      tipo: "COBRO"
    })
  );
});

test("38. Nunca declara confirmado un recibo incompleto", async () => {
  const o = operacion();
  const data = await respuesta(o);

  delete data.ingreso.operationKey;

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.serverConfirmed, false);
  assert.equal(r.status, "CONFIRMATION_INVALID");
});


test("39. Rechaza hash de identidad falso con formato válido", async () => {
  const o = operacion();
  const data = await respuesta(o);

  data.ingreso.operationKey = "f".repeat(64);

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.serverConfirmed, false);
  assert.equal(r.status, "CONFIRMATION_INVALID");
});

test("40. Compatibilidad criptográfica con backend real", async () => {
  for (const tipo of ["INGRESO", "GASTO"]) {
    for (let i = 0; i < 50; i++) {
      const o = operacion(tipo);

      const servidor = buildOperationIdentity({
        context,
        eventId: o.eventId,
        payload: o.payload
      });

      const clave = await transport.sha256({
        ...context,
        tipo: "MOVILIDAD_VEHICULO_REGISTRADO",
        eventId: o.eventId
      }, webcrypto);

      const contenido = await transport.sha256(
        o.payload,
        webcrypto
      );

      assert.equal(clave, servidor.operationKey);
      assert.equal(contenido, servidor.payloadHash);
    }
  }
});

test("41. Rechaza recibo de otra operación legítima", async () => {
  const o = operacion();
  const otra = operacion();
  const data = await respuesta(o);

  data.ingreso.operationKey = buildOperationIdentity({
    context,
    eventId: otra.eventId,
    payload: otra.payload
  }).operationKey;

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.serverConfirmed, false);
});

test("42. Rechaza identidad de otro usuario", async () => {
  const o = operacion();
  const data = await respuesta(o);

  data.ingreso.operationKey = buildOperationIdentity({
    context: {
      ...context,
      actorId: "f".repeat(24)
    },
    eventId: o.eventId,
    payload: o.payload
  }).operationKey;

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.serverConfirmed, false);
});

test("43. Gasto confirmado con identidad exacta", async () => {
  const o = operacion("GASTO");
  const r = await enviar(o);

  assert.equal(r.serverConfirmed, true);
  assert.equal(r.eventId, o.eventId);
  assert.equal(r.status, "SERVER_CONFIRMED");
});

test("44. Rechaza recibo con identidad de otro dominio", async () => {
  const o = operacion();
  const data = await respuesta(o);

  data.ingreso.operationKey = await transport.sha256({
    ...context,
    tipo: "INGRESO",
    eventId: o.eventId
  }, webcrypto);

  const r = await enviar(o, {
    authenticatedFetch: async () => ({
      status: 201,
      json: async () => data
    })
  });

  assert.equal(r.serverConfirmed, false);
});
