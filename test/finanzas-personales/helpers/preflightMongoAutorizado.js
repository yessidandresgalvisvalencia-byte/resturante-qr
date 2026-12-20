"use strict";
const URI="mongodb://127.0.0.1:27018/gruk_v81_restore_test_3220000000000000";
function configurar(env){
 if(env.GRUK_REQUIRE_PREFLIGHT_INDICE_TEST!=="1"||env.GRUK_PREFLIGHT_INDICE_TEST_CONFIRM!=="SOLO_PRUEBAS_SINTETICAS"||env.GRUK_PREFLIGHT_INDICE_TEST_URI!==URI||env.NODE_ENV==="production"||["DATABASE_URL","MONGO_URI","MONGODB_URI","PERSONAL_MONGO_URI","PERSONAL_MONGO_PROVISION_URI"].some(k=>env[k]))throw Object.assign(Error("Ensayo nativo de índice bloqueado: requiere contenedor local y confirmación sintética exacta"),{code:"ENSAYO_INDICE_LOCAL_RECHAZADO"});
 return{uri:URI,bases:["gruk_v81_restore_test_3220000000000000","gruk_v81_restore_test_3220000000000001","gruk_v81_restore_test_3220000000000002"],basesCotejo:["gruk_v81_restore_test_3230000000000000","gruk_v81_restore_test_3230000000000001"],basesRecuperacion:["gruk_v81_restore_test_3250000000000000","gruk_v81_restore_test_3250000000000001","gruk_v81_restore_test_3250000000000002"],basesCancelacion:["gruk_v81_restore_test_3260000000000000"],basesResolucion:["gruk_v81_restore_test_3270000000000000"]};
}
module.exports={configurar,URI};
