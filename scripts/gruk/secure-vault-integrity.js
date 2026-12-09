'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {
 createHash,timingSafeEqual
}=require('node:crypto');

const MAX_BINARY=32*1024*1024;

function verifyEngine({binary,expectedSha256}){
 if(typeof binary!=='string'||
    !path.isAbsolute(binary)||
    typeof expectedSha256!=='string'||
    !/^[a-f0-9]{64}$/.test(expectedSha256)){
  throw Error('GRUK_ENGINE_CONFIG_INVALID');
 }

 if(fs.realpathSync(binary)!==binary){
  throw Error('GRUK_ENGINE_PATH_INVALID');
 }

 const fd=fs.openSync(
  binary,
  fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW
 );

 let bytes;

 try{
  const before=fs.fstatSync(fd);

  if(!before.isFile()||
     before.size<1||
     before.size>MAX_BINARY||
     before.nlink!==1||
     (before.mode&0o022)!==0||
     (before.mode&0o111)===0||
     before.uid!==process.getuid()){
   throw Error('GRUK_ENGINE_FILE_INVALID');
  }

  bytes=Buffer.alloc(before.size);
  let offset=0;

  while(offset<bytes.length){
   const n=fs.readSync(
    fd,bytes,offset,bytes.length-offset,offset
   );
   if(n===0)throw Error('GRUK_ENGINE_TRUNCATED');
   offset+=n;
  }

  const after=fs.fstatSync(fd);
  const current=fs.lstatSync(binary);

  for(const stat of [after,current]){
   if(stat.dev!==before.dev||
      stat.ino!==before.ino||
      stat.size!==before.size||
      stat.mtimeMs!==before.mtimeMs||
      stat.ctimeMs!==before.ctimeMs){
    throw Error('GRUK_ENGINE_CHANGED');
   }
  }

  const actual=createHash('sha256')
   .update(bytes).digest();

  if(!timingSafeEqual(
    actual,Buffer.from(expectedSha256,'hex')
  )){
   throw Error('GRUK_ENGINE_HASH_MISMATCH');
  }

  return Object.freeze({
   binary,
   sha256:actual.toString('hex'),
   verified:true
  });

 }finally{
  if(bytes)bytes.fill(0);
  fs.closeSync(fd);
 }
}

module.exports={verifyEngine};
