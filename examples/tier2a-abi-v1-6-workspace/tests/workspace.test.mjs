import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createMockPluginHost } from "../../../dist/index.js";

describe("tier2a-abi-v1-6-workspace", () => {
  it("loads inventory and persists host notes via storage.setJson", async () => {
    const mock = createMockPluginHost("dev.kuku.tier2a-workspace", {}, {
      hosts: [
        {
          host_id: "h-office",
          host_name: "Office Workstation",
          host_platform: "windows",
          connected: true,
          online: true,
          targets: [{ id: "d0", name: "Primary", status: "online", node_kind: "windows_desktop" }],
        },
      ],
    });

    const inv = await mock.devices.listInventory();
    assert.equal(inv.hosts.length, 1);

    await mock.storage.setJson("notes_v1", { "h-office": "GPU box on rack 2" });
    const stored = await mock.storage.getJson("notes_v1");
    assert.equal(stored.value["h-office"], "GPU box on rack 2");

    await mock.ui.setSlotState("nav.workspace", { badge: "1" });
    assert.equal(mock.slotStates["nav.workspace"].badge, "1");
    await mock.ui.ready();
    assert.equal(mock.isReady, true);
  });
});
