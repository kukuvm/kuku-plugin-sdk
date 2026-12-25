# 08 — Publishing, Marketplace & Kill-Switch Operations

## 1. Community Developer Publishing Flow

1. Register a developer handle on KuKu Cloud (`dev.<handle>.*` namespace reservation).
2. Generate and securely back up your Ed25519 signing key:
   ```bash
   node kuku-plugin-sdk/cli/kuku-plugin.mjs keygen ~/.kuku-keys/dev-signing
   ```
3. Run strict checks before packing:
   ```bash
   node kuku-plugin-sdk/cli/kuku-plugin.mjs lint ./my-plugin
   node kuku-plugin-sdk/cli/kuku-plugin.mjs i18n-check ./my-plugin
   node kuku-plugin-sdk/cli/kuku-plugin.mjs pack ./my-plugin -o ./out.kpk --sign-key ~/.kuku-keys/dev-signing.pem
   node kuku-plugin-sdk/cli/kuku-plugin.mjs verify ./out.kpk --pubkey ~/.kuku-keys/dev-signing.pub.hex
   ```
4. Publish to the cloud plugin registry:
   ```bash
   node kuku-plugin-sdk/cli/kuku-plugin.mjs publish ./out.kpk \
     --api https://api.kukuvm.com \
     --token "$DEV_JWT" \
     --platform any
   ```
   The server re-runs all 6 static security gates, verifies your Ed25519 publisher key, stores the immutable artifact at `plugins/<id>/<ver>/<sha256_prefix>.kpk` in R2, and publishes it to `/v1/plugins/catalog` upon approval.

## 2. Official Plugin Hot-Release Flow (Zero Host Rebuild)

When updating any of the **17 official plugins (`v1.1.0`)** without changing `HOST_PLUGIN_API_VERSION`:

1. Bump the plugin's own 3-segment SemVer inside `kuku-plugins/plugins/<id>/manifest.json` and add a matching `changelog` entry.
2. Ensure all 10 canonical locales pass `--strict-locales`.
3. Regenerate `kuku-plugins/registry.json` (`python3 scripts/generate-plugin-registry-index.py`).
4. Pack with `python3 kuku-plugins/scripts/pack-official-plugins.py` and sign using the offline cold key matching `OFFICIAL_OTA_AUTHORITY_PUBKEY`.
5. Publish via `kuku-plugins/scripts/publish-official-plugins.py` or `control-remote.kukuvm.com` → `/infra/plugins-market`.

Website (`minimal`) clients update plugins in place while **preserving user `configs/<id>.json` and encrypted `secrets/<id>.enc`**.

## 3. Store Promotion ("Marketplace → App Store")

Audited community plugins (Apache-2.0 compatible, zero undeclared egress, low fault rate) can be pinned by exact commit SHA inside `kuku-plugins/community-curated/`, added to `kuku-plugins/profiles/store.json`, and shipped in the next milestone Store build (`X.Y.Z`).

## 4. Emergency Kill-Switch (`KILL_SWITCH_PUBKEY`)

If a critical vulnerability or crash loop is discovered in any published plugin version:
1. A `super_admin` opens `control-remote.kukuvm.com` → `/infra/plugins-market` → **Revocations**.
2. After Step-Up MFA verification, specify `plugin_id`, `version_range` (e.g. `<=1.2.3` or `*`), `reason_code`, and bilingual notice.
3. The signed CRL is served at `/v1/plugins/revocations`. Clients disable matching versions automatically on sync without disturbing the core app or unrelated plugins.
