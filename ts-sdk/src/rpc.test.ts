import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  HOST_PLUGIN_ABI_VERSION,
  HOST_PLUGIN_API_VERSION,
  createMockPluginHost,
  createPluginIframeClient,
  createPluginI18n,
  resolveLocalizedText,
  type MessageEventSource,
  type RpcMessageEvent,
} from "./index.ts";

describe("@kuku-remote/plugin-sdk ABI v1.2", () => {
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
    assert.ok(info.capabilities.includes("gesture.register"));
    assert.ok(info.capabilities.includes("theme.apply"));
    assert.ok(info.capabilities.includes("stream.open"));
    assert.ok(info.capabilities.includes("net.fetch"));

    // Floating window
    await mock.ui.openFloating({ title: "AI Assistant", width: 340, height: 480 });
    assert.equal(mock.floatingOpen, true);
    await mock.ui.closeFloating();
    assert.equal(mock.floatingOpen, false);

    // Notifications
    const notif = await mock.notifications.send({ title: "Done", body: "Task complete" });
    assert.equal(notif.delivered, true);
    assert.equal(mock.notificationsLog.length, 1);

    // Theme pack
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

    // Session snapshot & long-press input injection
    const st = await mock.session.getState();
    assert.equal(st.connected, true);
    const snap = await mock.session.snapshotFrame({ maxWidth: 640 });
    assert.ok(snap.dataUrl.startsWith("data:image/"));
    await mock.session.injectInput({ kind: "mouse_long_press", x: 100, y: 200, holdMs: 650 });
    assert.equal(mock.injectedInputs.length, 1);
    assert.equal((await mock.session.emergencyStop()).stopped, true);

    // Stage cursor & gestures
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

    // Network policy & Media QoS
    const np = await mock.network.setPolicy({ prefer_lan: false, route_mode: "p2p_first" });
    assert.equal(np.prefer_lan, false);
    const qos = await mock.media.setQos({ target_fps: 120, data_compression: "aggressive" });
    assert.equal(qos.target_fps, 120);

    // Binary ext & compressed stream
    await mock.sendBinaryExt("ext.plugin.dev.acme.ai.chunk", "AQID", "gzip");
    assert.equal(mock.sentBinaryExtensions.length, 1);
    const { streamId } = await mock.stream.open("sync", { compression: "deflate" });
    await mock.stream.write(streamId, "SGVsbG8=");
    await mock.stream.close(streamId);
    assert.equal(mock.streamsLog.length, 3);

    // HTTPS fetch guard
    await assert.rejects(() => mock.net.fetch("http://insecure.example/"));
    const resp = await mock.net.fetch("https://api.example.com/v1/chat");
    assert.equal(resp.status, 200);

    // FS traversal guard & namespace guard
    await assert.rejects(() => mock.fs.listLocal("/tmp/../etc"));
    await assert.rejects(() => mock.sendExt("ext.plugin.other.ping", {}));

    // Events
    let triggered = "";
    const off = mock.on("gesture.triggered", (p) => {
      triggered = String(p.id ?? "");
    });
    mock.emit("gesture.triggered", { id: "lp-right" });
    assert.equal(triggered, "lp-right");
    off();
  });

  it("bridges JSON-RPC 2.0 ABI v1.2 calls and events via createPluginIframeClient", async () => {
    const listeners = new Set<(ev: RpcMessageEvent) => void>();
    const eventSource: MessageEventSource = {
      addEventListener: (_type, fn) => listeners.add(fn),
      removeEventListener: (_type, fn) => listeners.delete(fn),
    };
    const emitFromHost = (data: unknown) => {
      for (const fn of listeners) fn({ data });
    };

    const client = createPluginIframeClient(
      "dev.acme.bridge",
      {
        postMessage(msg) {
          const req = msg as { id: number; method: string; params: Record<string, unknown> };
          if (req.method === "host.info") {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              result: {
                host_plugin_api: 1,
                abi_version: "1.2.0",
                app_version: "0.1.9",
                platform: "macos",
                locale: "en",
                theme: "light",
                plugin_id: "dev.acme.bridge",
                granted_permissions: ["theme.write", "gesture.bind"],
                capabilities: ["host.info", "theme.apply", "gesture.register"],
              },
            });
          } else if (req.method === "gesture.register") {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              result: { ok: true, id: String(req.params.id ?? "") },
            });
          } else if (req.method === "media.setQos") {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              result: {
                profile: "balanced",
                max_bitrate_kbps: 8000,
                target_fps: Number(req.params.target_fps ?? 60),
                preferred_codec: "hevc",
                data_compression: "aggressive",
              },
            });
          } else {
            emitFromHost({
              jsonrpc: "2.0",
              id: req.id,
              error: { code: -32601, message: "unsupported" },
            });
          }
        },
      },
      { eventSource }
    );

    const info = await client.host.info();
    assert.equal(info.abi_version, "1.2.0");
    assert.deepEqual(
      await client.gesture.register({
        id: "g1",
        trigger: "three_finger_swipe_up",
        action: "open_floating",
      }),
      { ok: true, id: "g1" }
    );
    const qos = await client.media.setQos({ target_fps: 90 });
    assert.equal(qos.target_fps, 90);

    let gotGesture = false;
    client.on("gesture.triggered", () => {
      gotGesture = true;
    });
    emitFromHost({ jsonrpc: "2.0", method: "event.gesture.triggered", params: { id: "g1" } });
    assert.equal(gotGesture, true);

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

    // 5-tier localized fallback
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
    assert.deepEqual(b.supportedLocales, ["en", "zh-CN"]);
    const docs = await mock.plugin.getDocs("zh-CN");
    assert.equal(docs.guide.sections.length, 1);
    assert.equal(docs.changelog[0]?.version, "1.0.0");
  });

  it("supports ABI v1.4 stage.viewport, input.policy, ime/speech/cursorShape, and hud.policy/dock", async () => {
    const mock = createMockPluginHost("dev.acme.ux14");
    const info = await mock.host.info();
    assert.equal(info.abi_version, "1.6.0");
    assert.ok(info.capabilities.includes("stage.setViewport"));
    assert.ok(info.capabilities.includes("input.setPolicy"));
    assert.ok(info.capabilities.includes("ime.show"));
    assert.ok(info.capabilities.includes("speech.startRecognition"));
    assert.ok(info.capabilities.includes("hud.dock.setLayout"));

    let vpEvents = 0;
    let imeEvents = 0;
    let cursorShape = "";
    let speechText = "";
    mock.on("stage.viewportChanged", () => { vpEvents += 1; });
    mock.on("ime.visibilityChanged", () => { imeEvents += 1; });
    mock.on("stage.cursorShapeChanged", (p) => { cursorShape = String(p.shape ?? ""); });
    mock.on("speech.result", (p) => { speechText = String(p.text ?? ""); });

    const vp1 = await mock.stage.setViewport({ scale: 2.25, panX: 0.1, fitMode: "custom" });
    assert.equal(vp1.scale, 2.25);
    const vpReset = await mock.stage.setViewport({ reset: true });
    assert.equal(vpReset.scale, 1);
    assert.equal(vpReset.fitMode, "fit");
    assert.equal(vpEvents, 2);

    const ip = await mock.input.setPolicy({
      enableLeftClick: false,
      enableRightClick: false,
      enableWheel: true,
      rightLongPressMs: 900,
      disableBuiltinLongPress: true,
      persistScope: "host",
    });
    assert.equal(ip.enableLeftClick, false);
    assert.equal(ip.enableWheel, true);
    assert.equal(ip.rightLongPressMs, 900);

    await mock.ime.show();
    assert.equal((await mock.ime.getState()).visible, true);
    await mock.ime.hide();
    assert.equal((await mock.ime.getState()).visible, false);
    assert.equal(imeEvents, 2);

    assert.equal((await mock.speech.startRecognition({ locale: "zh-CN", partialResults: true })).started, true);
    assert.equal((await mock.speech.stopRecognition()).stopped, true);
    mock.emit("stage.cursorShapeChanged", { shape: "ibeam" });
    mock.emit("speech.result", { text: "hello", isFinal: true });
    assert.equal(cursorShape, "ibeam");
    assert.equal(speechText, "hello");

    const hp = await mock.hud.setPolicy({
      showImeHint: false,
      showImeShortcutBar: false,
      decoupleSystemIme: true,
      keepSideDockOnIme: true,
      topBarLeftAction: "collapse",
    });
    assert.equal(hp.topBarLeftAction, "collapse");
    const dock = await mock.hud.dock.setLayout({ edge: "left", order: ["wheel", "kb"], hiddenIds: ["tips"] });
    assert.equal(dock.edge, "left");
    assert.deepEqual(dock.hiddenIds, ["tips"]);
    const dockReset = await mock.hud.dock.reset();
    assert.equal(dockReset.edge, "right");
    assert.deepEqual(dockReset.order, []);
  });
});
