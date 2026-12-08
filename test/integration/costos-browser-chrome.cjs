"use strict";

const assert = require("node:assert/strict");

const fs = require("node:fs/promises");

const os = require("node:os");

const path = require("node:path");

const { spawn } = require("node:child_process");

const { once } = require("node:events");

const { setTimeout: sleep } =
  require("node:timers/promises");

const chromeExecutable =
  "/Applications/Google Chrome.app/" +
  "Contents/MacOS/Google Chrome";

async function until(callback, timeout = 15000) {

  const deadline = Date.now() + timeout;

  while (Date.now() < deadline) {

    const result = await callback();

    if (result) return result;

    await sleep(100);
  }

  throw Error("CHROME_TIMEOUT");
}

async function connectCDP(url) {

  assert.match(
    url,
    /^ws:\/\/127\.0\.0\.1:\d+\//
  );

  const socket = new WebSocket(url);

  let sequence = 0;

  const pending = new Map();

  const events = [];
  let requestHandler = null;
  let requestError = null;

  socket.addEventListener("message", event => {

    const data = JSON.parse(
      String(event.data)
    );

    if (data.id) {

      const item = pending.get(data.id);

      if (!item) return;

      pending.delete(data.id);

      clearTimeout(item.timeout);

      if (data.error) {

        item.reject(
          Error(
            "CDP_COMMAND_FAILED:" +
            String(data.error.code ?? "UNKNOWN")
          )
        );

      } else {

        item.resolve(data.result);
      }

    } else {

      events.push(data);

      if (
        data.method === "Fetch.requestPaused" &&
        requestHandler
      ) {
        Promise.resolve(
          requestHandler(data.params)
        ).catch(error => {
          requestError = error;
        });
      }

    }
  });

  await new Promise((resolve, reject) => {

    const timeout = setTimeout(

      () => reject(
        Error("CDP_CONNECTION_TIMEOUT")
      ),

      10000

    );

    socket.addEventListener(

      "open",

      () => {
        clearTimeout(timeout);
        resolve();
      },

      { once: true }

    );

    socket.addEventListener(

      "error",

      () => {
        clearTimeout(timeout);
        reject(Error("CDP_CONNECTION_FAILED"));
      },

      { once: true }

    );
  });

  function send(method, params = {}) {

    if (socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(
        Error("CDP_SOCKET_NOT_OPEN:" + method)
      );
    }

    return new Promise((resolve, reject) => {

      const id = ++sequence;

      const timeout = setTimeout(() => {

        pending.delete(id);

        reject(
          Error("CDP_COMMAND_TIMEOUT:" + method)
        );

      }, 20000);

      pending.set(id, {
        resolve,
        reject,
        timeout
      });

      socket.send(

        JSON.stringify({
          id,
          method,
          params
        })

      );
    });
  }

  async function evaluate(expression) {

    const result = await send(

      "Runtime.evaluate",

      {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true
      }
    );

    if (result.exceptionDetails) {

      throw Error(
        "CHROME_EVALUATION_FAILED:" +
        (
          result.exceptionDetails.exception
            ?.description ??
          result.exceptionDetails.text ??
          "UNKNOWN"
        )
      );
    }

    return result.result?.value;
  }

  return {

    send,

    evaluate,

    events,

    set onRequest(handler) {
      requestHandler = handler;
    },

    get requestError() {
      return requestError;
    },

    close() {

      for (const item of pending.values()) {

        clearTimeout(item.timeout);

        item.reject(Error("CDP_CLOSED"));
      }

      pending.clear();

      socket.close();
    }
  };
}

