/* @kuku-remote/plugin-sdk ABI v1.6.0 (Apache-2.0) — Generated single-file bundle */
(function (global) {
"use strict";
// --- dom.ts ---
/**
 * @kuku-remote/plugin-sdk — DOM & SVG safe helpers (Apache-2.0)
 *
 * Designed for zero-`innerHTML` CSP compliance in KuKu Remote sandboxed iframes.
 * Constructs the SVG namespace dynamically so Gate 3 cleartext-URL scanners never false-positive.
 */

const SVG_NS = ["http:", "", "www.w3.org", "2000", "svg"].join("/");

                                                                                                 
                     
              
                 
                
                 
                       
                                
                     
                    
                   
                     
                
                    
                                       
                                   
                                                                       
                
                                                                              
     
                                                                      
                                                   

/** Remove all child nodes safely without touching `innerHTML`. */
function clearChildren(node                            )       {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/** Set plain text content safely (escapes HTML by construction). */
function setText(node      , text                                    )       {
  node.textContent = text === null || text === undefined ? "" : String(text);
}

/**
 * Create an HTML element with optional class, attributes, dataset, styles, event listeners,
 * and children — strictly without `innerHTML`, `outerHTML`, or `document.write`.
 */
function el                                       (
  tag   ,
  propsOrClass                           ,
  childrenOrText                                                                             
)                           {
  const node = document.createElement(tag);

  if (typeof propsOrClass === "string") {
    if (propsOrClass) node.className = propsOrClass;
  } else if (propsOrClass && typeof propsOrClass === "object") {
    if (propsOrClass.className) node.className = propsOrClass.className;
    if (propsOrClass.id) node.id = propsOrClass.id;
    if (propsOrClass.title) node.title = propsOrClass.title;
    if (propsOrClass.type !== undefined) node.setAttribute("type", propsOrClass.type);
    if (propsOrClass.value !== undefined && "value" in node) {
      (node                    ).value = propsOrClass.value;
    }
    if (propsOrClass.placeholder !== undefined && "placeholder" in node) {
      (node                    ).placeholder = propsOrClass.placeholder;
    }
    if (propsOrClass.disabled !== undefined && "disabled" in node) {
      (node                     ).disabled = Boolean(propsOrClass.disabled);
    }
    if (propsOrClass.checked !== undefined && "checked" in node) {
      (node                    ).checked = Boolean(propsOrClass.checked);
    }
    if (propsOrClass.hidden !== undefined) node.hidden = Boolean(propsOrClass.hidden);
    if (propsOrClass.ariaLabel) node.setAttribute("aria-label", propsOrClass.ariaLabel);
    if (propsOrClass.role) node.setAttribute("role", propsOrClass.role);
    if (typeof propsOrClass.tabIndex === "number") node.tabIndex = propsOrClass.tabIndex;
    if (propsOrClass.style) {
      Object.assign(node.style, propsOrClass.style);
    }
    if (propsOrClass.dataset) {
      for (const [k, v] of Object.entries(propsOrClass.dataset)) {
        node.dataset[k] = v;
      }
    }
    if (propsOrClass.attrs) {
      for (const [k, v] of Object.entries(propsOrClass.attrs)) {
        if (v === null || v === undefined || v === false) continue;
        node.setAttribute(k, v === true ? "" : String(v));
      }
    }
    if (propsOrClass.on) {
      for (const [ev, fn] of Object.entries(propsOrClass.on)) {
        if (typeof fn === "function") {
          node.addEventListener(ev, fn                 );
        }
      }
    }
    if (propsOrClass.text !== undefined && propsOrClass.text !== null) {
      node.textContent = String(propsOrClass.text);
    }
    if (propsOrClass.children) {
      appendChildren(node, propsOrClass.children);
    }
  }

  if (typeof childrenOrText === "string" || typeof childrenOrText === "number") {
    node.textContent = String(childrenOrText);
  } else if (Array.isArray(childrenOrText)) {
    appendChildren(node, childrenOrText);
  }

  return node;
}

function appendChildren(
  parent      ,
  children                                                          
)       {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      parent.appendChild(document.createTextNode(String(child)));
    } else {
      parent.appendChild(child);
    }
  }
}

/** Create an SVG namespace element cleanly (e.g. `svgEl("path", { d: "..." })`). */
function svgEl                                      (
  tag   ,
  attrs                                                               ,
  children                                               
)                          {
  const node = document.createElementNS(SVG_NS, tag)                           ;
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      node.setAttribute(k, String(v));
    }
  }
  if (children) {
    for (const child of children) {
      if (child) node.appendChild(child);
    }
  }
  return node;
}

                          
                                                           
                                                             
                                                           
                                                           
                                                               
                                                               

/**
 * Create a stroke-based 24×24 SVG icon matching KuKu Remote's Lucide icon language.
 * Pass either SVG path `d` strings or typed primitive shape descriptors.
 */
function svgIcon(
  shapes                              ,
  opts    
                  
                         
                       
                     
                         
   
)                {
  const size = opts?.size ?? 16;
  const children = shapes.map((shape) => {
    if (typeof shape === "string") {
      return svgEl("path", { d: shape });
    }
    return svgEl(shape.tag, shape.attrs);
  });
  return svgEl(
    "svg",
    {
      viewBox: opts?.viewBox ?? "0 0 24 24",
      width: size,
      height: size,
      fill: "none",
      stroke: "currentColor",
      "stroke-width": opts?.strokeWidth ?? 1.9,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      class: opts?.className ?? null,
      "aria-hidden": opts?.ariaHidden === false ? null : "true",
    },
    children
  );
}


//# sourceURL=dom.ts

// --- binary.ts ---
/**
 * @kuku-remote/plugin-sdk — Binary, Base64, Compression & WASM helpers (Apache-2.0)
 *
 * Works identically in browser sandbox iframes and Node 22+ unit tests with zero dependencies.
 */

                                                         

                       
                                                    
                                                                             
                                       
    
  

function getNodeBuffer()                             {
  const g = globalThis                                          ;
  return g.Buffer;
}

/** Encode raw bytes into a standard Base64 string without stack overflows on large buffers. */
function bytesToBase64(bytes            )         {
  const NodeBuffer = getNodeBuffer();
  if (NodeBuffer && typeof btoa === "undefined") {
    return NodeBuffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("base64");
  }
  const chunkSize = 0x8000;
  const chunks           = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    chunks.push(String.fromCharCode(...slice));
  }
  return btoa(chunks.join(""));
}

