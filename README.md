# `kuku-plugin-sdk` (`Apache-2.0`)

Standalone open-source SDK and zero-dependency CLI for building **KuKu Remote** plugins without depending on the internal host client codebase.

## Contents

- `abi/manifest.schema.json` — Official JSON Schema for `manifest.json` (`schema_version = 1`, `host_plugin_api = 1`).
- `ts-sdk/` — `@kuku-remote/plugin-sdk`: TypeScript **ABI v1.6.0** contracts, `createPluginIframeClient()` JSON-RPC 2.0 sandbox bridge, and `createMockPluginHost()` for offline unit tests.
- `rust-sdk/` — Zero-dependency Rust crate for `Tier 3` sidecar length-prefixed JSON-RPC framing (`SidecarFrame`), `HeartbeatWatchdog`, canonical ABI v1.2 method constants, `validate_ext_schema()`, `validate_capability_scope()`, `validate_fs_path()`, `validate_theme_token_name()`, and `validate_https_egress_url()`.
- `cli/kuku-plugin.mjs` — Zero-dependency Node ESM CLI (`init`, `keygen`, `lint`, `pack --sign-key`, `dev`, `publish`).
- `examples/abi-v1-2-showcase/` — Lint-clean reference plugin exercising themes, cursors, mouse long-press & 3-finger gestures, notifications, snapshots, floating windows, P2P/QoS policies, and compressed binary streams.

## Host ↔ Plugin ABI v1.6.0 Method Matrix

