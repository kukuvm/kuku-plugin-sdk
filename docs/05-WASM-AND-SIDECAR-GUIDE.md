# 05 — WASM (Tier 2B) & Sidecar (Tier 3) Guide

The zero-dependency Rust crate [`kuku-plugin-sdk`](../rust-sdk/) supports both **Tier 2B WASM guests** (`--no-default-features`, `no_std + alloc`) and **Tier 3 native sidecars** (default `std` feature).

## 1. Tier 2B: `wasm32-unknown-unknown` Guest Modules

Tier 2B plugins execute WebAssembly inside the sandboxed UI iframe — safe for third-party community plugins and eligible for App Store builds.

### Cargo Setup

```toml
[package]
name = "my_plugin_wasm"
version = "0.1.0"
edition = "2024"
license = "Apache-2.0"

[lib]
crate-type = ["cdylib", "rlib"]

[dependencies]
kuku-plugin-sdk = { path = "../../rust-sdk", default-features = false }
```

### Exporting the Standard Linear-Memory ABI

Invoke `kuku_wasm_export!()` once per crate to export `kuku_alloc`, `kuku_free`, `kuku_result_ptr`, and `kuku_result_len`:

```rust
#![cfg_attr(all(target_arch = "wasm32", not(test)), no_std)]
extern crate alloc;

use kuku_plugin_sdk::kuku_wasm_export;
use kuku_plugin_sdk::wasm;

kuku_wasm_export!();

#[unsafe(no_mangle)]
pub extern "C" fn digest_hex(ptr: *const u8, len: usize) -> i32 {
    let bytes = unsafe { wasm::slice_from_raw(ptr, len) };
    let out = alloc::format!("len={}", bytes.len());
    wasm::set_result_str(&out);
    0
}
```

### Calling from UI via `loadPluginWasmModule`

```ts
import { loadPluginWasmModule } from "@kuku-remote/plugin-sdk";

const { instance } = await loadPluginWasmModule("./plugin.wasm");
const ex = instance.exports as {
  memory: WebAssembly.Memory;
  kuku_alloc: (len: number) => number;
  kuku_free: (ptr: number, len: number) => void;
  kuku_result_ptr: () => number;
  kuku_result_len: () => number;
  digest_hex: (ptr: number, len: number) => number;
};

const bytes = new TextEncoder().encode("hello");
const ptr = ex.kuku_alloc(bytes.length);
new Uint8Array(ex.memory.buffer, ptr, bytes.length).set(bytes);
ex.digest_hex(ptr, bytes.length);
const result = new TextDecoder().decode(
  new Uint8Array(ex.memory.buffer, ex.kuku_result_ptr(), ex.kuku_result_len())
);
ex.kuku_free(ptr, bytes.length);
```

See the full working example at [`examples/tier2b-wasm-digest/`](../examples/tier2b-wasm-digest/).

---

## 2. Tier 3: Native Sidecar Processes (`std`)

> [!WARNING]
> **Official / Approved Only:** Gate 5 (`gate5_native_binary_block`) rejects `runtime_tier: 3` and native binaries (`.exe`, `.dll`, `.so`, `.dylib`, `.dex`, `.sys`, `.node`, PE/ELF/Mach-O magic headers) from third-party packages. Tier 3 plugins are **never** included in App Store builds (`store.json`).

### Framing Protocol (`SidecarFrame`)

- Every message on `stdin`/`stdout` is a **4-byte big-endian unsigned length prefix** followed by UTF-8 JSON-RPC 2.0 bytes.
- Hard frame ceiling: `MAX_SIDECAR_FRAME_BYTES = 4 MiB`.
- Zero-length frames, oversized frames, and invalid UTF-8 are immediately rejected.

### Server Loop (`sidecar::serve_stdio`)

`SidecarRunner` automatically:
1. Updates `HeartbeatWatchdog` on every incoming frame.
2. Replies with `{ ok: true, abiVersion: "1.6.0" }` to `"sidecar.ping"` and `"host.heartbeat"`.
3. Replies with `{ ok: true, stopping: true }` and exits cleanly on `"sidecar.shutdown"`.
4. Dispatches all other JSON-RPC 2.0 calls to your handler closure.

```rust
use std::time::Duration;
use kuku_plugin_sdk::sidecar::{extract_json_string, json_quote, serve_stdio};

fn main() -> std::io::Result<()> {
    serve_stdio(Duration::from_secs(15), |method, raw| match method {
        "agent.echo" => {
            let text = extract_json_string(raw, "text").unwrap_or_default();
            Ok(format!(r#"{{"echo":{}}}"#, json_quote(&text)))
        }
        other => Err((-32601, format!("unsupported method: {other}"))),
    })
}
```

See the complete tested example at [`examples/tier3-sidecar-agent/`](../examples/tier3-sidecar-agent/).

---

## 3. Shared `no_std + alloc` Validators

Both WASM guests and native sidecars can reuse:
- `validate_ext_schema(plugin_id, schema)`
- `validate_storage_key(key)`
- `validate_capability_scope(scope)` (supports `ui.ime`, `ui.hud.layout`, `stage.viewport`, `input.policy:{read,write}`, `input.speech`, wildcard `net.https:*.example.com`)
- `validate_declared_domain(domain)`
- `validate_fs_path(path)`
- `validate_theme_token_name(token)`
- `validate_slot_plain_text(raw, max_chars)`
- `validate_https_egress_url(url, allowed_domains)`
