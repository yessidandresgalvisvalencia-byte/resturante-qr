"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises"), path = require("node:path"), crypto = require("node:crypto");
const modulo = process.env.FP_PLAYWRIGHT_MODULE || "playwright";
const {webkit} = require(modulo);
const {escenario, CASOS_RECUPERACION} = require("./recuperacion-cuotas.escenario.cjs");

test("recuperación Personal en WebKit: recibo perdido, cierre, aislamiento y tres tamaños", {timeout:120000}, async t => {
  const browser = await webkit.launch({headless:true});
  let completados = 0;
  let version;
  try {
    assert.equal(browser.browserType().name(), "webkit");
    version = browser.version();
    for (const caso of CASOS_RECUPERACION) {
      await t.test(JSON.stringify(caso), async () => {
        await escenario(browser, caso);
        completados++;
        console.log("FP_WEBKIT_CASO_R338", JSON.stringify({
          ancho:caso.ancho,
          escenario:caso.invalido ? "RECIBO_AJENO" : caso.motivo || "RECUPERACION_APLICADA",
          solicitudConservada:true,
          aislamientoVerificado:true,
          red:"interceptada",
          datos:"sinteticos"
        }));
      });
    }
  } finally {
    await browser.close();
  }
  assert.equal(completados, 4);
  if (process.env.FP_BROWSER_EVIDENCE_DIR) {
    const capturas = [];
    for (const caso of CASOS_RECUPERACION) {
      const file = `recuperacion-${caso.ancho}-${caso.invalido ? "recibo-ajeno" : caso.motivo || "aplicada"}.png`;
      const png = await fs.readFile(path.join(process.env.FP_BROWSER_EVIDENCE_DIR, file));
      assert.ok(png.length > 8 && png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
      capturas.push({file,bytes:png.length,sha256:crypto.createHash("sha256").update(png).digest("hex")});
    }
    console.log("FP_WEBKIT_CAPTURAS_R338", JSON.stringify({capturas,datos:"sinteticos"}));
  }
  console.log("FP_WEBKIT_RECUPERACION_R338", JSON.stringify({
    motor:"webkit", version,
    playwright:require(modulo+"/package.json").version,
    escenarios:completados,
    anchos:[390,768,1440],
    browserCerrado:true,
    red:"interceptada", datos:"sinteticos",
    backendReal:false, dispositivosFisicos:false,
    certificaSafariProduccion:false,
    habilitaProduccion:false
  }));
});
