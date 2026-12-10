'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {verifyEngine}=require(
 '../../scripts/gruk/secure-vault-integrity'
);

test('GRUK native executable integrity contract',async t=>{
 const dir=fs.realpathSync(
  fs.mkdtempSync(path.join(os.tmpdir(),'gruk-engine-'))
 );

 const binary=path.join(dir,'engine');
 const fixture=Buffer.from('GRUK_SYNTHETIC_ENGINE_V1');
 const expectedSha256=createHash('sha256')
  .update(fixture).digest('hex');

 const config={binary,expectedSha256};

 try{
  fs.writeFileSync(binary,fixture,{mode:0o700});

  await t.test('valid digest accepted',()=>{
   assert.equal(verifyEngine(config).verified,true);
  });

  await t.test('wrong digest rejected',()=>{
   assert.throws(()=>verifyEngine({
    binary,expectedSha256:'0'.repeat(64)
   }),/GRUK_ENGINE_HASH_MISMATCH/);
  });

  await t.test('modified executable rejected',()=>{
   fs.appendFileSync(binary,'changed');
   assert.throws(
    ()=>verifyEngine(config),
    /GRUK_ENGINE_HASH_MISMATCH/
   );
   fs.writeFileSync(binary,fixture);
  });

  await t.test('unsafe permissions rejected',()=>{
   fs.chmodSync(binary,0o777);
   try{
    assert.throws(
     ()=>verifyEngine(config),
     /GRUK_ENGINE_FILE_INVALID/
    );
   }finally{
    fs.chmodSync(binary,0o700);
   }
  });

  await t.test('symbolic link rejected',()=>{
   const link=path.join(dir,'link');
   fs.symlinkSync(binary,link);
   assert.throws(()=>verifyEngine({
    binary:link,expectedSha256
   }));
  });

  await t.test('hard link rejected',()=>{
   const link=path.join(dir,'hardlink');
   fs.linkSync(binary,link);
   try{
    assert.throws(
     ()=>verifyEngine(config),
     /GRUK_ENGINE_FILE_INVALID/
    );
   }finally{
    fs.unlinkSync(link);
   }
  });

  await t.test('relative path rejected',()=>{
   assert.throws(()=>verifyEngine({
    binary:'engine',expectedSha256
   }));
  });

 }finally{
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
