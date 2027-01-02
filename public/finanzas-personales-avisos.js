"use strict";
function crearVisorAvisosPersonal({lista,mas,estado,documento,sesion,api}){
 let revision=0,cursor=null,activo=false,contexto=null;
 const vigente=(r,c)=>{const s=sesion();return r===revision&&c.token&&s.token===c.token&&s.revision===c.revision&&s.visible;};
 function limpiar(){revision++;cursor=null;activo=false;contexto=null;lista.replaceChildren();mas.disabled=true;estado.textContent="";}
 function pendiente(){limpiar();estado.textContent="Verificando recordatorios… Los avisos anteriores no se presentan como vigentes.";}
 function fallar(){limpiar();estado.textContent="Recordatorios no actualizados. Actualiza el panel para volver a verificarlos.";}
 function dibujar(dto,r,c){
  if(!vigente(r,c))return;
  if(dto?.version!=="FP_NOTIFICACIONES_OBSERVADAS_V1"||!Array.isArray(dto.notificaciones)||dto.notificaciones.length>50||typeof dto.hayMas!=="boolean"||dto.hayMas&&!(typeof dto.cursorSiguiente==="string"&&/^[a-f0-9]{24}$/.test(dto.cursorSiguiente)))throw Error("AVISOS_NO_VERIFICABLES");
  lista.replaceChildren();for(const aviso of dto.notificaciones){const el=documento.createElement("p");el.textContent=String(aviso.titulo||"Recordatorio")+": "+String(aviso.mensaje||"Consulta el préstamo para verificarlo.");lista.appendChild(el);}
  cursor=dto.hayMas?dto.cursorSiguiente:null;mas.disabled=!cursor;estado.textContent=dto.notificaciones.length?"Avisos consultados en esta página. El orden de referencia no certifica su vigencia.":"Sin avisos sin leer en esta página; no equivale a no tener deudas.";
 }
 function recibir(dto){limpiar();contexto={...sesion()};const r=revision;try{dibujar(dto,r,contexto);}catch{lista.replaceChildren();cursor=null;mas.disabled=true;estado.textContent="No fue posible verificar los avisos. Actualiza la consulta.";}}
 async function siguiente(){
  if(activo||!cursor||!contexto||!vigente(revision,contexto))return;
  const r=revision,c=contexto,solicitado=cursor;activo=true;mas.disabled=true;lista.replaceChildren();estado.textContent="Consultando avisos…";
  try{const dto=await api("/notificaciones?antes="+solicitado);if(!vigente(r,c))return;if(dto.hayMas&&dto.cursorSiguiente>=solicitado)throw Error();dibujar(dto,r,c);}
  catch{if(vigente(r,c)){lista.replaceChildren();estado.textContent="No fue posible verificar la página. Puedes reintentar.";mas.disabled=false;}}
  finally{if(vigente(r,c))activo=false;}
 }
 mas.onclick=siguiente;limpiar();return{recibir,limpiar,pendiente,fallar,siguiente};
}
if(typeof window!=="undefined")window.crearVisorAvisosPersonal=crearVisorAvisosPersonal;
if(typeof module!=="undefined")module.exports={crearVisorAvisosPersonal};