| Namespace / Methods | Required Permission Scope | Purpose & Security Guard |
|---|---|---|
| `host.info` | *(always allowed)* | Returns `host_plugin_api`, `abi_version` (`1.6.0`), `app_version`, `platform`, `locale`, `theme`, granted scopes & capabilities |
| `i18n.getBundle` | *(always allowed)* | Returns the active/requested `locales/<locale>.json` bundle merged with manifest docs (guaranteed `"en"` fallback) |
| `plugin.getDocs` | *(always allowed)* | Returns localized `guide` (summary + sections) and `changelog` timeline for the current or requested locale |
| `config.{get,set,reset}` | `storage.local` or `ui.settings` | Isolated per-plugin JSON config (secrets never exposed to sandbox iframes) |
| `storage.{getJson,setJson}` | `storage.local` | ABI 1.5 structured JSON storage (256 KiB cap, safe key validation) with bidirectional host sync (`event.storage.changed`) |
| `devices.{listInventory,captureThumbnail,connect,openSession,controlTarget}` | `device.list:read` (+ `ui.workspace` / `session.frame:snapshot` / `krp.ext:send`) | ABI 1.5 workspace API powering standalone `kuku.screen-wall`: sanitized device inventory, bounded dHash live thumbnails, connect, open control/view/terminal/transfer sessions, VM/AMOLED controls |
| `ui.setWindowFullscreen` | `ui.workspace` | Toggle or set host window fullscreen state (`{ fullscreen }`) |
| `ui.{toast,openSlot,openFloating,closeFloating,setFloatingBounds}` | `ui.settings` / `ui.workspace` / `ui.toolbar` | Host toast, workspace navigation, and draggable cross-page **`floating.panel`** dock (ideal for AI chat overlays) |
| `notifications.send` | `ui.notifications` | OS notification (with in-app toast fallback), rate-limited to 3 per 6s per plugin |
| `theme.{list,register,apply,reset}` | `theme.write` *(mutations)* | Safe CSS custom-property token packs (18 allowlisted `--*` tokens, blocks `url()` / `;` / CSS injection) |
| `devices.{list,getActive}` | `device.list:read` | Sanitized connected host/target summaries (zero tokens or secrets) |
| `session.{getState,snapshotFrame,injectInput,emergencyStop}` | `session.lifecycle:read` / `session.frame:snapshot` / `session.input:inject` | Live session state, canvas snapshots (max 2/s), remote input injection incl. `mouse_long_press` & `trackpad_gesture` (max 30/s) + emergency-stop pill |
| `stage.{setCursor,resetCursor}` | `stage.cursor` | Custom remote cursor (`crosshair`, `spotlight`, `ring`, sanitized `custom_svg` data URI) |
| `stage.{getViewport,setViewport}` | `stage.viewport` | Controlled stage zoom/pan/fitMode read/write/reset (`event.stage.viewportChanged`) |
| `input.{getPolicy,setPolicy}` | `input.policy:read` / `input.policy:write` | Independent left/right/wheel toggles, custom `rightLongPressMs` (200–3000ms), `disableBuiltinLongPress`, global/host persistence |
| `ime.{show,hide,getState}` | `ui.ime` | Controlled soft keyboard visibility bridge (`event.ime.visibilityChanged`) |
| `speech.{startRecognition,stopRecognition}` | `input.speech` | Controller-side speech-to-text bridge (`event.speech.result`; Android native `SpeechRecognizer` / Web fallback) |
| `hud.{getPolicy,setPolicy}` & `hud.dock.{getLayout,setLayout,reset}` | `ui.hud.layout` | Declarative HUD policy (`showImeHint`, `showImeShortcutBar`, `decoupleSystemIme`, `keepSideDockOnIme`, `topBarLeftAction`) & dock edge/order/hidden layout |
| `event.stage.cursorShapeChanged` | *(host push)* | Normalized remote cursor shape (`default`, `ibeam`, `pointer`, `resize`, `crosshair`, `move`, `wait`, `not_allowed`, `hidden`) |
| `gesture.{register,unregister,list}` | `gesture.bind` | Mouse long-press (`holdMs` 250–3000ms + progress ring), 2/3-finger tap & 3-finger swipe bindings |
| `network.{getStats,getPolicy,setPolicy}` | `network.policy:read` / `network.policy:write` | Read-only RTT/path stats & clamped P2P/relay fallback preference tuning |
| `media.{getQos,setQos}` | `media.qos:write` *(mutations)* | Clamped bitrate/FPS/codec/data-compression preference tuning |
| `fs.{listLocal,listRemote,createLocalDir,createRemoteDir,deleteLocal,deleteRemote,pushFile,pullFile,getWorkspaceState,selectTarget,enqueueTransfers,clearFinishedTransfers,pickUploadFiles,requestAllFilesPermission,rememberDir}` | `fs.scoped:*` / `fs.scoped:readwrite` (+ `device.list:read`) | ABI 1.6 dual-pane file workspace, background transfer queue bridge & `..` / `\0` path traversal blocking |
| `apps.{getState,selectTarget,refresh,launch,pinShortcut,downloadWebClip,pickApk,inspectApk,installApk}` | `device.list:read` + `krp.ext:send` | ABI 1.6 remote Android app launcher, shortcut/WebClip & APK package inspector/installer bridge |
| `portMapping.{getState,selectDevice,connectTunnelOnly,upsertRule,deleteRule,toggleRule,probeTarget,pickFreePort,closeEphemeral,openLocalHttp,triggerRemoteUpgrade}` | `device.list:read` + `krp.ext:send` | ABI 1.6 TCP `-L` & dynamic SOCKS5 `-D` tunnel management (loopback-only browser launch) |
| `virtualDisplay.{getState,launch,openRemoteToAuth,dismissError}` | `device.list:read` + `krp.ext:send` | ABI 1.6 headless VDD & wireless extended second display launcher |
| `powerControl.{getState,wakeDevice,setHostWol,inspectHostWol,applyHostWolSetup}` | `ui.settings` / `device.list:read` (+ `krp.ext:send` for wake) | ABI 1.6 Wake-on-LAN dispatcher & host NIC WoL readiness inspector |
| `keymap.{getState,activatePreset,disableActive,importShareCode,exportShareCode}` | `storage.local` / `ui.settings` | ABI 1.6 touch keymap preset activation & offline `kuku-keymap://v1/` share-code bridge |
| `hostControl.{getState,setPolicy,openSurface,copyText}` | `ui.*` | ABI 1.6 zero-secret host policy bridge & trusted native security/settings surface handoff |
| `ext.{send,sendBinary}` & `stream.{open,write,close}` | `krp.ext:send` / `krp.stream:binary` | Namespaced KRP messages (`ext.plugin.<id>.*`) & multiplexed streams (max 8/plugin, 1 MiB/write, optional gzip/deflate) |
| `net.fetch` | `net.https:<domain>` | HTTPS-only outbound proxy enforcing declared domain allowlist + SSRF blocking (localhost/private/loopback/credentials) |
| `event.{theme,locale,devices}.changed`, `event.device.{online,offline}`, `event.session.{connected,disconnected}`, `event.stage.pointer`, `event.gesture.triggered`, `event.ext.received`, `event.stream.data` | *(host push)* | Real-time lifecycle & interaction notifications |

