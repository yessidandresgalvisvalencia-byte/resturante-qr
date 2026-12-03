const express = require("express");
const router = express.Router();
const MensajeLaboral = require("../models/MensajeLaboral");
const Restaurante = require("../models/restaurante");
const auth = require("../core/auth/auth.middleware");
async function tenant(req,res,next) {
  try {
    const restaurantId = req.params.restaurantId ?? req.body?.restaurantId;
    if (typeof restaurantId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(restaurantId))
      return res.status(400).json({ok:false,mensaje:"Restaurante inválido."});
    if ((req.auth.restaurantId && req.auth.restaurantId !== restaurantId) ||
        (req.auth.rol !== "DUEÑO" && !req.auth.restaurantId))
      return res.status(403).json({ok:false,mensaje:"Restaurante fuera del alcance autorizado."});
    const r = await Restaurante.findOne({restaurantId,empresaId:req.auth.empresaId}).select("_id").lean();
    if (!r) return res.status(403).json({ok:false,mensaje:"Restaurante fuera del tenant autorizado."});
    next();
  } catch (error) { next(error); }
}
router.use(auth);
async function identidadLaboral(id, restaurantId, empresaId) {
  if (typeof id !== "string" || !/^[a-fA-F0-9]{24}$/.test(id)) return null;
  const consultas = [
    require("../models/usuario").findOne({_id:id, empresaId, restauranteId:restaurantId, estado:"activo"}).select("nombre").lean(),
    require("../models/personal").findOne({_id:id, restaurantId}).select("nombre").lean(),
    require("../models/admin").findOne({_id:id, restaurantId}).select("usuario").lean()
  ];
  const registros = (await Promise.all(consultas)).filter(Boolean);
  if (registros.length !== 1) return null;
  return registros[0].nombre || registros[0].usuario || "Usuario";
}

// ENVIAR MENSAJE
router.post("/", tenant, async (req, res) => {
  try {
    const {restaurantId, tipoChat = "general", destinatarioId = "", mensaje: texto} = req.body;
    if (typeof texto !== "string" || !texto.trim() || texto.length > 4000 ||
        !["general","privado"].includes(tipoChat) ||
        (tipoChat === "privado" && (typeof destinatarioId !== "string" || !destinatarioId.trim()))) {
      return res.status(400).json({ok:false,mensaje:"Mensaje inválido."});
    }
    const nombre = await identidadLaboral(req.auth.usuarioId, restaurantId, req.auth.empresaId);
    const destinatarioNombre = tipoChat === "privado" ? await identidadLaboral(destinatarioId, restaurantId, req.auth.empresaId) : "";
    if (tipoChat === "privado" && !destinatarioNombre)
      return res.status(400).json({ok:false,mensaje:"Destinatario no disponible en este restaurante."});
    const mensaje = await MensajeLaboral.create({
      restaurantId, tipoChat, mensaje: texto.trim(),
      remitenteId: req.auth.usuarioId,
      remitenteNombre: nombre || (req.auth.rol === "EMPLEADO" ? "Empleado" : "Administrador"),
      destinatarioNombre,
      remitenteRol: req.auth.rol === "EMPLEADO" ? "empleado" : "admin",
      destinatarioId: tipoChat === "privado" ? destinatarioId : ""
    });

    const io = req.app.get("io");

    if (io && mensaje.tipoChat === "general") {
      io.to(`laboral:${mensaje.restaurantId}`).emit("laboral:mensaje:nuevo", mensaje);
    } else if (io && mensaje.tipoChat === "privado") {
      io.to(`laboral:${restaurantId}:privado:${req.auth.usuarioId}`)
        .to(`laboral:${restaurantId}:privado:${destinatarioId}`)
        .emit("laboral:mensaje:nuevo", mensaje);
    }

    res.json({
      ok: true,
      mensaje: "Mensaje enviado correctamente.",
      data: mensaje
    });

  } catch (error) {
    console.error("Error enviando mensaje laboral:", error);

    res.status(500).json({
      ok: false,
      mensaje: "Error interno enviando mensaje."
    });
  }
});

// LISTAR MENSAJES GENERALES
router.get("/general/:restaurantId", tenant, async (req, res) => {
  try {
    const mensajes = await MensajeLaboral.find({
      restaurantId: req.params.restaurantId,
      tipoChat: "general"
    }).sort({ createdAt: -1, _id: -1 }).limit(100);
    mensajes.reverse();

    res.json({
      ok: true,
      mensajes
    });

  } catch (error) {
    console.error("Error listando mensajes generales:", error);

    res.status(500).json({
      ok: false,
      mensaje: "Error interno listando mensajes."
    });
  }
});

// LISTAR CHAT PRIVADO ENTRE DOS USUARIOS
router.get("/privado/:restaurantId/:usuarioA/:usuarioB", tenant, async (req, res) => {
  try {
    const { restaurantId, usuarioA, usuarioB } = req.params;
    if (![usuarioA, usuarioB].includes(req.auth.usuarioId)) return res.status(403).json({ok:false,mensaje:"Conversación no autorizada."});

    const mensajes = await MensajeLaboral.find({
      restaurantId,
      tipoChat: "privado",
      $or: [
        { remitenteId: usuarioA, destinatarioId: usuarioB },
        { remitenteId: usuarioB, destinatarioId: usuarioA }
      ]
    }).sort({ createdAt: -1, _id: -1 }).limit(100);
    mensajes.reverse();

    res.json({
      ok: true,
      mensajes
    });

  } catch (error) {
    console.error("Error listando chat privado:", error);

    res.status(500).json({
      ok: false,
      mensaje: "Error interno listando chat privado."
    });
  }
});

module.exports = router;