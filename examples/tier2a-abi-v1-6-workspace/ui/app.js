/* SPDX-License-Identifier: Apache-2.0 */
(function () {
  "use strict";
  var SVG_NS = ["http:", "", "www.w3.org", "2000", "svg"].join("/");
  var seq = 1;
  var pending = {};
  var appEl = document.getElementById("app");
  var state = { locale: "en", messages: {}, hosts: [], notes: {}, status: "loading" };

  function call(method, params) {
    var id = seq++;
    return new Promise(function (resolve, reject) {
      pending[id] = { resolve: resolve, reject: reject };
      window.parent.postMessage({ jsonrpc: "2.0", id: id, method: method, params: params || {} }, "*");
    });
  }

  function applyTokens(payload) {
    if (!payload) return;
    if (payload.theme) document.documentElement.dataset.kukuTheme = payload.theme;
    if (payload.dir) document.documentElement.dir = payload.dir;
    if (payload.tokens) {
      Object.keys(payload.tokens).forEach(function (k) {
        if (k.indexOf("--kuku-") === 0) {
          document.documentElement.style.setProperty(k, String(payload.tokens[k]));
        }
      });
    }
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function iconNote() {
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    var p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z");
    svg.appendChild(p);
    return svg;
  }

  function msg(key, fallback) {
    return (state.messages && state.messages[key]) || fallback;
  }

  function render() {
    clear(appEl);
    var header = el("div", "kuku-card kuku-row");
    header.appendChild(iconNote());
    header.appendChild(el("strong", "", msg("heading", "Device Notes Workspace")));
    header.appendChild(el("span", "kuku-badge", "ABI 1.6.0"));
    var refreshBtn = el("button", "kuku-btn", msg("refresh", "Refresh"));
    refreshBtn.style.marginLeft = "auto";
    refreshBtn.type = "button";
    refreshBtn.addEventListener("click", refreshAll);
    header.appendChild(refreshBtn);
    appEl.appendChild(header);

    if (state.hosts.length === 0) {
      appEl.appendChild(el("div", "kuku-card kuku-muted", msg("empty", "No connected hosts yet.")));
    } else {
      state.hosts.forEach(function (h) {
        var card = el("div", "kuku-card");
        var top = el("div", "kuku-row");
        top.appendChild(el("strong", "", h.host_name || h.host_id));
        top.appendChild(el("span", "kuku-badge", h.online ? "online" : "offline"));
        top.appendChild(el("span", "kuku-muted", String(h.rtt_ms || 0) + " ms"));
        card.appendChild(top);

        var row = el("div", "kuku-row");
        row.style.marginTop = "8px";
        var input = el("input", "kuku-input");
        input.type = "text";
        input.placeholder = msg("placeholder", "Add a note for this host...");
        input.value = state.notes[h.host_id] || "";
        var saveBtn = el("button", "kuku-btn kuku-btn-primary", msg("save", "Save"));
        saveBtn.type = "button";
        saveBtn.addEventListener("click", function () {
          state.notes[h.host_id] = input.value;
          call("storage.setJson", { key: "notes_v1", value: state.notes })
            .then(function () { return call("ui.setSlotState", { slotId: "nav.workspace", badge: String(Object.keys(state.notes).length) }); })
            .catch(function () {});
        });
        row.appendChild(input);
        row.appendChild(saveBtn);
        card.appendChild(row);
        appEl.appendChild(card);
      });
    }

    call("ui.reportHeight", { height: document.body.scrollHeight || 220 }).catch(function () {});
  }

  function refreshAll() {
    Promise.all([
      call("devices.listInventory"),
      call("storage.getJson", { key: "notes_v1" }),
      call("i18n.getBundle"),
    ]).then(function (res) {
      state.hosts = (res[0] && res[0].hosts) || [];
      state.notes = (res[1] && res[1].value && typeof res[1].value === "object") ? res[1].value : {};
      state.messages = (res[2] && res[2].messages) || {};
      state.status = "ready";
      render();
      return call("ui.ready");
    }).catch(function () {
      render();
    });
  }

  window.addEventListener("message", function (ev) {
    var m = ev.data;
    if (!m || typeof m !== "object" || m.jsonrpc !== "2.0") return;
    if (m.method === "event.theme.tokensChanged") { applyTokens(m.params); return; }
    if (m.method === "event.devices.changed" || m.method === "event.storage.changed") { refreshAll(); return; }
    if (m.method === "event.locale.changed") { refreshAll(); return; }
    var p = pending[m.id];
    if (!p) return;
    delete pending[m.id];
    if (m.error) p.reject(new Error(m.error.message));
    else p.resolve(m.result);
  });

  call("ui.getDesignTokens").then(applyTokens).catch(function () {});
  refreshAll();
})();
