"use strict";
const fs=require("node:fs"),path=require("node:path"),cp=require("node:child_process"),crypto=require("node:crypto"),ROOT=path.resolve(__dirname,"../../.."),hash=b=>crypto.createHash("sha256").update(b).digest("hex");
function ejecutar(){
 if(process.versions.node.split(".")[0]!=="20"||process.env.NODE_ENV!=="test"||process.env.FP_MONGOOSE_CANDIDATO_PRUEBA!=="SOLO_COPIA_PERSONAL"||process.env.GRUK_SKIP_INSTALL_AUDIT==="1")throw Error("Preflight de construcción inválido");
 const suite=cp.spawnSync(process.execPath,[path.join(__dirname,"mongoose-suite-instalada.cjs")],{cwd:ROOT,env:process.env,encoding:"utf8",timeout:600000,maxBuffer:2*1024*1024});
 const evidencia=JSON.parse(suite.stdout||"null");if(suite.error||suite.status!==0||!evidencia||evidencia.fail!==0||evidencia.originalesIntactos!==true)throw Error("Suite no aprobada");
 const fuente=process.env.GITHUB_WORKSPACE,git=(...a)=>cp.execFileSync("git",["-C",fuente,...a],{encoding:"utf8",maxBuffer:4*1024*1024}),files=git("ls-files","-z").split("\0").filter(Boolean),fotografiar=()=>[ROOT,fuente].flatMap(r=>files.map(f=>{const p=path.join(r,f),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink())throw Error("Fuente no regular");return hash(fs.readFileSync(p));})),antes=fotografiar();
 // Selector simulado sólo en el hijo local: no llama a la API de Render.
 const build=cp.spawnSync(process.platform==="win32"?"npm.cmd":"npm",["run","postinstall"],{cwd:ROOT,env:{...process.env,RENDER_SERVICE_ID:"srv-dav8md7pn0mc739khig0"},encoding:"utf8",timeout:400000,maxBuffer:4*1024*1024});
 if(JSON.stringify(fotografiar())!==JSON.stringify(antes)||git("rev-parse","HEAD").trim()!==evidencia.shaFuente||git("status","--porcelain").trim())throw Error("Fuente modificada");
 const linea=(build.stdout||"").split("\n").find(l=>l.startsWith("[GRUK_AUDITORIA_NPM_INSTALACION] {")),audit=linea?JSON.parse(linea.slice(linea.indexOf("{"))):null,gate=(build.stdout||"").includes("[GRUK_FP_BUILD_GATE] PRUEBAS_APROBADAS_SIN_MONGO_EXTERNO"),aprobado=build.status===0&&!build.error&&gate&&audit?.integridad==="CONSISTENTE"&&audit.altas===0&&audit.criticas===0;
 const conteos=[...(build.stdout||"").matchAll(/^# (tests|pass|fail|skipped) (\d+)$/gm)].map(x=>({campo:x[1],valor:Number(x[2])}));
 process.stdout.write(JSON.stringify({version:1,suite:evidencia,postinstall:{salida:build.status,senal:build.signal,errorProceso:Boolean(build.error),selectorServicioPersonalSimulado:true,gateEjecutado:gate,auditoria:audit,conteos,stdoutSHA256:hash(build.stdout||""),stderrSHA256:hash(build.stderr||""),aprobado},originalesIntactos:true,despliegaRender:false,certificaServidorCompleto:false,autorizaProduccion:false},null,2)+"\n");process.exitCode=aprobado?0:1;
}
module.exports={ejecutar};
if(require.main===module){try{ejecutar();}catch{process.stderr.write("CONSTRUCCION_CANDIDATA_NO_VERIFICABLE\n");process.exitCode=1;}}
