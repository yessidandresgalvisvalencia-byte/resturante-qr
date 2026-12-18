"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const {
  proyectarOperacion
} = require(
  "../../core/movilidad/proyeccion-operativa.service"
);

const ROOT = path.resolve(__dirname, "../..");

const HTML = fs.readFileSync(
  path.join(ROOT, "public/modulos/movilidad.html"),
  "utf8"
);

const SCRIPT = path.join(
  ROOT,
  "public/js/gruk-movilidad-finanzas.js"
);

const perfil = {
  propiedad: "financiado",
  moneda: "COP",
  arriendoMensualMinor: 30000000,
  cuotaVehiculoMensualMinor: 40000000,
  liquidacionTerceroMensualMinor: 0,
  saldoPendienteMinor: 500000000,
  acreedor: "Entidad de prueba",
  costoRecargaMinor: 1000000,
  kilometrosAutonomia: 100,
  kilometrosMensuales: 2000,
  porcentajes: {
    gananciaBps: 1000,
    compensacionDuenoBps: 600,
    impuestosBps: 600,
    operacionBps: 7800
  },
  tarifa: {
    factorRecogidaBps: 5000,
    minimaViajeMinor: 0,
    redondeoMinor: 10000
  }
};

const proyeccion = {
  ...proyectarOperacion({
    perfil,
    ingresos30dMinor: 200000000,
    gastos30dMinor: 45000000,
    gastosCombustible30dMinor: 20000000
  }),
  moneda: "COP"
};

const moneda = valor =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 2
  }).format(valor / 100);

