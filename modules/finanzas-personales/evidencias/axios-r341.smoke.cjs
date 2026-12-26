"use strict";
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
async function main(){
 const dir=process.argv[2];if(!dir)throw Error('Indica exclusivamente el directorio del paquete candidato aislado');
 assert.equal(require(path.join(dir,'package.json')).version,'1.23.0');const axios=require(path.join(dir,'dist/node/axios.cjs'));
 const server=http.createServer((req,res)=>{if(req.url==='/redirect'){res.writeHead(302,{location:'/json'});return res.end();}if(req.url==='/large')return res.end('x'.repeat(100));if(req.url==='/slow')return;let body='';req.on('data',c=>body+=c);req.on('end',()=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify({method:req.method,body,url:req.url}));});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let casos=0;
 try{const a=axios.create({baseURL:'http://127.0.0.1:'+server.address().port,proxy:false,timeout:1000});
 assert.equal((await a.get('/json')).data.method,'GET');casos++;
 assert.deepEqual(JSON.parse((await a.post('/json',{importeMinor:123})).data.body),{importeMinor:123});casos++;
 assert.equal((await a.get('/redirect')).data.url,'/json');casos++;
 await assert.rejects(a.get('/slow',{timeout:25}),e=>e.code==='ECONNABORTED');casos++;
 await assert.rejects(a.get('/large',{maxContentLength:10}),e=>e.code==='ERR_BAD_RESPONSE');casos++;
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
 console.log(JSON.stringify({axios:'1.23.0',casos,fallos:0,servidorCerrado:true,red:'loopback',datos:'sinteticos',certificaProduccion:false}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
