/**
 * JSON-RPC 2.0 iframe client & offline Mock Host for `@kuku-remote/plugin-sdk`.
 * Matches the ABI v1.2.0 contract implemented by KuKu Remote's `PluginIframeSandbox`.
 */

import {
  HOST_PLUGIN_ABI_VERSION,
  HOST_PLUGIN_API_VERSION,
  type PluginCompressionKind,
  type PluginCursorSpec,
  type PluginDesignTokens,
  type PluginDeviceHostSummary,
  type PluginEventName,
  type PluginFilesListing,
  type PluginFloatingBounds,
  type PluginFloatingOpenOptions,
  type PluginFrameSnapshotOptions,
  type PluginFrameSnapshotResult,
  type PluginGestureBinding,
  type PluginHostInfo,
  type PluginHudDockLayout,
  type PluginHudPolicy,
  type PluginImeState,
  type PluginInjectInputAction,
  type PluginInputPolicy,
  type PluginLocaleBundle,
  type PluginMediaQosPolicy,
  type PluginNetFetchOptions,
  type PluginNetFetchResponse,
  type PluginNetworkPolicy,
  type PluginNetworkStats,
  type PluginNotificationPayload,
  type PluginResolvedDocs,
  type PluginSdkBridge,
  type PluginSessionState,
  type PluginSlotDynamicState,
  type PluginSlotId,
  type PluginSlotTarget,
  type PluginSpeechStartOptions,
  type PluginThemeDefinition,
  type PluginViewportPatch,
  type PluginViewportState,
} from "./index.ts";

export interface PostMessageTarget {
  postMessage(message: unknown, targetOrigin: string): void;
}

export interface RpcMessageEvent {
  data: unknown;
}

export interface MessageEventSource {
  addEventListener(type: "message", listener: (event: RpcMessageEvent) => void): void;
  removeEventListener(type: "message", listener: (event: RpcMessageEvent) => void): void;
}

interface RpcResponse {
  jsonrpc?: string;
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code: number; message: string };
}

export interface PluginIframeClient extends PluginSdkBridge {
  dispose(): void;
}

export const ABI_V1_4_CAPABILITIES: readonly string[] = [
  "host.info",
  "i18n.getBundle",
  "plugin.getDocs",
  "config.get",
  "config.set",
  "config.reset",
  "ui.toast",
  "ui.openSlot",
  "ui.openFloating",
  "ui.closeFloating",
  "ui.setFloatingBounds",
  "ui.setSlotState",
  "ui.getDesignTokens",
  "notifications.send",
  "theme.list",
  "theme.register",
  "theme.apply",
  "theme.reset",
  "devices.list",
  "devices.getActive",
  "session.getState",
  "session.snapshotFrame",
  "session.injectInput",
  "session.emergencyStop",
  "stage.setCursor",
  "stage.resetCursor",
  "stage.getViewport",
  "stage.setViewport",
  "input.getPolicy",
  "input.setPolicy",
  "ime.show",
  "ime.hide",
  "ime.getState",
  "speech.startRecognition",
  "speech.stopRecognition",
  "hud.getPolicy",
  "hud.setPolicy",
  "hud.dock.getLayout",
  "hud.dock.setLayout",
  "hud.dock.reset",
  "gesture.register",
  "gesture.unregister",
  "gesture.list",
  "network.getStats",
  "network.getPolicy",
  "network.setPolicy",
  "media.getQos",
  "media.setQos",
  "fs.listLocal",
  "fs.listRemote",
  "fs.createLocalDir",
  "fs.createRemoteDir",
  "fs.pushFile",
  "fs.pullFile",
  "ext.send",
  "ext.sendBinary",
  "stream.open",
  "stream.write",
  "stream.close",
  "net.fetch",
  "events",
];

/** Backward-compatible aliases for ABI v1.3/v1.2 capability lists. */
export const ABI_V1_3_CAPABILITIES: readonly string[] = ABI_V1_4_CAPABILITIES;
export const ABI_V1_2_CAPABILITIES: readonly string[] = ABI_V1_4_CAPABILITIES;

function validateFsPathClient(raw: string): void {
  if (raw.includes("\0")) {
    throw new Error("path must not contain null bytes");
  }
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.split("/").some((seg) => seg === "..")) {
    throw new Error("path traversal segment '..' is not allowed");
  }
}

