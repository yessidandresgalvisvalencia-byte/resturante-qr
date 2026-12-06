"use strict";
// Explicit enterprise rollout or pilot allowlist; tenant authorization remains mandatory.
// Production requires an independent release switch. Existing test/staging
// behavior remains opt-in via the original feature switches.
const FLAGS=Object.freeze({API:"GRUK_AUDITORIA_OPERATIVA_API",EVENTOS:"GRUK_OPERATIVE_EVENTS_ENABLED",AUTO:"GRUK_AUDITORIA_OPERATIVA_AUTO"});
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function politicaOperativa(env=process.env){
 if(env.GRUK_OPERATIVA_EMERGENCIA==="true")return Object.freeze({activa:false,empresas:[],permite:()=>false});
 const prod=env.NODE_ENV==="production";
 const raw=env.GRUK_OPERATIVA_EMPRESAS||"";
 const ids=raw.split(",");
 const valid=raw.length<=2499&&ids.length<=100&&ids.every(oid)&&new Set(ids).size===ids.length;
 const empresas=Object.freeze(valid?ids:[]);
 const todas=env.GRUK_OPERATIVA_ALCANCE==="EMPRESARIAL"&&raw==="";
 const activa=!prod||(env.GRUK_OPERATIVA_RELEASE==="true"&&(valid||todas));
 const permite=(nivel,empresaId)=>activa&&typeof nivel==="string"&&Object.hasOwn(FLAGS,nivel)&&env[FLAGS[nivel]]==="true"&&oid(empresaId)&&(!prod||todas||empresas.includes(empresaId))&&(nivel!=="AUTO"||env[FLAGS.API]==="true");
 return Object.freeze({activa,empresas,todas,permite});
}
function permiteOperativa(nivel,empresaId,env=process.env){return politicaOperativa(env).permite(nivel,empresaId);}
function iniciarAutoOperativa(env=process.env){
 const p=politicaOperativa(env);
 return p.activa&&env[FLAGS.AUTO]==="true"&&env[FLAGS.API]==="true"&&(env.NODE_ENV!=="production"||p.todas===true||p.empresas.length>0);
}
module.exports={politicaOperativa,permiteOperativa,iniciarAutoOperativa};
