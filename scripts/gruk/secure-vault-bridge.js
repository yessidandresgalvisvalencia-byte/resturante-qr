'use strict';

const {spawn}=require('node:child_process');
const path=require('node:path');

const MAX=16384;
const HEADER=48;
const TAG=16;

async function invoke({
 binary,mode,password,payload
}){
 if(typeof binary!=='string'||
    !path.isAbsolute(binary)||
    !['seal','open'].includes(mode)||
    !Buffer.isBuffer(password)||
    password.length<16||
    password.length>1024||
    !Buffer.isBuffer(payload)||
    payload.length===0||
    payload.length>(
     mode==='seal'?MAX:MAX+HEADER+TAG
    )){
  throw Error('GRUK_VAULT_INPUT_INVALID');
 }

 const prefix=Buffer.alloc(2);
 prefix.writeUInt16BE(password.length);

 const input=Buffer.concat([
  prefix,password,payload
 ]);

 return new Promise((resolve,reject)=>{
  let settled=false;
  let size=0;
  const chunks=[];

  const child=spawn(binary,[mode],{
   stdio:['pipe','pipe','ignore'],
   env:{PATH:'/usr/bin:/bin'}
  });

  const timer=setTimeout(()=>{
   child.kill('SIGKILL');
   finish(false);
  },60000);

  function finish(ok,result){
   if(settled)return;
   settled=true;
   clearTimeout(timer);
   input.fill(0);
   for(const chunk of chunks)chunk.fill(0);

   if(ok)resolve(result);
   else reject(Error('GRUK_VAULT_REJECTED'));
  }

  child.on('error',()=>finish(false));

  child.stdout.on('data',chunk=>{
   if(settled){
    chunk.fill(0);
    return;
   }
   size+=chunk.length;
   if(size>MAX+HEADER+TAG){
    chunk.fill(0);
    child.kill('SIGKILL');
    finish(false);
    return;
   }
   chunks.push(chunk);
  });

  child.stdin.on('error',()=>{
   child.kill('SIGKILL');
   finish(false);
  });

  child.on('close',code=>{
   if(code!==0||size===0){
    finish(false);
    return;
   }
   finish(true,Buffer.concat(chunks,size));
  });

  child.stdin.end(input);
 });
}

module.exports={
 seal:opts=>invoke({...opts,mode:'seal'}),
 open:opts=>invoke({...opts,mode:'open'})
};