export function createPluginIframeClient(
  pluginId: string,
  targetWindow: PostMessageTarget,
  options?: {
    eventSource?: MessageEventSource;
    hostPluginApi?: number;
    timeoutMs?: number;
  }
): PluginIframeClient {
  let nextId = 1;
  const timeoutMs = options?.timeoutMs ?? 5000;
  const pending = new Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (reason: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  const eventListeners = new Map<
    PluginEventName,
    Set<(payload: Record<string, unknown>) => void>
  >();

  const eventSource: MessageEventSource | undefined =
    options?.eventSource ??
    (typeof window !== "undefined" ? (window as unknown as MessageEventSource) : undefined);

  const onMessage = (event: RpcMessageEvent) => {
    const msg = event.data as RpcResponse | null | undefined;
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
      return;
    }
    if (typeof msg.method === "string" && msg.method.startsWith("event.") && msg.id === undefined) {
      const evName = msg.method.slice("event.".length) as PluginEventName;
      const listeners = eventListeners.get(evName);
      if (listeners) {
        const payload =
          msg.params && typeof msg.params === "object" && !Array.isArray(msg.params)
            ? msg.params
            : {};
        for (const fn of listeners) {
          try {
            fn(payload);
          } catch {
            // Isolate listener errors from sibling subscribers.
          }
        }
      }
      return;
    }
    if (typeof msg.id !== "number") {
      return;
    }
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    clearTimeout(entry.timer);
    if (msg.error) {
      entry.reject(new Error(`${msg.error.code}: ${msg.error.message}`));
    } else {
      entry.resolve(msg.result);
    }
  };

  eventSource?.addEventListener("message", onMessage);

  const call = <T>(method: string, params?: Record<string, unknown>): Promise<T> => {
    const id = nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`RPC timeout calling ${method}`));
      }, timeoutMs);
      pending.set(id, {
        resolve: (val) => resolve(val as T),
        reject,
        timer,
      });
      targetWindow.postMessage(
        {
          jsonrpc: "2.0",
          id,
          method,
          params: params ?? {},
        },
        "*"
      );
    });
  };

  return {
    pluginId,
    hostPluginApi: options?.hostPluginApi ?? HOST_PLUGIN_API_VERSION,
    host: {
      info: () => call<PluginHostInfo>("host.info"),
    },
    i18n: {
      getBundle: (locale?: string) =>
        call<PluginLocaleBundle & { activeLocale: string; supportedLocales: string[] }>(
          "i18n.getBundle",
          locale ? { locale } : {}
        ),
    },
    plugin: {
      getDocs: (locale?: string) =>
        call<PluginResolvedDocs>("plugin.getDocs", locale ? { locale } : {}),
    },
    config: {
      get: <T extends Record<string, unknown> = Record<string, unknown>>() =>
        call<T>("config.get"),
      set: async (patch: Record<string, unknown>) => {
        await call("config.set", { patch });
      },
      reset: async () => {
        await call("config.reset");
      },
    },
    ui: {
      toast: async (message: string) => {
        await call("ui.toast", { message });
      },
      openSlot: async (target: PluginSlotTarget) => {
        await call("ui.openSlot", { target });
      },
      openFloating: async (opts?: PluginFloatingOpenOptions) => {
        await call("ui.openFloating", (opts ?? {}) as Record<string, unknown>);
      },
      closeFloating: async () => {
        await call("ui.closeFloating");
      },
      setFloatingBounds: async (bounds: PluginFloatingBounds) => {
        await call("ui.setFloatingBounds", bounds as Record<string, unknown>);
      },
      setSlotState: (slotId: PluginSlotId, state: PluginSlotDynamicState) =>
        call<{ ok: boolean }>("ui.setSlotState", {
          slotId,
          ...state,
        }),
      getDesignTokens: () => call<PluginDesignTokens>("ui.getDesignTokens"),
    },
    notifications: {
      send: (payload: PluginNotificationPayload) =>
        call<{ delivered: boolean; channel: string }>(
          "notifications.send",
          payload as unknown as Record<string, unknown>
        ),
    },
    theme: {
      list: () => call<PluginThemeDefinition[]>("theme.list"),
      register: (theme: PluginThemeDefinition) =>
        call<{ ok: boolean; id: string }>(
          "theme.register",
          theme as unknown as Record<string, unknown>
        ),
      apply: (themeId: string) => call<{ ok: boolean; id: string }>("theme.apply", { themeId }),
      reset: async () => {
        await call("theme.reset");
      },
      getHostGuardStyle: () =>
        call<(import("./index").PluginHostGuardStyleSpec & { pluginId: string }) | null>(
          "theme.getHostGuardStyle"
        ),
      setHostGuardStyle: (style: import("./index").PluginHostGuardStyleSpec) =>
        call<{
          ok: boolean;
          style: import("./index").PluginHostGuardStyleSpec & { pluginId: string };
        }>("theme.setHostGuardStyle", { style }),
      resetHostGuardStyle: async () => {
        await call("theme.resetHostGuardStyle");
      },
    },
    devices: {
      list: () =>
        call<{
          hosts: PluginDeviceHostSummary[];
          activeHostId: string | null;
          activeTargetId: string | null;
        }>("devices.list"),
      getActive: () =>
        call<{ hostId: string | null; targetId: string | null }>("devices.getActive"),
    },
    session: {
      getState: () => call<PluginSessionState>("session.getState"),
      snapshotFrame: (opts?: PluginFrameSnapshotOptions) =>
        call<PluginFrameSnapshotResult>(
          "session.snapshotFrame",
          (opts ?? {}) as Record<string, unknown>
        ),
      injectInput: (action: PluginInjectInputAction) =>
        call<{ ok: boolean }>(
          "session.injectInput",
          action as unknown as Record<string, unknown>
        ),
      emergencyStop: () => call<{ stopped: boolean }>("session.emergencyStop"),
    },
    stage: {
      setCursor: (spec: PluginCursorSpec) =>
        call<{ ok: boolean }>("stage.setCursor", spec as unknown as Record<string, unknown>),
      resetCursor: async () => {
        await call("stage.resetCursor");
      },
      getViewport: () => call<PluginViewportState>("stage.getViewport"),
      setViewport: (patch: PluginViewportPatch) =>
        call<PluginViewportState>("stage.setViewport", patch as Record<string, unknown>),
    },
    input: {
      getPolicy: () => call<PluginInputPolicy>("input.getPolicy"),
      setPolicy: (patch: Partial<PluginInputPolicy>) =>
        call<PluginInputPolicy>("input.setPolicy", patch as Record<string, unknown>),
    },
    ime: {
      show: () => call<{ ok: boolean; visible: boolean }>("ime.show"),
      hide: () => call<{ ok: boolean; visible: boolean }>("ime.hide"),
      getState: () => call<PluginImeState>("ime.getState"),
    },
    speech: {
      startRecognition: (opts?: PluginSpeechStartOptions) =>
        call<{ started: boolean; supported: boolean; reason?: string }>(
          "speech.startRecognition",
          (opts ?? {}) as Record<string, unknown>
        ),
      stopRecognition: () => call<{ stopped: boolean }>("speech.stopRecognition"),
    },
    hud: {
      getPolicy: () => call<PluginHudPolicy>("hud.getPolicy"),
      setPolicy: (patch: Partial<PluginHudPolicy>) =>
        call<PluginHudPolicy>("hud.setPolicy", patch as Record<string, unknown>),
      dock: {
        getLayout: () => call<PluginHudDockLayout>("hud.dock.getLayout"),
        setLayout: (patch: Partial<PluginHudDockLayout>) =>
          call<PluginHudDockLayout>("hud.dock.setLayout", patch as Record<string, unknown>),
        reset: () => call<PluginHudDockLayout>("hud.dock.reset"),
      },
    },
    gesture: {
      register: (binding: PluginGestureBinding) =>
        call<{ ok: boolean; id: string }>(
          "gesture.register",
          binding as unknown as Record<string, unknown>
        ),
      unregister: async (id: string) => {
        await call("gesture.unregister", { id });
      },
      list: () => call<PluginGestureBinding[]>("gesture.list"),
    },
    network: {
      getStats: () => call<PluginNetworkStats>("network.getStats"),
      getPolicy: () => call<PluginNetworkPolicy>("network.getPolicy"),
      setPolicy: (patch: Partial<PluginNetworkPolicy>) =>
        call<PluginNetworkPolicy>("network.setPolicy", patch as Record<string, unknown>),
    },
    media: {
      getQos: () => call<PluginMediaQosPolicy>("media.getQos"),
      setQos: (patch: Partial<PluginMediaQosPolicy>) =>
        call<PluginMediaQosPolicy>("media.setQos", patch as Record<string, unknown>),
    },
    fs: {
      listLocal: (dirPath?: string) => {
        if (dirPath) validateFsPathClient(dirPath);
        return call<PluginFilesListing>("fs.listLocal", { path: dirPath ?? null });
      },
      listRemote: (hostId: string, targetId: string, dirPath?: string) => {
        if (dirPath) validateFsPathClient(dirPath);
        return call<PluginFilesListing>("fs.listRemote", {
          hostId,
          targetId,
          path: dirPath ?? null,
        });
      },
      createLocalDir: async (dirPath: string) => {
        validateFsPathClient(dirPath);
        await call("fs.createLocalDir", { path: dirPath });
      },
      createRemoteDir: async (hostId: string, targetId: string, dirPath: string) => {
        validateFsPathClient(dirPath);
        await call("fs.createRemoteDir", { hostId, targetId, path: dirPath });
      },
      pushFile: (params) => {
        validateFsPathClient(params.localPath);
        validateFsPathClient(params.remoteDir);
        return call<{ ok: boolean; detail?: string }>("fs.pushFile", params);
      },
      pullFile: (params) => {
        validateFsPathClient(params.remotePath);
        validateFsPathClient(params.localDir);
        return call<{ ok: boolean; detail?: string }>("fs.pullFile", params);
      },
    },
    stream: {
      open: (tag: string, opts?: { compression?: PluginCompressionKind }) =>
        call<{ streamId: string }>("stream.open", {
          tag,
          compression: opts?.compression ?? "none",
        }),
      write: (streamId: string, dataBase64: string) =>
        call<{ ok: boolean; bytes: number }>("stream.write", { streamId, dataBase64 }),
      close: async (streamId: string) => {
        await call("stream.close", { streamId });
      },
    },
    net: {
      fetch: (url: string, opts?: PluginNetFetchOptions) =>
        call<PluginNetFetchResponse>("net.fetch", {
          url,
          ...(opts ?? {}),
        }),
    },
    sendExt: async (schema: string, payload: Record<string, unknown>) => {
      const requiredPrefix = `ext.plugin.${pluginId}.`;
      if (!schema.startsWith(requiredPrefix)) {
        throw new Error(`schema must start with '${requiredPrefix}'`);
      }
      await call("ext.send", { schema, payload });
    },
    sendBinaryExt: async (
      schema: string,
      dataBase64: string,
      compression: PluginCompressionKind = "none"
    ) => {
      const requiredPrefix = `ext.plugin.${pluginId}.`;
      if (!schema.startsWith(requiredPrefix)) {
        throw new Error(`schema must start with '${requiredPrefix}'`);
      }
      await call("ext.sendBinary", { schema, dataBase64, compression });
    },
    on: (event: PluginEventName, handler: (payload: Record<string, unknown>) => void) => {
      let set = eventListeners.get(event);
      if (!set) {
        set = new Set();
        eventListeners.set(event, set);
      }
      set.add(handler);
      return () => {
        set?.delete(handler);
      };
    },
    dispose: () => {
      eventSource?.removeEventListener("message", onMessage);
      eventListeners.clear();
      for (const [, entry] of pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error("RPC client disposed"));
      }
      pending.clear();
    },
  };
}

