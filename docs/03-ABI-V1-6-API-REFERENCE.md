# 03 — Complete ABI v1.6.0 API Reference

> **Source of Truth:** `kuku-remote/src/plugins/PluginIframeSandbox.tsx` (`HOST_PLUGIN_ABI_VERSION = "1.6.0"`)  
> **SDK Coverage:** All **120** capability methods + `plugin.error` (`121` `METHOD_*` constants) and all **21** host-pushed events.

Communication uses **JSON-RPC 2.0** over `window.postMessage`:
- Request: `{ "jsonrpc": "2.0", "id": 1, "method": "host.info", "params": {} }`
- Success: `{ "jsonrpc": "2.0", "id": 1, "result": { ... } }`
- Error: `{ "jsonrpc": "2.0", "id": 1, "error": { "code": -32001, "message": "..." } }`
- Event notification: `{ "jsonrpc": "2.0", "method": "event.<name>", "params": { ... } }`

## Standard Error Codes

| Code | Meaning |
|---|---|
| `-32001` | Missing required permission scope |
| `-32002` | Policy/guardrail violation (bad `ext.plugin.<id>.*` schema, storage > 256 KiB, SSRF/egress denied) |
| `-32004` | Host bridge unavailable in current runtime/platform |
| `-32005` | Runtime execution error from host bridge or fetch |
| `-32008` | Rate limit or concurrency limit exceeded |
| `-32009` | Input injection halted by user emergency stop |
| `-32601` | Unsupported method |
| `-32602` | Invalid parameters (e.g. `..` path traversal, bad key, invalid port) |
| `-32603` | Unhandled internal host exception (recorded via `recordPluginFault`) |

## Rate Limits & Ceilings

| Resource | Limit |
|---|---|
| `session.snapshotFrame` | Max 2/s (`500 ms` min interval) |
| `devices.captureThumbnail` | Max 1 per `400 ms` per target; max `6` in-flight concurrent |
| `session.injectInput` | Max 30/s (`33 ms` min interval) |
| `notifications.send` | Max 3 notifications per `6 s` per plugin |
| `storage.setJson` | Max `256 KiB` serialized JSON; key matches `/^[a-zA-Z0-9._-]{1,64}$/` |
| `stream.*` | Max 8 open streams/plugin; 1 MiB/write; optional `gzip` / `deflate` |
| `net.fetch` | HTTPS only, `1..15 s` timeout, `2 MiB` response body cap, credentials omitted |
| `hostControl.copyText` | Max `65,536` chars |

---

## Complete Method Reference (121 Methods)

### Core, Localization, Docs & Fault Reporting (4)
| Method | Scope | Notes |
|---|---|---|
| `host.info` | *(always)* | Returns `host_plugin_api`, `abi_version` (`1.6.0`), `app_version`, `platform`, `locale`, `theme`, `plugin_id`, `granted_permissions`, `capabilities`. |
| `i18n.getBundle` | *(always)* | Loads `locales/<locale>.json` merged with manifest docs; returns `activeLocale`, `defaultLocale`, `supportedLocales`, `messages`. |
| `plugin.getDocs` | *(always)* | Returns localized `guide` and `changelog`. |
| `plugin.error` | *(always)* | Records a plugin runtime fault into the 2-Strike Crash Guardian (`{ recorded: true }`). |

### Config & Structured Storage (5)
| Method | Scope | Notes |
|---|---|---|
| `config.get` | `storage.local` or `ui.settings` | Returns isolated config JSON (strips `secret` fields). |
| `config.set` | `storage.local` or `ui.settings` | Merges `{ patch }` into isolated config JSON. |
| `config.reset` | `storage.local` or `ui.settings` | Resets config back to `settings_schema` defaults. |
| `storage.getJson` | `storage.local` | Reads `{ key, value }` from structured plugin KV storage. |
| `storage.setJson` | `storage.local` | Writes `{ key, value }` (max 256 KiB) and emits `storage.changed`. |

### UI, Floating Dock & Notifications (11)
| Method | Scope | Notes |
|---|---|---|
| `ui.toast` | `ui.*` | Shows transient host toast (`<= 300` chars). |
| `ui.openSlot` | `ui.*` | Navigates to `devices` \| `settings` \| `transfer` \| `terminal`. |
| `ui.openFloating` | `ui.*` | Opens draggable cross-page floating panel. |
| `ui.closeFloating` | *(always)* | Closes this plugin's floating panel. |
| `ui.setFloatingBounds` | *(always)* | Updates `{ x, y, width, height }` of floating panel. |
| `ui.setSlotState` | `ui.*` | Updates slot `label`, `tooltip`, `badge` (`0..999` or string), `active`, `disabled`. |
| `ui.setWindowFullscreen` | `ui.workspace` | Sets or toggles host fullscreen (`{ fullscreen }` \| `{ toggle: true }`). |
| `ui.getDesignTokens` | *(always)* | Returns `{ theme, dir, tokens }` (`--kuku-*` CSS variables). |
| `ui.reportHeight` | *(always)* | Reports desired iframe height in px for `autoHeight` containers. |
| `ui.ready` | *(always)* | Signals UI first paint ready (transitions iframe opacity `0 -> 1`). |
| `notifications.send` | `ui.notifications` | OS notification with in-app toast fallback. |

