# GRUK V2000 - Privacidad financiera

P0-01N declara el contador tecnico de Costos
como campo privado del modelo Gasto.

El contador no tiene significado monetario.

Se excluye de consultas Mongoose normales
y de la serializacion JSON de documentos.

Las consultas administrativas de prueba
pueden seleccionarlo expresamente.

Las operaciones de MongoDB raw y aggregation
requieren proyecciones explicitas si exponen
documentos completos.

Se conserva el comportamiento historico de Gasto.

Las pruebas HTTP utilizan JWT de prueba y
MongoDB aislado.

No se monta la API en app.js.

La conciliacion tras un cambio de estadoPago
requiere una estrategia de versionado financiero
independiente y permanece pendiente.