export interface MockPluginHostOptions {
  hostPluginApi?: number;
  appVersion?: string;
  platform?: string;
  locale?: string;
  theme?: string;
  grantedPermissions?: string[];
  hosts?: PluginDeviceHostSummary[];
  activeHostId?: string | null;
  activeTargetId?: string | null;
  localFiles?: Record<string, PluginFilesListing>;
  remoteFiles?: Record<string, PluginFilesListing>;
  fetchHandler?: (url: string, opts?: PluginNetFetchOptions) => Promise<PluginNetFetchResponse>;
  localeBundles?: Record<string, PluginLocaleBundle>;
  docs?: PluginResolvedDocs;
}

export interface MockPluginHost extends PluginSdkBridge {
  readonly sentExtensions: Array<{ schema: string; payload: Record<string, unknown> }>;
  readonly sentBinaryExtensions: Array<{
    schema: string;
    dataBase64: string;
    compression: PluginCompressionKind;
  }>;
  readonly toasts: string[];
  readonly openedSlots: PluginSlotTarget[];
  readonly notificationsLog: PluginNotificationPayload[];
  readonly injectedInputs: PluginInjectInputAction[];
  readonly fsOperations: Array<{ op: string; payload: Record<string, unknown> }>;
  readonly streamsLog: Array<{ op: string; streamId: string; detail?: string }>;
  readonly slotStates: Record<string, PluginSlotDynamicState>;
  floatingOpen: boolean;
  activeThemeId: string | null;
  activeCursor: PluginCursorSpec | null;
  emit(event: PluginEventName, payload?: Record<string, unknown>): void;
  snapshotConfig(): Record<string, unknown>;
}