### Theme Packs & Host Guard Style (7)
| Method | Scope | Notes |
|---|---|---|
| `theme.list` | *(always)* | Lists registered theme packs. |
| `theme.register` | `theme.write` | Registers allowlisted CSS tokens + optional `hostGuard` style. |
| `theme.apply` | `theme.write` | Activates a registered theme by `themeId`. |
| `theme.reset` | `theme.write` | Restores default host theme. |
| `theme.getHostGuardStyle` | *(always)* | Reads active floating guard bar style spec. |
| `theme.setHostGuardStyle` | `theme.write` | Updates floating guard bar style (`default`/`compact`/`pill`/`card`). |
| `theme.resetHostGuardStyle` | `theme.write` | Resets guard bar style to default. |

### Devices & Workspace Inventory (7)
| Method | Scope | Notes |
|---|---|---|
| `devices.list` | `device.list:read` | Sanitized connected hosts and targets. |
| `devices.listInventory` | `device.list:read` | Full sanitized inventory (`hosts`, `cloudNodes`, `discovered`, `bookmarks`, `connectingHostIds`, `thumbnails`, `windowFullscreen`, `capabilities`). |
| `devices.getActive` | `device.list:read` | Returns `{ hostId, targetId }`. |
| `devices.captureThumbnail` | `session.frame:snapshot` + `device.list:read` | Bounded dHash thumbnail (`maxWidth` clamped `160..1280`). |
| `devices.connect` | `device.list:read` + `ui.workspace` | Initiates connection to a device. |
| `devices.openSession` | `device.list:read` + `ui.workspace` | Opens `control` \| `view_only` \| `terminal` \| `transfer` session. |
| `devices.controlTarget` | `session.lifecycle:read` + `krp.ext:send` | `start` \| `stop` \| `blackout_on` \| `blackout_off`. |

### Session, Stage, Input, IME, Speech, HUD & Gestures (22)
| Method | Scope |
|---|---|
| `session.getState` | `session.lifecycle:read` or `device.list:read` |
| `session.snapshotFrame` | `session.frame:snapshot` |
| `session.injectInput` | `session.input:inject` |
| `session.emergencyStop` | *(always)* |
| `stage.setCursor` | `stage.cursor` |
| `stage.resetCursor` | *(always)* |
| `stage.getViewport` | `stage.viewport` or `session.lifecycle:read` |
| `stage.setViewport` | `stage.viewport` |
| `input.getPolicy` | `input.policy:read` or `input.policy:write` |
| `input.setPolicy` | `input.policy:write` |
| `ime.show` / `ime.hide` / `ime.getState` | `ui.ime` |
| `speech.startRecognition` / `speech.stopRecognition` | `input.speech` |
| `hud.getPolicy` / `hud.setPolicy` | `ui.hud.layout` |
| `hud.dock.getLayout` / `hud.dock.setLayout` / `hud.dock.reset` | `ui.hud.layout` |
| `gesture.register` | `gesture.bind` |
| `gesture.unregister` / `gesture.list` | *(always)* |

### Network Policy & Media QoS (5)
| Method | Scope |
|---|---|
| `network.getStats` / `network.getPolicy` | `network.policy:read` or `network.policy:write` |
| `network.setPolicy` | `network.policy:write` |
| `media.getQos` | *(always)* |
| `media.setQos` | `media.qos:write` |

### Filesystem & Dual-Pane Transfer Bridge (15)
| Method | Scope |
|---|---|
| `fs.listLocal` | `fs.scoped:*` |
| `fs.listRemote` | `fs.scoped:*` + `device.list:read` |
| `fs.createLocalDir` / `fs.deleteLocal` | `fs.scoped:readwrite` |
| `fs.createRemoteDir` / `fs.deleteRemote` / `fs.pushFile` / `fs.pullFile` | `fs.scoped:readwrite` + `device.list:read` |
| `fs.getWorkspaceState` / `fs.clearFinishedTransfers` / `fs.rememberDir` | `ui.*` or `fs.scoped:*` |
| `fs.selectTarget` | `ui.*` + `device.list:read` |
| `fs.enqueueTransfers` | `fs.scoped:readwrite` + `device.list:read` |
| `fs.pickUploadFiles` | `fs.scoped:readwrite` or `ui.workspace` |
| `fs.requestAllFilesPermission` | `ui.*` |

