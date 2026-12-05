"use strict";
const LECTURA=new Set(["find","listCollections","listIndexes","listSearchIndexes","killCursors","collStats","dbHash","dbStats","indexStats","planCacheRead","changeStream"]);
const error=()=>Object.assign(Error("Privilegios de lectura no verificables"),{code:"LECTOR_RESPALDO_NO_VERIFICADO"});
function validarLectura(estado,base,colecciones){
 if(typeof base!=="string"||!base||!Array.isArray(colecciones)||!colecciones.length||colecciones.some(n=>typeof n!=="string"||!n)||new Set(colecciones).size!==colecciones.length)throw error();
 const a=estado?.authInfo,ps=a?.authenticatedUserPrivileges;
 if(estado?.ok!==1||!Array.isArray(a?.authenticatedUsers)||!a.authenticatedUsers.length||!Array.isArray(a.authenticatedUserRoles)||!a.authenticatedUserRoles.length||!a.authenticatedUsers.every(u=>typeof u?.user==="string"&&u.user.trim()&&typeof u.db==="string"&&u.db.trim())||!a.authenticatedUserRoles.every(r=>typeof r?.role==="string"&&r.role.trim()&&typeof r.db==="string"&&r.db.trim())||!Array.isArray(ps)||!ps.length)throw error();
 for(const p of ps){const r=p?.resource;if(!r||Object.keys(r).sort().join(",")!=="collection,db"||r.db!==base||typeof r.collection!=="string"||!Array.isArray(p.actions)||!p.actions.length||p.actions.some(x=>!LECTURA.has(x)))throw error();}
 for(const nombre of colecciones)for(const accion of ["find","listIndexes"])if(!ps.some(p=>(p.resource.collection===""||p.resource.collection===nombre)&&p.actions.includes(accion)))throw error();
 if(!ps.some(p=>p.resource.collection===""&&p.actions.includes("listCollections")))throw error();
 return{soloLectura:true,certificaSegregacionIndependiente:false};
}
module.exports={validarLectura};