/**
 * In-memory Mock Host for offline unit testing of KuKu plugins outside the desktop app.
 */
export function createMockPluginHost(
  pluginId: string,
  initialConfig: Record<string, unknown> = {},
  hostPluginApiOrOpts: number | MockPluginHostOptions = HOST_PLUGIN_API_VERSION
): MockPluginHost {
  const opts: MockPluginHostOptions =
    typeof hostPluginApiOrOpts === "number"
      ? { hostPluginApi: hostPluginApiOrOpts }
      : hostPluginApiOrOpts;
  const hostPluginApi = opts.hostPluginApi ?? HOST_PLUGIN_API_VERSION;
  const defaults = { ...initialConfig };
  let state = { ...initialConfig };
  const sentExtensions: Array<{ schema: string; payload: Record<string, unknown> }> = [];
  const sentBinaryExtensions: Array<{
    schema: string;
    dataBase64: string;
    compression: PluginCompressionKind;
  }> = [];
  const toasts: string[] = [];
  const openedSlots: PluginSlotTarget[] = [];
  const notificationsLog: PluginNotificationPayload[] = [];
  const injectedInputs: PluginInjectInputAction[] = [];
  const fsOperations: Array<{ op: string; payload: Record<string, unknown> }> = [];
  const streamsLog: Array<{ op: string; streamId: string; detail?: string }> = [];
  const slotStates: Record<string, PluginSlotDynamicState> = {};
  const themes = new Map<string, PluginThemeDefinition>();
  const gestures = new Map<string, PluginGestureBinding>();
  let streamSeq = 1;
  let networkPolicy: PluginNetworkPolicy = {
    prefer_lan: true,
    route_mode: "auto",
    relay_fallback_ms: 1500,
    p2p_retry_limit: 3,
  };
  let mediaQos: PluginMediaQosPolicy = {
    profile: "auto",
    max_bitrate_kbps: 12000,
    target_fps: 60,
    preferred_codec: "auto",
    data_compression: "balanced",
  };
  let viewportState: PluginViewportState = {
    scale: 1,
    panX: 0,
    panY: 0,
    fitMode: "fit",
  };
  let inputPolicy: PluginInputPolicy = {
    enableLeftClick: true,
    enableRightClick: true,
    enableWheel: true,
    rightLongPressMs: 380,
    disableBuiltinLongPress: false,
    persistScope: "global",
  };
  let imeState: PluginImeState = {
    visible: false,
    heightPx: 0,
    decoupled: false,
  };
  let hudPolicy: PluginHudPolicy = {
    showImeHint: true,
    showImeShortcutBar: true,
    decoupleSystemIme: false,
    keepSideDockOnIme: false,
    topBarLeftAction: "disconnect",
  };
  let hudDockLayout: PluginHudDockLayout = {
    edge: "right",
    order: [],
    hiddenIds: [],
  };
  const listeners = new Map<
    PluginEventName,
    Set<(payload: Record<string, unknown>) => void>
  >();

  const mockHosts: PluginDeviceHostSummary[] = opts.hosts ?? [];
  const activeHostId = opts.activeHostId ?? mockHosts[0]?.host_id ?? null;
  const activeTargetId = opts.activeTargetId ?? mockHosts[0]?.targets[0]?.id ?? null;

  const emptyListing = (targetId: string, currentPath: string): PluginFilesListing => ({
    target_id: targetId,
    current_path: currentPath,
    parent_path: null,
    entries: [],
  });

  const mock: MockPluginHost = {
    pluginId,
    hostPluginApi,
    sentExtensions,
    sentBinaryExtensions,
    toasts,
    openedSlots,
    notificationsLog,
    injectedInputs,
    fsOperations,
    streamsLog,
    slotStates,
    floatingOpen: false,
    activeThemeId: null,
    activeCursor: null,
    snapshotConfig: () => ({ ...state }),
    emit: (event, payload = {}) => {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        fn(payload);
      }
    },
    host: {
      info: async () => ({
        host_plugin_api: hostPluginApi,
        abi_version: HOST_PLUGIN_ABI_VERSION,
        app_version: opts.appVersion ?? "0.1.9",
        platform: opts.platform ?? "macos",
        locale: opts.locale ?? "zh-CN",
        theme: opts.theme ?? "light",
        plugin_id: pluginId,
        granted_permissions: opts.grantedPermissions ?? [
          "storage.local",
          "ui.settings",
          "ui.toolbar",
          "ui.workspace",
          "ui.notifications",
          "device.list:read",
          "session.lifecycle:read",
          "session.frame:snapshot",
          "session.input:inject",
          "gesture.bind",
          "stage.cursor",
          "stage.viewport",
          "input.policy:read",
          "input.policy:write",
          "ui.ime",
          "input.speech",
          "ui.hud.layout",
          "theme.write",
          "network.policy:read",
          "network.policy:write",
          "media.qos:write",
          "fs.scoped:readwrite",
          "krp.ext:send",
          "krp.stream:binary",
        ],
        capabilities: [...ABI_V1_3_CAPABILITIES],
      }),
    },
    i18n: {
      getBundle: async (locale?: string) => {
        const bundles = opts.localeBundles ?? {};
        const supportedLocales = Object.keys(bundles).length > 0 ? Object.keys(bundles) : ["en"];
        const req = locale ?? opts.locale ?? "en";
        const matched =
          bundles[req] ?? bundles.en ?? Object.values(bundles)[0] ?? {
            schema_version: 1 as const,
            locale: "en",
            messages: {},
          };
        return {
          ...matched,
          activeLocale: matched.locale || req,
          supportedLocales,
        };
      },
    },
    plugin: {
      getDocs: async (locale?: string) =>
        opts.docs ?? {
          locale: locale ?? opts.locale ?? "en",
          supportedLocales: Object.keys(opts.localeBundles ?? {}).length > 0
            ? Object.keys(opts.localeBundles ?? {})
            : ["en"],
          guide: { summary: "Mock guide summary", sections: [] },
          changelog: [],
        },
    },
    config: {
      get: async <T extends Record<string, unknown> = Record<string, unknown>>() =>
        ({ ...state }) as T,
      set: async (patch: Record<string, unknown>) => {
        state = { ...state, ...patch };
      },
      reset: async () => {
        state = { ...defaults };
      },
    },
    ui: {
      toast: async (message: string) => {
        toasts.push(message);
      },
      openSlot: async (target: PluginSlotTarget) => {
        openedSlots.push(target);
      },
      openFloating: async () => {
        mock.floatingOpen = true;
      },
      closeFloating: async () => {
        mock.floatingOpen = false;
      },
      setFloatingBounds: async () => {},
      setSlotState: async (slotId: PluginSlotId, next: PluginSlotDynamicState) => {
        slotStates[slotId] = { ...(slotStates[slotId] ?? {}), ...next };
        return { ok: true };
      },
      getDesignTokens: async () => ({
        theme: opts.theme ?? "light",
        dir: "ltr",
        tokens: {
          "--kuku-bg": "#f8fafc",
          "--kuku-surface": "#ffffff",
          "--kuku-fg": "#0f172a",
          "--kuku-muted": "#64748b",
          "--kuku-border": "#e2e8f0",
          "--kuku-primary": "#2563eb",
          "--kuku-primary-fg": "#ffffff",
          "--kuku-danger": "#dc2626",
          "--kuku-radius": "8px",
          "--kuku-font": "system-ui, sans-serif",
        },
      }),
    },
    notifications: {
      send: async (payload: PluginNotificationPayload) => {
        notificationsLog.push(payload);
        return { delivered: true, channel: "mock" };
      },
    },
    theme: {
      list: async () => [...themes.values()],
      register: async (theme: PluginThemeDefinition) => {
        themes.set(theme.id, theme);
        return { ok: true, id: theme.id };
      },
      apply: async (themeId: string) => {
        if (!themes.has(themeId)) {
          throw new Error(`theme not registered: ${themeId}`);
        }
        mock.activeThemeId = themeId;
        return { ok: true, id: themeId };
      },
      reset: async () => {
        mock.activeThemeId = null;
      },
    },
    devices: {
      list: async () => ({
        hosts: [...mockHosts],
        activeHostId,
        activeTargetId,
      }),
      getActive: async () => ({
        hostId: activeHostId,
        targetId: activeTargetId,
      }),
    },
    session: {
      getState: async () => ({
        connected: Boolean(activeHostId),
        hostId: activeHostId,
        hostName: mockHosts.find((h) => h.host_id === activeHostId)?.host_name ?? null,
        targetId: activeTargetId,
        targetName:
          mockHosts
            .find((h) => h.host_id === activeHostId)
            ?.targets.find((t) => t.id === activeTargetId)?.name ?? null,
        viewportWidth: 1920,
        viewportHeight: 1080,
        fps: 60,
        rttMs: 18,
        transportKind: "lan_direct",
      }),
      snapshotFrame: async (snapOpts) => ({
        dataUrl: "data:image/png;base64,iVBORw0KGgo=",
        width: snapOpts?.maxWidth ?? 640,
        height: 360,
        format: snapOpts?.format ?? "image/jpeg",
        capturedAtMs: Date.now(),
      }),
      injectInput: async (action) => {
        injectedInputs.push(action);
        return { ok: true };
      },
      emergencyStop: async () => ({ stopped: true }),
    },
    stage: {
      setCursor: async (spec) => {
        mock.activeCursor = spec;
        return { ok: true };
      },
      resetCursor: async () => {
        mock.activeCursor = null;
      },
      getViewport: async () => ({ ...viewportState }),
      setViewport: async (patch) => {
        if (patch.reset) {
          viewportState = { scale: 1, panX: 0, panY: 0, fitMode: patch.fitMode ?? "fit" };
        } else {
          viewportState = {
            scale: patch.scale ?? viewportState.scale,
            panX: patch.panX ?? viewportState.panX,
            panY: patch.panY ?? viewportState.panY,
            fitMode: patch.fitMode ?? viewportState.fitMode,
          };
        }
        mock.emit("stage.viewportChanged", { ...viewportState });
        return { ...viewportState };
      },
    },
    input: {
      getPolicy: async () => ({ ...inputPolicy }),
      setPolicy: async (patch) => {
        inputPolicy = { ...inputPolicy, ...patch };
        return { ...inputPolicy };
      },
    },
    ime: {
      show: async () => {
        imeState = { ...imeState, visible: true, heightPx: 300 };
        mock.emit("ime.visibilityChanged", { ...imeState });
        return { ok: true, visible: true };
      },
      hide: async () => {
        imeState = { ...imeState, visible: false, heightPx: 0 };
        mock.emit("ime.visibilityChanged", { ...imeState });
        return { ok: true, visible: false };
      },
      getState: async () => ({ ...imeState }),
    },
    speech: {
      startRecognition: async () => ({ started: true, supported: true }),
      stopRecognition: async () => ({ stopped: true }),
    },
    hud: {
      getPolicy: async () => ({ ...hudPolicy }),
      setPolicy: async (patch) => {
        hudPolicy = { ...hudPolicy, ...patch };
        imeState = { ...imeState, decoupled: hudPolicy.decoupleSystemIme };
        return { ...hudPolicy };
      },
      dock: {
        getLayout: async () => ({
          edge: hudDockLayout.edge,
          order: [...hudDockLayout.order],
          hiddenIds: [...hudDockLayout.hiddenIds],
        }),
        setLayout: async (patch) => {
          hudDockLayout = {
            edge: patch.edge ?? hudDockLayout.edge,
            order: patch.order ? [...patch.order] : [...hudDockLayout.order],
            hiddenIds: patch.hiddenIds ? [...patch.hiddenIds] : [...hudDockLayout.hiddenIds],
          };
          return {
            edge: hudDockLayout.edge,
            order: [...hudDockLayout.order],
            hiddenIds: [...hudDockLayout.hiddenIds],
          };
        },
        reset: async () => {
          hudDockLayout = { edge: "right", order: [], hiddenIds: [] };
          return { edge: "right", order: [], hiddenIds: [] };
        },
      },
    },
    gesture: {
      register: async (binding) => {
        gestures.set(binding.id, binding);
        return { ok: true, id: binding.id };
      },
      unregister: async (id) => {
        gestures.delete(id);
      },
      list: async () => [...gestures.values()],
    },
    network: {
      getStats: async () => ({
        transportKind: "lan_direct",
        rttMs: 18,
        fps: 60,
        connected: Boolean(activeHostId),
      }),
      getPolicy: async () => ({ ...networkPolicy }),
      setPolicy: async (patch) => {
        networkPolicy = { ...networkPolicy, ...patch };
        return { ...networkPolicy };
      },
    },
    media: {
      getQos: async () => ({ ...mediaQos }),
      setQos: async (patch) => {
        mediaQos = { ...mediaQos, ...patch };
        return { ...mediaQos };
      },
    },
    fs: {
      listLocal: async (dirPath?: string) => {
        if (dirPath) validateFsPathClient(dirPath);
        const key = dirPath ?? "/";
        return opts.localFiles?.[key] ?? emptyListing("local", key);
      },
      listRemote: async (hostId: string, targetId: string, dirPath?: string) => {
        if (dirPath) validateFsPathClient(dirPath);
        const p = dirPath ?? "/";
        const key = `${hostId}:${targetId}:${p}`;
        return opts.remoteFiles?.[key] ?? opts.remoteFiles?.[p] ?? emptyListing(targetId, p);
      },
      createLocalDir: async (dirPath: string) => {
        validateFsPathClient(dirPath);
        fsOperations.push({ op: "createLocalDir", payload: { path: dirPath } });
      },
      createRemoteDir: async (hostId: string, targetId: string, dirPath: string) => {
        validateFsPathClient(dirPath);
        fsOperations.push({
          op: "createRemoteDir",
          payload: { hostId, targetId, path: dirPath },
        });
      },
      pushFile: async (params) => {
        validateFsPathClient(params.localPath);
        validateFsPathClient(params.remoteDir);
        fsOperations.push({ op: "pushFile", payload: { ...params } });
        return { ok: true };
      },
      pullFile: async (params) => {
        validateFsPathClient(params.remotePath);
        validateFsPathClient(params.localDir);
        fsOperations.push({ op: "pullFile", payload: { ...params } });
        return { ok: true };
      },
    },
    stream: {
      open: async (tag, sOpts) => {
        const streamId = `${pluginId}__plg_${tag}_${streamSeq++}`;
        streamsLog.push({ op: "open", streamId, detail: sOpts?.compression ?? "none" });
        return { streamId };
      },
      write: async (streamId, dataBase64) => {
        streamsLog.push({ op: "write", streamId, detail: String(dataBase64.length) });
        return { ok: true, bytes: dataBase64.length };
      },
      close: async (streamId) => {
        streamsLog.push({ op: "close", streamId });
      },
    },
    net: {
      fetch: async (url, fetchOpts) => {
        if (!url.startsWith("https://")) {
          throw new Error("net.fetch only allows https:// URLs");
        }
        if (opts.fetchHandler) {
          return opts.fetchHandler(url, fetchOpts);
        }
        return { status: 200, headers: { "content-type": "application/json" }, bodyText: "{}" };
      },
    },
    sendExt: async (schema: string, payload: Record<string, unknown>) => {
      const requiredPrefix = `ext.plugin.${pluginId}.`;
      if (!schema.startsWith(requiredPrefix)) {
        throw new Error(`schema must start with '${requiredPrefix}'`);
      }
      sentExtensions.push({ schema, payload: { ...payload } });
    },
    sendBinaryExt: async (
      schema: string,
      dataBase64: string,
      compression: PluginCompressionKind = "none"
    ) => {
      const requiredPrefix = `ext.plugin.${pluginId}.`;
      if (!schema.startsWith(requiredPrefix)) {
        throw new Error(`schema must start with '${requiredPrefix}'`);
      }
      sentBinaryExtensions.push({ schema, dataBase64, compression });
    },
    on: (event, handler) => {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(handler);
      return () => {
        set?.delete(handler);
      };
    },
  };

  return mock;
}
