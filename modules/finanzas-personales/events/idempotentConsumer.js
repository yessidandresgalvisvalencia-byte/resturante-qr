"use strict";
async function procesarUnaVez(entrada,handler){return require("./consumidorRecuperablePersonal").procesar(entrada,handler);}

async function procesarUnaVezMongo(entrada,handler){return require("./consumidorMongoPersonal").procesar(entrada,handler);}

module.exports={procesarUnaVez,procesarUnaVezMongo};
