'use strict';

const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const {verifyEngine}=require('./secure-vault-integrity');

const MAX=16384;
const HEADER=48;
const TAG=16;
const MAGIC=Buffer.from('4752554b53560100','hex');

let busy=false;

async function invoke({binary,expectedSha256,mode,password,payload}){
 if(typeof binary!=='string'||
    !path.isAbsolute(binary)||
    !['seal','open'].includes(mode)||
    !Buffer.isBuffer(password)||
    password.length<16||
    password.length>1024||
    !Buffer.isBuffer(payload)||
    payload.length===0||
    payload.length>(mode==='seal'?MAX:MAX+HEADER+TAG)){
  throw Error('GRUK_VAULT_INPUT_INVALID');
 }

 if(mode==='open'&&(
    payload.length<=HEADER+TAG||
    !payload.subarray(0,8).equals(MAGIC))){
  throw Error('GRUK_VAULT_FORMAT_INVALID');
 }

 const stat=fs.lstatSync(binary);

 if(!stat.isFile()||
    stat.isSymbolicLink()||
    (stat.mode&0o022)!==0||
    (typeof process.getuid==='function'&&
     stat.uid!==process.getuid())){
  throw Error('GRUK_VAULT_ENGINE_INVALID');
 }

 fs.accessSync(binary,fs.constants.X_OK);

 if(busy)throw Error('GRUK_VAULT_BUSY');

 verifyEngine({binary,expectedSha256});

 busy=true;

 let input;

 try{
  const expected=mode==='seal'
   ?payload.length+HEADER+TAG
   :payload.length-HEADER-TAG;

  input=Buffer.alloc(2+password.length+payload.length);
  input.writeUInt16BE(password.length);
  password.copy(input,2);
  payload.copy(input,2+password.length);

  return await new Promise((resolve,reject)=>{
   let size=0;
   let failed=false;
   let timer;
   const chunks=[];

   const child=spawn(binary,[mode],{
    stdio:['pipe','pipe','ignore'],
    shell:false,
    env:{PATH:'/usr/bin:/bin'}
   });

   function abort(){
    failed=true;
    child.kill('SIGKILL');
    child.stdin.destroy();
   }

   timer=setTimeout(abort,60000);

   child.on('error',abort);
   child.stdin.on('error',abort);
   child.stdout.on('error',abort);

   child.stdout.on('data',chunk=>{
    if(failed){
     chunk.fill(0);
     return;
    }

    size+=chunk.length;

    if(size>expected){
     chunk.fill(0);
     abort();
     return;
    }

    chunks.push(chunk);
   });

   child.on('close',code=>{
    clearTimeout(timer);

    let result;

    try{
     if(failed||code!==0||size!==expected){
      throw Error('GRUK_VAULT_REJECTED');
     }

     result=Buffer.concat(chunks,size);

     if(mode==='seal'&&!result.subarray(0,8).equals(MAGIC)){
      throw Error('GRUK_VAULT_OUTPUT_INVALID');
     }

     resolve(result);

    }catch(e){
     if(result)result.fill(0);
     reject(e);

    }finally{
     for(const chunk of chunks)chunk.fill(0);
    }
   });

   child.stdin.end(input,()=>input.fill(0));
  });

 }finally{
  if(input)input.fill(0);
  busy=false;
 }
}

module.exports={
 seal:opts=>invoke({...opts,mode:'seal'}),
 open:opts=>invoke({...opts,mode:'open'})
};
