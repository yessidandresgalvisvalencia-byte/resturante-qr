"use strict";

const test=require("node:test");
const assert=require("node:assert/strict");

const {
  validateDatabaseName,
  matchIndex,
  inspectCatalog,
  requiredCatalog
}=require(
  "../../scripts/gruk/costos-production-preflight.cjs"
);

const key={empresaId:1,sedeId:1};

const options={
  name:"synthetic_index",
  unique:true
};

const valid={
  key:{...key},
  ...options
};

const requirements=[{
  collection:"synthetic_costos",
  indexes:[[key,options]]
}];

function fixture({exists=true,indexes=[valid]}={}) {
  const calls=[];

  return {
    calls,
    databaseName:"restaurante",

    listCollections(filter) {
      calls.push("listCollections");

      return {
        async toArray() {
          return exists?[{name:filter.name}]:[];
        }
      };
    },

    collection() {
      return {
        listIndexes() {
          calls.push("listIndexes");

          return {
            async toArray(){return indexes;}
          };
        }
      };
    }
  };
}

test("preflight only accepts enterprise database",()=>{
  assert.equal(validateDatabaseName("restaurante"),true);

  for(const name of [
    "gruk_personal","gruk_storage_vault",
    "admin","test",""
  ]) {
    assert.throws(()=>validateDatabaseName(name));
  }
});

test("preflight requires exact index key order",()=>{
  assert.equal(matchIndex(valid,key,options),true);

  assert.equal(
    matchIndex(
      {...valid,key:{sedeId:1,empresaId:1}},
      key,options
    ),false
  );
});

test("preflight rejects incorrect uniqueness",()=>{
  assert.equal(
    matchIndex({...valid,unique:false},key,options),
    false
  );
});

test("preflight rejects hidden index",()=>{
  assert.equal(
    matchIndex({...valid,hidden:true},key,options),
    false
  );
});

test("preflight rejects partial and sparse indexes",()=>{
  for(const extra of [
    {sparse:true},
    {partialFilterExpression:{estado:1}}
  ]) {
    assert.equal(
      matchIndex({...valid,...extra},key,options),
      false
    );
  }
});

test("preflight rejects ttl and incompatible locale",()=>{
  for(const extra of [
    {expireAfterSeconds:60},
    {collation:{locale:"es"}}
  ]) {
    assert.equal(
      matchIndex({...valid,...extra},key,options),
      false
    );
  }
});

test("preflight identifies missing collection without creating it",async()=>{
  const db=fixture({exists:false});

  const result=await inspectCatalog(db,requirements);

  assert.equal(result.ready,false);

  assert.equal(
    result.collections[0].collectionExists,
    false
  );

  assert.deepEqual(db.calls,["listCollections"]);
});

test("preflight identifies missing indexes",async()=>{
  const db=fixture({indexes:[]});

  const result=await inspectCatalog(db,requirements);

  assert.equal(result.ready,false);
  assert.equal(result.collections[0].indexes[0].verified,false);
});

test("preflight verifies existing infrastructure",async()=>{
  const db=fixture();

  const result=await inspectCatalog(db,requirements);

  assert.equal(result.ready,true);
  assert.equal(result.mode,"READ_ONLY");

  assert.deepEqual(db.calls,[
    "listCollections","listIndexes"
  ]);
});

test("preflight rejects other databases before inspection",async()=>{
  const db=fixture();
  db.databaseName="gruk_personal";

  await assert.rejects(
    inspectCatalog(db,requirements),
    /DATABASE_NOT_AUTHORIZED/
  );

  assert.equal(db.calls.length,0);
});

test("preflight reuses original model requirements",()=>{
  const catalog=requiredCatalog();

  assert.equal(catalog.length,4);

  assert.equal(
    new Set(catalog.map(x=>x.collection)).size,4
  );

  assert.ok(
    catalog.every(x=>x.indexes.length>0)
  );
});
