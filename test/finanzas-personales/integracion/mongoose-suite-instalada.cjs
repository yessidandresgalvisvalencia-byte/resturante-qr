"use strict";
const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process"),crypto=require("node:crypto"),ROOT=path.resolve(__dirname,"../../.."),sha=b=>crypto.createHash("sha256").update(b).digest("hex"),blob=b=>crypto.createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");
function ejecutar(){
 if(process.env.NODE_ENV!=="test"||process.env.FP_MONGOOSE_CANDIDATO_PRUEBA!=="SOLO_COPIA_PERSONAL"||process.versions.node.split(".")[0]!=="20")throw Error("Ensayo Node20 explícito requerido");
 const fuente=process.env.GITHUB_WORKSPACE,esperado=process.env.FP_MONGOOSE_SHA_FUENTE;
 if(!fuente||!path.isAbsolute(fuente)||fs.realpathSync(fuente)===fs.realpathSync(ROOT)||!/^[a-f0-9]{40}$/.test(esperado||""))throw Error("Checkout fuente separado requerido");
 const git=(...args)=>cp.execFileSync("git",["-C",fuente,...args],{encoding:"utf8",maxBuffer:4*1024*1024,stdio:["ignore","pipe","pipe"]});
 if(git("rev-parse","HEAD").trim()!==esperado||git("status","--porcelain").trim())throw Error("Checkout fuente distinto o modificado");
 const entries=git("ls-tree","-rz","HEAD").split("\0").filter(Boolean).map(l=>{const [meta,p]=l.split("\t"),[mode,type,id]=meta.split(" ");if(type!=="blob"||mode!=="100644"||!p||p.split("/").includes("..")||path.isAbsolute(p))throw Error("Árbol no soportado");return{p,id};});
 const M=require("../../../modules/finanzas-personales/compatibilidad/mongooseParcheSelectivoV81.cjs"),manifest=fs.readFileSync(path.join(ROOT,"package.json")),lock=fs.readFileSync(path.join(ROOT,"package-lock.json")),base=M.reconstruir(lock,manifest);
 function verificar(){for(const e of entries){for(const raiz of [fuente,ROOT]){const f=path.join(raiz,e.p),st=fs.lstatSync(f);if(!st.isFile()||st.isSymbolicLink())throw Error("Fuente no regular");const b=raiz===ROOT&&e.p==="package-lock.json"?base:fs.readFileSync(f);if(blob(b)!==e.id)throw Error("Fuente fuera del commit");}}if(sha(fs.readFileSync(path.join(ROOT,"package-lock.json")))!==sha(lock))throw Error("Lock alterado");}
 verificar();require("../../../modules/finanzas-personales/compatibilidad/runtimeMongooseCandidatoV81.cjs").verificar({lock,manifest,versionInstalada:require("mongoose/package.json").version,mongoose:require("mongoose"),entorno:process.env});
 const tests=entries.filter(e=>/^test\/finanzas-personales\/[^/]+\.test\.js$/.test(e.p)).map(e=>e.p).sort(),actual=fs.readdirSync(path.join(ROOT,"test/finanzas-personales")).filter(x=>x.endsWith(".test.js")).map(x=>"test/finanzas-personales/"+x).sort();
 if(JSON.stringify(tests)!==JSON.stringify(actual)||!tests.length)throw Error("Suite distinta del commit");
 const r=cp.spawnSync(process.execPath,["--test",...tests],{cwd:ROOT,env:{...process.env,GITHUB_WORKSPACE:fuente},encoding:"utf8",timeout:600000,maxBuffer:16*1024*1024});
 verificar();if(git("rev-parse","HEAD").trim()!==esperado||git("status","--porcelain").trim())throw Error("Fuente modificada durante ensayo");
 const conteo=n=>{const m=r.stdout?.match(new RegExp("^# "+n+" (\\d+)","m"));return m?Number(m[1]):null;};
 const informe={version:1,shaFuente:esperado,archivosVerificados:entries.length,archivosTest:tests.length,runtime:{node:process.version,mongoose:require("mongoose/package.json").version},lockSHA256:sha(lock),manifestSHA256:sha(manifest),tests:conteo("tests"),pass:conteo("pass"),fail:conteo("fail"),skipped:conteo("skipped"),cancelled:conteo("cancelled"),salida:r.status,senal:r.signal,errorProceso:Boolean(r.error),tapSHA256:sha(r.stdout||""),originalesIntactos:true,certificaServidorCompleto:false,autorizaProduccion:false};
 process.stdout.write(JSON.stringify(informe,null,2)+"\n");process.exitCode=r.status===0&&informe.fail===0&&!r.error?0:1;
}
module.exports={ejecutar};
if(require.main===module){try{ejecutar();}catch{process.stderr.write("ENSAYO_CANDIDATO_NO_VERIFICABLE\n");process.exitCode=1;}}
