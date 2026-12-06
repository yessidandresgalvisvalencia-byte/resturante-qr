"use strict";
// Responsibility is a routing recommendation, never an inferred individual assignment.
const AREAS=Object.freeze({"AO-C033":"ABASTECIMIENTO","AO-C034":"INVENTARIO","AO-C035":"INVENTARIO","AO-C036":"VENTAS","AO-C037":"COMPRAS","AO-C038":"PERSONAL","AO-C039":"OPERACIONES","AO-C040":"INVENTARIO"});
const oid=v=>typeof v==="string"&&/^[a-f0-9]{24}$/.test(v);
function areaResponsable(control){if(!Object.hasOwn(AREAS,control))throw Error("CONTROL_INVALIDO");return AREAS[control];}
async function resolverResponsable({empresaId,sedeId,control},Usuario){
 if(!oid(empresaId)||!oid(sedeId)||!Usuario)throw Error("ALCANCE_INVALIDO");
 const area=areaResponsable(control);
 // Existing users have no verified department assignment. Use only active,
 // explicitly scoped branch administrators; never infer permissions from job titles.
 const rows=await Usuario.find({empresaId,sedeId,rol:"admin_sede",estado:"activo"}).select("_id empresaId sedeId rol estado").sort({_id:1}).limit(2).maxTimeMS(5000).lean();
 if(rows.some(x=>String(x.empresaId)!==empresaId||String(x.sedeId)!==sedeId||x.rol!=="admin_sede"||x.estado!=="activo"||!oid(String(x._id))))throw Error("RESPONSABLE_FUERA_ALCANCE");
 return {area,rol:"ADMIN_SEDE",usuarioId:rows.length===1?String(rows[0]._id):null,modo:rows.length===1?"ADMIN_SEDE_UNICO":"REVISION_POR_DIRECCION"};
}
module.exports={AREAS,areaResponsable,resolverResponsable};