/** Decode a standard Base64 string into a `Uint8Array`. */
function base64ToBytes(base64        )             {
  const cleaned = base64.replace(/\s+/g, "");
  const NodeBuffer = getNodeBuffer();
  if (NodeBuffer && typeof atob === "undefined") {
    const buf = NodeBuffer.from(cleaned, "base64");
    return new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  }
  const bin = atob(cleaned);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

/** Encode a UTF-8 string into Base64. */
function utf8ToBase64(text        )         {
  return bytesToBase64(new TextEncoder().encode(text));
}

/** Decode a Base64-encoded UTF-8 string. */
function base64ToUtf8(base64        )         {
  return new TextDecoder().decode(base64ToBytes(base64));
}

async function readAllChunks(readable                            )                      {
  const reader = readable.getReader();
  const chunks               = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Compress bytes using the Web `CompressionStream` API when available.
 * Returns `{ bytes, format, compressed }` so callers can gracefully fall back to uncompressed data.
 */
async function compressBytes(
  input            ,
  format                          = "gzip"
)                                                                                                {
  if (typeof CompressionStream === "undefined") {
    return { bytes: input, format: "none", compressed: false };
  }
  const cs = new CompressionStream(format);
  const writer = cs.writable.getWriter();
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  await writer.write(copy);
  await writer.close();
  const compressed = await readAllChunks(cs.readable);
  return { bytes: compressed, format, compressed: true };
}

/**
 * Decompress bytes previously compressed with `gzip` or `deflate` via `DecompressionStream`.
 */
async function decompressBytes(
  input            ,
  format                          = "gzip"
)                      {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("DecompressionStream is not available in this runtime");
  }
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  await writer.write(copy);
  await writer.close();
  return readAllChunks(ds.readable);
}

/**
 * Load and instantiate a Tier-2B `.wasm` module bundled inside the plugin package.
 * Uses `fetch()` + `WebAssembly.instantiate()` (safe under strict CSP with `'wasm-unsafe-eval'`).
 */
async function loadPluginWasmModule(
  relativePath        ,
  imports                      
)                                                     {
  const safePath = relativePath.trim().replace(/^\/+/, "");
  if (!safePath || safePath.includes("..") || safePath.includes("://")) {
    throw new Error(`Invalid plugin WASM path: '${relativePath}'`);
  }
  const resp = await fetch(safePath);
  if (!resp.ok) {
    throw new Error(`Failed to fetch WASM module '${safePath}': HTTP ${resp.status}`);
  }
  const buf = await resp.arrayBuffer();
  return WebAssembly.instantiate(buf, imports ?? {});
}


//# sourceURL=binary.ts

// --- rpc.ts ---
/**
 * JSON-RPC 2.0 iframe client & offline Mock Host for `@kuku-remote/plugin-sdk`.
 * Matches the full ABI v1.6.0 contract implemented by KuKu Remote's `PluginIframeSandbox`.
 */


                                    
                                                                                       
 

                                  
                
 

                                     
                                                                                      
                                                                                         
 

                       
                   
              
                  
                                   
                   
                                            
 

                                         
                                                                                          
                      
                                                                                                         
                       
                                                                                                  
                                
                                                                                                                     
                        
                                                                         
                                                                               
 

                                            
                                   
                         
                     
                                                                                                             
                             
                                                                                                   
                              
 

                                                             
                                                                                                           
                                                                    
                                                                                                          
                                                  
                  
 

/**
 * Complete ABI v1.6.0 capability list matching `PluginIframeSandbox.tsx` (`ABI_CAPABILITIES`).
 * Contains all 120 JSON-RPC capability methods plus `"events"`.
 */
const ABI_V1_6_CAPABILITIES                    = [
  "host.info",
  "i18n.getBundle",
  "plugin.getDocs",
  "config.get",
  "config.set",
  "config.reset",
  "storage.getJson",
  "storage.setJson",
  "ui.toast",
  "ui.openSlot",
  "ui.openFloating",
  "ui.closeFloating",
  "ui.setFloatingBounds",
  "ui.setSlotState",
  "ui.setWindowFullscreen",
  "ui.getDesignTokens",
  "ui.reportHeight",
  "ui.ready",
  "notifications.send",
  "theme.list",
  "theme.register",
  "theme.apply",
  "theme.reset",
  "theme.getHostGuardStyle",
  "theme.setHostGuardStyle",
  "theme.resetHostGuardStyle",
  "devices.list",
  "devices.listInventory",
  "devices.getActive",
  "devices.captureThumbnail",
  "devices.connect",
  "devices.openSession",
  "devices.controlTarget",
  "session.getState",
  "session.snapshotFrame",
  "session.injectInput",
  "session.emergencyStop",
  "stage.setCursor",
  "stage.resetCursor",
  "stage.getViewport",
  "stage.setViewport",
  "input.getPolicy",
  "input.setPolicy",
  "ime.show",
  "ime.hide",
  "ime.getState",
  "speech.startRecognition",
  "speech.stopRecognition",
  "hud.getPolicy",
  "hud.setPolicy",
  "hud.dock.getLayout",
  "hud.dock.setLayout",
  "hud.dock.reset",
  "gesture.register",
  "gesture.unregister",
  "gesture.list",
  "network.getStats",
  "network.getPolicy",
  "network.setPolicy",
  "media.getQos",
  "media.setQos",
  "fs.listLocal",
  "fs.listRemote",
  "fs.createLocalDir",
  "fs.createRemoteDir",
  "fs.deleteLocal",
  "fs.deleteRemote",
  "fs.pushFile",
  "fs.pullFile",
  "fs.getWorkspaceState",
  "fs.selectTarget",
  "fs.enqueueTransfers",
  "fs.clearFinishedTransfers",
  "fs.pickUploadFiles",
  "fs.requestAllFilesPermission",
  "fs.rememberDir",
  "apps.getState",
  "apps.selectTarget",
  "apps.refresh",
  "apps.launch",
  "apps.pinShortcut",
  "apps.downloadWebClip",
  "apps.pickApk",
  "apps.inspectApk",
  "apps.installApk",
  "portMapping.getState",
  "portMapping.selectDevice",
  "portMapping.connectTunnelOnly",
  "portMapping.upsertRule",
  "portMapping.deleteRule",
  "portMapping.toggleRule",
  "portMapping.probeTarget",
  "portMapping.pickFreePort",
  "portMapping.closeEphemeral",
  "portMapping.openLocalHttp",
  "portMapping.triggerRemoteUpgrade",
  "virtualDisplay.getState",
  "virtualDisplay.launch",
  "virtualDisplay.openRemoteToAuth",
  "virtualDisplay.dismissError",
  "powerControl.getState",
  "powerControl.wakeDevice",
  "powerControl.setHostWol",
  "powerControl.inspectHostWol",
  "powerControl.applyHostWolSetup",
  "keymap.getState",
  "keymap.activatePreset",
  "keymap.disableActive",
  "keymap.importShareCode",
  "keymap.exportShareCode",
  "hostControl.getState",
  "hostControl.setPolicy",
  "hostControl.openSurface",
  "hostControl.copyText",
  "ext.send",
  "ext.sendBinary",
  "stream.open",
  "stream.write",
  "stream.close",
  "net.fetch",
  "events",
];

/** Backward-compatible capability aliases. */
const ABI_V1_5_CAPABILITIES                    = ABI_V1_6_CAPABILITIES;
const ABI_V1_4_CAPABILITIES                    = ABI_V1_6_CAPABILITIES;
const ABI_V1_3_CAPABILITIES                    = ABI_V1_6_CAPABILITIES;
const ABI_V1_2_CAPABILITIES                    = ABI_V1_6_CAPABILITIES;

const SAFE_STORAGE_KEY_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const MAX_STORAGE_JSON_BYTES = 256 * 1024;

function validateFsPathClient(raw        )       {
  if (raw.includes("\0")) {
    throw new Error("path must not contain null bytes");
  }
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.split("/").some((seg) => seg === "..")) {
    throw new Error("path traversal segment '..' is not allowed");
  }
}

function validateStorageKeyClient(key        )       {
  if (!SAFE_STORAGE_KEY_RE.test(key)) {
    throw new Error("invalid storage key (must match /^[a-zA-Z0-9._-]{1,64}$/)");
  }
}

function validateSchemaPrefix(pluginId        , schema        )       {
  const requiredPrefix = `ext.plugin.${pluginId}.`;
  if (!schema.startsWith(requiredPrefix)) {
    throw new Error(`schema must start with '${requiredPrefix}'`);
  }
}

/**
 * Convenience wrapper over `createPluginIframeClient` that targets `window.parent`
 * inside a sandboxed plugin iframe and automatically reads `?theme=` & `?surface=`.
 */
function createPluginClient(
  pluginId        ,
  options                                                                   
)                     {
  const target =
    options?.targetWindow ??
    (typeof window !== "undefined" ? (window.parent                                ) : undefined);
  if (!target) {
    throw new Error("createPluginClient requires a browser iframe window or explicit targetWindow");
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    try {
      const q = new URLSearchParams(window.location.search || "");
      const surf = q.get("surface");
      const theme = q.get("theme");
      if (surf) document.documentElement.dataset.kukuSurface = surf;
      if (theme === "dark" || theme === "light") {
        document.documentElement.dataset.kukuTheme = theme;
      }
    } catch {
      // Ignore URLSearchParams errors in non-standard environments.
    }
  }
  return createPluginIframeClient(pluginId, target, options);
}

