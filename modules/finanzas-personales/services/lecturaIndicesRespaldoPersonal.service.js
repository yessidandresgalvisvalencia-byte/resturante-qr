"use strict";
// Sólo metadatos independientes fuera de sesiones. No paralelizar lecturas snapshot.
async function leerIndicesEnPares(db, nombres, leer, comprobar=()=>{}) {
 if (!db || typeof db.collection !== "function" || typeof leer !== "function" ||
     !Array.isArray(nombres) || nombres.length < 1 || nombres.length > 68 ||
     nombres.some(n => typeof n !== "string" || !n) || new Set(nombres).size !== nombres.length || typeof comprobar!=="function")
  throw Error("Inventario de índices fuera de alcance");
 nombres = nombres.slice();
 const resultado = [];
 for (let i = 0; i < nombres.length; i += 2) {
  comprobar();
  // Capturar también excepciones síncronas; esperar ambos lectores antes de propagar.
  const lote = await Promise.allSettled(nombres.slice(i, i + 2).map(n =>
   Promise.resolve().then(() => {comprobar();return leer(db.collection(n));})));
  const fallo = lote.find(r => r.status === "rejected");
  if (fallo) throw fallo.reason;
  comprobar();
  resultado.push(...lote.map(r => r.value));
 }
 return resultado;
}
module.exports = { leerIndicesEnPares };
