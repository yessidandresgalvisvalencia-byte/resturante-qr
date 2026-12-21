"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises"), path = require("node:path"), crypto = require("node:crypto");
const modulo = process.env.FP_PLAYWRIGHT_MODULE || "playwright";
const {webkit,chromium} = require(modulo);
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

const {escenarioRestitucion} = require("./restitucion-portable.escenario.cjs");
test("copias de restitución Personal entre Chromium y WebKit conservan originales y no reenvían caja", {timeout:120000}, async t => {
  let chrome, wk;
  const evidencia = process.env.FP_BROWSER_EVIDENCE_DIR;
  const casos = [
    {origen:"chromium",destino:"webkit",ancho:390,cierre:false},
    {origen:"chromium",destino:"webkit",ancho:768,cierre:true},
    {origen:"webkit",destino:"chromium",ancho:1440,cierre:false},
    {origen:"webkit",destino:"chromium",ancho:390,cierre:true}
  ];
  const completados = [];
  let versiones;
  try {
    chrome = await chromium.launch({headless:true});
    wk = await webkit.launch({headless:true});
    assert.equal(chrome.browserType().name(),"chromium");
    assert.equal(wk.browserType().name(),"webkit");
    versiones = {chromium:chrome.version(),webkit:wk.version()};
    const motores = {chromium:chrome,webkit:wk};
    for (const caso of casos) {
      await t.test(JSON.stringify(caso), async () => {
        if (evidencia) process.env.FP_BROWSER_EVIDENCE_DIR = path.join(evidencia,"cruces",`${caso.origen}-${caso.destino}-${caso.cierre?"cierre":"aplicada"}-${caso.ancho}`);
        try {
          await escenarioRestitucion(motores[caso.origen],caso.ancho,caso.cierre,motores[caso.destino]);
          completados.push(caso);
          console.log("FP_COPIA_CRUZADA_CASO_R339",JSON.stringify({...caso,descargaReal:true,importacionInciertaConservada:true,reimportacionSinRetroceso:true,origenLiteral:true,red:"interceptada",datos:"sinteticos"}));
        } finally {
          if (evidencia===undefined) delete process.env.FP_BROWSER_EVIDENCE_DIR;
          else process.env.FP_BROWSER_EVIDENCE_DIR = evidencia;
        }
      });
    }
  } finally {
    const cierres = await Promise.allSettled([chrome,wk].filter(Boolean).map(b=>b.close()));
    assert.ok(cierres.every(c=>c.status==="fulfilled"),"Los dos motores deben cerrar antes del resultado final");
  }
  assert.equal(completados.length,casos.length);
  if (evidencia) {
    const capturas = [];
    for (const caso of casos) {
      const file = path.join("cruces",`${caso.origen}-${caso.destino}-${caso.cierre?"cierre":"aplicada"}-${caso.ancho}`,`restitucion-v81-${caso.ancho}.png`);
      const png = await fs.readFile(path.join(evidencia,file));
      assert.ok(png.length>8&&png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
      capturas.push({file,motorCaptura:caso.origen,bytes:png.length,sha256:crypto.createHash("sha256").update(png).digest("hex")});
    }
    console.log("FP_COPIAS_CRUZADAS_CAPTURAS_R339",JSON.stringify({capturas,datos:"sinteticos"}));
  }
  console.log("FP_COPIAS_CRUZADAS_R339",JSON.stringify({casos:completados,versiones,playwright:require(modulo+"/package.json").version,navegadoresCerrados:true,cifrado:"AES-256-GCM",soloGETExplicitoTrasInstalacion:true,backendReal:false,dispositivosFisicos:false,certificaCustodiaIndependiente:false,habilitaProduccion:false}));
});

const comprobarRechazos=require("./rechazos-copia-portable.browser-helper.cjs");
test("copias Personal no verificables se rechazan en ambos motores sin reemplazar originales",{timeout:120000},async t=>{
 let chrome,wk,versiones;
 const evidencia=process.env.FP_BROWSER_EVIDENCE_DIR,completados=[];
 const casos=[{origen:"chromium",destino:"webkit",ancho:390,cierre:false},{origen:"webkit",destino:"chromium",ancho:768,cierre:true}];
 try{
  chrome=await chromium.launch({headless:true});wk=await webkit.launch({headless:true});
  assert.equal(chrome.browserType().name(),"chromium");assert.equal(wk.browserType().name(),"webkit");
  versiones={chromium:chrome.version(),webkit:wk.version()};const motores={chromium:chrome,webkit:wk};
  for(const caso of casos)await t.test(JSON.stringify(caso),async()=>{
   if(evidencia)process.env.FP_BROWSER_EVIDENCE_DIR=path.join(evidencia,"rechazos",caso.origen+"-"+caso.destino);
   try{await escenarioRestitucion(motores[caso.origen],caso.ancho,caso.cierre,motores[caso.destino],comprobarRechazos);completados.push(caso);}
   finally{if(evidencia===undefined)delete process.env.FP_BROWSER_EVIDENCE_DIR;else process.env.FP_BROWSER_EVIDENCE_DIR=evidencia;}
  });
 }finally{const cierres=await Promise.allSettled([chrome,wk].filter(Boolean).map(b=>b.close()));assert.ok(cierres.every(c=>c.status==="fulfilled"),"Ambos motores deben cerrar");}
 assert.equal(completados.length,2);
 console.log("FP_RECHAZOS_MOTORES_R340",JSON.stringify({casos:completados,versiones,playwright:require(modulo+"/package.json").version,rechazosVerificados:10,navegadoresCerrados:true,recuperacionValidaPosterior:true,backendReal:false,dispositivosFisicos:false,certificaCustodiaIndependiente:false,habilitaProduccion:false}));
});