// GRUK V2000-P0-01AJ-R5.
async function withChrome(origin, callback, options = {}) {

  const entry = options.entry ?? "/";

  assert.ok(
    ["/", "/login-empresa.html"].includes(entry),
    "CHROME_ENTRY_NOT_ALLOWED"
  );

  const expectedId =
    entry === "/login-empresa.html"
      ? "login"
      : "grukCostosAdminActions";

  assert.match(
    origin,
    /^http:\/\/127\.0\.0\.1:\d+$/
  );

  assert.equal(
    process.env.NODE_ENV,
    "test"
  );

  assert.equal(
    process.env.GRUK_ISOLATED_TEST_CONFIRMATION,
    "LOCAL_EPHEMERAL_ONLY"
  );

  const profile = await fs.mkdtemp(

    path.join(
      os.tmpdir(),
      "gruk-chrome-isolated-"
    )

  );

  let child;
  let cdp;

  try {

    child = spawn(

      chromeExecutable,

      [

        "--headless=new",

        "--user-data-dir=" + profile,

        "--remote-debugging-address=127.0.0.1",

        "--remote-debugging-port=0",

        "--no-first-run",

        "--no-default-browser-check",

        "--disable-background-networking",

        "--disable-sync",

        "--disable-extensions",

        "--disable-component-update",

        "--disable-default-apps",

        "--disable-client-side-phishing-detection",

        "--no-proxy-server",

        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",

        "about:blank"

      ],

      {

        stdio: "ignore",

        env: {

          HOME: process.env.HOME,

          PATH: "/usr/bin:/bin"

        }
      }
    );

    let launchError = null;

    child.once("error", error => {

      launchError = error;

    });

    const port = await until(async () => {

      if (
        launchError ||
        child.exitCode !== null
      ) {

        throw Error("CHROME_START_FAILED");

      }

      try {

        const raw = await fs.readFile(

          path.join(
            profile,
            "DevToolsActivePort"
          ),

          "utf8"

        );

        const value = Number(
          raw.split("\n")[0]
        );

        if (
          Number.isInteger(value) &&
          value > 0 &&
          value <= 65535
        ) {

          return value;

        }

      } catch {}

      return null;
    });

    const targets = await until(async () => {

      try {

        const response = await fetch(

          "http://127.0.0.1:" +
            port + "/json/list",

          {
            signal: AbortSignal.timeout(2000)
          }

        );

        const rows = await response.json();

        return rows.find(

          row =>

            row.type === "page" &&

            row.webSocketDebuggerUrl

        );

      } catch {

        return null;

      }
    });

    cdp = await connectCDP(

      targets.webSocketDebuggerUrl
        .replace(
          "ws://localhost:",
          "ws://127.0.0.1:"
        )

    );

    const entryUrl = new URL(entry, origin).href;

    assert.equal(new URL(entryUrl).origin, origin);

    const preflight = await fetch(entryUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(5000)
    });

    assert.equal(
      preflight.status,
      200,
      "HTTP_LOCAL_NO_DISPONIBLE"
    );

    const pageSource = await preflight.text();

    assert.ok(
      (
        pageSource.includes('id="' + expectedId + '"') ||
        pageSource.includes("id='" + expectedId + "'")
      ),
      "PANEL_AUSENTE_EN_HTTP"
    );

    console.log(
      "HTTP LOCAL: DOCUMENTO DISPONIBLE " + entry
    );

    if (entry === "/") {
      console.log("HTTP LOCAL: PANEL DISPONIBLE");
    }

    await cdp.send("Page.enable");

    await cdp.send("Runtime.enable");

    await cdp.send("Network.enable");

    await cdp.send(

      "Network.setBlockedURLs",

      {

        urls: [
          "https://*",
          "http://localhost/*"
        ]

      }
    );

    cdp.onRequest = async event => {

      let allowed = false;

      try {
        allowed = new URL(
          event.request.url
        ).origin === origin;
      } catch {}

      if (allowed) {

        await cdp.send(
          "Fetch.continueRequest",
          { requestId: event.requestId }
        );

      } else {

        await cdp.send(
          "Fetch.failRequest",
          {
            requestId: event.requestId,
            errorReason: "BlockedByClient"
          }
        );
      }
    };

    await cdp.send("Fetch.enable", {
      patterns: [{
        urlPattern: "*",
        requestStage: "Request"
      }]
    });

    const navigation = await cdp.send(
      "Page.navigate",
      { url: entryUrl }
    );

    if (navigation.errorText) {
      throw Error(
        "CHROME_NAVIGATION_FAILED:" +
        navigation.errorText
      );
    }

    console.log("CHROME NAVEGACION INICIADA");

    try {

      await until(async () => {

        if (cdp.requestError) {
          throw cdp.requestError;
        }

        return cdp.evaluate(
          'location.origin === ' +
          JSON.stringify(origin) +
          ' && document.readyState === "complete" && ' +
          'Boolean(document.getElementById(' +
            JSON.stringify(expectedId) + '))'
        );

      }, 30000);

      console.log("CHROME DOCUMENTO Y PANEL CARGADOS");

    } catch (error) {

      const state = await cdp.evaluate(`({

        readyState: document.readyState,

        panelFound: Boolean(
          document.querySelector(
            "#grukCostosAdminActions"
          )
        ),

        chromeError:
          location.protocol === "chrome-error:",

        origin: location.origin

      })`).catch(() => ({
        diagnosticUnavailable: true
      }));

      console.log(
        "CHROME ESTADO: " + JSON.stringify(state)
      );

      for (const event of cdp.events) {

        if (
          event.method === "Network.loadingFailed"
        ) {

          console.log(
            "CHROME RED: " +
            JSON.stringify({
              errorText: event.params.errorText,
              blockedReason: event.params.blockedReason,
              canceled: event.params.canceled
            })
          );
        }
      }

      throw error;
    }

    return await callback(cdp);

  } finally {

    if (cdp) {

      cdp.close();

    }

    if (

      child &&

      child.pid &&

      child.exitCode === null &&

      child.signalCode === null

    ) {

      const exited = once(child, "exit");

      child.kill("SIGTERM");

      await Promise.race([

        exited,

        sleep(3000)

      ]);

      if (

        child.exitCode === null &&

        child.signalCode === null

      ) {

        child.kill("SIGKILL");

        await Promise.race([

          exited,

          sleep(3000)

        ]);
      }

      assert.ok(

        child.exitCode !== null ||

        child.signalCode !== null,

        "Chrome temporal no se detuvo"

      );
    }

    await fs.rm(profile, {

      recursive: true,

      force: true,

      maxRetries: 3,

      retryDelay: 100

    });
  }
}

module.exports = {

  until,

  withChrome

};
