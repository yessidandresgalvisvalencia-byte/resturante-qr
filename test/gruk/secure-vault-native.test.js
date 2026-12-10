'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const fs=require('node:fs');
const {seal,open}=require(
 '../../scripts/gruk/secure-vault-bridge'
);

const binary=process.env.GRUK_CPP_TEST_BINARY;
const expectedSha256=process.env.GRUK_CPP_TEST_SHA256;


test('GRUK Secure Vault rejects invalid input',async()=>{
 await assert.rejects(seal({
  binary:'/invalid/gruk-vault',
  password:Buffer.from('short'),
  payload:Buffer.alloc(1)
 }));
});

test('GRUK Secure Vault native cryptographic contract',{
 skip:!binary
},async t=>{
 const password=randomBytes(32);
 const fixture=randomBytes(256);
 const wrong=randomBytes(32);

 let encrypted;

 try{
  await t.test('authenticated encryption',async()=>{

   const pending=seal({
    binary,expectedSha256,password,payload:fixture
   });

   try{
    await assert.rejects(
     seal({binary,expectedSha256,password,payload:fixture}),
     /GRUK_VAULT_BUSY/
    );
   }finally{
    encrypted=await pending;
   }
   assert.equal(
    encrypted.subarray(0,8).toString('hex'),
    '4752554b53560100'
   );
   assert.equal(encrypted.length,fixture.length+64);
  });

  assert.ok(encrypted);

  await assert.rejects(seal({
   binary,password,payload:fixture,
   expectedSha256:'0'.repeat(64)
  }),/GRUK_ENGINE_HASH_MISMATCH/);

  await assert.rejects(seal({
   binary,password,payload:fixture
  }),/GRUK_ENGINE_CONFIG_INVALID/);


  await t.test('exact recovery',async()=>{
   const recovered=await open({
    binary,expectedSha256,password,payload:encrypted
   });
   try{
    assert.deepEqual(recovered,fixture);
   }finally{
    recovered.fill(0);
   }
  });

  await t.test('randomized encryption',async()=>{
   const another=await seal({
    binary,expectedSha256,password,payload:fixture
   });
   assert.notDeepEqual(another,encrypted);
  });

  await t.test('wrong password rejected',async()=>{
   await assert.rejects(open({
    binary,password:wrong,payload:encrypted
   }));
  });

  await t.test('tampered header rejected',async()=>{
   for(const offset of [0,8,24]){
    const damaged=Buffer.from(encrypted);
    damaged[offset]^=1;
    await assert.rejects(open({
     binary,expectedSha256,password,payload:damaged
    }));
   }
  });

  await t.test('tampered ciphertext rejected',async()=>{
   const damaged=Buffer.from(encrypted);
   damaged[damaged.length-1]^=1;
   await assert.rejects(open({
    binary,expectedSha256,password,payload:damaged
   }));
  });

  await t.test('truncated data rejected',async()=>{
   for(const length of [7,48,encrypted.length-1]){
    await assert.rejects(open({
     binary,expectedSha256,password,
     payload:encrypted.subarray(0,length)
    }));
   }
  });

  await t.test('maximum payload boundary',async()=>{
   const data=Buffer.alloc(16384,42);
   const sealed=await seal({
    binary,expectedSha256,password,payload:data
   });
   const recovered=await open({
    binary,expectedSha256,password,payload:sealed
   });
   try{
    assert.deepEqual(recovered,data);
   }finally{
    data.fill(0);
    recovered.fill(0);
   }
  });

  await t.test('oversized payload rejected',async()=>{
   await assert.rejects(seal({
    binary,expectedSha256,password,payload:Buffer.alloc(16385)
   }));
  });

  await t.test('missing native engine rejected',async()=>{
   const permissions=fs.statSync(binary).mode&0o777;

   try{
    fs.chmodSync(binary,0o777);

    await assert.rejects(
     seal({binary,expectedSha256,password,payload:fixture}),
     /GRUK_VAULT_ENGINE_INVALID/
    );
   }finally{
    fs.chmodSync(binary,permissions);
   }

   await assert.rejects(open({
    binary,expectedSha256,password,payload:Buffer.alloc(65)
   }),/GRUK_VAULT_FORMAT_INVALID/);


   await assert.rejects(seal({
    binary:'/invalid/gruk-vault',
    password,payload:fixture
   }));
  });

 }finally{
  password.fill(0);
  wrong.fill(0);
  fixture.fill(0);
 }
});
