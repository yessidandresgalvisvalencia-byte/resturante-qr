"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(
  __dirname, "../.."
);

const js = fs.readFileSync(

  path.join(root, "public/js/costos.js"),

  "utf8"
);

const html = fs.readFileSync(

  path.join(
    root,
    "public/modulos/costos.html"
  ),

  "utf8"
);

const marker = "GRUK V2000-P0-01R";

const start = js.indexOf(marker);

assert.ok(start >= 0);

const extension = js.slice(
  js.lastIndexOf("/*", start)
);

const sandbox = {
  module: { exports: {} }
};

vm.runInNewContext(
  extension,
  sandbox
);

const ui =
  sandbox.module.exports.grukCostosEnterpriseUI;

test("interfaz conserva centavos exactos", () => {

  assert.equal(

    ui.moneyFromCents("100001"),

    "$ 1.000,01"
  );

  assert.equal(

    ui.moneyFromCents("9007199254740991"),

    "$ 90.071.992.547.409,91"
  );
});

test("interfaz no inventa importes invalidos", () => {

  for (const value of [

    null, undefined, 0,
    "-1", "1.5", "1e6",
    "9007199254740992"

  ]) {

    assert.equal(

      ui.moneyFromCents(value),

      "No acreditado"
    );
  }
});

test("extension evita HTML dinamico inseguro", () => {

  assert.equal(

    /\.innerHTML\b|insertAdjacentHTML|document\.write/.test(
      extension
    ),

    false
  );
});

test("extension no modifica almacenamiento historico", () => {

  assert.equal(

    /localStorage|sessionStorage|indexedDB/.test(
      extension.replace(
        /typeof localStorage !== "undefined"/g,
        ""
      ).replace(
        /localStorage\.getItem\("grukAuthToken"\)/g,
        ""
      )
    ),

    false
  );
});

test("extension solo consulta API empresarial", () => {

  assert.match(
    extension,
    /method:\s*"GET"/
  );

  assert.equal(

    /method:\s*["'](?:POST|PATCH|DELETE|PUT)["']/.test(
      extension
    ),

    false
  );
});

test("interfaz incorpora los tres grupos centrales", () => {

  for (const id of [

    "grukCostosEnterpriseCenters",

    "grukCostosEnterpriseEligible",

    "grukCostosEnterpriseDistributions"

  ]) {

    assert.ok(
      html.includes('id="' + id + '"')
    );
  }
});

test("interfaz distingue registros locales de centrales", () => {

  assert.match(

    html,

    /no equivalen a una\s+contabilización centralizada/
  );
});



/*
 * GRUK V2000-P0-01R-R1
 */

test("interfaz admite documento DOM parcial", () => {

  const partial = {

    document: {},

    module: {
      exports: {}
    }
  };

  assert.doesNotThrow(() => {

    vm.runInNewContext(
      extension,
      partial
    );

  });

  assert.equal(

    partial.module.exports
      .grukCostosEnterpriseUI
      .moneyFromCents("10001"),

    "$ 100,01"
  );
});

test("interfaz registra evento de consulta en DOM compatible", () => {

  const events = [];

  const browser = {

    document: {

      addEventListener(type, handler) {

        events.push({

          type,

          handler

        });
      }
    },

    module: {
      exports: {}
    }
  };

  vm.runInNewContext(

    extension,

    browser
  );

  assert.equal(events.length, 1);

  assert.equal(

    events[0].type,

    "click"
  );

  assert.equal(

    typeof events[0].handler,

    "function"
  );

  assert.doesNotThrow(() => {

    events[0].handler({

      target: null

    });

  });
});



/*
 * GRUK V2000-P0-01S
 */

function costSessionFixture() {

  const validContext = Object.freeze({

    empresaId: "507f1f77bcf86cd799439011",

    sedeId: "507f1f77bcf86cd799439012",

    rol: "DUEÑO"

  });

  let token = "token-sintetico-pruebas";

  const box = {

    contextoEmpresaGRUK: validContext,

    localStorage: {

      getItem(key) {

        return key === "grukAuthToken"
          ? token
          : null;

      }
    },

    cargarContextoEmpresaGRUK:
      async () => validContext,

    module: { exports: {} }

  };

  vm.runInNewContext(extension, box);

  return {

    box,

    ui: box.module.exports.grukCostosEnterpriseUI,

    validContext,

    setToken(value) {
      token = value;
    }

  };
}

test("sesion visual captura empresa sede y rol", () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  assert.equal(
    session.empresaId,
    f.validContext.empresaId
  );

  assert.equal(
    session.sedeId,
    f.validContext.sedeId
  );

  assert.equal(
    f.ui.sessionCurrent(session),
    true
  );
});

test("sesion visual invalida cambio de token", () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  f.setToken("otro-token-sintetico");

  assert.equal(
    f.ui.sessionCurrent(session),
    false
  );
});

test("sesion visual invalida cambio de empresa", () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  f.box.contextoEmpresaGRUK = {

    ...f.validContext,

    empresaId: "507f1f77bcf86cd799439099"

  };

  assert.equal(
    f.ui.sessionCurrent(session),
    false
  );
});