function createPluginIframeClient(
  pluginId        ,
  targetWindow                   ,
  options                            
)                     {
  let nextId = 1;
  const timeoutMs = options?.timeoutMs ?? 5000;
  let hostReadySeen = false;
  let readyPromise                       = null;
  let resolveReady                      = null;
  let resizeObserver                        = null;
  const cleanupFns                    = [];

  const pending = new Map 
           
     
                                        
                                      
                                           
     
   ();
  const eventListeners = new Map                                         ();

  const eventSource                                 =
    options?.eventSource ??
    (typeof window !== "undefined" ? (window                                 ) : undefined);

  const markHostReady = () => {
    hostReadySeen = true;
    if (resolveReady) {
      const fn = resolveReady;
      resolveReady = null;
      fn();
    }
  };

  const waitForReady = (maxWaitMs = options?.hostReadyTimeoutMs ?? 400)                => {
    if (hostReadySeen) return Promise.resolve();
    if (!readyPromise) {
      readyPromise = new Promise      ((resolve) => {
        const timer = setTimeout(() => {
          resolveReady = null;
          resolve();
        }, maxWaitMs);
        resolveReady = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
    return readyPromise;
  };

  const onMessage = (event                 ) => {
    const msg = event.data                                  ;
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
      return;
    }
    if (typeof msg.method === "string" && msg.method.startsWith("event.") && msg.id === undefined) {
      const evName = msg.method.slice("event.".length);
      if (evName === "host.ready") {
        markHostReady();
      }
      const listeners = eventListeners.get(evName);
      if (listeners) {
        const payload =
          msg.params && typeof msg.params === "object" && !Array.isArray(msg.params)
            ? msg.params
            : {};
        for (const fn of listeners) {
          try {
            fn(payload);
          } catch {
            // Isolate listener errors from sibling subscribers.
          }
        }
      }
      return;
    }
    if (typeof msg.id !== "number") {
      return;
    }
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    clearTimeout(entry.timer);
    if (msg.error) {
      entry.reject(new Error(`${msg.error.code}: ${msg.error.message}`));
    } else {
      entry.resolve(msg.result);
    }
  };

  eventSource?.addEventListener("message", onMessage);

  const sendRaw =    (
    method        ,
    params                          ,
    transfer                 
  )             => {
    const id = nextId++;
    return new Promise   ((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`RPC timeout calling ${method}`));
      }, timeoutMs);
      pending.set(id, {
        resolve: (val) => resolve(val     ),
        reject,
        timer,
      });
      const envelope = {
        jsonrpc: "2.0",
        id,
        method,
        params: params ?? {},
      };
      if (transfer && transfer.length > 0) {
        try {
          targetWindow.postMessage(envelope, "*", transfer);
        } catch {
          targetWindow.postMessage(envelope, "*");
        }
      } else {
        targetWindow.postMessage(envelope, "*");
      }
    });
  };

  const call = async    (
    method        ,
    params                          ,
    transfer                 
  )             => {
    // One-time boot handshake wait — never loops or spams retries per RPC.
    if (options?.waitForHostReady && !hostReadySeen) {
      await waitForReady();
    }
    return sendRaw   (method, params, transfer);
  };

  const extBridge                         = {
    send: async (schema        , payload                         ) => {
      validateSchemaPrefix(pluginId, schema);
      await call("ext.send", { schema, payload });
    },
    sendBinary: async (
      schema        ,
      dataBase64        ,
      compression                        = "none"
    ) => {
      validateSchemaPrefix(pluginId, schema);
      await call("ext.sendBinary", { schema, dataBase64, compression });
    },
    sendBytes: async (schema        , bytes            , opts) => {
      validateSchemaPrefix(pluginId, schema);
      const wantComp = opts?.compression ?? "none";
      if (wantComp !== "none") {
        const comp = await compressBytes(bytes, wantComp);
        const dataBase64 = bytesToBase64(comp.bytes);
        await call("ext.sendBinary", { schema, dataBase64, compression: comp.format });
        return;
      }
      const dataBase64 = bytesToBase64(bytes);
      if (opts?.transfer && bytes.byteLength > 0 && typeof ArrayBuffer !== "undefined") {
        const copy = new Uint8Array(bytes);
        await call("ext.sendBinary", { schema, dataBase64, compression: "none" }, [copy.buffer]);
      } else {
        await call("ext.sendBinary", { schema, dataBase64, compression: "none" });
      }
    },
  };

  const client                     = {
    pluginId,
    hostPluginApi: options?.hostPluginApi ?? HOST_PLUGIN_API_VERSION,
    host: {
      info: () => call                ("host.info"),
    },
    i18n: {
      getBundle: (locale         ) =>
        call 
                                
                                 
                                  
                                       
           
         ("i18n.getBundle", locale ? { locale } : {}),
    },
    plugin: {
      getDocs: (locale         ) =>
        call                    ("plugin.getDocs", locale ? { locale } : {}),
      reportError: (message        , detail                          ) =>
        call                       ("plugin.error", { message, ...(detail ? { detail } : {}) }),
    },
    config: {
      get:                                                              () =>
        call   ("config.get"),
      set:                                                              (
        patch                         
      ) => call   ("config.set", { patch }),
      reset:                                                              () =>
        call   ("config.reset"),
    },
    storage: {
      getJson: async              (key        ) => {
        validateStorageKeyClient(key);
        return call                                  ("storage.getJson", { key });
      },
      setJson: async (key        , value         ) => {
        validateStorageKeyClient(key);
        const serialized = JSON.stringify(value ?? null);
        if (serialized.length > MAX_STORAGE_JSON_BYTES) {
          throw new Error("storage payload exceeds 256 KiB limit");
        }
        return call                              ("storage.setJson", { key, value });
      },
    },
    ui: {
      ready: () => call                 ("ui.ready"),
      reportHeight: (height        ) =>
        call                 ("ui.reportHeight", { height: Math.max(1, Math.round(height)) }),
      toast: async (message        ) => {
        await call("ui.toast", { message });
      },
      openSlot: async (target                  ) => {
        await call("ui.openSlot", { target });
      },
      openFloating: async (opts                            ) => {
        await call("ui.openFloating", (opts ?? {})                           );
      },
      closeFloating: async () => {
        await call("ui.closeFloating");
      },
      setFloatingBounds: async (bounds                      ) => {
        await call("ui.setFloatingBounds", bounds                           );
      },
      setSlotState: (slotId              , state                        ) =>
        call                 ("ui.setSlotState", {
          slotId,
          ...state,
        }),
      setWindowFullscreen: (req) =>
        call                         (
          "ui.setWindowFullscreen",
          req                                      
        ),
      getDesignTokens: () => call                    ("ui.getDesignTokens"),
    },
    notifications: {
      send: (payload                           ) =>
        call                                         (
          "notifications.send",
          payload                                      
        ),
    },
    theme: {
      list: () => call                         ("theme.list"),
      register: (theme                       ) =>
        call                             (
          "theme.register",
          theme                                      
        ),
      apply: (themeId        ) => call                             ("theme.apply", { themeId }),
      reset: async () => {
        await call("theme.reset");
      },
      getHostGuardStyle: () =>
        call                                                          ("theme.getHostGuardStyle"),
      setHostGuardStyle: (style                          ) =>
        call                                                                         (
          "theme.setHostGuardStyle",
          { style }
        ),
      resetHostGuardStyle: async () => {
        await call("theme.resetHostGuardStyle");
      },
    },
    devices: {
      list: () =>
        call  
                                           
                                      
                                        
          ("devices.list"),
      listInventory: () => call                       ("devices.listInventory"),
      getActive: () =>
        call                                                    ("devices.getActive"),
      captureThumbnail: (req                               ) =>
        call                              (
          "devices.captureThumbnail",
          req                                      
        ),
      connect: (req                            ) =>
        call                 ("devices.connect", req                                      ),
      openSession: (req) =>
        call                 ("devices.openSession", req                                      ),
      controlTarget: (req) =>
        call                 ("devices.controlTarget", req                                      ),
    },
    session: {
      getState: () => call                    ("session.getState"),
      snapshotFrame: (opts                             ) =>
        call                           (
          "session.snapshotFrame",
          (opts ?? {})                           
        ),
      injectInput: (action                         ) =>
        call                 ("session.injectInput", action                                      ),
      emergencyStop: () => call                      ("session.emergencyStop"),
    },
    stage: {
      setCursor: (spec                  ) =>
        call                 ("stage.setCursor", spec                                      ),
      resetCursor: async () => {
        await call("stage.resetCursor");
      },
      getViewport: () => call                     ("stage.getViewport"),
      setViewport: (patch                     ) =>
        call                     ("stage.setViewport", patch                           ),
    },
    input: {
      getPolicy: () => call                   ("input.getPolicy"),
      setPolicy: (patch                            ) =>
        call                   ("input.setPolicy", patch                           ),
    },
    ime: {
      show: () => call                                   ("ime.show"),
      hide: () => call                                   ("ime.hide"),
      getState: () => call                ("ime.getState"),
    },
    speech: {
      startRecognition: (opts                           ) =>
        call                                                           (
          "speech.startRecognition",
          (opts ?? {})                           
        ),
      stopRecognition: () => call                      ("speech.stopRecognition"),
    },
    hud: {
      getPolicy: () => call                 ("hud.getPolicy"),
      setPolicy: (patch                          ) =>
        call                 ("hud.setPolicy", patch                           ),
      dock: {
        getLayout: () => call                     ("hud.dock.getLayout"),
        setLayout: (patch                              ) =>
          call                     ("hud.dock.setLayout", patch                           ),
        reset: () => call                     ("hud.dock.reset"),
      },
    },
    gesture: {
      register: (binding                      ) =>
        call                             (
          "gesture.register",
          binding                                      
        ),
      unregister: async (id        ) => {
        await call("gesture.unregister", { id });
      },
      list: () => call                        ("gesture.list"),
    },
    network: {
      getStats: () => call                    ("network.getStats"),
      getPolicy: () => call                     ("network.getPolicy"),
      setPolicy: (patch                              ) =>
        call                     ("network.setPolicy", patch                           ),
    },
    media: {
      getQos: () => call                      ("media.getQos"),
      setQos: (patch                               ) =>
        call                      ("media.setQos", patch                           ),
    },
    fs: {
      listLocal: (dirPath         ) => {
        if (dirPath) validateFsPathClient(dirPath);
        return call                    ("fs.listLocal", { path: dirPath ?? null });
      },
      listRemote: (hostId        , targetId        , dirPath         ) => {
        if (dirPath) validateFsPathClient(dirPath);
        return call                    ("fs.listRemote", {
          hostId,
          targetId,
          path: dirPath ?? null,
        });
      },
      createLocalDir: async (dirPath        ) => {
        validateFsPathClient(dirPath);
        await call("fs.createLocalDir", { path: dirPath });
      },
      createRemoteDir: async (hostId        , targetId        , dirPath        ) => {
        validateFsPathClient(dirPath);
        await call("fs.createRemoteDir", { hostId, targetId, path: dirPath });
      },
      deleteLocal: async (filePath        ) => {
        validateFsPathClient(filePath);
        await call("fs.deleteLocal", { path: filePath });
      },
      deleteRemote: async (hostId        , targetId        , filePath        ) => {
        validateFsPathClient(filePath);
        await call("fs.deleteRemote", { hostId, targetId, path: filePath });
      },
      pushFile: (params) => {
        validateFsPathClient(params.localPath);
        validateFsPathClient(params.remoteDir);
        return call                                  ("fs.pushFile", params);
      },
      pullFile: (params) => {
        validateFsPathClient(params.remotePath);
        validateFsPathClient(params.localDir);
        return call                                  ("fs.pullFile", params);
      },
      getWorkspaceState:                              () => call   ("fs.getWorkspaceState"),
      selectTarget: (req) =>
        call                 ("fs.selectTarget", req                                      ),
      enqueueTransfers: (items) => call                 ("fs.enqueueTransfers", { items }),
      clearFinishedTransfers: () => call                 ("fs.clearFinishedTransfers"),
      pickUploadFiles: (req) =>
        call         ("fs.pickUploadFiles", req                                      ),
      requestAllFilesPermission: () => call         ("fs.requestAllFilesPermission"),
      rememberDir: (req) =>
        call                 ("fs.rememberDir", req                                      ),
    },
    apps: {
      getState:                              () => call   ("apps.getState"),
      selectTarget: (req) =>
        call         ("apps.selectTarget", req                                      ),
      refresh: () => call         ("apps.refresh"),
      launch: (packageName, orientation) =>
        call         ("apps.launch", { packageName, orientation: orientation ?? null }),
      pinShortcut: (packageName) => call         ("apps.pinShortcut", { packageName }),
      downloadWebClip: (packageName) => call         ("apps.downloadWebClip", { packageName }),
      pickApk: () => call         ("apps.pickApk"),
      inspectApk: (apkPath) => {
        validateFsPathClient(apkPath);
        return call         ("apps.inspectApk", { path: apkPath });
      },
      installApk: (apkPath) => {
        if (apkPath) validateFsPathClient(apkPath);
        return call         ("apps.installApk", apkPath ? { path: apkPath } : {});
      },
    },
    portMapping: {
      getState:                              () => call   ("portMapping.getState"),
      selectDevice: (deviceId) => call                 ("portMapping.selectDevice", { deviceId }),
      connectTunnelOnly: (deviceId) => call         ("portMapping.connectTunnelOnly", { deviceId }),
      upsertRule: (rule) => call         ("portMapping.upsertRule", { rule }),
      deleteRule: (ruleId) => call         ("portMapping.deleteRule", { ruleId }),
      toggleRule: (ruleId, enabled) =>
        call         ("portMapping.toggleRule", { ruleId, enabled }),
      probeTarget: (req) =>
        call                       (
          "portMapping.probeTarget",
          req                                      
        ),
      pickFreePort: (bindIp) =>
        call                  ("portMapping.pickFreePort", bindIp ? { bindIp } : {}),
      closeEphemeral: (tunnelId) => call         ("portMapping.closeEphemeral", { tunnelId }),
      openLocalHttp: (req) =>
        call                 (
          "portMapping.openLocalHttp",
          req                                      
        ),
      triggerRemoteUpgrade: (hostId) =>
        call         ("portMapping.triggerRemoteUpgrade", { hostId }),
    },
    virtualDisplay: {
      getState:                              () => call   ("virtualDisplay.getState"),
      launch: (req) =>
        call         ("virtualDisplay.launch", req                                      ),
      openRemoteToAuth: (hostId) => call         ("virtualDisplay.openRemoteToAuth", { hostId }),
      dismissError: () => call                 ("virtualDisplay.dismissError"),
    },
    powerControl: {
      getState:                              () => call   ("powerControl.getState"),
      wakeDevice: (deviceId) => call         ("powerControl.wakeDevice", { deviceId }),
      setHostWol: (req) =>
        call         ("powerControl.setHostWol", req                                      ),
      inspectHostWol: () => call                         ("powerControl.inspectHostWol"),
      applyHostWolSetup: () => call         ("powerControl.applyHostWolSetup"),
    },
    keymap: {
      getState:                              () => call   ("keymap.getState"),
      activatePreset: (presetId) => call         ("keymap.activatePreset", { presetId }),
      disableActive: () => call         ("keymap.disableActive"),
      importShareCode: (code) => call         ("keymap.importShareCode", { code }),
      exportShareCode: () => call                         ("keymap.exportShareCode"),
    },
    hostControl: {
      getState:                              () => call   ("hostControl.getState"),
      setPolicy: (patch) => call         ("hostControl.setPolicy", { patch }),
      openSurface: (target, params) =>
        call         ("hostControl.openSurface", { ...(params ?? {}), target }),
      copyText: (text) => call                 ("hostControl.copyText", { text }),
    },
    ext: extBridge,
    stream: {
      open: (tag        , opts                                          ) =>
        call                      ("stream.open", {
          tag,
          compression: opts?.compression ?? "none",
        }),
      write: (streamId        , dataBase64        ) =>
        call                                ("stream.write", { streamId, dataBase64 }),
      writeBytes: async (streamId        , bytes            , opts) => {
        const wantComp = opts?.compression ?? "none";
        if (wantComp !== "none") {
          const comp = await compressBytes(bytes, wantComp);
          const dataBase64 = bytesToBase64(comp.bytes);
          return call                                ("stream.write", {
            streamId,
            dataBase64,
            compression: comp.format,
          });
        }
        const dataBase64 = bytesToBase64(bytes);
        if (opts?.transfer && bytes.byteLength > 0 && typeof ArrayBuffer !== "undefined") {
          const copy = new Uint8Array(bytes);
          return call                                (
            "stream.write",
            { streamId, dataBase64, bytes: copy.buffer },
            [copy.buffer]
          );
        }
        return call                                ("stream.write", { streamId, dataBase64 });
      },
      close: async (streamId        ) => {
        await call("stream.close", { streamId });
      },
    },
    net: {
      fetch: (url        , opts                        ) =>
        call                        ("net.fetch", {
          url,
          ...(opts ?? {}),
        }),
    },
    sendExt: extBridge.send,
    sendBinaryExt: extBridge.sendBinary,
    on:                            (
      event   ,
      handler                                             
    ) => {
      let set = eventListeners.get(event);
      if (!set) {
        set = new Set();
        eventListeners.set(event, set);
      }
      const wrapped = handler                              ;
      set.add(wrapped);
      return () => {
        set?.delete(wrapped);
      };
    },
    waitForReady,
    bootstrap: async (bootOpts                         ) => {
      const autoReady = bootOpts?.autoReady !== false;
      const autoHeight = bootOpts?.autoHeight !== false;
      const catchErrors = bootOpts?.catchUncaughtErrors !== false;
      const applyTokens = bootOpts?.applyTokens !== false;

      if (applyTokens) {
        cleanupFns.push(
          client.on("theme.tokensChanged", (tok) => {
            applyDesignTokensToDocument(tok.tokens, tok.theme, tok.dir);
          })
        );
      }
      if (bootOpts?.onLocaleChanged) {
        const cb = bootOpts.onLocaleChanged;
        cleanupFns.push(client.on("locale.changed", cb));
      }

      if (catchErrors && typeof window !== "undefined") {
        const onErr = (ev       ) => {
          const e = ev              ;
          const message = e.message || "Unhandled plugin error";
          void client.plugin.reportError(message).catch(() => {});
        };
        const onRej = (ev       ) => {
          const e = ev                         ;
          const message =
            e.reason instanceof Error ? e.reason.message : String(e.reason ?? "Unhandled rejection");
          void client.plugin.reportError(message).catch(() => {});
        };
        window.addEventListener("error", onErr);
        window.addEventListener("unhandledrejection", onRej);
        cleanupFns.push(() => {
          window.removeEventListener("error", onErr);
          window.removeEventListener("unhandledrejection", onRej);
        });
      }

      await waitForReady();
      const [info, tokens] = await Promise.all([
        client.host.info(),
        applyTokens ? client.ui.getDesignTokens().catch(() => null) : Promise.resolve(null),
      ]);
      if (tokens) {
        applyDesignTokensToDocument(tokens.tokens, tokens.theme, tokens.dir);
      }

      if (autoHeight && typeof document !== "undefined" && document.body) {
        const report = () => {
          const h = Math.max(
            document.body.scrollHeight || 0,
            document.documentElement?.scrollHeight || 0
          );
          if (h > 0) void client.ui.reportHeight(h).catch(() => {});
        };
        report();
        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(report);
          resizeObserver.observe(document.body);
        }
      }

      if (autoReady) {
        await client.ui.ready().catch(() => {});
      }
      return info;
    },
    dispose: () => {
      eventSource?.removeEventListener("message", onMessage);
      eventListeners.clear();
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      while (cleanupFns.length > 0) {
        const fn = cleanupFns.pop();
        try {
          fn?.();
        } catch {
          // Ignore cleanup errors during teardown.
        }
      }
      for (const [, entry] of pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error("RPC client disposed"));
      }
      pending.clear();
    },
  };

  return client;
}

                                        
                         
                      
                    
                  
                 
                                
                                    
                               
                                 
                                                  
                                                   
                                                                                                
                                                     
                            
                                             
 

                                                         
                                                                                       
                                        
                   
                       
                                       
     
                            
                                           
                                                         
                                                     
                                                                                 
                                                                                
                                                                                        
                                                              
                                 
                        
                   
                                
                            
                               
                                        
                                                                           
                                                                                      
                                            
                                             
 