## Quickstart (`init -> keygen -> dev -> lint -> pack --sign-key -> publish`)

```bash
node kuku-plugin-sdk/cli/kuku-plugin.mjs init ui-sandbox ./my-plugin --id dev.acme.notes --name "Notes"
node kuku-plugin-sdk/cli/kuku-plugin.mjs keygen ./dev-key
node kuku-plugin-sdk/cli/kuku-plugin.mjs dev ./my-plugin --port 4173
node kuku-plugin-sdk/cli/kuku-plugin.mjs lint ./my-plugin
node kuku-plugin-sdk/cli/kuku-plugin.mjs pack ./my-plugin -o ./dev.acme.notes-1.0.0.kpk --sign-key ./dev-key.pem
```

## Standard i18n, User Guide (`guide`), and Changelog (`changelog`)

Every plugin `manifest.json` MUST provide at least **English (`"en"`)** for:
- `display_name`, `description`, `slots[].ui.label`, and `settings_schema[].label/description` (`zh-CN` and the other 8 canonical locales are optional for community submissions).
- `guide`: `{ "summary": { "en": "..." }, "sections": [{ "id": "quick-start", "title": { "en": "..." }, "body": { "en": "..." } }] }` (1..12 plain-text sections, multiline `\n` allowed, no HTML).
- `changelog`: `[{ "version": "1.0.0", "date": "2026-12-24", "changes": [{ "type": "feat", "text": { "en": "..." } }] }]` (must include an entry matching `manifest.version`).

### Drop-in Multi-Locale Translation Workflow (`locales/<locale>.json`)

To make community plugins ready for full 10-locale official distribution (`en`, `zh-CN`, `zh-TW`, `ja`, `es`, `de`, `pt-BR`, `ru`, `ko`, `fr`):

1. Declare `"i18n": { "default_locale": "en", "locales_dir": "locales", "supported_locales": ["en"] }` in `manifest.json`.
2. Run `node kuku-plugin-sdk/cli/kuku-plugin.mjs i18n-extract ./my-plugin` to generate a translator-ready `locales/en.json` bundle.
3. Add sibling `locales/<locale>.json` files (e.g. `locales/zh-CN.json`, `locales/ja.json`) with matching keys — no code changes required.
4. Validate key parity with `node kuku-plugin-sdk/cli/kuku-plugin.mjs i18n-check ./my-plugin [--strict-locales]`.
5. Inside UI plugins, call `sdk.i18n.getBundle()` / `sdk.plugin.getDocs()` or use `createPluginI18n()` from `@kuku-remote/plugin-sdk` for deterministic 5-tier fallback (`exact -> normalized -> language family -> en -> zh-CN`).

## Developer Mode (Local `.kpk` Sideloading)

Manual installation of local `.kpk` packages is **disabled by default** for security and absent from App Store builds. On non-Store desktop/mobile builds, open **Plugin Center (`插件中心`)** and **click/tap the Plugin Center title text 7 times** (within 2.5s between taps) to toggle Developer Mode and reveal the **Install Local `.kpk`** button (persisted under `kuku_plugins_dev_mode_v1`).