test("sesion visual invalida cambio de sede", () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  f.box.contextoEmpresaGRUK = {

    ...f.validContext,

    sedeId: "507f1f77bcf86cd799439099"

  };

  assert.equal(
    f.ui.sessionCurrent(session),
    false
  );
});

test("sesion visual rechaza rol sin autorizacion", () => {

  const f = costSessionFixture();

  f.box.contextoEmpresaGRUK = {

    ...f.validContext,

    rol: "EMPLEADO"

  };

  assert.throws(

    () => f.ui.captureSession(),

    /SESION_NO_ACREDITADA/
  );
});

test("sesion visual rechaza ausencia de token", () => {

  const f = costSessionFixture();

  f.setToken(null);

  assert.throws(

    () => f.ui.captureSession(),

    /SESION_NO_ACREDITADA/
  );
});

test("sesion visual verifica contexto remoto", async () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  assert.equal(

    await f.ui.verifyRemoteSession(session),

    true
  );
});

test("sesion visual rechaza contexto remoto diferente", async () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  f.box.cargarContextoEmpresaGRUK =
    async () => ({

      ...f.validContext,

      sedeId: "507f1f77bcf86cd799439099"

    });

  await assert.rejects(

    f.ui.verifyRemoteSession(session),

    /CONTEXTO_INCORRECTO/
  );
});

test("sesion visual rechaza cambio durante consulta remota", async () => {

  const f = costSessionFixture();

  const session = f.ui.captureSession();

  let complete;

  f.box.cargarContextoEmpresaGRUK = () =>

    new Promise(resolve => {
      complete = resolve;
    });

  const pending =
    f.ui.verifyRemoteSession(session);

  f.setToken("sesion-nueva");

  complete(f.validContext);

  await assert.rejects(

    pending,

    /SESION_MODIFICADA/
  );
});



/*
 * GRUK V2000-P0-01S-R1
 */

function monitoredCostStorage() {

  const accesses = [];

  const storage = new Proxy({

    getItem(key) {

      accesses.push({
        method: "getItem",
        key
      });

      assert.equal(
        key,
        "grukAuthToken",
        "Lectura de almacenamiento no autorizada"
      );

      return "token-sintetico";
    },

    setItem() {
      accesses.push({ method: "setItem" });
      throw Error("ESCRITURA_PROHIBIDA");
    },

    removeItem() {
      accesses.push({ method: "removeItem" });
      throw Error("ELIMINACION_PROHIBIDA");
    },

    clear() {
      accesses.push({ method: "clear" });
      throw Error("BORRADO_PROHIBIDO");
    }

  }, {

    set() {
      accesses.push({ method: "set" });
      throw Error("MODIFICACION_PROHIBIDA");
    },

    deleteProperty() {
      accesses.push({ method: "delete" });
      throw Error("ELIMINACION_PROHIBIDA");
    },

    defineProperty() {
      accesses.push({ method: "defineProperty" });
      throw Error("MODIFICACION_PROHIBIDA");
    }

  });

  const context = Object.freeze({

    empresaId: "507f1f77bcf86cd799439011",

    sedeId: "507f1f77bcf86cd799439012",

    rol: "DUEÑO"

  });

  const box = {

    contextoEmpresaGRUK: context,

    localStorage: storage,

    cargarContextoEmpresaGRUK:
      async () => context,

    module: { exports: {} }

  };

  for (const name of [
    "sessionStorage",
    "indexedDB"
  ]) {

    Object.defineProperty(box, name, {

      get() {

        accesses.push({
          method: name
        });

        throw Error(
          "ALMACENAMIENTO_NO_AUTORIZADO"
        );
      }
    });
  }

  vm.runInNewContext(extension, box);

  return {

    accesses,

    box,

    ui: box.module.exports.grukCostosEnterpriseUI

  };
}

test("captura de sesion solo lee token autorizado", () => {

  const f = monitoredCostStorage();

  const session = f.ui.captureSession();

  assert.equal(
    session.token,
    "token-sintetico"
  );

  assert.deepEqual(
    f.accesses,
    [{
      method: "getItem",
      key: "grukAuthToken"
    }]
  );
});

test("verificacion remota no escribe almacenamiento", async () => {

  const f = monitoredCostStorage();

  const session = f.ui.captureSession();

  assert.equal(

    await f.ui.verifyRemoteSession(session),

    true
  );

  assert.ok(f.accesses.length >= 3);

  for (const access of f.accesses) {

    assert.equal(
      access.method,
      "getItem"
    );

    assert.equal(
      access.key,
      "grukAuthToken"
    );
  }
});

test("invalidacion de contexto no elimina registros locales", () => {

  const f = monitoredCostStorage();

  const session = f.ui.captureSession();

  f.box.contextoEmpresaGRUK = null;

  assert.equal(

    f.ui.sessionCurrent(session),

    false
  );

  assert.ok(f.accesses.length >= 1);

  assert.ok(

    f.accesses.every(access =>

      access.method === "getItem" &&

      access.key === "grukAuthToken"

    )
  );
});
