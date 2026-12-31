"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),{spawn}=require("node:child_process"),{once,EventEmitter}=require("node:events");
const dir=path.resolve(__dirname,"../.."),D=require("../../modules/finanzas-personales/compatibilidad/desarrolloNodemonParcheV81.cjs"),P=require("../../modules/finanzas-personales/compatibilidad/perfilDesarrolloNodemonV81.json"),W=require("../../modules/finanzas-personales/compatibilidad/wsParcheSelectivoV81.cjs");
const actual=fs.readFileSync(path.join(dir,"package-lock.json")),base=D.normalizar(actual)?.bytes||actual,candidato=D.preparar(base);
test("parche desarrollo tiene inverso literal, cuatro rutas dev y producción intacta",()=>{
 assert.equal(D.hash(candidato),P.candidatoSHA256);assert.deepEqual(D.normalizar(candidato).bytes,base);
 const a=JSON.parse(base),b=JSON.parse(candidato),rutas=[...new Set([...Object.keys(a.packages),...Object.keys(b.packages)])].filter(k=>JSON.stringify(a.packages[k])!==JSON.stringify(b.packages[k])).sort();assert.deepEqual(rutas,P.rutas);
 for(const k of rutas)assert.equal(b.packages[k].dev,true);
 assert.deepEqual(W.normalizar(candidato).bytes,W.normalizar(base).bytes);assert.equal(W.normalizar(candidato).prueba.desarrollo.soloDesarrollo,true);
 assert.throws(()=>D.preparar(candidato));assert.throws(()=>D.preparar("texto"));
});
for(const campo of ["integrity","version","dev","produccion","espacio"])test("rechaza candidato desarrollo alterado: "+campo,()=>{
 const b=JSON.parse(candidato);if(campo==="integrity")b.packages["node_modules/minimatch"].integrity+="x";if(campo==="version")b.packages["node_modules/minimatch"].version="11.0.32";if(campo==="dev")b.packages["node_modules/minimatch"].dev=false;if(campo==="produccion")b.packages["node_modules/ws"].license="OTRA";
 const raw=Buffer.from(JSON.stringify(b,null,2)+"\n"+(campo==="espacio"?" ":""));assert.throws(()=>D.normalizar(raw));assert.throws(()=>W.normalizar(raw));
});
test("PRE/POST exige versiones dev instaladas y reconoce fuente WS o candidato ya aplicado",()=>{
 const E=require("../../modules/finanzas-personales/compatibilidad/entornoCandidatoMongooseV81.cjs"),manifest=fs.readFileSync(path.join(dir,"package.json")),desarrolloInstalado=Object.fromEntries(Object.entries(P.candidatos).map(([k,v])=>[k,v.version]));
 const x={fase:"PRE",shaEsperado:"a".repeat(40),shaGit:"a".repeat(40),manifestOriginal:manifest,manifestCandidato:manifest,lockOriginal:base,lockCandidato:candidato,rutasModificadas:["package-lock.json"],versiones:E.VERSIONES,mongooseCargado:"9.13.5",conexionesDesconectadas:true,wsInstalado:"8.23.4",desarrolloInstalado};
 assert.deepEqual(E.verificar(x).versionesDesarrollo,desarrolloInstalado);assert.equal(E.verificar({...x,fase:"POST",lockOriginal:candidato,rutasModificadas:[]}).autorizaProduccion,false);
 assert.throws(()=>E.verificar({...x,desarrolloInstalado:undefined}));assert.throws(()=>E.verificar({...x,desarrolloInstalado:{...desarrolloInstalado,"node_modules/minimatch":"10.2.6"}}));assert.throws(()=>E.verificar({...x,rutasModificadas:["otro.js"]}));
});
test("runtime minimatch conserva escapes literales, globstar, llaves y exclusiones",()=>{
 for(const [ruta,v]of Object.entries(P.candidatos))assert.equal(JSON.parse(fs.readFileSync(path.join(dir,ruta,"package.json"))).version,v.version);
 const {minimatch,escape}=require("minimatch");
 assert.equal(minimatch("src/caja/diario.js","src/**/*.js"),true);assert.equal(minimatch("src/caja/diario.txt","src/**/*.js"),false);
 assert.equal(minimatch("src/caja.js","src/{caja,ahorro}.js"),true);assert.equal(minimatch("src/deuda.js","src/{caja,ahorro}.js"),false);
 const literal="cuenta[1]*?.js",patron=escape(literal);assert.equal(minimatch(literal,patron),true);assert.equal(minimatch("cuenta1abcx.js",patron),false);
});
test("nodemon reinicia sólo el proceso sintético al cambiar archivo vigilado",{timeout:20000},async t=>{
 const carpeta=fs.mkdtempSync(path.join(os.tmpdir(),"fp-nodemon-sintetico-"));t.after(()=>fs.rmSync(carpeta,{recursive:true,force:true}));
 const valor=path.join(carpeta,"valor.js");fs.writeFileSync(valor,'module.exports="UNO";\n');fs.writeFileSync(path.join(carpeta,"app.js"),'console.log("FP_NODO:"+require("./valor"));setInterval(()=>{},1000);\n');
 const child=spawn(process.execPath,[path.join(dir,"node_modules/nodemon/bin/nodemon.js"),"--quiet","--watch",carpeta,"--ext","js","--delay","0.1","app.js"],{cwd:carpeta,detached:process.platform!=="win32",env:{...process.env,NODE_ENV:"test",NO_UPDATE_NOTIFIER:"1",DEBUG:"nodemon",DEBUG_COLORS:"0"},stdio:["ignore","pipe","pipe"]});
 let salida="";const senales=new EventEmitter(),leerSalida=b=>{salida+=b;senales.emit("cambio");};child.stdout.on("data",leerSalida);child.stderr.on("data",leerSalida);const cerrado=once(child,"close");
 const esperar=marca=>new Promise((resolve,reject)=>{let timer;const leer=()=>{if(salida.includes(marca)){clearTimeout(timer);senales.off("cambio",leer);resolve();}};timer=setTimeout(()=>{senales.off("cambio",leer);reject(Error("NODEMON_SINTETICO_TIMEOUT"));},8000);senales.on("cambio",leer);leer();});
 // El hijo puede arrancar antes de que chokidar anuncie ready. No perder el cambio del ensayo.
 try{await esperar("FP_NODO:UNO");await esperar("watch is complete");fs.writeFileSync(valor,'module.exports="DOS";\n');await esperar("FP_NODO:DOS");assert.equal(salida.split("FP_NODO:UNO").length-1,1);assert.equal(salida.split("FP_NODO:DOS").length-1,1);}
 finally{try{if(process.platform==="win32")child.kill("SIGTERM");else process.kill(-child.pid,"SIGTERM");}catch(e){if(e.code!=="ESRCH")throw e;}await cerrado;}
});
