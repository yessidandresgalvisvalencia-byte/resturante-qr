"use strict";
const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process"),assert=require("node:assert/strict"),crypto=require("node:crypto"),M=require("./mongooseParcheSelectivoV81.cjs"),P=require("./perfilMongoose9135V81.json"),hash=b=>crypto.createHash("sha256").update(b).digest("hex");
const VERSIONES=Object.freeze({mongoose:"9.13.5",joi:"18.3.2","follow-redirects":"1.16.3",axios:"1.23.0"});
function verificar(x){
 assert.ok(["PRE","POST"].includes(x.fase));assert.match(x.shaEsperado||"",/^[a-f0-9]{40}$/);assert.equal(x.shaGit,x.shaEsperado);
 const base=M.reconstruir(x.lockCandidato,x.manifestCandidato);assert.deepEqual(x.manifestOriginal,x.manifestCandidato);
 const dev=require("./desarrolloNodemonParcheV81.cjs").normalizar(x.lockCandidato);if(dev)assert.deepEqual(x.desarrolloInstalado,Object.fromEntries(Object.entries(require("./perfilDesarrolloNodemonV81.json").candidatos).map(([k,v])=>[k,v.version])));const ws=require("./wsParcheSelectivoV81.cjs").normalizar(x.lockCandidato);if(ws)assert.equal(x.wsInstalado,"8.23.4");const aplicado=hash(x.lockOriginal)===hash(x.lockCandidato);
 if(aplicado)assert.deepEqual(x.lockOriginal,x.lockCandidato);else assert.deepEqual(x.lockOriginal,dev&&hash(x.lockOriginal)===dev.prueba.fuenteSHA256?dev.bytes:ws&&hash(x.lockOriginal)===ws.prueba.fuenteSHA256?ws.bytes:base);
 assert.deepEqual(x.rutasModificadas,aplicado?[]:["package-lock.json"]);
 assert.deepEqual(x.versiones,VERSIONES);assert.equal(x.mongooseCargado,"9.13.5");assert.equal(x.conexionesDesconectadas,true);
 return{version:1,fase:x.fase,shaFuente:x.shaGit,perfil:"MONGOOSE_9135_SELECTIVO_R440",hashFuente:hash(x.lockOriginal),hashCandidato:hash(x.lockCandidato),manifestSHA256:hash(x.manifestCandidato),versiones:{...VERSIONES},...(dev?{versionesDesarrollo:{...x.desarrolloInstalado}}:{}),rutasModificadas:[...x.rutasModificadas],certificaBinario:false,certificaPruebas:false,autorizaProduccion:false};
}
function leer(root,f){const p=path.join(root,f),st=fs.lstatSync(p);assert.ok(st.isFile()&&!st.isSymbolicLink());return fs.readFileSync(p);}
function aplicar(root){const manifest=leer(root,"package.json"),lock=leer(root,"package-lock.json");if(hash(require("./wsParcheSelectivoV81.cjs").normalizar(lock)?.bytes||lock)===P.candidatoSHA256){M.reconstruir(lock,manifest);return;}const candidato=M.preparar(lock,manifest);fs.writeFileSync(path.join(root,"package-lock.json"),candidato);}
function observar(root,shaEsperado,fase){
 const dir=fs.realpathSync(root),git=(...a)=>cp.execFileSync("git",["-C",dir,...a],{maxBuffer:1024*1024});
 assert.equal(fs.realpathSync(git("rev-parse","--show-toplevel").toString().trim()),dir);
 const versiones=Object.fromEntries(Object.keys(VERSIONES).map(n=>[n,JSON.parse(leer(dir,"node_modules/"+n+"/package.json")).version])),mongoose=require(path.join(dir,"node_modules/mongoose"));
 const lockCandidato=leer(dir,"package-lock.json"),dev=require("./desarrolloNodemonParcheV81.cjs").normalizar(lockCandidato),desarrolloInstalado=dev?Object.fromEntries(require("./perfilDesarrolloNodemonV81.json").rutas.map(k=>[k,JSON.parse(leer(dir,k+"/package.json")).version])):undefined;
 return verificar({desarrolloInstalado,wsInstalado:JSON.parse(leer(dir,"node_modules/ws/package.json")).version,fase,shaEsperado,shaGit:git("rev-parse","HEAD").toString().trim(),manifestOriginal:git("show","HEAD:package.json"),lockOriginal:git("show","HEAD:package-lock.json"),manifestCandidato:leer(dir,"package.json"),lockCandidato,rutasModificadas:git("diff","--name-only","HEAD","--").toString().trim().split("\n").filter(Boolean).sort(),versiones,mongooseCargado:mongoose.version,conexionesDesconectadas:mongoose.connections.length>0&&mongoose.connections.every(c=>c.readyState===0)});
}
module.exports={aplicar,observar,verificar,VERSIONES};
if(require.main===module){try{if(process.argv[2]==="APLICAR"){assert.equal(process.env.NODE_ENV,"test");assert.equal(process.env.FP_MONGOOSE_CANDIDATO_PRUEBA,"SOLO_COPIA_PERSONAL");aplicar(process.cwd());}else console.log("FP_ENTORNO_MONGOOSE_R440",JSON.stringify(observar(process.cwd(),process.env.FP_CANDIDATO_SOURCE_SHA,process.argv[2])));}catch{console.error("ENTORNO_MONGOOSE_NO_VERIFICADO");process.exitCode=1;}}
