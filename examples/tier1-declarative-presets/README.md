# Tier 1 Declarative Presets (`dev.kuku.tier1-presets`)

Reference example for a zero-code **Tier 1** plugin (`Apache-2.0`):
- Uses `settings_schema` (`select`, `boolean`, `number`) rendered natively by React and `kuku-remote-lite` (`cpui`).
- Ships pure JSON data presets under `data/presets.json`.
- Declares `"store_bundled"` in `supported_platforms` so it can be embedded cleanly in App Store builds.
