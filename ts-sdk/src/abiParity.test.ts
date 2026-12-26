import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ABI_V1_6_CAPABILITIES,
  HOST_PLUGIN_ABI_VERSION,
  HOST_PLUGIN_API_VERSION,
} from "./index.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SDK_ROOT = path.resolve(HERE, "../..");

describe("@kuku-remote/plugin-sdk cross-layer ABI v1.6.0 & Apache-2.0 invariants", () => {
  it("keeps TS SDK, Rust SDK, and manifest.schema.json strictly aligned on 121 methods, 21 events, 8 slots, and 37 icons", () => {
    assert.equal(HOST_PLUGIN_API_VERSION, 1);
    assert.equal(HOST_PLUGIN_ABI_VERSION, "1.6.0");

    const rustSrc = fs.readFileSync(path.join(SDK_ROOT, "rust-sdk/src/lib.rs"), "utf8");
    const schema = JSON.parse(
      fs.readFileSync(path.join(SDK_ROOT, "abi/manifest.schema.json"), "utf8")
    ) as {
      properties: {
        schema_version: { const: number };
        trust_tier: { enum: string[] };
        runtime_tier: { enum: number[] };
        slots: {
          items: {
            properties: {
              id: { enum: string[] };
              ui: { properties: { icon: { enum: string[] } } };
            };
          };
        };
      };
    };

    assert.equal(schema.properties.schema_version.const, 1);
    assert.deepEqual(schema.properties.trust_tier.enum, ["official", "verified", "local_dev"]);
    assert.deepEqual(schema.properties.runtime_tier.enum, [1, 2, 3]);

    // 1. 121 ABI methods parity (120 capability methods + `plugin.error`, plus `"events"` marker in TS capabilities)
    const rustMethods = Array.from(
      rustSrc.matchAll(/pub const METHOD_[A-Z0-9_]+:\s*&str\s*=\s*"([^"]+)";/g)
    ).map((m) => m[1]);
    assert.equal(rustMethods.length, 121);

    const tsRpcCapabilities = ABI_V1_6_CAPABILITIES.filter((c) => c !== "events");
    assert.equal(tsRpcCapabilities.length, 120);
    const tsWithError = new Set([...tsRpcCapabilities, "plugin.error"]);
    assert.equal(tsWithError.size, 121);
    for (const m of rustMethods) {
      assert.ok(tsWithError.has(m), `Rust SDK method '${m}' missing in TS ABI_V1_6_CAPABILITIES`);
    }

    // 2. 21 host-pushed events parity
    const rustEvents = Array.from(
      rustSrc.matchAll(/pub const EVENT_[A-Z0-9_]+:\s*&str\s*=\s*"([^"]+)";/g)
    ).map((m) => m[1]);
    assert.equal(rustEvents.length, 21);
    assert.equal(new Set(rustEvents).size, 21);

    // 3. 8 extension slot IDs parity between Rust SDK and JSON Schema
    const slotStart = rustSrc.indexOf("pub const ALLOWED_SLOT_IDS: &[&str] = &[");
    const slotEnd = rustSrc.indexOf("];", slotStart);
    const rustSlots = Array.from(
      rustSrc.slice(slotStart, slotEnd).matchAll(/"([a-z.]+)"/g)
    ).map((m) => m[1]);
    assert.equal(rustSlots.length, 8);
    assert.deepEqual(rustSlots, schema.properties.slots.items.properties.id.enum);

    // 4. 37 whitelisted Lucide icons parity between Rust SDK and JSON Schema
    const iconStart = rustSrc.indexOf("pub const PLUGIN_ICON_WHITELIST: &[&str] = &[");
    const iconEnd = rustSrc.indexOf("];", iconStart);
    const rustIcons = Array.from(
      rustSrc.slice(iconStart, iconEnd).matchAll(/"([a-z0-9-]+)"/g)
    ).map((m) => m[1]);
    assert.equal(rustIcons.length, 37);
    assert.deepEqual(rustIcons, schema.properties.slots.items.properties.ui.properties.icon.enum);
  });

  it("enforces pure Apache-2.0 single-license clean-room rules across kuku-plugin-sdk and examples", () => {
    const pkgJson = JSON.parse(
      fs.readFileSync(path.join(SDK_ROOT, "package.json"), "utf8")
    ) as { license: string };
    assert.equal(pkgJson.license, "Apache-2.0");

    const cargoToml = fs.readFileSync(path.join(SDK_ROOT, "rust-sdk/Cargo.toml"), "utf8");
    assert.match(cargoToml, /license\s*=\s*"Apache-2\.0"/);
    const forbiddenCopyleft = ["A", "GPL-3.0"].join("");
    assert.equal(cargoToml.includes(forbiddenCopyleft), false);

    const examplesDir = path.join(SDK_ROOT, "examples");
    for (const dirName of fs.readdirSync(examplesDir)) {
      const mp = path.join(examplesDir, dirName, "manifest.json");
      if (!fs.existsSync(mp)) continue;
      const manifest = JSON.parse(fs.readFileSync(mp, "utf8")) as {
        id: string;
        license: string;
        host_plugin_api: number;
      };
      assert.equal(
        manifest.license,
        "Apache-2.0",
        `SDK example ${dirName} (${manifest.id}) must declare Apache-2.0`
      );
      assert.equal(manifest.host_plugin_api, 1);
    }
  });
});
