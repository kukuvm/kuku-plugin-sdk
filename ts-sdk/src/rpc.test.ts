import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ABI_V1_6_CAPABILITIES,
  HOST_PLUGIN_ABI_VERSION,
  HOST_PLUGIN_API_VERSION,
  base64ToBytes,
  base64ToUtf8,
  bytesToBase64,
  compressBytes,
  createMockPluginHost,
  createPluginI18n,
  createPluginIframeClient,
  decompressBytes,
  resolveLocalizedText,
  utf8ToBase64,
  type MessageEventSource,
  type RpcMessageEvent,
} from "./index.ts";

describe("@kuku-remote/plugin-sdk ABI v1.6.0", () => {
  it("supports all ABI v1.2 namespaces in MockPluginHost", async () => {
    const mock = createMockPluginHost("dev.acme.ai", { model: "mini" }, {
      hosts: [
        {
          host_id: "h1",
          host_name: "Studio Mac",
          host_platform: "macos",
          connected: true,
          online: true,
          targets: [
            { id: "display-0", name: "Main", status: "online", node_kind: "macos_desktop" },
          ],
        },
      ],
      localFiles: {
        "/tmp/local": {
          target_id: "local",
          current_path: "/tmp/local",
          entries: [
            { name: "notes.txt", path: "/tmp/local/notes.txt", is_dir: false, size_bytes: 12, modified_ms: 1000 },
          ],
        },
      },
    });

    const info = await mock.host.info();
    assert.equal(info.host_plugin_api, HOST_PLUGIN_API_VERSION);
    assert.equal(info.abi_version, HOST_PLUGIN_ABI_VERSION);
    assert.equal(HOST_PLUGIN_ABI_VERSION, "1.6.0");
    assert.equal(ABI_V1_6_CAPABILITIES.length, 121);
    assert.ok(info.capabilities.includes("gesture.register"));
    assert.ok(info.capabilities.includes("theme.apply"));
    assert.ok(info.capabilities.includes("stream.open"));
    assert.ok(info.capabilities.includes("net.fetch"));

    await mock.ui.openFloating({ title: "AI Assistant", width: 340, height: 480 });
    assert.equal(mock.floatingOpen, true);
    await mock.ui.closeFloating();
    assert.equal(mock.floatingOpen, false);

    const notif = await mock.notifications.send({ title: "Done", body: "Task complete" });
    assert.equal(notif.delivered, true);
    assert.equal(mock.notificationsLog.length, 1);

    await mock.theme.register({
      id: "ocean",
      name: "Ocean",
      mode: "dark",
      tokens: { "--primary": "#0ea5e9" },
    });
    await mock.theme.apply("ocean");
    assert.equal(mock.activeThemeId, "ocean");
    await mock.theme.reset();
    assert.equal(mock.activeThemeId, null);

    // Host guard style (ABI v1.6)
    await mock.theme.setHostGuardStyle({ layoutPreset: "pill", borderRadiusPx: 18 });
    const hg = await mock.theme.getHostGuardStyle();
    assert.equal(hg?.layoutPreset, "pill");
    assert.equal(hg?.borderRadiusPx, 18);
    await mock.theme.resetHostGuardStyle();
    assert.equal(await mock.theme.getHostGuardStyle(), null);

    const st = await mock.session.getState();
    assert.equal(st.connected, true);
    const snap = await mock.session.snapshotFrame({ maxWidth: 640 });
    assert.ok(snap.dataUrl.startsWith("data:image/"));
    await mock.session.injectInput({ kind: "mouse_long_press", x: 100, y: 200, holdMs: 650 });
    assert.equal(mock.injectedInputs.length, 1);
    assert.equal((await mock.session.emergencyStop()).stopped, true);

    await mock.stage.setCursor({ style: "spotlight", sizePx: 36, color: "#3b82f6" });
    assert.equal(mock.activeCursor?.style, "spotlight");
    await mock.stage.resetCursor();
    assert.equal(mock.activeCursor, null);

    await mock.gesture.register({
      id: "lp-right",
      trigger: "mouse_long_press",
      holdMs: 550,
      action: "right_click",
    });
    assert.equal((await mock.gesture.list()).length, 1);
    await mock.gesture.unregister("lp-right");
    assert.equal((await mock.gesture.list()).length, 0);

    const np = await mock.network.setPolicy({ prefer_lan: false, route_mode: "p2p_first" });
    assert.equal(np.prefer_lan, false);
    const qos = await mock.media.setQos({ target_fps: 120, data_compression: "aggressive" });
    assert.equal(qos.target_fps, 120);

    await mock.sendBinaryExt("ext.plugin.dev.acme.ai.chunk", "AQID", "gzip");
    await mock.ext.sendBytes("ext.plugin.dev.acme.ai.raw", new Uint8Array([1, 2, 3]), {
      compression: "gzip",
    });
    assert.equal(mock.sentBinaryExtensions.length, 2);

    const { streamId } = await mock.stream.open("sync", { compression: "deflate" });
    await mock.stream.write(streamId, "SGVsbG8=");
    await mock.stream.writeBytes(streamId, new Uint8Array([72, 105]), { compression: "none" });
    await mock.stream.close(streamId);
    assert.equal(mock.streamsLog.length, 4);

    await assert.rejects(() => mock.net.fetch("http://insecure.example/"));
    const resp = await mock.net.fetch("https://api.example.com/v1/chat");
    assert.equal(resp.status, 200);

    await assert.rejects(() => mock.fs.listLocal("/tmp/../etc"));
    await assert.rejects(() => mock.sendExt("ext.plugin.other.ping", {}));

    let triggered = "";
    const off = mock.on("gesture.triggered", (p) => {
      triggered = String(p.id ?? "");
    });
    mock.emit("gesture.triggered", { id: "lp-right" });
    assert.equal(triggered, "lp-right");
    off();
  });

  it("bridges JSON-RPC 2.0 calls, events, bootstrap, and one-time host.ready handshake", async () => {
    const listeners = new Set<(ev: RpcMessageEvent) => void>();
    const eventSource: MessageEventSource = {
      addEventListener: (_type, fn) => listeners.add(fn),
      removeEventListener: (_type, fn) => listeners.delete(fn),
    };
    const emitFromHost = (data: unknown) => {
      for (const fn of listeners) fn({ data });
    };

    const calls: string[] = [];
    const client = createPluginIframeClient(
      "dev.acme.bridge",
      {
        postMessage(msg) {
          const req = msg as { id: number; method: string; params: Record<string, unknown> };
          calls.push(req.method);
          if (req.method === "host.info") {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              result: {
                host_plugin_api: 1,
                abi_version: "1.6.0",
                app_version: "0.1.9",
                platform: "macos",
                locale: "en",
                theme: "dark",
                plugin_id: "dev.acme.bridge",
                granted_permissions: ["storage.local", "ui.settings"],
                capabilities: [...ABI_V1_6_CAPABILITIES],
              },
            });
          } else if (req.method === "ui.getDesignTokens") {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              result: { theme: "dark", dir: "ltr", tokens: { "--kuku-bg": "#000" } },
            });
          } else if (req.method === "ui.ready" || req.method === "ui.reportHeight") {
            emitFromHost({ jsonrpc: "2.0", id: req.id, result: { ok: true } });
          } else if (req.method === "plugin.error") {
            emitFromHost({ jsonrpc: "2.0", id: req.id, result: { recorded: true } });
          } else if (req.method === "storage.setJson") {
            emitFromHost({ jsonrpc: "2.0", id: req.id, result: { ok: true, key: req.params.key } });
          } else {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              error: { code: -32601, message: "unsupported" },
            });
          }
        },
      },
      { eventSource, waitForHostReady: true, hostReadyTimeoutMs: 250 }
    );

    setTimeout(() => {
      emitFromHost({ jsonrpc: "2.0", method: "event.host.ready", params: { abiVersion: "1.6.0" } });
    }, 10);

    const info = await client.bootstrap({ autoReady: true, autoHeight: false, catchUncaughtErrors: false });
    assert.equal(info.abi_version, "1.6.0");
    assert.ok(calls.includes("host.info"));
    assert.ok(calls.includes("ui.getDesignTokens"));
    assert.ok(calls.includes("ui.ready"));

    const saved = await client.storage.setJson("prefs", { compact: true });
    assert.equal(saved.ok, true);
    assert.deepEqual(await client.plugin.reportError("boom"), { recorded: true });
    await assert.rejects(() => client.storage.getJson("../escape"));

    let gotDrop = false;
    client.on("fs.nativeDrop", (p) => {
      gotDrop = p.paths.length === 1;
    });
    emitFromHost({ jsonrpc: "2.0", method: "event.fs.nativeDrop", params: { kind: "drop", paths: ["/tmp/a.txt"] } });
    assert.equal(gotDrop, true);

    client.dispose();
  });

  it("supports ABI v1.3 slot state, design tokens, slot.clicked and 5-tier i18n fallback", async () => {
    const mock = createMockPluginHost("dev.acme.ui13", {}, { theme: "dark", locale: "ja" });
    const res = await mock.ui.setSlotState("stage.toolbar", {
      active: true,
      badge: "3",
      label: { en: "Sync", "zh-CN": "同步", ja: "同期" },
    });
    assert.equal(res.ok, true);
    assert.equal(mock.slotStates["stage.toolbar"]?.badge, "3");

    const tok = await mock.ui.getDesignTokens();
    assert.equal(tok.theme, "dark");
    assert.ok(tok.tokens["--kuku-primary"]);

    let clickedSlot = "";
    mock.on("slot.clicked", (p) => {
      clickedSlot = String(p.slotId ?? "");
    });
    mock.emit("slot.clicked", { slotId: "stage.toolbar" });
    assert.equal(clickedSlot, "stage.toolbar");

    const map = { en: "Sync", "zh-CN": "同步", "zh-TW": "同步繁", "pt-BR": "Sincronizar" };
    assert.equal(resolveLocalizedText(map, "zh-TW"), "同步繁");
    assert.equal(resolveLocalizedText(map, "zh_CN"), "同步");
    assert.equal(resolveLocalizedText(map, "zh-HK"), "同步繁");
    assert.equal(resolveLocalizedText(map, "pt-PT"), "Sincronizar");
    assert.equal(resolveLocalizedText(map, "en-US"), "Sync");
    assert.equal(resolveLocalizedText(map, "de"), "Sync");
    assert.equal(resolveLocalizedText({}, "en", "fallback"), "fallback");
  });

  it("supports standard i18n bundles, i18n.getBundle, and plugin.getDocs with English fallback", async () => {
    const bundles = {
      en: {
        schema_version: 1 as const,
        locale: "en",
        display_name: "Demo",
        messages: { hello: "Hello, {name}!", onlyEn: "English fallback" },
      },
      "zh-CN": {
        schema_version: 1 as const,
        locale: "zh-CN",
        display_name: "示例",
        messages: { hello: "你好，{name}！" },
      },
    };
    const i18n = createPluginI18n({ defaultLocale: "en", locale: "zh-CN", bundles });
    assert.equal(i18n.t("hello", { name: "KuKu" }), "你好，KuKu！");
    assert.equal(i18n.t("onlyEn"), "English fallback");
    i18n.setLocale("ja");
    assert.equal(i18n.t("hello", { name: "KuKu" }), "Hello, KuKu!");
    assert.deepEqual(i18n.getSupportedLocales(), ["en", "zh-CN"]);

    const mock = createMockPluginHost("dev.acme.docs", {}, {
      locale: "zh-CN",
      localeBundles: bundles,
      docs: {
        locale: "zh-CN",
        supportedLocales: ["en", "zh-CN"],
        guide: {
          summary: "Summary",
          sections: [{ id: "start", title: "Quick Start", body: "Step 1" }],
        },
        changelog: [
          {
            version: "1.0.0",
            date: "2026-12-24",
            changes: [{ type: "feat", text: "Initial release" }],
          },
        ],
      },
    });
    const b = await mock.i18n.getBundle("zh-CN");
    assert.equal(b.activeLocale, "zh-CN");
    assert.equal(b.defaultLocale, "en");
    assert.deepEqual(b.supportedLocales, ["en", "zh-CN"]);
    const docs = await mock.plugin.getDocs("zh-CN");
    assert.equal(docs.guide.sections.length, 1);
    assert.equal(docs.changelog[0]?.version, "1.0.0");
  });

  it("supports ABI v1.4/v1.5/v1.6 namespaces in MockPluginHost", async () => {
    const mock = createMockPluginHost("dev.acme.v16", {}, {
      hosts: [
        {
          host_id: "h1",
          host_name: "Studio",
          host_platform: "linux",
          connected: true,
          online: true,
          targets: [{ id: "d0", name: "Main", status: "online", node_kind: "linux_desktop" }],
        },
      ],
    });

    // Storage + event
    let storageRev = 0;
    mock.on("storage.changed", (p) => { storageRev = p.revision; });
    await mock.storage.setJson("layout", { cols: 3 });
    assert.equal(storageRev, 1);
    assert.deepEqual((await mock.storage.getJson<{ cols: number }>("layout")).value, { cols: 3 });

    // UI readiness & fullscreen
    await mock.ui.ready();
    assert.equal(mock.isReady, true);
    await mock.ui.reportHeight(420);
    assert.equal(mock.reportedHeight, 420);
    assert.equal((await mock.ui.setWindowFullscreen({ toggle: true })).fullscreen, true);

    // Devices inventory & actions
    const inv = await mock.devices.listInventory();
    assert.equal(inv.hosts.length, 1);
    assert.equal((await mock.devices.captureThumbnail({ hostId: "h1", targetId: "d0", maxWidth: 320 })).dataUrl?.startsWith("data:"), true);
    assert.equal((await mock.devices.connect({ hostId: "h1" })).ok, true);
    assert.equal((await mock.devices.openSession({ hostId: "h1", targetId: "d0", mode: "control" })).ok, true);
    assert.equal((await mock.devices.controlTarget({ hostId: "h1", targetId: "d0", action: "blackout_on" })).ok, true);

    // All 15 fs.* operations
    await mock.fs.deleteLocal("/tmp/a.txt");
    await mock.fs.deleteRemote("h1", "d0", "/tmp/b.txt");
    await mock.fs.selectTarget({ hostId: "h1", targetId: "d0" });
    assert.equal((await mock.fs.getWorkspaceState<{ selectedHostId: string }>()).selectedHostId, "h1");
    await mock.fs.enqueueTransfers([{ id: "t1" }]);
    await mock.fs.clearFinishedTransfers();
    await mock.fs.pickUploadFiles({ hostId: "h1", targetId: "d0", remoteDir: "/" });
    await mock.fs.requestAllFilesPermission();
    await mock.fs.rememberDir({ side: "local", path: "/tmp" });

    // Apps
    await mock.apps.selectTarget({ hostId: "h1", targetId: "d0" });
    await mock.apps.refresh();
    await mock.apps.launch("com.example.app", "landscape");
    await mock.apps.pinShortcut("com.example.app");
    await mock.apps.downloadWebClip("com.example.app");
    await mock.apps.pickApk();
    await mock.apps.inspectApk("/tmp/app.apk");
    await mock.apps.installApk("/tmp/app.apk");
    assert.equal((await mock.apps.getState<{ selectedHostId: string }>()).selectedHostId, "h1");

    // Port Mapping
    await mock.portMapping.selectDevice("h1");
    await mock.portMapping.connectTunnelOnly("h1");
    await mock.portMapping.upsertRule({ id: "r1", localPort: 8080, remotePort: 80 });
    await mock.portMapping.toggleRule("r1", true);
    assert.equal((await mock.portMapping.probeTarget({ deviceId: "h1", targetHost: "127.0.0.1", targetPort: 80 })).reachable, true);
    assert.equal((await mock.portMapping.pickFreePort()).port, 18080);
    await mock.portMapping.closeEphemeral("ep1");
    await mock.portMapping.openLocalHttp({ port: 8080 });
    await mock.portMapping.triggerRemoteUpgrade("h1");
    await mock.portMapping.deleteRule("r1");

    // Virtual Display
    await mock.virtualDisplay.launch({
      hostId: "h1",
      width: 1920,
      height: 1080,
      refreshRate: 120,
      hiDpi: true,
      touchMode: "trackpad",
      hidePhysicalCursor: false,
    });
    assert.equal((await mock.virtualDisplay.getState<{ active: boolean }>()).active, true);
    await mock.virtualDisplay.openRemoteToAuth("h1");
    await mock.virtualDisplay.dismissError();

    // Power Control
    await mock.powerControl.setHostWol({ enabled: true });
    assert.equal((await mock.powerControl.inspectHostWol()).enabled, true);
    await mock.powerControl.wakeDevice("h1");
    await mock.powerControl.applyHostWolSetup();

    // Keymap
    await mock.keymap.activatePreset("fps-wasd");
    assert.equal((await mock.keymap.getState<{ activePresetId: string }>()).activePresetId, "fps-wasd");
    await mock.keymap.importShareCode("kuku-keymap://v1/demo");
    assert.ok(String((await mock.keymap.exportShareCode()).code).startsWith("kuku-keymap://"));
    await mock.keymap.disableActive();

    // Host Control
    await mock.hostControl.setPolicy({ allowClipboard: true });
    await mock.hostControl.openSurface("settings");
    await mock.hostControl.copyText("hello-clip");
    assert.deepEqual(mock.copiedTexts, ["hello-clip"]);

    // Plugin error report
    await mock.plugin.reportError("test error", { line: 42 });
    assert.equal(mock.reportedErrors.length, 1);

    // Stage/Input/IME/Speech/HUD
    const vp1 = await mock.stage.setViewport({ scale: 2.25, panX: 0.1, fitMode: "custom" });
    assert.equal(vp1.scale, 2.25);
    assert.equal((await mock.input.setPolicy({ rightLongPressMs: 900 })).rightLongPressMs, 900);
    await mock.ime.show();
    assert.equal((await mock.ime.getState()).visible, true);
    assert.equal((await mock.speech.startRecognition({ locale: "zh-CN" })).started, true);
    assert.equal((await mock.hud.dock.setLayout({ edge: "left" })).edge, "left");
    assert.equal((await mock.hud.dock.reset()).edge, "right");
  });

  it("supports binary base64 and gzip/deflate roundtrips", async () => {
    const sample = "KuKu Remote Plugin SDK 1.6.0 — 中文测试!";
    const b64 = utf8ToBase64(sample);
    assert.equal(base64ToUtf8(b64), sample);

    const raw = new TextEncoder().encode(sample.repeat(10));
    assert.deepEqual(base64ToBytes(bytesToBase64(raw)), raw);

    const gz = await compressBytes(raw, "gzip");
    assert.equal(gz.compressed, true);
    assert.deepEqual(await decompressBytes(gz.bytes, "gzip"), raw);

    const df = await compressBytes(raw, "deflate");
    assert.equal(df.compressed, true);
    assert.deepEqual(await decompressBytes(df.bytes, "deflate"), raw);
  });
});
