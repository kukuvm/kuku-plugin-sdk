/* SPDX-License-Identifier: Apache-2.0 */
(function () {
  "use strict";
  var inputEl = document.getElementById("input");
  var outEl = document.getElementById("out");
  var wasmExports = null;

  function fnv1aJs(bytes) {
    var hash = BigInt("0xcbf29ce484222325");
    var prime = BigInt("0x0100000001b3");
    var mask = BigInt("0xffffffffffffffff");
    for (var i = 0; i < bytes.length; i += 1) {
      hash = ((hash ^ BigInt(bytes[i])) * prime) & mask;
    }
    return hash.toString(16).padStart(16, "0");
  }

  function runDigest() {
    var bytes = new TextEncoder().encode(inputEl.value || "");
    if (wasmExports && wasmExports.memory) {
      var ptr = wasmExports.kuku_alloc(bytes.length);
      new Uint8Array(wasmExports.memory.buffer, ptr, bytes.length).set(bytes);
      wasmExports.digest_hex(ptr, bytes.length);
      var rPtr = wasmExports.kuku_result_ptr();
      var rLen = wasmExports.kuku_result_len();
      var hex = new TextDecoder().decode(new Uint8Array(wasmExports.memory.buffer, rPtr, rLen));
      wasmExports.kuku_free(ptr, bytes.length);
      outEl.textContent = "wasm: " + hex;
      return;
    }
    outEl.textContent = "js-fallback: " + fnv1aJs(bytes);
  }

  fetch("./plugin.wasm")
    .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
    .then(function (buf) { return buf ? WebAssembly.instantiate(buf, {}) : null; })
    .then(function (res) { if (res) wasmExports = res.instance.exports; })
    .catch(function () {});

  document.getElementById("runBtn").addEventListener("click", runDigest);
  window.parent.postMessage({ jsonrpc: "2.0", id: 1, method: "ui.ready", params: {} }, "*");
  runDigest();
})();
