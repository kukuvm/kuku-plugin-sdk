# 01 — Quickstart: Build Your First KuKu Remote Plugin in 5 Minutes

> **License:** `Apache-2.0` · **Target ABI:** `1.6.0` (`host_plugin_api: 1`)

This guide walks you from zero to a signed, lint-clean `.kpk` package running inside **KuKu Remote**.

## Prerequisites

- **Node.js 22+** (zero npm runtime dependencies required; CLI uses `node:crypto`, `node:zlib`, `node:http`, and `node:test`).
- **Rust 1.85+** *(optional — only needed for Tier 2B WASM guests or Tier 3 official sidecars)*.
- A non-Store build of **KuKu Remote** (desktop, Android, or web) for local `.kpk` sideloading.

## Step 1: Choose Your Runtime Tier

| Tier | Runtime | Best For | Third-Party Allowed? | Store Eligible? |
|---|---|---|---|---|
| **Tier 1** | Declarative JSON (`settings_schema` + `theme.pack` + `data/`) | Presets, themes, lightweight config panels (also runs on `kuku-remote-lite` `cpui`) | Yes | Yes |
| **Tier 2A** | Zero-same-origin `iframe` (`sandbox="allow-scripts"`) + JSON-RPC 2.0 | Custom workspaces, toolbars, floating docks, file/app tools | Yes | Yes (if statically bundled) |
| **Tier 2B** | Tier 2A UI + `.wasm` module (`kuku_wasm_export!`) | High-speed hashing, parsing, diffing, or codecs inside WASM sandbox | Yes | Yes |
| **Tier 3** | Native child process (`SidecarFrame` over stdio) | OS-level drivers, PTY, ViGEmBus, local MCP daemons | Official / specially approved only | **No** |

## Step 2: Scaffold a Plugin

```bash
# Choose declarative | ui-sandbox | wasm | sidecar
node kuku-plugin-sdk/cli/kuku-plugin.mjs init ui-sandbox ./my-plugin \
  --id dev.acme.hello \
  --name "Hello Tool"
```

Generated layout:

```text
my-plugin/
├── manifest.json          # Schema v1 declaration, guide, changelog, permissions, slots
├── locales/
│   ├── en.json            # Required default English bundle
│   └── zh-CN.json         # Optional localized bundle
├── ui/
│   ├── index.html         # Sandboxed HTML entry
│   └── app.js             # Zero-innerHTML JSON-RPC 2.0 client
└── README.md
```

## Step 3: Preview Locally with the ABI v1.6.0 Dev Server

```bash
node kuku-plugin-sdk/cli/kuku-plugin.mjs dev ./my-plugin --port 4173
```

Open `http://127.0.0.1:4173/`. The dev harness provides:
- Surface switcher (`workspace`, `modal`, `settings`, `toolbar`).
- Live light/dark theme token push (`event.theme.tokensChanged`).
- Locale toggle (`event.locale.changed`) reading your real `locales/*.json` files.
- `slot.clicked` trigger button and auto-height (`ui.reportHeight`) preview.
- Static SDK asset serving at `/sdk/kuku-plugin-sdk.browser.mjs`, `/sdk/kuku-plugin-sdk.umd.js`, and `/sdk/kuku-ui.css`.

## Step 4: Lint, Generate Keys, Pack & Verify

```bash
# 1. Run all 6 static security gates + i18n parity check
node kuku-plugin-sdk/cli/kuku-plugin.mjs lint ./my-plugin
node kuku-plugin-sdk/cli/kuku-plugin.mjs i18n-check ./my-plugin

# 2. Generate an Ed25519 signing keypair (keep .pem secret!)
node kuku-plugin-sdk/cli/kuku-plugin.mjs keygen ./dev-key

# 3. Pack a deterministic .kpk archive and sign CHECKSUMS.sha256
node kuku-plugin-sdk/cli/kuku-plugin.mjs pack ./my-plugin \
  -o ./dev.acme.hello-1.0.0.kpk \
  --sign-key ./dev-key.pem

# 4. Verify archive integrity, all 6 gates, and Ed25519 signature
node kuku-plugin-sdk/cli/kuku-plugin.mjs verify ./dev.acme.hello-1.0.0.kpk \
  --pubkey ./dev-key.pub.hex
```

## Step 5: Sideload in KuKu Remote (Developer Mode)

For security, manual `.kpk` installation is **hidden by default** and physically absent from App Store builds:

1. Open **Settings → Plugin Center (`插件中心`)**.
2. **Click/tap the Plugin Center title text 7 times** (within 2.5 seconds between taps).
3. Developer Mode unlocks the **Install Local `.kpk`** button (persisted under `kuku_plugins_dev_mode_v1`).
4. Select `dev.acme.hello-1.0.0.kpk` and enable it!

## Next Steps

- [02 — Manifest & Capabilities](./02-MANIFEST-AND-CAPABILITIES.md)
- [03 — Complete ABI v1.6.0 API Reference](./03-ABI-V1-6-API-REFERENCE.md)
- [04 — UI Sandbox, CSP & Design Tokens](./04-UI-SANDBOX-CSP-AND-DESIGN-TOKENS.md)
- [05 — WASM (Tier 2B) & Sidecar (Tier 3) Guide](./05-WASM-AND-SIDECAR-GUIDE.md)
