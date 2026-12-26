"use strict";
// Instancia CommonJS independiente para fixture local; no borra cache ni cambia middleware.
const fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module'),vm=require('node:vm');
function cargar(){
 if(process.env.NODE_ENV==='production'||process.env.GRUK_V81_TEST_MONGO_AUTH_URI!=='mongodb://127.0.0.1:27018/gruk_v81_test_privilegios')throw Error('Router de fixture sólo local autorizado');
 const file=require.resolve('../../../modules/finanzas-personales/routes'),m={exports:{}};
 vm.runInThisContext('(function(require,module,exports,__filename,__dirname){'+fs.readFileSync(file,'utf8')+'\n})',{filename:file})(createRequire(file),m,m.exports,file,path.dirname(file));return m.exports;
}
module.exports={cargar};
