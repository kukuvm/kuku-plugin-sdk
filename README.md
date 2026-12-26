# `kuku-plugin-sdk` (`Apache-2.0`) — ABI v1.6.0

Standalone, zero-runtime-dependency SDK, JSON Schema, Rust crate (`std` + `no_std`/`alloc` WASM), Node 22+ CLI, 8 reference examples, and full developer documentation suite for building **KuKu Remote** plugins.

## Contents

- [`abi/manifest.schema.json`](./abi/manifest.schema.json) — Official JSON Schema (`schema_version: 1`, `host_plugin_api: 1`, `declared_domains`, wildcard `net.https:*`).
- [`ts-sdk/`](./ts-sdk/) — `@kuku-remote/plugin-sdk` **ABI v1.6.0** complete implementation:
  - All **120** capability methods + `plugin.error` (`121` methods) and all **21** typed `PluginEventPayloadMap` events.
  - `createPluginClient()` + `sdk.bootstrap({ autoReady, autoHeight, catchUncaughtErrors })` with one-time `event.host.ready` handshake.
  - `dom.ts` (`el`, `svgEl`, `svgIcon`, `clearChildren`, `setText`) for zero-`innerHTML` CSP compliance.
  - `binary.ts` (`bytesToBase64`, `base64ToBytes`, `utf8ToBase64`, `base64ToUtf8`, `compressBytes`, `decompressBytes`, `loadPluginWasmModule`).
  - Full `createMockPluginHost()` covering every single ABI v1.6.0 namespace.
  - `kuku-ui.css` light/dark host Design Token stylesheet.
- [`rust-sdk/`](./rust-sdk/) — Zero-dependency Rust crate (`v0.2.0`):
  - `#![cfg_attr(not(feature = "std"), no_std)]` (`default = ["std"]`, `std = []`).
  - All **121** `METHOD_*` constants, **21** `EVENT_*` constants, `ALLOWED_SLOT_IDS`, `PLUGIN_ICON_WHITELIST`, `MAX_STORAGE_JSON_BYTES`, `validate_storage_key()`, `validate_capability_scope()`, `validate_declared_domain()`.
  - `pub mod wasm` + `kuku_wasm_export!` macro for Tier 2B `wasm32-unknown-unknown` guests.
  - `pub mod sidecar` (`SidecarFrame`, `HeartbeatWatchdog`, `SidecarRunner`, `serve_stdio`) for Tier 3 native sidecars.
- [`cli/kuku-plugin.mjs`](./cli/kuku-plugin.mjs) — Zero-dependency Node ESM CLI (`init`, `keygen`, `dev`, `lint`, `verify`, `pack --sign-key`, `i18n-extract`, `i18n-check`, `publish`).
- [`scripts/build-sdk.mjs`](./scripts/build-sdk.mjs) — Emits `dist/index.js`, `dist/index.d.ts`, `dist/kuku-plugin-sdk.browser.mjs`, and `dist/kuku-plugin-sdk.umd.js`.
- [`examples/`](./examples/) — 8 lint-clean reference plugins:
  - [`abi-v1-2-showcase/`](./examples/abi-v1-2-showcase/) — Themes, cursors, gestures, notifications, snapshots, floating docks, QoS, binary streams.
  - [`tier1-declarative-presets/`](./examples/tier1-declarative-presets/) — Zero-code Tier 1 (`settings_schema` + `theme.pack` + `data/presets.json` + `store_bundled`).
  - [`tier2a-abi-v1-6-workspace/`](./examples/tier2a-abi-v1-6-workspace/) — Tier 2A workspace (`kuku-ui.css`, zero-`innerHTML`, `devices.listInventory`, `storage.*`, `MockPluginHost` test).
  - [`tier2b-wasm-digest/`](./examples/tier2b-wasm-digest/) — Tier 2B Rust `no_std + alloc` `kuku_wasm_export!` guest + UI + unit test.
  - [`tier3-sidecar-agent/`](./examples/tier3-sidecar-agent/) — Tier 3 official Rust `serve_stdio` sidecar + `cargo test`.
  - [`keymap-preset-studio/`](./examples/keymap-preset-studio/) — `dev.example.keymap-studio` keymap preset switching, opacity control, and offline `kuku-keymap://v1/` share codes (10 locales).
  - [`media-qos-tuner/`](./examples/media-qos-tuner/) — `dev.example.media-qos-tuner` codec/FPS/bitrate frontier and network policy tuner (`media.getQos` / `media.setQos` / `network.setPolicy`, 10 locales).
  - [`power-wol-console/`](./examples/power-wol-console/) — `dev.example.power-wol-console` device inventory, AEAD `secret` schema fields, and LAN Wake-on-LAN validation (10 locales).

## Developer Documentation Suite (`docs/`)

1. [01 — Quickstart](./docs/01-QUICKSTART.md)
2. [02 — Manifest Schema & Capabilities](./docs/02-MANIFEST-AND-CAPABILITIES.md)
3. [03 — Complete ABI v1.6.0 API Reference](./docs/03-ABI-V1-6-API-REFERENCE.md)
4. [04 — UI Sandbox, CSP & Design Tokens](./docs/04-UI-SANDBOX-CSP-AND-DESIGN-TOKENS.md)
5. [05 — WASM (Tier 2B) & Sidecar (Tier 3) Guide](./docs/05-WASM-AND-SIDECAR-GUIDE.md)
6. [06 — CLI & Offline Testing Guide](./docs/06-CLI-AND-TESTING-GUIDE.md)
7. [07 — Security Gates & App Store Compliance](./docs/07-SECURITY-GATES-AND-STORE-COMPLIANCE.md)
8. [08 — Publishing, Marketplace & Kill-Switch](./docs/08-PUBLISHING-AND-MARKETPLACE.md)

## Quickstart (`init -> keygen -> dev -> lint -> pack --sign-key -> verify`)

```bash
node kuku-plugin-sdk/cli/kuku-plugin.mjs init ui-sandbox ./my-plugin --id dev.acme.notes --name "Notes"
node kuku-plugin-sdk/cli/kuku-plugin.mjs keygen ./dev-key
node kuku-plugin-sdk/cli/kuku-plugin.mjs dev ./my-plugin --port 4173
node kuku-plugin-sdk/cli/kuku-plugin.mjs lint ./my-plugin
node kuku-plugin-sdk/cli/kuku-plugin.mjs pack ./my-plugin -o ./dev.acme.notes-1.0.0.kpk --sign-key ./dev-key.pem
node kuku-plugin-sdk/cli/kuku-plugin.mjs verify ./dev.acme.notes-1.0.0.kpk --pubkey ./dev-key.pub.hex
```

## Verification

```bash
npm --prefix kuku-plugin-sdk run typecheck
npm --prefix kuku-plugin-sdk run build
npm --prefix kuku-plugin-sdk test
cargo clippy --manifest-path kuku-plugin-sdk/rust-sdk/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path kuku-plugin-sdk/rust-sdk/Cargo.toml
cargo check --manifest-path kuku-plugin-sdk/rust-sdk/Cargo.toml --no-default-features
```
