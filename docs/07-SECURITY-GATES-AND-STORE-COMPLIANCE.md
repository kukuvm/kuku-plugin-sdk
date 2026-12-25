# 07 — Security Gates & App Store Compliance

Every `.kpk` archive undergoes **6 deterministic static security gates** inside `kuku-plugin lint`, `kuku-plugin verify`, `kuku-plugin pack`, and the KuKu Cloud Plugin Marketplace registry verifier.

## 1. The 6 Security Gates

| Gate | Rule Enforced |
|---|---|
| **Gate 1 — Archive Bounds** | Max `15 MiB` compressed, max `40 MiB` uncompressed, max `256` entries, zero symlinks, zero `..`/absolute/drive-letter entry paths, **max 40× compression ratio** when uncompressed > `1 MiB` (zip-bomb guard). |
| **Gate 2 — Trojan Source / Bidi** | Rejects Unicode Bidi override/isolate (`U+202A..202E`, `U+2066..2069`) and zero-width chars (`U+200B..200F`, `U+FEFF`) across all text files. |
| **Gate 3 — Dynamic Eval, DOM Sinks & Egress** | Rejects `eval(`, `new Function(`, `.innerHTML`, `.outerHTML`, and `document.write(`. Rejects cleartext `http://` / `ws://` (except `localhost`/`127.0.0.1` and exact W3C XML/SVG namespace strings `http://www.w3.org/2000/svg`, `http://www.w3.org/1999/xhtml`, `http://www.w3.org/1999/xlink`). Every `https://` / `wss://` host must match `declared_domains` / `net.https:*`. |
| **Gate 4 — Manifest & Scopes** | Validates `schema_version: 1`, `host_plugin_api: 1`, SemVer `X.Y.Z`, `id` vs `trust_tier` (`kuku.*` vs `dev.<handle>.*`), ABI v1.6.0 capability allowlist, forbidden core prefixes (`account.`, `e2ee.`, `pin.`, `totp.`, `antifraud.`, `ota.`, `service.`, `keyhook.`), `declared_domains <-> net.https:*` cross-check, SSRF blocklist (RFC 1918/loopback/link-local/`localhost`/`.local`/`.internal`), `guide`, `changelog`, slot plain-text UI rules, and `locales/*.json` bundles. |
| **Gate 5 — Native Binary Block** | Third-party packages (`trust_tier != "official"`) cannot declare `runtime_tier: 3` and cannot contain `.exe`, `.dll`, `.so`, `.dylib`, `.dex`, `.sys`, `.node`, or disguised `PE/MZ`, `ELF`, `Mach-O`, or `DEX` magic bytes. |
| **Gate 6 — Integrity, License & Signature** | Validates SPDX license allowlist, exact SHA-256 coverage of every archive file in `CHECKSUMS.sha256`, and Ed25519 signature (`SIGNATURE.ed25519`, 128 hex chars over raw `CHECKSUMS.sha256` bytes) when `--pubkey` is provided. |

## 2. Runtime Crash Resilience (2-Strike Guardian)

- Uncaught plugin exceptions and `plugin.error` reports increment a per-plugin fault counter.
- Repeated crashes within the fault window automatically quarantine (`quarantined: true`) the offending plugin without affecting the host client or sibling plugins.
- Emergency stop (`session.emergencyStop`) immediately halts any `session.injectInput` loop.

## 3. Dual-Track App Store Compliance

KuKu Remote builds from a single monorepo using 3 build profiles (`kuku-plugins/profiles/`):

| Profile | Channel | Version Format | Dynamic `.kpk` Downloader | Bundled Plugins |
|---|---|---|---|---|
| `minimal.json` | Website (`kukuvm.com`) | `X.Y.Z.BBB` | Enabled (official Ed25519 pinned) | `0` (clean core) |
| `store.json` | App Store / Play / MS Store | `X.Y.Z` | **Physically compiled out** | **12** audited compliant plugins |
| `offline-full.json` | Enterprise air-gapped | `X.Y.Z.BBB` | Optional off | **17** official plugins |

All bundled store plugins must:
1. Declare `"store_bundled"` in `manifest.json` (`supported_platforms`).
2. Be `runtime_tier: 1` or `2` (zero Tier 3 native binaries).
3. Pass `scripts/check-store-compliance.py` (0 dynamic code downloader symbols, 0 OTA updater symbols, 0 prohibited marketplace/credit copy).
