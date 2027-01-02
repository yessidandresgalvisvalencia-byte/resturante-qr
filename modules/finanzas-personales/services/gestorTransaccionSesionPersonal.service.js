"use strict";
const falla=m=>Object.assign(Error(m),{statusCode:503});
// Configuración interna. Los callbacks sólo pueden efectuar operaciones Mongo bajo sesión.
function crearGestor({iniciarSesion}={}){
 if(typeof iniciarSesion!=="function")throw falla("Gestor transaccional no habilitado");
 return async function transaccion(accion){
  if(typeof accion!=="function")throw Object.assign(Error("Acción transaccional requerida"),{statusCode:400});
  const s=await iniciarSesion();
  if(typeof s?.withTransaction!=="function"||typeof s?.endSession!=="function"){
   if(typeof s?.endSession==="function")await s.endSession();
   throw falla("Sesión transaccional no habilitada");
  }
  let intentos=0,falloOperacion=false;
  try{
   return await s.withTransaction(async()=>{
    // Error sin etiqueta transiente para detener la reejecución del callback.
    if(++intentos>3)throw falla("Coordinación no confirmada; conserva la solicitud");
    if(typeof s.inTransaction!=="function"||s.inTransaction()!==true)throw falla("Transacción activa requerida");
    return await accion(s);
   },{readConcern:{level:"snapshot"},readPreference:"primary",writeConcern:{w:"majority"},maxCommitTimeMS:5000});
  }catch(error){falloOperacion=true;throw error;}
  finally{
   try{await s.endSession();}
   catch(errorCierre){
    // No ocultar código/etiquetas ni la incertidumbre del commit con un fallo de limpieza.
    if(!falloOperacion)throw errorCierre;
   }
  }
 };
}
module.exports={crearGestor};
