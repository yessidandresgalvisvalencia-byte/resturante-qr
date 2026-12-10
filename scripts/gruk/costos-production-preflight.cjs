"use strict";

const assert = require("node:assert/strict");

const HISTORY_COLLECTION =
  "gruk_costos_historial_redistribucion";

function validateDatabaseName(name) {
  if (name !== "restaurante") {
    throw Error("COSTOS_DATABASE_NOT_AUTHORIZED");
  }
  return true;
}

function normalizeKey(key) {
  return JSON.stringify(Object.entries(key || {}));
}

function matchIndex(existing, key, options = {}) {
  if (!existing ||
      normalizeKey(existing.key) !== normalizeKey(key))
    return false;

  if (options.name && existing.name !== options.name)
    return false;

  if (Boolean(existing.unique) !== Boolean(options.unique))
    return false;

  if (Boolean(existing.sparse) !== Boolean(options.sparse))
    return false;

  if (existing.hidden === true)
    return false;

  if (existing.expireAfterSeconds !==
      options.expireAfterSeconds)
    return false;

  if (JSON.stringify(existing.partialFilterExpression || null) !==
      JSON.stringify(options.partialFilterExpression || null))
    return false;

  const actualLocale=existing.collation?.locale || "simple";
  const requiredLocale=options.collation?.locale || "simple";

  return actualLocale===requiredLocale;
}

async function inspectCatalog(db, requirements) {
  validateDatabaseName(db.databaseName);

  const entries=[];

  for (const requirement of requirements) {
    const {collection, indexes}=requirement;

    const existing=await db.listCollections(
      {name:collection},
      {nameOnly:true}
    ).toArray();

    if (!existing.some(x=>x.name===collection)) {
      entries.push({
        collection,
        collectionExists:false,
        indexes:indexes.map(([key,options])=>({
          name:options.name || null,
          key,
          verified:false
        }))
      });

      continue;
    }

    const actual=await db.collection(collection)
      .listIndexes().toArray();

    entries.push({
      collection,
      collectionExists:true,
      indexes:indexes.map(([key,options])=>({
        name:options.name || null,
        key,
        verified:actual.some(
          index=>matchIndex(index,key,options)
        )
      }))
    });
  }

  return {
    database:"restaurante",
    mode:"READ_ONLY",
    collections:entries,
    ready:entries.every(
      x=>x.collectionExists &&
      x.indexes.every(i=>i.verified)
    )
  };
}

function requiredCatalog() {
  const models=[
    require("../../core/costos/models/CentroCosto"),
    require("../../core/costos/models/DistribucionCosto"),
    require("../../core/costos/models/OperacionCosto")
  ];

  const {
    HISTORY_INDEX,HISTORY_KEY
  }=require("../../core/costos/costos.provision");

  return [
    ...models.map(model=>({
      collection:model.collection.collectionName,
      indexes:model.schema.indexes()
    })),
    {
      collection:HISTORY_COLLECTION,
      indexes:[[
        {...HISTORY_KEY},
        {
          name:HISTORY_INDEX,
          collation:{locale:"simple"}
        }
      ]]
    }
  ];
}

async function main() {
  assert.equal(
    process.env.GRUK_COSTOS_PREFLIGHT_CONFIRMATION,
    "READ_ONLY_ENTERPRISE",
    "PREFLIGHT_NOT_AUTHORIZED"
  );

  const uri=process.env.GRUK_COSTOS_PREFLIGHT_URI;

  if (!uri)
    throw Error("PREFLIGHT_URI_REQUIRED");

  const mongoose=require("mongoose");

  try {
    await mongoose.connect(uri,{
      autoIndex:false,
      autoCreate:false,
      serverSelectionTimeoutMS:10000,
      connectTimeoutMS:10000,
      socketTimeoutMS:20000,
      maxPoolSize:2
    });

    const db=mongoose.connection.db;

    validateDatabaseName(db.databaseName);

    const result=await inspectCatalog(
      db,requiredCatalog()
    );

    try {
      result.applicationGuard=await require(
        "../../core/costos/costos.provision"
      ).assertCostInfrastructure()===true;
    } catch {
      result.applicationGuard=false;
    }

    result.ready=result.ready &&
      result.applicationGuard===true;

    console.log(JSON.stringify(result,null,2));

    if(!result.ready)process.exitCode=2;

  } finally {
    await mongoose.disconnect();
  }
}

module.exports={
  validateDatabaseName,
  matchIndex,
  inspectCatalog,
  requiredCatalog
};

if(require.main===module) {
  main().catch(()=>{
    console.error("COSTOS_PREFLIGHT_FAILED");
    process.exitCode=1;
  });
}
