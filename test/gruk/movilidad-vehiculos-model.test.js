"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Sede = require("../../models/sede");

const id = () => new mongoose.Types.ObjectId();

function vehiculo(extra = {}) {
  return {
    tipo: "motocicleta",
    marca: "Marca de prueba",
    modelo: "Modelo de prueba",
    placa: "ABC12D",
    anio: 2025,
    combustible: "gasolina",
    cilindrajeCC: 150,
    propiedad: "propio",
    kilometrajeInicial: 1000,
    kilometrajeActual: 1200,
    valorComercialMinor: 700000000,
    valorAdquisicionMinor: 750000000,
    moneda: "COP",
    fechaAdquisicion: new Date("2025-01-01"),
    creadoPor: id(),
    ...extra
  };
}

function sede(vehiculos) {
  const data = {
    empresaId: id(),
    nombreSede: "Principal",
    codigoSede: "sede-prueba"
  };

  if (vehiculos !== undefined) {
    data.movilidad = { vehiculos };
  }

  return new Sede(data);
}

test("Sedes existentes conservan compatibilidad", async () => {
  const doc = sede();
  await doc.validate();
  assert.equal(doc.movilidad, undefined);
});

test("Motocicleta válida", async () => {
  const doc = sede([vehiculo()]);
  await doc.validate();
  assert.equal(doc.movilidad.vehiculos.length, 1);
});

test("Automóvil válido", async () => {
  await sede([vehiculo({
    tipo: "automovil",
    cilindrajeCC: 1600
  })]).validate();
});

test("Vehículo eléctrico sin cilindraje", async () => {
  await sede([vehiculo({
    combustible: "electrico",
    cilindrajeCC: null
  })]).validate();
});

test("Modalidades de propiedad autorizadas", async () => {
  for (const propiedad of [
    "propio",
    "financiado",
    "arrendado",
    "tercero"
  ]) {
    await sede([vehiculo({ propiedad })]).validate();
  }
});

test("Rechaza propiedad desconocida", async () => {
  await assert.rejects(
    sede([vehiculo({
      propiedad: "desconocido"
    })]).validate()
  );
});

test("Rechaza kilometraje negativo", async () => {
  await assert.rejects(
    sede([vehiculo({
      kilometrajeInicial: -1
    })]).validate()
  );
});

test("Rechaza retroceso del kilometraje inicial", async () => {
  await assert.rejects(
    sede([vehiculo({
      kilometrajeActual: 999
    })]).validate()
  );
});

test("Rechaza kilometraje fraccionario", async () => {
  await assert.rejects(
    sede([vehiculo({
      kilometrajeActual: 1200.5
    })]).validate()
  );
});

test("Rechaza importes negativos", async () => {
  await assert.rejects(
    sede([vehiculo({
      valorComercialMinor: -100
    })]).validate()
  );
});

test("Rechaza importes fraccionarios", async () => {
  await assert.rejects(
    sede([vehiculo({
      valorAdquisicionMinor: 100.5
    })]).validate()
  );
});

test("Rechaza importes fuera del rango seguro", async () => {
  await assert.rejects(
    sede([vehiculo({
      valorComercialMinor:
        Number.MAX_SAFE_INTEGER + 1
    })]).validate()
  );
});

test("No inventa valor comercial desconocido", async () => {
  const doc = sede([vehiculo({
    valorComercialMinor: null
  })]);

  await doc.validate();

  assert.equal(
    doc.movilidad.vehiculos[0].valorComercialMinor,
    null
  );
});

test("Rechaza placas duplicadas en la sede", async () => {
  await assert.rejects(
    sede([
      vehiculo({ placa: "ABC12D" }),
      vehiculo({ placa: "abc12d" })
    ]).validate()
  );
});

test("Normaliza placa a mayúsculas", async () => {
  const doc = sede([vehiculo({
    placa: "abc12d"
  })]);

  await doc.validate();

  assert.equal(
    doc.movilidad.vehiculos[0].placa,
    "ABC12D"
  );
});

test("Rechaza placa inválida", async () => {
  await assert.rejects(
    sede([vehiculo({
      placa: "$invalid"
    })]).validate()
  );
});

test("Rechaza adquisición futura", async () => {
  await assert.rejects(
    sede([vehiculo({
      fechaAdquisicion:
        new Date(Date.now() + 86400000)
    })]).validate()
  );
});

test("Exige identificación del creador", async () => {
  await assert.rejects(
    sede([vehiculo({
      creadoPor: null
    })]).validate()
  );
});

test("Rechaza campos vehiculares desconocidos", async () => {
  await assert.rejects(
    async () => {
      const doc = sede([vehiculo({
        campoNoAutorizado: true
      })]);

      await doc.validate();
    },
    error => {
      const pending = [error];
      const visited = new Set();

      while (pending.length) {
        const current = pending.pop();

        if (!current || visited.has(current)) continue;

        visited.add(current);

        if (
          current.name === "StrictModeError" &&
          (
            current.path === "campoNoAutorizado" ||
            String(current.message).includes(
              "campoNoAutorizado"
            )
          )
        ) return true;

        if (current.reason) pending.push(current.reason);
        if (current.cause) pending.push(current.cause);

        if (current.errors) {
          pending.push(...Object.values(current.errors));
        }
      }

      return false;
    }
  );
});

test("No crea colección vehicular independiente", () => {
  assert.equal(Sede.collection.name, "sedes");
});