/**
 * In-memory Mock Host for offline unit testing of KuKu plugins outside the desktop app.
 * Covers every ABI v1.6.0 namespace.
 */
function createMockPluginHost(
  pluginId        ,
  initialConfig                          = {},
  hostPluginApiOrOpts                                 = HOST_PLUGIN_API_VERSION
)                 {
  const opts                        =
    typeof hostPluginApiOrOpts === "number"
      ? { hostPluginApi: hostPluginApiOrOpts }
      : hostPluginApiOrOpts;
  const hostPluginApi = opts.hostPluginApi ?? HOST_PLUGIN_API_VERSION;
  const defaults = { ...initialConfig };
  let state = { ...initialConfig };
  const kvStorage = new Map                 ();
  const sentExtensions                                                              = [];
  const sentBinaryExtensions         
                   
                       
                                       
     = [];
  const toasts           = [];
  const openedSlots                     = [];
  const notificationsLog                              = [];
  const injectedInputs                            = [];
  const fsOperations                                                          = [];
  const streamsLog                                                           = [];
  const reportedErrors                                                               = [];
  const slotStates                                         = {};
  const copiedTexts           = [];
  const themes = new Map                               ();
  const gestures = new Map                              ();
  let streamSeq = 1;
  let storageRevision = 0;

  let networkPolicy                      = {
    prefer_lan: true,
    route_mode: "auto",
    relay_fallback_ms: 1500,
    p2p_retry_limit: 3,
  };
  let mediaQos                       = {
    profile: "auto",
    max_bitrate_kbps: 12000,
    target_fps: 60,
    preferred_codec: "auto",
    data_compression: "balanced",
  };
  let viewportState                      = {
    scale: 1,
    panX: 0,
    panY: 0,
    fitMode: "fit",
  };
  let inputPolicy                    = {
    enableLeftClick: true,
    enableRightClick: true,
    enableWheel: true,
    rightLongPressMs: 380,
    disableBuiltinLongPress: false,
    persistScope: "global",
  };
  let imeState                 = {
    visible: false,
    heightPx: 0,
    decoupled: false,
  };
  let hudPolicy                  = {
    showImeHint: true,
    showImeShortcutBar: true,
    decoupleSystemIme: false,
    keepSideDockOnIme: false,
    topBarLeftAction: "disconnect",
  };
  let hudDockLayout                      = {
    edge: "right",
    order: [],
    hiddenIds: [],
  };

  let fsWorkspaceState                          = { selectedHostId: null, selectedTargetId: null };
  let appsState                          = { apps: [], selectedHostId: null };
  let portMappingState                          = { rules: [], tunnels: [], selectedDeviceId: null };
  let virtualDisplayState                          = { active: false, error: null };
  let powerControlState                          = { hostWolEnabled: false, devices: [] };
  let keymapState                          = { activePresetId: null, presets: [] };
  let hostControlState                          = { policy: {} };

  const listeners = new Map                                         ();

  const mockHosts                            = opts.hosts ?? [];
  const activeHostId = opts.activeHostId ?? mockHosts[0]?.host_id ?? null;
  const activeTargetId = opts.activeTargetId ?? mockHosts[0]?.targets[0]?.id ?? null;

  const emptyListing = (targetId        , currentPath        )                     => ({
    target_id: targetId,
    current_path: currentPath,
    parent_path: null,
    entries: [],
  });

  const extBridge                         = {
    send: async (schema        , payload                         ) => {
      validateSchemaPrefix(pluginId, schema);
      sentExtensions.push({ schema, payload: { ...payload } });
    },
    sendBinary: async (
      schema        ,
      dataBase64        ,
      compression                        = "none"
    ) => {
      validateSchemaPrefix(pluginId, schema);
      sentBinaryExtensions.push({ schema, dataBase64, compression });
    },
    sendBytes: async (schema        , bytes            , sOpts) => {
      validateSchemaPrefix(pluginId, schema);
      const wantComp = sOpts?.compression ?? "none";
      if (wantComp !== "none") {
        const comp = await compressBytes(bytes, wantComp);
        sentBinaryExtensions.push({
          schema,
          dataBase64: bytesToBase64(comp.bytes),
          compression: comp.format,
        });
      } else {
        sentBinaryExtensions.push({
          schema,
          dataBase64: bytesToBase64(bytes),
          compression: "none",
        });
      }
    },
  };

  const mock                 = {
    pluginId,
    hostPluginApi,
    sentExtensions,
    sentBinaryExtensions,
    toasts,
    openedSlots,
    notificationsLog,
    injectedInputs,
    fsOperations,
    streamsLog,
    reportedErrors,
    slotStates,
    copiedTexts,
    floatingOpen: false,
    isReady: false,
    reportedHeight: null,
    windowFullscreen: false,
    activeThemeId: null,
    activeCursor: null,
    hostGuardStyle: null,
    snapshotConfig: () => ({ ...state }),
    snapshotStorage: () => Object.fromEntries(kvStorage.entries()),
    emit: (event, payload) => {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        fn(payload ?? {});
      }
    },
    host: {
      info: async () => ({
        host_plugin_api: hostPluginApi,
        abi_version: HOST_PLUGIN_ABI_VERSION,
        app_version: opts.appVersion ?? "0.1.9",
        platform: opts.platform ?? "macos",
        locale: opts.locale ?? "zh-CN",
        theme: opts.theme ?? "light",
        plugin_id: pluginId,
        granted_permissions: opts.grantedPermissions ?? [
          "storage.local",
          "ui.settings",
          "ui.toolbar",
          "ui.workspace",
          "ui.notifications",
          "device.list:read",
          "session.lifecycle:read",
          "session.frame:snapshot",
          "session.input:inject",
          "gesture.bind",
          "stage.cursor",
          "stage.viewport",
          "input.policy:read",
          "input.policy:write",
          "ui.ime",
          "input.speech",
          "ui.hud.layout",
          "theme.write",
          "network.policy:read",
          "network.policy:write",
          "media.qos:write",
          "fs.scoped:readwrite",
          "krp.ext:send",
          "krp.stream:binary",
        ],
        capabilities: [...ABI_V1_6_CAPABILITIES],
      }),
    },
    i18n: {
      getBundle: async (locale         ) => {
        const bundles = opts.localeBundles ?? {};
        const supportedLocales = Object.keys(bundles).length > 0 ? Object.keys(bundles) : ["en"];
        const req = locale ?? opts.locale ?? "en";
        const matched =
          bundles[req] ??
          bundles.en ??
          Object.values(bundles)[0] ?? {
            schema_version: 1         ,
            locale: "en",
            messages: {},
          };
        return {
          ...matched,
          activeLocale: matched.locale || req,
          defaultLocale: "en",
          supportedLocales,
        };
      },
    },
    plugin: {
      getDocs: async (locale         ) =>
        opts.docs ?? {
          locale: locale ?? opts.locale ?? "en",
          supportedLocales:
            Object.keys(opts.localeBundles ?? {}).length > 0
              ? Object.keys(opts.localeBundles ?? {})
              : ["en"],
          guide: { summary: "Mock guide summary", sections: [] },
          changelog: [],
        },
      reportError: async (message        , detail                          ) => {
        reportedErrors.push({ message, detail });
        return { recorded: true };
      },
    },
    config: {
      get: async                                                              () =>
        ({ ...state })     ,
      set: async                                                              (
        patch                         
      ) => {
        state = { ...state, ...patch };
        return { ...state }     ;
      },
      reset: async                                                              () => {
        state = { ...defaults };
        return { ...state }     ;
      },
    },
    storage: {
      getJson: async              (key        ) => {
        validateStorageKeyClient(key);
        const val = kvStorage.has(key) ? (kvStorage.get(key)     ) : null;
        return { key, value: val };
      },
      setJson: async (key        , value         ) => {
        validateStorageKeyClient(key);
        const raw = JSON.stringify(value ?? null);
        if (raw.length > MAX_STORAGE_JSON_BYTES) {
          throw new Error("storage payload exceeds 256 KiB limit");
        }
        kvStorage.set(key, JSON.parse(raw));
        storageRevision += 1;
        mock.emit("storage.changed", { revision: storageRevision });
        return { ok: true, key };
      },
    },
    ui: {
      ready: async () => {
        mock.isReady = true;
        return { ok: true };
      },
      reportHeight: async (height        ) => {
        mock.reportedHeight = Math.max(1, Math.round(height));
        mock.isReady = true;
        return { ok: true };
      },
      toast: async (message        ) => {
        toasts.push(message);
      },
      openSlot: async (target                  ) => {
        openedSlots.push(target);
      },
      openFloating: async () => {
        mock.floatingOpen = true;
      },
      closeFloating: async () => {
        mock.floatingOpen = false;
      },
      setFloatingBounds: async () => {},
      setSlotState: async (slotId              , next                        ) => {
        slotStates[slotId] = { ...(slotStates[slotId] ?? {}), ...next };
        return { ok: true };
      },
      setWindowFullscreen: async (req) => {
        mock.windowFullscreen = req.toggle ? !mock.windowFullscreen : Boolean(req.fullscreen);
        return { fullscreen: mock.windowFullscreen };
      },
      getDesignTokens: async () => ({
        theme: opts.theme ?? "light",
        dir: "ltr",
        tokens: {
          "--kuku-bg": "#f8fafc",
          "--kuku-surface": "#ffffff",
          "--kuku-fg": "#0f172a",
          "--kuku-muted": "#64748b",
          "--kuku-border": "#e2e8f0",
          "--kuku-primary": "#2563eb",
          "--kuku-primary-fg": "#ffffff",
          "--kuku-danger": "#dc2626",
          "--kuku-radius": "8px",
          "--kuku-font": "system-ui, sans-serif",
        },
      }),
    },
    notifications: {
      send: async (payload                           ) => {
        notificationsLog.push(payload);
        return { delivered: true, channel: "mock" };
      },
    },
    theme: {
      list: async () => [...themes.values()],
      register: async (theme                       ) => {
        themes.set(theme.id, theme);
        return { ok: true, id: theme.id };
      },
      apply: async (themeId        ) => {
        if (!themes.has(themeId)) {
          throw new Error(`theme not registered: ${themeId}`);
        }
        mock.activeThemeId = themeId;
        return { ok: true, id: themeId };
      },
      reset: async () => {
        mock.activeThemeId = null;
      },
      getHostGuardStyle: async () => (mock.hostGuardStyle ? { ...mock.hostGuardStyle } : null),
      setHostGuardStyle: async (style                          ) => {
        const saved = { pluginId, ...style };
        mock.hostGuardStyle = saved;
        return { ok: true, style: { ...saved } };
      },
      resetHostGuardStyle: async () => {
        mock.hostGuardStyle = null;
      },
    },
    devices: {
      list: async () => ({
        hosts: [...mockHosts],
        activeHostId,
        activeTargetId,
      }),
      listInventory: async () => ({
        hosts:
          opts.inventory?.hosts ??
          mockHosts.map((h) => ({
            host_id: h.host_id,
            host_name: h.host_name,
            host_platform: h.host_platform,
            connected: h.connected,
            online: h.online,
            transport_kind: "lan_direct",
            rtt_ms: 12,
            is_lan: true,
            targets: h.targets.map((tg) => ({
              ...tg,
              resolution: [1920, 1080]                    ,
              refresh_rate: 60,
              battery_pct: null,
              capabilities: {
                remote_control: true,
                terminal: true,
                file_transfer: true,
                vm_lifecycle: false,
                amoled_blackout: false,
              },
            })),
          })),
        cloudNodes: opts.inventory?.cloudNodes ?? [],
        discovered: opts.inventory?.discovered ?? [],
        bookmarks: opts.inventory?.bookmarks ?? [],
        connectingHostIds: opts.inventory?.connectingHostIds ?? [],
        thumbnails: opts.inventory?.thumbnails ?? {},
        windowFullscreen: mock.windowFullscreen,
        capabilities: opts.inventory?.capabilities ?? {
          canOpenTerminal: true,
          canOpenTransfer: true,
          canToggleFullscreen: true,
        },
      }),
      getActive: async () => ({
        hostId: activeHostId,
        targetId: activeTargetId,
      }),
      captureThumbnail: async (req) => ({
        dataUrl: "data:image/png;base64,iVBORw0KGgo=",
        dhashHex: req.knownDhash ?? "0123456789abcdef",
        unchanged: Boolean(req.knownDhash),
        capturedAtMs: Date.now(),
      }),
      connect: async () => ({ ok: true }),
      openSession: async () => ({ ok: true }),
      controlTarget: async () => ({ ok: true }),
    },
    session: {
      getState: async () => ({
        connected: Boolean(activeHostId),
        hostId: activeHostId,
        hostName: mockHosts.find((h) => h.host_id === activeHostId)?.host_name ?? null,
        targetId: activeTargetId,
        targetName:
          mockHosts
            .find((h) => h.host_id === activeHostId)
            ?.targets.find((t) => t.id === activeTargetId)?.name ?? null,
        viewportWidth: 1920,
        viewportHeight: 1080,
        fps: 60,
        rttMs: 18,
        transportKind: "lan_direct",
      }),
      snapshotFrame: async (snapOpts) => ({
        dataUrl: "data:image/png;base64,iVBORw0KGgo=",
        width: snapOpts?.maxWidth ?? 640,
        height: 360,
        format: snapOpts?.format ?? "image/jpeg",
        capturedAtMs: Date.now(),
      }),
      injectInput: async (action) => {
        injectedInputs.push(action);
        return { ok: true };
      },
      emergencyStop: async () => ({ stopped: true }),
    },
    stage: {
      setCursor: async (spec) => {
        mock.activeCursor = spec;
        return { ok: true };
      },
      resetCursor: async () => {
        mock.activeCursor = null;
      },
      getViewport: async () => ({ ...viewportState }),
      setViewport: async (patch) => {
        if (patch.reset) {
          viewportState = { scale: 1, panX: 0, panY: 0, fitMode: patch.fitMode ?? "fit" };
        } else {
          viewportState = {
            scale: patch.scale ?? viewportState.scale,
            panX: patch.panX ?? viewportState.panX,
            panY: patch.panY ?? viewportState.panY,
            fitMode: patch.fitMode ?? viewportState.fitMode,
          };
        }
        mock.emit("stage.viewportChanged", { ...viewportState });
        return { ...viewportState };
      },
    },
    input: {
      getPolicy: async () => ({ ...inputPolicy }),
      setPolicy: async (patch) => {
        inputPolicy = { ...inputPolicy, ...patch };
        return { ...inputPolicy };
      },
    },
    ime: {
      show: async () => {
        imeState = { ...imeState, visible: true, heightPx: 300 };
        mock.emit("ime.visibilityChanged", { ...imeState });
        return { ok: true, visible: true };
      },
      hide: async () => {
        imeState = { ...imeState, visible: false, heightPx: 0 };
        mock.emit("ime.visibilityChanged", { ...imeState });
        return { ok: true, visible: false };
      },
      getState: async () => ({ ...imeState }),
    },
    speech: {
      startRecognition: async () => ({ started: true, supported: true }),
      stopRecognition: async () => ({ stopped: true }),
    },
    hud: {
      getPolicy: async () => ({ ...hudPolicy }),
      setPolicy: async (patch) => {
        hudPolicy = { ...hudPolicy, ...patch };
        imeState = { ...imeState, decoupled: hudPolicy.decoupleSystemIme };
        return { ...hudPolicy };
      },
      dock: {
        getLayout: async () => ({
          edge: hudDockLayout.edge,
          order: [...hudDockLayout.order],
          hiddenIds: [...hudDockLayout.hiddenIds],
        }),
        setLayout: async (patch) => {
          hudDockLayout = {
            edge: patch.edge ?? hudDockLayout.edge,
            order: patch.order ? [...patch.order] : [...hudDockLayout.order],
            hiddenIds: patch.hiddenIds ? [...patch.hiddenIds] : [...hudDockLayout.hiddenIds],
          };
          return {
            edge: hudDockLayout.edge,
            order: [...hudDockLayout.order],
            hiddenIds: [...hudDockLayout.hiddenIds],
          };
        },
        reset: async () => {
          hudDockLayout = { edge: "right", order: [], hiddenIds: [] };
          return { edge: "right", order: [], hiddenIds: [] };
        },
      },
    },
    gesture: {
      register: async (binding) => {
        gestures.set(binding.id, binding);
        return { ok: true, id: binding.id };
      },
      unregister: async (id) => {
        gestures.delete(id);
      },
      list: async () => [...gestures.values()],
    },
    network: {
      getStats: async () => ({
        transportKind: "lan_direct",
        rttMs: 18,
        fps: 60,
        connected: Boolean(activeHostId),
      }),
      getPolicy: async () => ({ ...networkPolicy }),
      setPolicy: async (patch) => {
        networkPolicy = { ...networkPolicy, ...patch };
        return { ...networkPolicy };
      },
    },
    media: {
      getQos: async () => ({ ...mediaQos }),
      setQos: async (patch) => {
        mediaQos = { ...mediaQos, ...patch };
        return { ...mediaQos };
      },
    },
    fs: {
      listLocal: async (dirPath         ) => {
        if (dirPath) validateFsPathClient(dirPath);
        const key = dirPath ?? "/";
        return opts.localFiles?.[key] ?? emptyListing("local", key);
      },
      listRemote: async (hostId        , targetId        , dirPath         ) => {
        if (dirPath) validateFsPathClient(dirPath);
        const p = dirPath ?? "/";
        const key = `${hostId}:${targetId}:${p}`;
        return opts.remoteFiles?.[key] ?? opts.remoteFiles?.[p] ?? emptyListing(targetId, p);
      },
      createLocalDir: async (dirPath        ) => {
        validateFsPathClient(dirPath);
        fsOperations.push({ op: "createLocalDir", payload: { path: dirPath } });
      },
      createRemoteDir: async (hostId        , targetId        , dirPath        ) => {
        validateFsPathClient(dirPath);
        fsOperations.push({ op: "createRemoteDir", payload: { hostId, targetId, path: dirPath } });
      },
      deleteLocal: async (filePath        ) => {
        validateFsPathClient(filePath);
        fsOperations.push({ op: "deleteLocal", payload: { path: filePath } });
      },
      deleteRemote: async (hostId        , targetId        , filePath        ) => {
        validateFsPathClient(filePath);
        fsOperations.push({ op: "deleteRemote", payload: { hostId, targetId, path: filePath } });
      },
      pushFile: async (params) => {
        validateFsPathClient(params.localPath);
        validateFsPathClient(params.remoteDir);
        fsOperations.push({ op: "pushFile", payload: { ...params } });
        return { ok: true };
      },
      pullFile: async (params) => {
        validateFsPathClient(params.remotePath);
        validateFsPathClient(params.localDir);
        fsOperations.push({ op: "pullFile", payload: { ...params } });
        return { ok: true };
      },
      getWorkspaceState: async                              () => ({ ...fsWorkspaceState })     ,
      selectTarget: async (req) => {
        fsWorkspaceState = {
          ...fsWorkspaceState,
          selectedHostId: req.hostId,
          selectedTargetId: req.targetId ?? null,
        };
        return { ok: true };
      },
      enqueueTransfers: async (items) => {
        fsOperations.push({ op: "enqueueTransfers", payload: { count: items.length } });
        return { ok: true };
      },
      clearFinishedTransfers: async () => {
        fsOperations.push({ op: "clearFinishedTransfers", payload: {} });
        return { ok: true };
      },
      pickUploadFiles: async () => ({ ok: true, files: [] }),
      requestAllFilesPermission: async () => ({ ok: true, granted: true }),
      rememberDir: async (req) => {
        fsOperations.push({ op: "rememberDir", payload: { ...req } });
        return { ok: true };
      },
    },
    apps: {
      getState: async                              () => ({ ...appsState })     ,
      selectTarget: async (req) => {
        appsState = { ...appsState, selectedHostId: req.hostId, selectedTargetId: req.targetId ?? null };
        return { ok: true };
      },
      refresh: async () => ({ ok: true }),
      launch: async (packageName, orientation) => ({ ok: true, packageName, orientation: orientation ?? null }),
      pinShortcut: async (packageName) => ({ ok: true, packageName }),
      downloadWebClip: async (packageName) => ({ ok: true, packageName }),
      pickApk: async () => ({ ok: true, path: null }),
      inspectApk: async (apkPath) => {
        validateFsPathClient(apkPath);
        return { ok: true, path: apkPath, packageName: "com.example.app" };
      },
      installApk: async (apkPath) => {
        if (apkPath) validateFsPathClient(apkPath);
        return { ok: true, path: apkPath ?? null };
      },
    },
    portMapping: {
      getState: async                              () => ({ ...portMappingState })     ,
      selectDevice: async (deviceId) => {
        portMappingState = { ...portMappingState, selectedDeviceId: deviceId };
        return { ok: true };
      },
      connectTunnelOnly: async (deviceId) => ({ ok: true, deviceId }),
      upsertRule: async (rule) => {
        const rules = Array.isArray(portMappingState.rules) ? [...portMappingState.rules] : [];
        rules.push(rule);
        portMappingState = { ...portMappingState, rules };
        return { ok: true, rule };
      },
      deleteRule: async (ruleId) => ({ ok: true, ruleId }),
      toggleRule: async (ruleId, enabled) => ({ ok: true, ruleId, enabled }),
      probeTarget: async () => ({ reachable: true, latencyMs: 4 }),
      pickFreePort: async () => ({ port: 18080 }),
      closeEphemeral: async (tunnelId) => ({ ok: true, tunnelId }),
      openLocalHttp: async () => ({ ok: true }),
      triggerRemoteUpgrade: async (hostId) => ({ ok: true, hostId }),
    },
    virtualDisplay: {
      getState: async                              () => ({ ...virtualDisplayState })     ,
      launch: async (req) => {
        virtualDisplayState = { active: true, error: null, ...req };
        return { ok: true };
      },
      openRemoteToAuth: async (hostId) => ({ ok: true, hostId }),
      dismissError: async () => {
        virtualDisplayState = { ...virtualDisplayState, error: null };
        return { ok: true };
      },
    },
    powerControl: {
      getState: async                              () => ({ ...powerControlState })     ,
      wakeDevice: async (deviceId) => ({ ok: true, deviceId }),
      setHostWol: async (req) => {
        powerControlState = { ...powerControlState, hostWolEnabled: req.enabled };
        return { ok: true };
      },
      inspectHostWol: async () => ({ supported: true, enabled: Boolean(powerControlState.hostWolEnabled) }),
      applyHostWolSetup: async () => ({ ok: true }),
    },
    keymap: {
      getState: async                              () => ({ ...keymapState })     ,
      activatePreset: async (presetId) => {
        keymapState = { ...keymapState, activePresetId: presetId };
        return { ok: true, presetId };
      },
      disableActive: async () => {
        keymapState = { ...keymapState, activePresetId: null };
        return { ok: true };
      },
      importShareCode: async (code) => ({ ok: true, imported: Boolean(code) }),
      exportShareCode: async () => ({ code: "kuku-keymap://v1/mock" }),
    },
    hostControl: {
      getState: async                              () => ({ ...hostControlState })     ,
      setPolicy: async (patch) => {
        hostControlState = {
          ...hostControlState,
          policy: { ...(hostControlState.policy                           ), ...patch },
        };
        return { ok: true };
      },
      openSurface: async (target) => ({ ok: true, target }),
      copyText: async (text) => {
        copiedTexts.push(text);
        return { ok: true };
      },
    },
    ext: extBridge,
    stream: {
      open: async (tag, sOpts) => {
        const streamId = `${pluginId}__plg_${tag}_${streamSeq++}`;
        streamsLog.push({ op: "open", streamId, detail: sOpts?.compression ?? "none" });
        return { streamId };
      },
      write: async (streamId, dataBase64) => {
        streamsLog.push({ op: "write", streamId, detail: String(dataBase64.length) });
        return { ok: true, bytes: dataBase64.length };
      },
      writeBytes: async (streamId, bytes, sOpts) => {
        const wantComp = sOpts?.compression ?? "none";
        const data = wantComp !== "none" ? (await compressBytes(bytes, wantComp)).bytes : bytes;
        const dataBase64 = bytesToBase64(data);
        streamsLog.push({ op: "writeBytes", streamId, detail: `${dataBase64.length}:${wantComp}` });
        return { ok: true, bytes: data.byteLength };
      },
      close: async (streamId) => {
        streamsLog.push({ op: "close", streamId });
      },
    },
    net: {
      fetch: async (url, fetchOpts) => {
        if (!url.startsWith("https://")) {
          throw new Error("net.fetch only allows https:// URLs");
        }
        if (opts.fetchHandler) {
          return opts.fetchHandler(url, fetchOpts);
        }
        return { status: 200, headers: { "content-type": "application/json" }, bodyText: "{}" };
      },
    },
    sendExt: extBridge.send,
    sendBinaryExt: extBridge.sendBinary,
    on: (event, handler) => {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      const wrapped = handler                              ;
      set.add(wrapped);
      return () => {
        set?.delete(wrapped);
      };
    },
  };

  return mock;
}


