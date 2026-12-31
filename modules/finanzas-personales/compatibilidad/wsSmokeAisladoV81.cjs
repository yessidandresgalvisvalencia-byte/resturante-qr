"use strict";
const fs=require("node:fs"),path=require("node:path"),{createRequire}=require("node:module"),assert=require("node:assert/strict"),http=require("node:http"),M=require("./wsParcheSelectivoV81.cjs");
async function probar(root){
 assert.ok(path.isAbsolute(root));assert.equal(process.env.NODE_ENV,"test");const raw=fs.readFileSync(path.join(root,"package-lock.json"));assert.equal(M.hash(require("./desarrolloNodemonParcheV81.cjs").normalizar(raw)?.bytes||raw),"eb2ba5c434269d481e41a34949b9ccf04f75d69ddaeed5dda9e78c61c9dbafa5");
 const r=createRequire(path.join(root,"package.json")),WebSocket=r("ws"),{Server}=r("socket.io");assert.equal(r("ws/package.json").version,M.VERSION);
 const resultados=[],valor="sintetico".repeat(256);
 for(const compresion of [false,true]){
  const server=http.createServer(),io=new Server(server,{perMessageDeflate:compresion});let client;
  try{io.on("connection",s=>s.on("eco",valor=>s.emit("recibido",valor)));await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("WS_SMOKE_TIMEOUT")),5000);client=new WebSocket("ws://127.0.0.1:"+server.address().port+"/socket.io/?EIO=4&transport=websocket",{perMessageDeflate:compresion});client.on("error",reject);client.on("message",raw=>{const v=raw.toString();if(v.startsWith("0"))client.send("40");else if(v.startsWith("40"))client.send("42"+JSON.stringify(["eco",valor]));else if(v.startsWith("42")){try{assert.deepEqual(JSON.parse(v.slice(2)),["recibido",valor]);assert.equal(client.extensions.includes("permessage-deflate"),compresion);clearTimeout(timer);resolve();}catch(e){clearTimeout(timer);reject(e);}}});});resultados.push({compresion,eco:true});
  }finally{client?.terminate();await new Promise(resolve=>io.close(resolve));if(server.listening)await new Promise(resolve=>server.close(resolve));}
 }
 return{node:process.version,ws:M.VERSION,resultados,red:"127.0.0.1",datos:"sinteticos",certificaProduccion:false};
}
module.exports={probar};
