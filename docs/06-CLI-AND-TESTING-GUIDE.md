# 06 — CLI & Offline Testing Guide

The zero-dependency Node 22+ CLI at [`cli/kuku-plugin.mjs`](../cli/kuku-plugin.mjs) handles the entire plugin lifecycle.

## 1. Command Reference

| Command | Purpose |
|---|---|
| `kuku-plugin init <declarative\|ui-sandbox\|wasm\|sidecar> <dir> [--id <id>] [--name <name>]` | Scaffold a lint-clean ABI v1.6.0 plugin with `locales/{en,zh-CN}.json`. |
| `kuku-plugin keygen <out-prefix>` | Generate an Ed25519 keypair (`<prefix>.pem` mode `0600` + `<prefix>.pub.hex`). |
| `kuku-plugin dev <dir> [--port 4173]` | Run local ABI v1.6.0 preview harness (surface switcher, autoHeight, live locales, `/sdk/*` static serving). |
| `kuku-plugin lint <dir-or-kpk> [--json] [--strict-locales]` | Execute all 6 static security gates against a directory or `.kpk` archive. |
| `kuku-plugin verify <file.kpk> [--pubkey <hex-or-file>] [--json] [--strict-locales]` | Run all 6 gates + `CHECKSUMS.sha256` + `node:crypto` Ed25519 signature verification. |
| `kuku-plugin pack <dir> [-o <out.kpk>] [--sign-key <priv.pem>]` | Lint, generate deterministic sorted ZIP, write `CHECKSUMS.sha256`, and optionally sign `SIGNATURE.ed25519`. |
| `kuku-plugin i18n-extract <dir> [-o <path>]` | Generate/update `locales/en.json` from `manifest.json` while preserving existing `messages`. |
| `kuku-plugin i18n-check <dir> [--strict-locales]` | Verify schema, locale filename parity, plain-text rules, and missing keys across all locale bundles. |
| `kuku-plugin publish <file.kpk> --api <https://...> --token <jwt> [--platform any]` | Run local 6-gate lint and upload `.kpk` to `/v1/dev/plugins/<id>/releases`. |

## 2. Offline Unit Testing with `createMockPluginHost`

Every ABI v1.6.0 namespace is implemented in memory by `createMockPluginHost()` — no desktop app or browser required:

```js
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMockPluginHost } from "@kuku-remote/plugin-sdk";

describe("my plugin", () => {
  it("persists state and updates slot badge", async () => {
    const mock = createMockPluginHost("dev.acme.notes", { compact: false }, {
      hosts: [
        {
          host_id: "h1",
          host_name: "Studio Mac",
          host_platform: "macos",
          connected: true,
          online: true,
          targets: [{ id: "d0", name: "Main", status: "online", node_kind: "macos_desktop" }],
        },
      ],
    });

    await mock.storage.setJson("notes", { h1: "hello" });
    const res = await mock.storage.getJson("notes");
    assert.equal(res.value.h1, "hello");

    await mock.ui.setSlotState("nav.workspace", { badge: "1", active: true });
    assert.equal(mock.slotStates["nav.workspace"].badge, "1");
  });
});
```

## 3. Running Full SDK Verification Locally

```bash
npm --prefix kuku-plugin-sdk run typecheck
npm --prefix kuku-plugin-sdk run build
npm --prefix kuku-plugin-sdk test
cargo clippy --manifest-path kuku-plugin-sdk/rust-sdk/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path kuku-plugin-sdk/rust-sdk/Cargo.toml
cargo check --manifest-path kuku-plugin-sdk/rust-sdk/Cargo.toml --no-default-features
```

## 4. `kuku-plugin-sdk` Package Outputs

Running `npm --prefix kuku-plugin-sdk run build` emits:
- `dist/index.js` + `dist/index.d.ts` (ESM entry & TypeScript declarations)
- `dist/kuku-plugin-sdk.browser.mjs` (single-file browser ESM bundle, `@kuku-remote/plugin-sdk/browser`)
- `dist/kuku-plugin-sdk.umd.js` (classic `<script>` bundle attaching `globalThis.KukuPluginSdk`)
- `ts-sdk/kuku-ui.css` (`@kuku-remote/plugin-sdk/ui.css`)