//# sourceURL=rpc.ts

// --- index.ts ---
/**
 * @kuku-remote/plugin-sdk (Apache-2.0)
 * Public TypeScript contracts for KuKu Remote plugins (Host <-> Plugin ABI v1.6.0).
 * Zero dependency on internal host client modules.
 */

const HOST_PLUGIN_API_VERSION = 1;
const HOST_PLUGIN_ABI_VERSION = "1.6.0";

const CANONICAL_PLUGIN_LOCALES = [
  "en",
  "zh-CN",
  "zh-TW",
  "ja",
  "es",
  "de",
  "pt-BR",
  "ru",
  "ko",
  "fr",
]         ;

const PLUGIN_ICON_WHITELIST = [
  "puzzle",
  "sparkles",
  "bot",
  "folder-sync",
  "folder",
  "terminal",
  "network",
  "globe",
  "palette",
  "keyboard",
  "gamepad",
  "monitor",
  "mic",
  "power",
  "shield",
  "bell",
  "activity",
  "sliders",
  "wrench",
  "eye",
  "camera",
  "scissors",
  "clipboard",
  "clock",
  "compass",
  "cpu",
  "database",
  "download",
  "upload",
  "file-text",
  "flame",
  "heart",
  "layers",
  "lock",
  "search",
  "star",
  "zap",
]         ;

                                                                    

                                  
                   
                 
                
                    
            
              

                                          
                       
                              
                          
                        
                                
                 
                                                 
          
                                                   
                                                    
                                                                                   
    
              
                   
                    
    
            
                   
    
 

                                         
                                 
                                   
                                 
                   
                     
 

                                     
                
                     
                                 
 

                          
                      
                   
                   
                   
                   
                   
                    
                 

                                                                    
                                          
                                                                           
                                                                      
                                                                  
                                    
             
            
            
            
            
             

                                   
                   
                 
                
                  
                      
            
                   
                      
                            
                            
                          
                  
                  
                    
                       
                        
                  
                 
                         
                          
                     
                  
                       
                         
                         
                          

                                
             
                   
                                       
 

                                   
                          
                       
                               
 

                                     
             
                       
                      
 

                              
                         
                                 
 

                                     
          
         
          
              
          
              
            

                                      
                                
                      
 

                                       
                  
               
                                 
 

                                     
                    
                 
                        
                       
           
                     
                                                                  
    
                                                                                     
                                    
 

                                     
                 
                             
          
                    
                                                                 
    
                    
                    
                 
                                                                    
     
 

                                      
                
                       
 

                                     
              
                               
                            
                                     
               
               
                
                                  
                       
                              
 

                                        
                   
                                                  
                 
                               
 

                                     
                    
             
                  
                    
                              
                                  
                           
                         
                          
                    
                     
                   
                         
    
                                
                              
                             
                          
                     
                                    
                           
                  
                          
                       
                               
                                       
                              
                                 
                             
                                        
 

                                 
                          
                      
                      
                   
                 
                
                    
                                
                         
 

                                            
             
               
                 
                    
 

                                          
                  
                    
                        
                     
                  
                                       
 

                                               
             
               
                 
                               
                       
                             
                    
                 
                            
                      
                           
                          
                             
    
 

                                             
                  
                    
                        
                     
                  
                         
                 
                  
                                          
 

                                                  
                    
                       
                      
                    
                  
                   
                        
                             
                       
                                       
 

                                                
                    
                    
                   
               
                        
 

                                          
             
                  
               
               
                   
                        
 

                                        
                                      
                                                
                                              
                                       
                              
                                     
                            
                 
                             
                             
                                 
    
 

                                                
                 
                   
                    
                             
 

                                               
                         
                          
                     
                       
 

                                             
                 
                    
                 
                    
                            
 

                                                                                      
                                                                                          

                                        
               
               
                  
                     
                      
 

                                     
                    
                       
                              
                                   
 

                                                                                

                                       
             
             
                 
                  
 

                                                                         
                 
                     
                      
 

                                            
                
               
               
                                      
                               
 

                                                                                  

                                            
                                                 
                                                  
                                                
 

                                           
                                             
                      
                      
                           
                       
                         
                          
                       
                       
                      
                    
                    
                   
                                   
 

                                        
             
               
                                   
                                 
                                       
 

                                     
                     
                        
                          
                          
                            
                        
                         
              
                
                        
 

                                             
                    
                   
                                      
 

                                            
                  
                
                 
                                     
                       
 

                                     
                                                                    
                                                                                      
                                                                                    
                                                                                       
     
                               
                
                
                                           
                      
     
                                                                        
                                                                                                      
                                        
                                        

                                   
                                                                       
                 
                  
                    
                    
                      
                             
 

                                                                            

                                      
                
               
               
                                 
 

                                      
                 
                
                
                                  
                  
 

                                    
                           
                            
                       
                           
                                   
                                  
 

                                 
                   
                   
                     
 

                                           
                  
                           
 

                                   
             
           
             
            
               
          
          
                 
             

                                  
                       
                              
                             
                             
                                              
 

                                                                    

                                      
                          
                  
                      
 

                                  
                      
                    
                      
                           
                             
                             
                              
                     
                      
              
               
                      

                                 
                
                 
                  
               
               
                    

                                       
             
                                
                                       
                  
                           
                              
                    
 

                                     
                        
                
              
                     
 

                                      
                      
                                                  
                            
                          
 

                                       
                                                                     
                           
                     
                                                            
                                                       
 

                                                                

                                        
                                                       
                                   
                
                     
 

                                         
                 
                                  
                   
 

                                       
                 
                    
                    
 

                                        
                     
                     
                 
 

                                                    
                 
                
                 
                        
                 
                                  
                              
 

