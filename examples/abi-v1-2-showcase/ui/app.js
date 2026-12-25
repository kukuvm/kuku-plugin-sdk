(function () {
  var seq = 1;
  var pending = {};

  function call(method, params) {
    var id = seq++;
    return new Promise(function (resolve, reject) {
      pending[id] = { resolve: resolve, reject: reject };
      window.parent.postMessage({ jsonrpc: "2.0", id: id, method: method, params: params || {} }, "*");
    });
  }

  function log(msg) {
    document.getElementById("out").textContent = typeof msg === "string" ? msg : JSON.stringify(msg, null, 2);
  }

  var badgeActive = false;

  function applyTokens(params) {
    if (!params) return;
    if (params.theme) document.documentElement.dataset.kukuTheme = params.theme;
    if (params.dir) document.documentElement.dir = params.dir;
    if (params.tokens) {
      Object.keys(params.tokens).forEach(function (k) {
        if (k.indexOf("--kuku-") === 0) {
          document.documentElement.style.setProperty(k, String(params.tokens[k]));
        }
      });
    }
  }

  function applyLocale(locale) {
    var isZh = String(locale || "").toLowerCase().indexOf("zh") === 0;
    document.getElementById("title").textContent = isZh
      ? "ABI v1.3 全能力示例"
      : "ABI v1.3 Showcase";
  }

  window.addEventListener("message", function (ev) {
    var m = ev.data;
    if (!m || m.jsonrpc !== "2.0") return;
    if (m.method === "event.theme.tokensChanged") {
      applyTokens(m.params);
      return;
    }
    if (m.method === "event.locale.changed") {
      applyLocale(m.params && m.params.locale);
      return;
    }
    if (m.method === "event.slot.clicked") {
      log({ event: "slot.clicked", params: m.params });
      return;
    }
    if (m.method === "event.gesture.triggered") {
      log({ event: "gesture.triggered", params: m.params });
      return;
    }
    var p = pending[m.id];
    if (!p) return;
    delete pending[m.id];
    if (m.error) p.reject(new Error(m.error.message));
    else p.resolve(m.result);
  });

  document.getElementById("themeBtn").addEventListener("click", function () {
    call("theme.register", {
      id: "ocean",
      name: "Ocean",
      mode: "dark",
      tokens: { "--primary": "#0ea5e9", "--ring": "#38bdf8" }
    }).then(function () {
      return call("theme.apply", { themeId: "ocean" });
    }).then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("themeResetBtn").addEventListener("click", function () {
    call("theme.reset").then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("cursorBtn").addEventListener("click", function () {
    call("stage.setCursor", { style: "spotlight", color: "#0ea5e9", sizePx: 38, hideNativeCursor: false })
      .then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("cursorResetBtn").addEventListener("click", function () {
    call("stage.resetCursor").then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("gestureBtn").addEventListener("click", function () {
    Promise.all([
      call("gesture.register", { id: "lp-right", trigger: "mouse_long_press", holdMs: 550, action: "right_click" }),
      call("gesture.register", { id: "3f-up", trigger: "three_finger_swipe_up", action: "emit_event" })
    ]).then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("notifyBtn").addEventListener("click", function () {
    call("notifications.send", { title: "ABI v1.2", body: "Plugin notification works!" })
      .then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("snapBtn").addEventListener("click", function () {
    call("session.snapshotFrame", { maxWidth: 480, format: "image/jpeg" })
      .then(function (r) { log({ width: r.width, height: r.height, bytes: (r.dataUrl || "").length }); })
      .catch(function (e) { log(e.message); });
  });

  document.getElementById("qosBtn").addEventListener("click", function () {
    Promise.all([
      call("network.setPolicy", { prefer_lan: true, route_mode: "p2p_first", relay_fallback_ms: 1200 }),
      call("media.setQos", { profile: "balanced", target_fps: 90, data_compression: "balanced" })
    ]).then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("streamBtn").addEventListener("click", function () {
    call("stream.open", { tag: "demo", compression: "gzip" }).then(function (res) {
      return call("stream.write", { streamId: res.streamId, dataBase64: "SGVsbG8gS3VLdQ==" }).then(function (wr) {
        return call("stream.close", { streamId: res.streamId }).then(function () {
          log({ streamId: res.streamId, written: wr.bytes });
        });
      });
    }).catch(function (e) { log(e.message); });
  });

  document.getElementById("badgeBtn").addEventListener("click", function () {
    badgeActive = !badgeActive;
    call("ui.setSlotState", {
      slotId: "stage.toolbar",
      active: badgeActive,
      badge: badgeActive ? "ON" : null
    }).then(log).catch(function (e) { log(e.message); });
  });

  document.getElementById("floatBtn").addEventListener("click", function () {
    call("ui.openFloating", { title: "ABI v1.3 Showcase", entryPath: "ui/index.html", width: 360, height: 440 })
      .then(log).catch(function (e) { log(e.message); });
  });

  call("ui.getDesignTokens").then(applyTokens).catch(function () {});

  call("host.info").then(function (info) {
    applyLocale(info.locale);
    document.getElementById("info").textContent =
      "ABI v" + info.abi_version + " | " + info.capabilities.length + " capabilities";
  }).catch(function (e) {
    document.getElementById("info").textContent = "Error: " + e.message;
  });
})();