test(
  "Movilidad financiera: interfaz Chromium real",
  { timeout: 120000 },
  async t => {

    const browser = await chromium.launch({
      headless: true
    });

    try {
      const context = await browser.newContext({
        viewport: {
          width: 1440,
          height: 1000
        }
      });

      const page = await context.newPage();

      const errores = [];

      page.on("pageerror", error => {
        errores.push(error.message);
      });

      // Ninguna petición sale hacia servicios externos.
      await page.route("**/*", route => route.abort());

      await page.setContent(
        `<main id="grukPrueba">${HTML}</main>`
      );

      await page.evaluate(
        ({ perfil, proyeccion }) => {

          window.__grukPrueba = {
            llamadas: [],
            perfil,
            proyeccion,
            modo: "normal"
          };

          window.grukFetch = async (url, opciones) => {
            const estado = window.__grukPrueba;

            const ruta = String(url).replace(
              "/api/movilidad/finanzas",
              ""
            );

            const metodo = opciones?.method || "GET";

            estado.llamadas.push({
              ruta,
              metodo
            });

            const responder = (datos, status = 200) =>
              new Response(JSON.stringify(datos), {
                status,
                headers: {
                  "Content-Type": "application/json"
                }
              });

            if (ruta === "/proyeccion") {
              if (estado.modo === "error") {
                return responder({
                  ok: false,
                  error: "Servicio temporalmente no disponible"
                }, 503);
              }

              return responder({
                ok: true,
                proyeccion: estado.proyeccion
              });
            }

            if (ruta === "/perfil") {
              return responder({
                ok: true,
                perfil: estado.perfil
              });
            }

            if (ruta === "/cuenta") {
              return responder({
                ok: true,
                cuenta: {
                  moneda: "COP",
                  naturaleza: "DISTRIBUCION_VIRTUAL",
                  totalIngresosMinor: 200000000,
                  totalGastosMinor: 45000000,
                  cantidadIngresos: 1,
                  cantidadGastos: 1,
                  saldos: {
                    gananciaMinor: 20000000,
                    compensacionDuenoMinor: 12000000,
                    impuestosMinor: 12000000,
                    operacionMinor: 111000000
                  },
                  porcentajes: estado.perfil.porcentajes,
                  explicacion: {
                    prioridad: [],
                    resumen: "Distribución virtual de prueba"
                  },
                  alertas: []
                }
              });
            }

            if (ruta === "/ingresos") {
              return responder({
                ok: true,
                ingresos: []
              });
            }

            if (ruta === "/gastos") {
              return responder({
                ok: true,
                gastos: []
              });
            }

            return responder({
              ok: false,
              error: "Ruta no disponible en esta prueba"
            }, 404);
          };

        },
        { perfil, proyeccion }
      );

      await page.addScriptTag({
        path: SCRIPT
      });

      await page.evaluate(() => {
        window.inicializarFinanzasMovilidadGRUK(
          document.querySelector("#grukPrueba")
        );
      });

      const actualizar = async () => {
        await page.locator(
          "#grukFinProyeccionActualizar"
        ).click();

        await page.waitForFunction(() =>
          document.querySelector(
            "#grukFinProyeccionEstado"
          ).textContent.startsWith(
            "Proyección actualizada"
          )
        );
      };

      const texto = selector =>
        page.locator(selector).innerText();

      await t.test(
        "01. Inicializador financiero sin errores JavaScript",
        async () => {
          assert.deepEqual(errores, []);

          assert.equal(
            await page.locator(
              "#grukMovilidadFinanzas"
            ).count(),
            1
          );
        }
      );

      await t.test(
        "02. Consulta y renderiza proyeccion",
        async () => {
          await actualizar();

          assert.ok(
            (await texto(
              "#grukFinProyeccionIndicadores"
            )).includes("Combustible proyectado")
          );
        }
      );

      await t.test(
        "03. Conversion monetaria correcta",
        async () => {
          const contenido = await texto(
            "#grukFinProyeccionIndicadores"
          );

          assert.ok(
            contenido.includes(
              moneda(proyeccion.ingresos30dMinor)
            )
          );

          assert.ok(
            contenido.includes(
              moneda(
                proyeccion.combustible.proyectadoMinor
              )
            )
          );
        }
      );

      await t.test(
        "04. Obligaciones mensuales visibles",
        async () => {
          const contenido = await texto(
            "#grukFinProyeccionObligaciones"
          );

          assert.ok(contenido.includes("Arriendo mensual"));

          assert.ok(
            contenido.includes(
              moneda(perfil.arriendoMensualMinor)
            )
          );

          assert.ok(
            contenido.includes(
              moneda(perfil.cuotaVehiculoMensualMinor)
            )
          );
        }
      );

      await t.test(
        "05. Deuda total separada de obligaciones",
        async () => {
          const deuda = await texto(
            "#grukFinProyeccionDeuda"
          );

          const obligaciones = await texto(
            "#grukFinProyeccionObligaciones"
          );

          assert.ok(
            deuda.includes(
              moneda(perfil.saldoPendienteMinor)
            )
          );

          assert.ok(
            !obligaciones.includes(
              moneda(perfil.saldoPendienteMinor)
            )
          );
        }
      );

      await t.test(
        "06. Ganancia protegida y porcentajes visibles",
        async () => {
          const contenido = await texto(
            "#grukFinProyeccionDistribucion"
          );

          assert.ok(
            contenido.includes("Ganancia protegida")
          );

          assert.ok(
            contenido.includes("10.00 %")
          );

          assert.ok(
            contenido.includes("Reserva operativa")
          );

          assert.ok(
            contenido.includes("78.00 %")
          );
        }
      );

      await t.test(
        "07. Advierte posibles obligaciones duplicadas",
        async () => {
          assert.ok(
            (await texto(
              "#grukFinProyeccionAlertas"
            )).includes("Posible duplicación")
          );
        }
      );

      await t.test(
        "08. Identifica vencimientos no verificados",
        async () => {
          assert.ok(
            (await texto(
              "#grukFinProyeccionAlertas"
            )).includes("vencimientos verificados")
          );
        }
      );

      await t.test(
        "09. La consulta no modifica datos financieros",
        async () => {
          const llamadas = await page.evaluate(
            () => window.__grukPrueba.llamadas
          );

          assert.ok(
            llamadas.some(
              l => l.ruta === "/proyeccion"
            )
          );

          assert.ok(
            llamadas.every(
              l => l.metodo === "GET"
            )
          );
        }
      );

      await t.test(
        "10. Error HTTP no conserva cifras desactualizadas",
        async () => {
          await page.evaluate(() => {
            window.__grukPrueba.modo = "error";
          });

          await page.locator(
            "#grukFinProyeccionActualizar"
          ).click();

          await page.waitForFunction(() =>
            document.querySelector(
              "#grukFinProyeccionEstado"
            ).textContent.includes(
              "Servicio temporalmente no disponible"
            )
          );

          assert.equal(
            await page.locator(
              "#grukFinProyeccionIndicadores"
            ).innerText(),
            ""
          );
        }
      );

      await t.test(
        "11. Recuperacion tras fallo de conexion",
        async () => {
          await page.evaluate(() => {
            window.__grukPrueba.modo = "normal";
          });

          await actualizar();

          assert.ok(
            (await texto(
              "#grukFinProyeccionIndicadores"
            )).includes("Combustible proyectado")
          );
        }
      );

      await t.test(
        "12. Texto dinamico protegido contra inyeccion HTML",
        async () => {
          const contenido =
            '<img src=x onerror="window.__inyeccion=true">';

          await page.evaluate(contenido => {
            window.__grukPrueba.proyeccion
              .recomendacion.motivo = contenido;
          }, contenido);

          await actualizar();

          assert.equal(
            await texto("#grukFinProyeccionMotivo"),
            contenido
          );

          assert.equal(
            await page.locator(
              "#grukFinProyeccionMotivo img"
            ).count(),
            0
          );

          assert.equal(
            await page.evaluate(
              () => window.__inyeccion === true
            ),
            false
          );
        }
      );

      await t.test(
        "13. Interfaz adaptable a pantalla movil",
        async () => {
          await page.setViewportSize({
            width: 390,
            height: 844
          });

          assert.equal(
            await page.locator(
              "#grukFinProyeccionActualizar"
            ).isVisible(),
            true
          );

          assert.equal(
            await page.locator(
              "#grukFinProyeccionIndicadores"
            ).isVisible(),
            true
          );

          assert.deepEqual(errores, []);
        }
      );

      await context.close();

    } finally {
      await browser.close();
    }
  }
);