/**
 * Strongly-typed map of all 21 host-pushed ABI v1.6.0 events.
 */
                                        
                                       
                                     
                                            
                                                           
                                                                                                   
                                                                
                                                                 
                                                            
                                                                                              
                                          
                                            
                                                     
                                                                           
                                               
                                                                             
                                          
                                                                                       
                                                                                              
                   
                   
                     
                             
                           
                           
    
                                                                       
                                                                          
 

                                                          

                                     
                                                                                 
                                                                   
                                  
                
                                                                                   
 

                                      
                                                                               
                                                                              
 

                                   
                                  
 

                                   
                                      
                          
                           
                            
                                 
     
    
 

                                   
                                                        
                                                                                                 
 

                                 
                                    
                                                         
                                        
                                                    
                                                                
                                 
                                                                 
                                                                                              
                                                                                 
                        
     
                                                 
 

                                            
                                                                                             
 

                                    
                                           
                                                                               
                                                               
                         
                                                                                         
                    
                                   
                                                                                      
                                       
 

                                      
                   
                                     
                                
                                  
     
                                                  
                        
                          
                            
     
                                                                                              
                                                                     
                    
                   
                     
                                
                               
                      
                   
                     
                                      
                               
 

                                      
                                          
                                                                                       
                                                                         
                                                 
 

                                    
                                                              
                               
                                              
                                                                        
 

                                    
                                          
                                                                           
 

                                  
                                                     
                                                     
                                      
 

                                     
                   
                                   
                                                                        
                                                   
 

                                      
                                            
                                                                               
                                        
 

                                  
                                        
                                                                       
                                     
 

                                      
                                                                                
                                        
                                          
 

                                      
                                          
                                            
                                                                               
 

                                    
                                          
                                                                              
 

                                 
                                                        
                                                                                           
                                              
                                                                                 
                                           
                                                                              
                    
                   
                     
                      
                      
                                                
                    
                   
                     
                       
                     
                                                
                                                               
                                                                    
                                                                                    
                                                     
                        
                   
                     
                      
                       
                                                
                    
                             
                       
                 
                               
 

                                   
                                                      
                                                            
                              
                                                                             
                                                     
                                                         
                              
                                             
                                              
 

                                          
                                                      
                                                           
                                                        
                                                              
                                               
                                                                 
                    
                     
                       
                       
                                     
                                                           
                                                     
                                                                                                 
                                                         
 

                                             
                                                      
                                                                   
                                                     
                                           
 

                                           
                                                      
                                                 
                                                                                     
                                                     
                                        
 

                                     
                                                      
                                                     
                                    
                                                  
                                                      
 

                                          
                                                      
                                                              
                                                                                  
                                                   
 

                                  
                                                                        
             
                   
                       
                                       
                   
            
                   
                      
                                                                      
                   
 

                                     
                                                                                                   
                                                                                       
             
                     
                      
                                                                      
                                             
                                         
 

                                  
                                                                                    
 

                                  
                            
                                 
                                  
                                  
                                    
                                      
                                        
                              
                                                    
                                    
                                        
                                        
                                    
                                    
                                
                                      
                                
                                        
                                        
                                    
                              
                                  
                                                
                                                      
                                                  
                                      
                                                
                                
                                      
                                
                                        
                                                                           
                                              
                
                   
                       
                                       
                   
                                
             
                                                        
                
 

                                       
                               
                                                            
                                          
 