### Apps Launcher & APK Bridge (9) — requires `device.list:read` + `krp.ext:send`
`apps.getState`, `apps.selectTarget`, `apps.refresh`, `apps.launch`, `apps.pinShortcut`, `apps.downloadWebClip`, `apps.pickApk`, `apps.inspectApk`, `apps.installApk`.

### Port Mapping & Tunnels (11) — requires `device.list:read` + `krp.ext:send`
`portMapping.getState`, `portMapping.selectDevice`, `portMapping.connectTunnelOnly`, `portMapping.upsertRule`, `portMapping.deleteRule`, `portMapping.toggleRule`, `portMapping.probeTarget`, `portMapping.pickFreePort`, `portMapping.closeEphemeral`, `portMapping.openLocalHttp` (loopback only: `127.0.0.1` / `localhost` / `[::1]`), `portMapping.triggerRemoteUpgrade`.

### Virtual Display (4) — requires `device.list:read` + `krp.ext:send`
`virtualDisplay.getState`, `virtualDisplay.launch`, `virtualDisplay.openRemoteToAuth`, `virtualDisplay.dismissError`.

### Power Control & WoL (5) — requires `ui.settings` or `device.list:read` (+ `krp.ext:send` for `wakeDevice`)
`powerControl.getState`, `powerControl.wakeDevice`, `powerControl.setHostWol`, `powerControl.inspectHostWol`, `powerControl.applyHostWolSetup`.

### Touch Keymap (5) — requires `storage.local` or `ui.settings`
`keymap.getState`, `keymap.activatePreset`, `keymap.disableActive`, `keymap.importShareCode`, `keymap.exportShareCode`.

### Host Control (4) — requires `ui.*`
`hostControl.getState`, `hostControl.setPolicy`, `hostControl.openSurface`, `hostControl.copyText`.

> **Official-only internal routes:** `PluginIframeSandbox.tsx` also gates `hostControl.{getBossKey,setBossKey,setBossKeyRecording,triggerBossKey}` strictly to `kuku.hotkeys` and `hostControl.{getMcpGateway,setMcpGateway}` strictly to `kuku.mcp-gateway`.

### Extension Messaging, Binary Streams & HTTPS Egress (6)
| Method | Scope | Notes |
|---|---|---|
| `ext.send` | `krp.ext:send` | Schema must start with `ext.plugin.<pluginId>.`. |
| `ext.sendBinary` | `krp.stream:binary` + `krp.ext:send` | Base64 payload + optional `gzip` / `deflate`. |
| `stream.open` | `krp.stream:binary` | Opens `{sid}__plg_<tag>` multiplexed stream. |
| `stream.write` | `krp.stream:binary` | Writes Base64 chunk (`writeBytes` supports `Uint8Array` `Transferable` + `CompressionStream`). |
| `stream.close` | *(always)* | Closes stream and frees host buffer. |
| `net.fetch` | `net.https:<domain>` | HTTPS-only outbound proxy enforcing SSRF blocklist. |

---

## Complete Event Reference (21 Host-Pushed Events)

All typed in `PluginEventPayloadMap` inside `@kuku-remote/plugin-sdk`:

| Event | Payload |
|---|---|
| `host.ready` | `{ abiVersion: string }` |
| `theme.changed` | `{ theme: string }` |
| `theme.tokensChanged` | `{ theme: string, dir: "ltr" \| "rtl", tokens: Record<string, string> }` |
| `locale.changed` | `{ locale: string, dir: "ltr" \| "rtl" }` |
| `devices.changed` | `{ count: number, activeHostId: string \| null, activeTargetId: string \| null }` |
| `device.online` | `{ hostId: string, targetId?: string \| null }` |
| `device.offline` | `{ hostId: string, targetId?: string \| null }` |
| `session.connected` | `{ hostId: string, targetId: string }` |
| `session.disconnected` | `{ hostId: string \| null, targetId: string \| null, reason?: string }` |
| `storage.changed` | `{ revision: number }` |
| `workspace.changed` | `{ revision: number }` |
| `fs.nativeDrop` | `{ kind: "drop", paths: string[] }` |
| `stage.pointer` | `{ kind: string, x: number, y: number, button?: string }` |
| `stage.viewportChanged` | `{ scale: number, panX: number, panY: number, fitMode }` |
| `stage.cursorShapeChanged` | `{ shape: PluginCursorShapeKind, css?: string }` |
| `ime.visibilityChanged` | `{ visible: boolean, heightPx: number, decoupled: boolean }` |
| `speech.result` | `{ text: string, isFinal: boolean, locale?: string, error?: string }` |
| `gesture.triggered` | `{ id: string, trigger?, x?, y? }` |
| `slot.clicked` | `{ slotId: string, active?: boolean, deviceId?, hostId?, hostOs? }` |
| `ext.received` | `{ schema: string, payload: Record<string, unknown> }` |
| `stream.data` | `{ streamId: string, dataBase64: string, bytes?: number }` |
