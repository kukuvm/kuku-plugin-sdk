# 02 — Manifest Schema & Capability Scopes

> **Schema File:** [`abi/manifest.schema.json`](../abi/manifest.schema.json) (`schema_version: 1`, `host_plugin_api: 1`)

Every KuKu Remote plugin starts with a strict `manifest.json` at the archive root. Unknown top-level properties are rejected (`additionalProperties: false`).

## 1. Identity & Versioning Rules

| Field | Rule |
|---|---|
| `schema_version` | Constant integer `1`. |
| `id` | **Official:** `kuku.<slug>` (requires `trust_tier: "official"`). **Third-party:** `dev.<handle>.<slug>` (`trust_tier: "verified"` or `"local_dev"`). Lowercase `[a-z0-9-]`, max 64 chars. |
| `version` | Strict 3-segment SemVer **`X.Y.Z`** (decoupled from the host app's 4-segment `X.Y.Z.BBB`). |
| `publisher` | Publisher handle/organization (1–64 chars). |
| `trust_tier` | `"official"` · `"verified"` · `"local_dev"`. |
| `runtime_tier` | `1` (declarative), `2` (sandbox UI / WASM), or `3` (sidecar — **official only**). |
| `topology` | `"controller_only"` · `"host_only"` · `"dual_peer"`. |
| `min_app_semver` | Minimum host base SemVer `X.Y.Z` (e.g. `"0.1.9"`). |
| `host_plugin_api` | Integer `1` for ABI `1.x`. |
| `category` | `"ops"` · `"display"` · `"input"` · `"security"`. |
| `license` | SPDX identifier (`"Apache-2.0"`, `"MIT"`, `"BSD-3-Clause"`, `"ISC"`, `"MPL-2.0"`, `"GPL-3.0-only"`, `"LGPL-3.0-only"`, `"Unlicense"`, `"CC0-1.0"`, etc.). |

## 2. Optional Fields

- `activation_events?: string[]` — e.g. `["onSlot:nav.workspace", "onSlot:settings.section"]`.
- `search_keywords?: string[]` — injected into Settings global search only while the plugin is enabled.
- `declared_domains?: string[]` — exact or wildcard HTTPS hostnames matching `^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$`. Cross-checked against `net.https:*` permissions and SSRF rules by `kuku-plugin lint`.
- `min_os_version?: { windows?, macos?, linux_glibc? }` — optional floor constraints.
- `repository_url?: string`, `support_url?: string` — must use `https://` (`<= 256` chars).
- `i18n?: { default_locale?, locales_dir?, supported_locales? }` — points to drop-in `locales/<locale>.json` bundles.

## 3. Supported Platforms (`supported_platforms`)

At least one unique value from:
`windows`, `macos`, `linux`, `android_full`, `android_controller`, `android_agent`, `ios`, `web`, `lite`, `store_bundled`.

> [!NOTE]
> Official plugins included in App Store builds (`kuku-plugins/profiles/store.json`) **must** declare `"store_bundled"`.

## 4. Required Localization, Guide & Changelog

Every `manifest.json` must provide plain-text (no HTML `<` `>` or control chars) entries with at least `"en"`:

- `display_name`: `1..=120` chars per locale.
- `description`: `1..=400` chars per locale.
- `guide`: `{ summary, sections }` with `1..=12` sections (`id` matching `^[a-z][a-z0-9_-]{0,47}$`, `title` `1..=80`, `body` `1..=2000` multiline `\n` allowed).
- `changelog`: `1..=50` entries (`version` `X.Y.Z`, `date` `YYYY-MM-DD`, `changes` `1..=20` items with `type` in `feat | fix | perf | security | docs | breaking | chore`). **Must include an entry matching `manifest.version`.**

The 10 canonical locales enforced by `--strict-locales` are:
`en`, `zh-CN`, `zh-TW`, `ja`, `es`, `de`, `pt-BR`, `ru`, `ko`, `fr`.

## 5. Extension Slots (`slots`)

Allowed `slots[].id` values (8):
- `settings.section`
- `stage.toolbar`
- `stage.overlay`
- `stage.sidebar`
- `device.action`
- `nav.workspace`
- `floating.panel`
- `theme.pack`

Slot `mode`: `"schema_auto"` | `"custom_panel"` | `"entry"`.

Slot `ui` metadata:
- `label` (required, plain text `1..=24` chars, `"en"` required)
- `short_label` (optional, `1..=10` chars)
- `tooltip` (optional, `1..=80` chars)
- `icon` (optional, one of the 37 approved Lucide names in `PLUGIN_ICON_WHITELIST`)
- `action`: `open_floating` | `open_drawer` | `open_modal` | `open_workspace` | `toggle` | `command`
- `order`: `0..=1000`
- `pin_priority`: `auto` | `primary` | `overflow`
- `when`: `{ session?: "any" | "connected" | "disconnected", platforms?: ["desktop"|"mobile"|"web"], host_os?: ["windows"|"macos"|"linux"|"android"|"ios"|"harmony"] }`
- `floating`: `{ width?: 240..720, height?: 220..760 }`
- `drawer`: `{ width?: 280..520 }`

## 6. Approved Capability Scopes (`permissions`)

| Scope | Grants |
|---|---|
| `storage.local` | `config.*` and `storage.{getJson,setJson}` (256 KiB cap) |
| `ui.settings` / `ui.toolbar` / `ui.workspace` | UI toasts, floating docks, slot state, `hostControl.*`, fullscreen |
| `ui.notifications` | `notifications.send` (rate-limited: 3 per 6 s) |
| `ui.ime` | `ime.{show,hide,getState}` |
| `ui.hud.layout` | `hud.{getPolicy,setPolicy}` and `hud.dock.*` |
| `device.list:read` | `devices.{list,listInventory,getActive}` (and prerequisite for remote `fs.*`, `apps.*`, `portMapping.*`, `virtualDisplay.*`) |
| `session.lifecycle:read` | `session.getState`, `devices.controlTarget` (with `krp.ext:send`) |
| `session.frame:snapshot` | `session.snapshotFrame` (2/s), `devices.captureThumbnail` (max 6 concurrent, 400 ms per target) |
| `session.input:inject` | `session.injectInput` (max 30/s; emergency-stop guarded) |
| `gesture.bind` | `gesture.{register,unregister,list}` |
| `stage.cursor` | `stage.{setCursor,resetCursor}` |
| `stage.viewport` | `stage.{getViewport,setViewport}` |
| `input.policy:read` / `input.policy:write` | `input.{getPolicy,setPolicy}` |
| `input.speech` | `speech.{startRecognition,stopRecognition}` |
| `theme.write` | `theme.{register,apply,reset,setHostGuardStyle,resetHostGuardStyle}` |
| `network.policy:read` / `network.policy:write` | `network.{getStats,getPolicy,setPolicy}` |
| `media.qos:write` | `media.setQos` |
| `krp.ext:send` | `ext.send` (namespaced to `ext.plugin.<id>.*`) & peer bridges |
| `krp.stream:binary` | `ext.sendBinary`, `stream.{open,write,close}` |
| `clipboard:readwrite` | Cross-device clipboard sync workflows |
| `fs.scoped:<scope>` | Scoped filesystem access (e.g. `fs.scoped:readwrite`, `fs.scoped:readonly`) |
| `net.https:<domain>` | Outbound HTTPS proxy (`api.example.com` or `*.example.com`); SSRF-blocked |

### Permanently Forbidden Core Prefixes

Requests starting with any of the following are **hard-rejected** at Gate 4:
`account.`, `e2ee.`, `pin.`, `totp.`, `antifraud.`, `ota.`, `service.`, `keyhook.`.

## 7. Declarative Settings Schema (`settings_schema`)

Each field requires `key` (`^[a-z][a-z0-9_]*$`), `type` (`boolean | select | number | string | hotkey | secret`), `scope` (`controller | host | shared`), `default`, and `label`.

Fields marked `"type": "secret"` are stored AEAD-encrypted by the host in `plugins/secrets/<id>.enc` and are **automatically stripped** from `config.get()` responses inside sandbox iframes.