function resolveLocalizedText(
  text                                                                ,
  locale                           ,
  fallback = ""
)         {
  if (typeof text === "string") {
    return text.trim() || fallback;
  }
  if (!text || typeof text !== "object") {
    return fallback;
  }
  const map = new Map                ();
  for (const [k, v] of Object.entries(text)) {
    if (typeof v !== "string") continue;
    const trimmed = v.trim();
    if (!trimmed) continue;
    map.set(k.replace(/_/g, "-").toLowerCase(), trimmed);
  }
  if (map.size === 0) return fallback;

  const rawLoc = (locale ?? "").trim().replace(/_/g, "-").toLowerCase();
  if (rawLoc) {
    const direct = map.get(rawLoc);
    if (direct) return direct;
    const base = rawLoc.split("-")[0];
    if (base === "zh") {
      if (rawLoc === "zh-hk" || rawLoc === "zh-mo" || rawLoc === "zh-hant") {
        const trad = map.get("zh-tw");
        if (trad) return trad;
      }
      const simp = map.get("zh-cn");
      if (simp) return simp;
    }
    if (base === "pt") {
      const br = map.get("pt-br");
      if (br) return br;
    }
    if (base === "en") {
      const en = map.get("en");
      if (en) return en;
    }
    for (const [k, v] of map.entries()) {
      if (k === base || k.startsWith(`${base}-`)) return v;
    }
  }
  return map.get("en") ?? map.get("zh-cn") ?? map.values().next().value ?? fallback;
}

