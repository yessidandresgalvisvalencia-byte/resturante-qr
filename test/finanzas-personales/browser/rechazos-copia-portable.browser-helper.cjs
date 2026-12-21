"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs/promises"),path=require("node:path"),crypto=require("node:crypto");
const {u,otro,token}=require("./recuperacion-cuotas.escenario.cjs");
const frase="Frase de copia independiente del ensayo";
const snapshot=page=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
const entrar=async page=>{
 await page.locator('[data-tab="patrimonio"]').click();
 await page.waitForFunction(()=>document.getElementById("rvEstado").textContent.includes("Consulta las anulaciones V81"));
};
async function rechazar(page,archivo,fraseUsada,codigo){
 const antes=await snapshot(page);
 let confirmaciones=0;
 const contar=()=>confirmaciones++;
 page.on("dialog",contar);
 try{
  await page.evaluate(()=>{document.getElementById("rvEstado").textContent="";});
  await page.locator("#rvCopiaFrase").fill(fraseUsada);
  await page.locator("#rvCopiaArchivo").setInputFiles({name:"copia-no-verificable.json",mimeType:"application/json",buffer:archivo});
  await page.locator("#rvCopiaRecuperar").click();
  await page.waitForFunction(()=>document.getElementById("rvEstado").textContent.startsWith("Copia no verificable.")&&!document.getElementById("rvCopiaRecuperar").disabled);
  assert.deepEqual(await snapshot(page),antes);
  assert.equal(confirmaciones,0);
  assert.equal(await page.locator("#rvCopiaFrase").inputValue(),"");
  assert.equal(await page.locator("#rvCopiaArchivo").inputValue(),"");
  const panel=page.locator('[aria-labelledby="rvTitulo"]');await panel.scrollIntoViewIfNeeded();
  const layout=await panel.evaluate(el=>({ancho:el.clientWidth,contenido:el.scrollWidth}));
  assert.ok(layout.contenido<=layout.ancho+1,JSON.stringify(layout));
  if(process.env.FP_BROWSER_EVIDENCE_DIR){
   const file=path.join("rechazos-destino",codigo+".png"),ruta=path.join(process.env.FP_BROWSER_EVIDENCE_DIR,file);
   await fs.mkdir(path.dirname(ruta),{recursive:true});const png=await panel.screenshot({path:ruta});
   assert.ok(png.length>8&&png.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])));
   console.log("FP_RECHAZO_CAPTURA_R340",JSON.stringify({carpeta:path.basename(process.env.FP_BROWSER_EVIDENCE_DIR),file,codigo,bytes:png.length,sha256:crypto.createHash("sha256").update(png).digest("hex"),datos:"sinteticos"}));
  }
 }finally{page.off("dialog",contar);}
}
module.exports=async function comprobarRechazos({browser,destino,archivo,originalDiario,responder,ancho}){
 await destino.waitForFunction(()=>document.getElementById("rvEstado").textContent.includes("Consulta las anulaciones V81"));
 const originalArchivo=Buffer.from(archivo),base=await snapshot(destino),casos=[];
 await rechazar(destino,archivo,"Otra frase incorrecta del ensayo de recuperación","FRASE_INCORRECTA");casos.push("FRASE_INCORRECTA");
 await rechazar(destino,archivo.subarray(0,archivo.length-1),frase,"ARCHIVO_INCOMPLETO");casos.push("ARCHIVO_INCOMPLETO");
 const version=JSON.parse(archivo.toString());version.version="CONTRATO_NO_COMPATIBLE";
 await rechazar(destino,Buffer.from(JSON.stringify(version)),frase,"VERSION_NO_COMPATIBLE");casos.push("VERSION_NO_COMPATIBLE");
 await destino.evaluate(t=>sessionStorage.setItem("grukPersonalToken",t),token(otro));
 await destino.reload();await entrar(destino);
 await rechazar(destino,archivo,frase,"OTRO_PROPIETARIO");casos.push("OTRO_PROPIETARIO");
 assert.equal(await destino.evaluate(()=>JSON.parse(atob(sessionStorage.getItem("grukPersonalToken").split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).sub),otro);
 assert.deepEqual(await snapshot(destino),base);
 await destino.evaluate(t=>sessionStorage.setItem("grukPersonalToken",t),token(u));
 await destino.reload();await entrar(destino);
 const context=await browser.newContext({viewport:{width:ancho,height:1000},serviceWorkers:"block"});
 try{
  const page=await context.newPage(),errores=[];
  page.on("pageerror",e=>errores.push(e.message));page.on("dialog",d=>d.accept());
  await context.addInitScript(({t,u,diario})=>{sessionStorage.setItem("grukPersonalToken",t);localStorage.setItem("gruk.fp.restitucionV81.v1:"+u,diario);},{t:token(u),u,diario:originalDiario});
  await context.route("**/*",responder);
  await page.goto("http://127.0.0.1:43815/finanzas-personales.html");await entrar(page);
  await rechazar(page,archivo,frase,"DIARIO_EXISTENTE");casos.push("DIARIO_EXISTENTE");
  assert.equal(await page.evaluate(u=>localStorage.getItem("gruk.fp.restitucionV81.v1:"+u),u),originalDiario);
  assert.deepEqual(errores,[]);
 }finally{await context.close();}
 assert.deepEqual(await snapshot(destino),base);
 assert.deepEqual(archivo,originalArchivo);
 assert.equal(casos.length,5);
 console.log("FP_RECHAZOS_COPIA_R340",JSON.stringify({motorDestino:browser.browserType().name(),ancho,casos,almacenamientoLiteral:true,archivoOriginalLiteral:true,confirmaciones:0,fraseYArchivoRetiradosDelFormulario:true,datos:"sinteticos",habilitaProduccion:false}));
};