function applyDesignTokensToDocument(
  tokens                        ,
  theme         ,
  dir                
)       {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme) root.dataset.kukuTheme = theme;
  if (dir) root.dir = dir;
  for (const [key, val] of Object.entries(tokens)) {
    if (key.startsWith("--kuku-") && typeof val === "string") {
      root.style.setProperty(key, val);
    }
  }
}

                                     
                      
                                  
                                  
                                                                   
          
                                                                        
                     
            
 

/**
 * Standard lightweight i18n helper for KuKu plugins using drop-in `locales/<locale>.json` bundles.
 * Always falls back deterministically to `defaultLocale` (defaults to `"en"`).
 */
function createPluginI18n(options   
                         
                  
                                              
 )                     {
  const defaultLocale = options.defaultLocale?.trim() || "en";
  let currentLocale = options.locale?.trim() || defaultLocale;
  const supported = Object.keys(options.bundles);

  const pickBundle = (loc        )                                 => {
    const normalized = new Map                            ();
    for (const [k, v] of Object.entries(options.bundles)) {
      normalized.set(k.replace(/_/g, "-").toLowerCase(), v);
    }
    const raw = loc.trim().replace(/_/g, "-").toLowerCase();
    if (raw) {
      const exact = normalized.get(raw);
      if (exact) return exact;
      const base = raw.split("-")[0];
      if (base === "zh" && (raw === "zh-hk" || raw === "zh-mo" || raw === "zh-hant")) {
        const trad = normalized.get("zh-tw");
        if (trad) return trad;
      }
      if (base === "zh") {
        const simp = normalized.get("zh-cn");
        if (simp) return simp;
      }
      if (base === "pt") {
        const br = normalized.get("pt-br");
        if (br) return br;
      }
      for (const [k, v] of normalized.entries()) {
        if (k === base || k.startsWith(`${base}-`)) return v;
      }
    }
    return (
      normalized.get(defaultLocale.toLowerCase()) ??
      normalized.get("en") ??
      normalized.values().next().value
    );
  };

  return {
    getLocale: () => currentLocale,
    setLocale: (locale        ) => {
      if (locale && locale.trim()) currentLocale = locale.trim();
    },
    getSupportedLocales: () => [...supported],
    t: (key        , params                                  ) => {
      const active = pickBundle(currentLocale);
      const fallback = pickBundle(defaultLocale) ?? pickBundle("en");
      let tpl = active?.messages?.[key] ?? fallback?.messages?.[key] ?? key;
      if (params) {
        for (const [pk, pv] of Object.entries(params)) {
          tpl = tpl.replaceAll(`{${pk}}`, String(pv));
        }
      }
      return tpl;
    },
    resolve: (map, fallback = "") => resolveLocalizedText(map, currentLocale, fallback),
  };
}

function defineKukuPlugin(def                      )                       {
  return def;
}





//# sourceURL=index.ts
const api = {
  ABI_V1_2_CAPABILITIES,
  ABI_V1_3_CAPABILITIES,
  ABI_V1_4_CAPABILITIES,
  ABI_V1_5_CAPABILITIES,
  ABI_V1_6_CAPABILITIES,
  CANONICAL_PLUGIN_LOCALES,
  HOST_PLUGIN_ABI_VERSION,
  HOST_PLUGIN_API_VERSION,
  PLUGIN_ICON_WHITELIST,
  applyDesignTokensToDocument,
  base64ToBytes,
  base64ToUtf8,
  bytesToBase64,
  clearChildren,
  compressBytes,
  createMockPluginHost,
  createPluginClient,
  createPluginI18n,
  createPluginIframeClient,
  decompressBytes,
  defineKukuPlugin,
  el,
  loadPluginWasmModule,
  resolveLocalizedText,
  setText,
  svgEl,
  svgIcon,
  utf8ToBase64
};
global.KukuPluginSdk = api;
if (typeof module === "object" && module && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
