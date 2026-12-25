/**
 * JSON-RPC 2.0 iframe client & offline Mock Host for `@kuku-remote/plugin-sdk`.
 * Matches the full ABI v1.6.0 contract implemented by KuKu Remote's `PluginIframeSandbox`.
 */

import { bytesToBase64, compressBytes } from "./binary.ts";
import {
  HOST_PLUGIN_ABI_VERSION,
  HOST_PLUGIN_API_VERSION,
  applyDesignTokensToDocument,
  type PluginCaptureThumbnailRequest,
  type PluginCaptureThumbnailResult,
  type PluginCompressionKind,
  type PluginCursorSpec,
  type PluginDesignTokens,
  type PluginDeviceConnectRequest,
  type PluginDeviceHostSummary,
  type PluginDeviceInventory,
  type PluginEventName,
  type PluginEventPayloadMap,
  type PluginFilesListing,
  type PluginFloatingBounds,
  type PluginFloatingOpenOptions,
  type PluginFrameSnapshotOptions,
  type PluginFrameSnapshotResult,
  type PluginGestureBinding,
  type PluginHostGuardStyleSpec,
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
  type PluginPortProbeResult,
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
  postMessage(message: unknown, targetOrigin: string, transfer?: Transferable[]): void;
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

export interface PluginBootstrapOptions {
  /** Automatically call `ui.ready()` after `host.ready` or token sync (default: true). */
  autoReady?: boolean;
  /** Automatically observe `document.body` and report height via `ui.reportHeight()` (default: true). */
  autoHeight?: boolean;
  /** Forward uncaught `error` / `unhandledrejection` events to `plugin.error` (default: true). */
  catchUncaughtErrors?: boolean;
  /** Automatically apply `event.theme.tokensChanged` CSS variables to `document.documentElement` (default: true). */
  applyTokens?: boolean;
  /** Optional callback triggered when `event.locale.changed` arrives. */
  onLocaleChanged?: (payload: PluginEventPayloadMap["locale.changed"]) => void;
}

export interface PluginIframeClientOptions {
  eventSource?: MessageEventSource;
  hostPluginApi?: number;
  timeoutMs?: number;
  /** Wait for a one-time `event.host.ready` handshake before sending the very first RPC (default: false). */
  waitForHostReady?: boolean;
  /** Maximum milliseconds to wait for the one-time `event.host.ready` handshake (default: 400). */
  hostReadyTimeoutMs?: number;
}

export interface PluginIframeClient extends PluginSdkBridge {
  /** Boot helper: applies tokens, wires `autoReady`, `autoHeight` ResizeObserver, and error forwarding. */
  bootstrap(opts?: PluginBootstrapOptions): Promise<PluginHostInfo>;
  /** Wait for the one-time `event.host.ready` handshake (resolves immediately once seen or timed out). */
  waitForReady(timeoutMs?: number): Promise<void>;
  dispose(): void;
}

/**
 * Complete ABI v1.6.0 capability list matching `PluginIframeSandbox.tsx` (`ABI_CAPABILITIES`).
 * Contains all 120 JSON-RPC capability methods plus `"events"`.
 */
export const ABI_V1_6_CAPABILITIES: readonly string[] = [
  "host.info",
  "i18n.getBundle",
  "plugin.getDocs",
  "config.get",
  "config.set",
  "config.reset",
  "storage.getJson",
  "storage.setJson",
  "ui.toast",
  "ui.openSlot",
  "ui.openFloating",
  "ui.closeFloating",
  "ui.setFloatingBounds",
  "ui.setSlotState",
  "ui.setWindowFullscreen",
  "ui.getDesignTokens",
  "ui.reportHeight",
  "ui.ready",
  "notifications.send",
  "theme.list",
  "theme.register",
  "theme.apply",
  "theme.reset",
  "theme.getHostGuardStyle",
  "theme.setHostGuardStyle",
  "theme.resetHostGuardStyle",
  "devices.list",
  "devices.listInventory",
  "devices.getActive",
  "devices.captureThumbnail",
  "devices.connect",
  "devices.openSession",
  "devices.controlTarget",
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
  "fs.deleteLocal",
  "fs.deleteRemote",
  "fs.pushFile",
  "fs.pullFile",
  "fs.getWorkspaceState",
  "fs.selectTarget",
  "fs.enqueueTransfers",
  "fs.clearFinishedTransfers",
  "fs.pickUploadFiles",
  "fs.requestAllFilesPermission",
  "fs.rememberDir",
  "apps.getState",
  "apps.selectTarget",
  "apps.refresh",
  "apps.launch",
  "apps.pinShortcut",
  "apps.downloadWebClip",
  "apps.pickApk",
  "apps.inspectApk",
  "apps.installApk",
  "portMapping.getState",
  "portMapping.selectDevice",
  "portMapping.connectTunnelOnly",
  "portMapping.upsertRule",
  "portMapping.deleteRule",
  "portMapping.toggleRule",
  "portMapping.probeTarget",
  "portMapping.pickFreePort",
  "portMapping.closeEphemeral",
  "portMapping.openLocalHttp",
  "portMapping.triggerRemoteUpgrade",
  "virtualDisplay.getState",
  "virtualDisplay.launch",
  "virtualDisplay.openRemoteToAuth",
  "virtualDisplay.dismissError",
  "powerControl.getState",
  "powerControl.wakeDevice",
  "powerControl.setHostWol",
  "powerControl.inspectHostWol",
  "powerControl.applyHostWolSetup",
  "keymap.getState",
  "keymap.activatePreset",
  "keymap.disableActive",
  "keymap.importShareCode",
  "keymap.exportShareCode",
  "hostControl.getState",
  "hostControl.setPolicy",
  "hostControl.openSurface",
  "hostControl.copyText",
  "ext.send",
  "ext.sendBinary",
  "stream.open",
  "stream.write",
  "stream.close",
  "net.fetch",
  "events",
];

/** Backward-compatible capability aliases. */
export const ABI_V1_5_CAPABILITIES: readonly string[] = ABI_V1_6_CAPABILITIES;
export const ABI_V1_4_CAPABILITIES: readonly string[] = ABI_V1_6_CAPABILITIES;
export const ABI_V1_3_CAPABILITIES: readonly string[] = ABI_V1_6_CAPABILITIES;
export const ABI_V1_2_CAPABILITIES: readonly string[] = ABI_V1_6_CAPABILITIES;

const SAFE_STORAGE_KEY_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const MAX_STORAGE_JSON_BYTES = 256 * 1024;

function validateFsPathClient(raw: string): void {
  if (raw.includes("\0")) {
    throw new Error("path must not contain null bytes");
  }
  const normalized = raw.replace(/\\/g, "/");
  if (normalized.split("/").some((seg) => seg === "..")) {
    throw new Error("path traversal segment '..' is not allowed");
  }
}

function validateStorageKeyClient(key: string): void {
  if (!SAFE_STORAGE_KEY_RE.test(key)) {
    throw new Error("invalid storage key (must match /^[a-zA-Z0-9._-]{1,64}$/)");
  }
}

function validateSchemaPrefix(pluginId: string, schema: string): void {
  const requiredPrefix = `ext.plugin.${pluginId}.`;
  if (!schema.startsWith(requiredPrefix)) {
    throw new Error(`schema must start with '${requiredPrefix}'`);
  }
}

/**
 * Convenience wrapper over `createPluginIframeClient` that targets `window.parent`
 * inside a sandboxed plugin iframe and automatically reads `?theme=` & `?surface=`.
 */
export function createPluginClient(
  pluginId: string,
  options?: PluginIframeClientOptions & { targetWindow?: PostMessageTarget }
): PluginIframeClient {
  const target =
    options?.targetWindow ??
    (typeof window !== "undefined" ? (window.parent as unknown as PostMessageTarget) : undefined);
  if (!target) {
    throw new Error("createPluginClient requires a browser iframe window or explicit targetWindow");
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    try {
      const q = new URLSearchParams(window.location.search || "");
      const surf = q.get("surface");
      const theme = q.get("theme");
      if (surf) document.documentElement.dataset.kukuSurface = surf;
      if (theme === "dark" || theme === "light") {
        document.documentElement.dataset.kukuTheme = theme;
      }
    } catch {
      // Ignore URLSearchParams errors in non-standard environments.
    }
  }
  return createPluginIframeClient(pluginId, target, options);
}

export function createPluginIframeClient(
  pluginId: string,
  targetWindow: PostMessageTarget,
  options?: PluginIframeClientOptions
): PluginIframeClient {
  let nextId = 1;
  const timeoutMs = options?.timeoutMs ?? 5000;
  let hostReadySeen = false;
  let readyPromise: Promise<void> | null = null;
  let resolveReady: (() => void) | null = null;
  let resizeObserver: ResizeObserver | null = null;
  const cleanupFns: Array<() => void> = [];

  const pending = new Map<
    number,
    {
      resolve: (value: unknown) => void;
      reject: (reason: Error) => void;
      timer: ReturnType<typeof setTimeout>;
    }
  >();
  const eventListeners = new Map<string, Set<(payload: unknown) => void>>();

  const eventSource: MessageEventSource | undefined =
    options?.eventSource ??
    (typeof window !== "undefined" ? (window as unknown as MessageEventSource) : undefined);

  const markHostReady = () => {
    hostReadySeen = true;
    if (resolveReady) {
      const fn = resolveReady;
      resolveReady = null;
      fn();
    }
  };

  const waitForReady = (maxWaitMs = options?.hostReadyTimeoutMs ?? 400): Promise<void> => {
    if (hostReadySeen) return Promise.resolve();
    if (!readyPromise) {
      readyPromise = new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          resolveReady = null;
          resolve();
        }, maxWaitMs);
        resolveReady = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    }
    return readyPromise;
  };

  const onMessage = (event: RpcMessageEvent) => {
    const msg = event.data as RpcResponse | null | undefined;
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
      return;
    }
    if (typeof msg.method === "string" && msg.method.startsWith("event.") && msg.id === undefined) {
      const evName = msg.method.slice("event.".length);
      if (evName === "host.ready") {
        markHostReady();
      }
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

  const sendRaw = <T>(
    method: string,
    params?: Record<string, unknown>,
    transfer?: Transferable[]
  ): Promise<T> => {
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
      const envelope = {
        jsonrpc: "2.0",
        id,
        method,
        params: params ?? {},
      };
      if (transfer && transfer.length > 0) {
        try {
          targetWindow.postMessage(envelope, "*", transfer);
        } catch {
          targetWindow.postMessage(envelope, "*");
        }
      } else {
        targetWindow.postMessage(envelope, "*");
      }
    });
  };

  const call = async <T>(
    method: string,
    params?: Record<string, unknown>,
    transfer?: Transferable[]
  ): Promise<T> => {
    // One-time boot handshake wait — never loops or spams retries per RPC.
    if (options?.waitForHostReady && !hostReadySeen) {
      await waitForReady();
    }
    return sendRaw<T>(method, params, transfer);
  };

  const extBridge: PluginSdkBridge["ext"] = {
    send: async (schema: string, payload: Record<string, unknown>) => {
      validateSchemaPrefix(pluginId, schema);
      await call("ext.send", { schema, payload });
    },
    sendBinary: async (
      schema: string,
      dataBase64: string,
      compression: PluginCompressionKind = "none"
    ) => {
      validateSchemaPrefix(pluginId, schema);
      await call("ext.sendBinary", { schema, dataBase64, compression });
    },
    sendBytes: async (schema: string, bytes: Uint8Array, opts) => {
      validateSchemaPrefix(pluginId, schema);
      const wantComp = opts?.compression ?? "none";
      if (wantComp !== "none") {
        const comp = await compressBytes(bytes, wantComp);
        const dataBase64 = bytesToBase64(comp.bytes);
        await call("ext.sendBinary", { schema, dataBase64, compression: comp.format });
        return;
      }
      const dataBase64 = bytesToBase64(bytes);
      if (opts?.transfer && bytes.byteLength > 0 && typeof ArrayBuffer !== "undefined") {
        const copy = new Uint8Array(bytes);
        await call("ext.sendBinary", { schema, dataBase64, compression: "none" }, [copy.buffer]);
      } else {
        await call("ext.sendBinary", { schema, dataBase64, compression: "none" });
      }
    },
  };

  const client: PluginIframeClient = {
    pluginId,
    hostPluginApi: options?.hostPluginApi ?? HOST_PLUGIN_API_VERSION,
    host: {
      info: () => call<PluginHostInfo>("host.info"),
    },
    i18n: {
      getBundle: (locale?: string) =>
        call<
          PluginLocaleBundle & {
            activeLocale: string;
            defaultLocale: string;
            supportedLocales: string[];
          }
        >("i18n.getBundle", locale ? { locale } : {}),
    },
    plugin: {
      getDocs: (locale?: string) =>
        call<PluginResolvedDocs>("plugin.getDocs", locale ? { locale } : {}),
      reportError: (message: string, detail?: Record<string, unknown>) =>
        call<{ recorded: boolean }>("plugin.error", { message, ...(detail ? { detail } : {}) }),
    },
    config: {
      get: <T extends Record<string, unknown> = Record<string, unknown>>() =>
        call<T>("config.get"),
      set: <T extends Record<string, unknown> = Record<string, unknown>>(
        patch: Record<string, unknown>
      ) => call<T>("config.set", { patch }),
      reset: <T extends Record<string, unknown> = Record<string, unknown>>() =>
        call<T>("config.reset"),
    },
    storage: {
      getJson: async <T = unknown>(key: string) => {
        validateStorageKeyClient(key);
        return call<{ key: string; value: T | null }>("storage.getJson", { key });
      },
      setJson: async (key: string, value: unknown) => {
        validateStorageKeyClient(key);
        const serialized = JSON.stringify(value ?? null);
        if (serialized.length > MAX_STORAGE_JSON_BYTES) {
          throw new Error("storage payload exceeds 256 KiB limit");
        }
        return call<{ ok: boolean; key: string }>("storage.setJson", { key, value });
      },
    },
    ui: {
      ready: () => call<{ ok: boolean }>("ui.ready"),
      reportHeight: (height: number) =>
        call<{ ok: boolean }>("ui.reportHeight", { height: Math.max(1, Math.round(height)) }),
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
      setWindowFullscreen: (req) =>
        call<{ fullscreen: boolean }>(
          "ui.setWindowFullscreen",
          req as unknown as Record<string, unknown>
        ),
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
        call<(PluginHostGuardStyleSpec & { pluginId: string }) | null>("theme.getHostGuardStyle"),
      setHostGuardStyle: (style: PluginHostGuardStyleSpec) =>
        call<{ ok: boolean; style: PluginHostGuardStyleSpec & { pluginId: string } }>(
          "theme.setHostGuardStyle",
          { style }
        ),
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
      listInventory: () => call<PluginDeviceInventory>("devices.listInventory"),
      getActive: () =>
        call<{ hostId: string | null; targetId: string | null }>("devices.getActive"),
      captureThumbnail: (req: PluginCaptureThumbnailRequest) =>
        call<PluginCaptureThumbnailResult>(
          "devices.captureThumbnail",
          req as unknown as Record<string, unknown>
        ),
      connect: (req: PluginDeviceConnectRequest) =>
        call<{ ok: boolean }>("devices.connect", req as unknown as Record<string, unknown>),
      openSession: (req) =>
        call<{ ok: boolean }>("devices.openSession", req as unknown as Record<string, unknown>),
      controlTarget: (req) =>
        call<{ ok: boolean }>("devices.controlTarget", req as unknown as Record<string, unknown>),
    },
    session: {
      getState: () => call<PluginSessionState>("session.getState"),
      snapshotFrame: (opts?: PluginFrameSnapshotOptions) =>
        call<PluginFrameSnapshotResult>(
          "session.snapshotFrame",
          (opts ?? {}) as Record<string, unknown>
        ),
      injectInput: (action: PluginInjectInputAction) =>
        call<{ ok: boolean }>("session.injectInput", action as unknown as Record<string, unknown>),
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
      deleteLocal: async (filePath: string) => {
        validateFsPathClient(filePath);
        await call("fs.deleteLocal", { path: filePath });
      },
      deleteRemote: async (hostId: string, targetId: string, filePath: string) => {
        validateFsPathClient(filePath);
        await call("fs.deleteRemote", { hostId, targetId, path: filePath });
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
      getWorkspaceState: <T = Record<string, unknown>>() => call<T>("fs.getWorkspaceState"),
      selectTarget: (req) =>
        call<{ ok: boolean }>("fs.selectTarget", req as unknown as Record<string, unknown>),
      enqueueTransfers: (items) => call<{ ok: boolean }>("fs.enqueueTransfers", { items }),
      clearFinishedTransfers: () => call<{ ok: boolean }>("fs.clearFinishedTransfers"),
      pickUploadFiles: (req) =>
        call<unknown>("fs.pickUploadFiles", req as unknown as Record<string, unknown>),
      requestAllFilesPermission: () => call<unknown>("fs.requestAllFilesPermission"),
      rememberDir: (req) =>
        call<{ ok: boolean }>("fs.rememberDir", req as unknown as Record<string, unknown>),
    },
    apps: {
      getState: <T = Record<string, unknown>>() => call<T>("apps.getState"),
      selectTarget: (req) =>
        call<unknown>("apps.selectTarget", req as unknown as Record<string, unknown>),
      refresh: () => call<unknown>("apps.refresh"),
      launch: (packageName, orientation) =>
        call<unknown>("apps.launch", { packageName, orientation: orientation ?? null }),
      pinShortcut: (packageName) => call<unknown>("apps.pinShortcut", { packageName }),
      downloadWebClip: (packageName) => call<unknown>("apps.downloadWebClip", { packageName }),
      pickApk: () => call<unknown>("apps.pickApk"),
      inspectApk: (apkPath) => {
        validateFsPathClient(apkPath);
        return call<unknown>("apps.inspectApk", { path: apkPath });
      },
      installApk: (apkPath) => {
        if (apkPath) validateFsPathClient(apkPath);
        return call<unknown>("apps.installApk", apkPath ? { path: apkPath } : {});
      },
    },
    portMapping: {
      getState: <T = Record<string, unknown>>() => call<T>("portMapping.getState"),
      selectDevice: (deviceId) => call<{ ok: boolean }>("portMapping.selectDevice", { deviceId }),
      connectTunnelOnly: (deviceId) => call<unknown>("portMapping.connectTunnelOnly", { deviceId }),
      upsertRule: (rule) => call<unknown>("portMapping.upsertRule", { rule }),
      deleteRule: (ruleId) => call<unknown>("portMapping.deleteRule", { ruleId }),
      toggleRule: (ruleId, enabled) =>
        call<unknown>("portMapping.toggleRule", { ruleId, enabled }),
      probeTarget: (req) =>
        call<PluginPortProbeResult>(
          "portMapping.probeTarget",
          req as unknown as Record<string, unknown>
        ),
      pickFreePort: (bindIp) =>
        call<{ port: number }>("portMapping.pickFreePort", bindIp ? { bindIp } : {}),
      closeEphemeral: (tunnelId) => call<unknown>("portMapping.closeEphemeral", { tunnelId }),
      openLocalHttp: (req) =>
        call<{ ok: boolean }>(
          "portMapping.openLocalHttp",
          req as unknown as Record<string, unknown>
        ),
      triggerRemoteUpgrade: (hostId) =>
        call<unknown>("portMapping.triggerRemoteUpgrade", { hostId }),
    },
    virtualDisplay: {
      getState: <T = Record<string, unknown>>() => call<T>("virtualDisplay.getState"),
      launch: (req) =>
        call<unknown>("virtualDisplay.launch", req as unknown as Record<string, unknown>),
      openRemoteToAuth: (hostId) => call<unknown>("virtualDisplay.openRemoteToAuth", { hostId }),
      dismissError: () => call<{ ok: boolean }>("virtualDisplay.dismissError"),
    },
    powerControl: {
      getState: <T = Record<string, unknown>>() => call<T>("powerControl.getState"),
      wakeDevice: (deviceId) => call<unknown>("powerControl.wakeDevice", { deviceId }),
      setHostWol: (req) =>
        call<unknown>("powerControl.setHostWol", req as unknown as Record<string, unknown>),
      inspectHostWol: () => call<Record<string, unknown>>("powerControl.inspectHostWol"),
      applyHostWolSetup: () => call<unknown>("powerControl.applyHostWolSetup"),
    },
    keymap: {
      getState: <T = Record<string, unknown>>() => call<T>("keymap.getState"),
      activatePreset: (presetId) => call<unknown>("keymap.activatePreset", { presetId }),
      disableActive: () => call<unknown>("keymap.disableActive"),
      importShareCode: (code) => call<unknown>("keymap.importShareCode", { code }),
      exportShareCode: () => call<Record<string, unknown>>("keymap.exportShareCode"),
    },
    hostControl: {
      getState: <T = Record<string, unknown>>() => call<T>("hostControl.getState"),
      setPolicy: (patch) => call<unknown>("hostControl.setPolicy", { patch }),
      openSurface: (target, params) =>
        call<unknown>("hostControl.openSurface", { ...(params ?? {}), target }),
      copyText: (text) => call<{ ok: boolean }>("hostControl.copyText", { text }),
    },
    ext: extBridge,
    stream: {
      open: (tag: string, opts?: { compression?: PluginCompressionKind }) =>
        call<{ streamId: string }>("stream.open", {
          tag,
          compression: opts?.compression ?? "none",
        }),
      write: (streamId: string, dataBase64: string) =>
        call<{ ok: boolean; bytes: number }>("stream.write", { streamId, dataBase64 }),
      writeBytes: async (streamId: string, bytes: Uint8Array, opts) => {
        const wantComp = opts?.compression ?? "none";
        if (wantComp !== "none") {
          const comp = await compressBytes(bytes, wantComp);
          const dataBase64 = bytesToBase64(comp.bytes);
          return call<{ ok: boolean; bytes: number }>("stream.write", {
            streamId,
            dataBase64,
            compression: comp.format,
          });
        }
        const dataBase64 = bytesToBase64(bytes);
        if (opts?.transfer && bytes.byteLength > 0 && typeof ArrayBuffer !== "undefined") {
          const copy = new Uint8Array(bytes);
          return call<{ ok: boolean; bytes: number }>(
            "stream.write",
            { streamId, dataBase64, bytes: copy.buffer },
            [copy.buffer]
          );
        }
        return call<{ ok: boolean; bytes: number }>("stream.write", { streamId, dataBase64 });
      },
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
    sendExt: extBridge.send,
    sendBinaryExt: extBridge.sendBinary,
    on: <E extends PluginEventName>(
      event: E,
      handler: (payload: PluginEventPayloadMap[E]) => void
    ) => {
      let set = eventListeners.get(event);
      if (!set) {
        set = new Set();
        eventListeners.set(event, set);
      }
      const wrapped = handler as (payload: unknown) => void;
      set.add(wrapped);
      return () => {
        set?.delete(wrapped);
      };
    },
    waitForReady,
    bootstrap: async (bootOpts?: PluginBootstrapOptions) => {
      const autoReady = bootOpts?.autoReady !== false;
      const autoHeight = bootOpts?.autoHeight !== false;
      const catchErrors = bootOpts?.catchUncaughtErrors !== false;
      const applyTokens = bootOpts?.applyTokens !== false;

      if (applyTokens) {
        cleanupFns.push(
          client.on("theme.tokensChanged", (tok) => {
            applyDesignTokensToDocument(tok.tokens, tok.theme, tok.dir);
          })
        );
      }
      if (bootOpts?.onLocaleChanged) {
        const cb = bootOpts.onLocaleChanged;
        cleanupFns.push(client.on("locale.changed", cb));
      }

      if (catchErrors && typeof window !== "undefined") {
        const onErr = (ev: Event) => {
          const e = ev as ErrorEvent;
          const message = e.message || "Unhandled plugin error";
          void client.plugin.reportError(message).catch(() => {});
        };
        const onRej = (ev: Event) => {
          const e = ev as PromiseRejectionEvent;
          const message =
            e.reason instanceof Error ? e.reason.message : String(e.reason ?? "Unhandled rejection");
          void client.plugin.reportError(message).catch(() => {});
        };
        window.addEventListener("error", onErr);
        window.addEventListener("unhandledrejection", onRej);
        cleanupFns.push(() => {
          window.removeEventListener("error", onErr);
          window.removeEventListener("unhandledrejection", onRej);
        });
      }

      await waitForReady();
      const [info, tokens] = await Promise.all([
        client.host.info(),
        applyTokens ? client.ui.getDesignTokens().catch(() => null) : Promise.resolve(null),
      ]);
      if (tokens) {
        applyDesignTokensToDocument(tokens.tokens, tokens.theme, tokens.dir);
      }

      if (autoHeight && typeof document !== "undefined" && document.body) {
        const report = () => {
          const h = Math.max(
            document.body.scrollHeight || 0,
            document.documentElement?.scrollHeight || 0
          );
          if (h > 0) void client.ui.reportHeight(h).catch(() => {});
        };
        report();
        if (typeof ResizeObserver !== "undefined") {
          resizeObserver = new ResizeObserver(report);
          resizeObserver.observe(document.body);
        }
      }

      if (autoReady) {
        await client.ui.ready().catch(() => {});
      }
      return info;
    },
    dispose: () => {
      eventSource?.removeEventListener("message", onMessage);
      eventListeners.clear();
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      while (cleanupFns.length > 0) {
        const fn = cleanupFns.pop();
        try {
          fn?.();
        } catch {
          // Ignore cleanup errors during teardown.
        }
      }
      for (const [, entry] of pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error("RPC client disposed"));
      }
      pending.clear();
    },
  };

  return client;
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
  inventory?: Partial<PluginDeviceInventory>;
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
  readonly reportedErrors: Array<{ message: string; detail?: Record<string, unknown> }>;
  readonly slotStates: Record<string, PluginSlotDynamicState>;
  readonly copiedTexts: string[];
  floatingOpen: boolean;
  isReady: boolean;
  reportedHeight: number | null;
  windowFullscreen: boolean;
  activeThemeId: string | null;
  activeCursor: PluginCursorSpec | null;
  hostGuardStyle: (PluginHostGuardStyleSpec & { pluginId: string }) | null;
  emit<E extends PluginEventName>(event: E, payload?: PluginEventPayloadMap[E]): void;
  snapshotConfig(): Record<string, unknown>;
  snapshotStorage(): Record<string, unknown>;
}

/**
 * In-memory Mock Host for offline unit testing of KuKu plugins outside the desktop app.
 * Covers every ABI v1.6.0 namespace.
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
  const kvStorage = new Map<string, unknown>();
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
  const reportedErrors: Array<{ message: string; detail?: Record<string, unknown> }> = [];
  const slotStates: Record<string, PluginSlotDynamicState> = {};
  const copiedTexts: string[] = [];
  const themes = new Map<string, PluginThemeDefinition>();
  const gestures = new Map<string, PluginGestureBinding>();
  let streamSeq = 1;
  let storageRevision = 0;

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

  let fsWorkspaceState: Record<string, unknown> = { selectedHostId: null, selectedTargetId: null };
  let appsState: Record<string, unknown> = { apps: [], selectedHostId: null };
  let portMappingState: Record<string, unknown> = { rules: [], tunnels: [], selectedDeviceId: null };
  let virtualDisplayState: Record<string, unknown> = { active: false, error: null };
  let powerControlState: Record<string, unknown> = { hostWolEnabled: false, devices: [] };
  let keymapState: Record<string, unknown> = { activePresetId: null, presets: [] };
  let hostControlState: Record<string, unknown> = { policy: {} };

  const listeners = new Map<string, Set<(payload: unknown) => void>>();

  const mockHosts: PluginDeviceHostSummary[] = opts.hosts ?? [];
  const activeHostId = opts.activeHostId ?? mockHosts[0]?.host_id ?? null;
  const activeTargetId = opts.activeTargetId ?? mockHosts[0]?.targets[0]?.id ?? null;

  const emptyListing = (targetId: string, currentPath: string): PluginFilesListing => ({
    target_id: targetId,
    current_path: currentPath,
    parent_path: null,
    entries: [],
  });

  const extBridge: PluginSdkBridge["ext"] = {
    send: async (schema: string, payload: Record<string, unknown>) => {
      validateSchemaPrefix(pluginId, schema);
      sentExtensions.push({ schema, payload: { ...payload } });
    },
    sendBinary: async (
      schema: string,
      dataBase64: string,
      compression: PluginCompressionKind = "none"
    ) => {
      validateSchemaPrefix(pluginId, schema);
      sentBinaryExtensions.push({ schema, dataBase64, compression });
    },
    sendBytes: async (schema: string, bytes: Uint8Array, sOpts) => {
      validateSchemaPrefix(pluginId, schema);
      const wantComp = sOpts?.compression ?? "none";
      if (wantComp !== "none") {
        const comp = await compressBytes(bytes, wantComp);
        sentBinaryExtensions.push({
          schema,
          dataBase64: bytesToBase64(comp.bytes),
          compression: comp.format,
        });
      } else {
        sentBinaryExtensions.push({
          schema,
          dataBase64: bytesToBase64(bytes),
          compression: "none",
        });
      }
    },
  };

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
    reportedErrors,
    slotStates,
    copiedTexts,
    floatingOpen: false,
    isReady: false,
    reportedHeight: null,
    windowFullscreen: false,
    activeThemeId: null,
    activeCursor: null,
    hostGuardStyle: null,
    snapshotConfig: () => ({ ...state }),
    snapshotStorage: () => Object.fromEntries(kvStorage.entries()),
    emit: (event, payload) => {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        fn(payload ?? {});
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
        capabilities: [...ABI_V1_6_CAPABILITIES],
      }),
    },
    i18n: {
      getBundle: async (locale?: string) => {
        const bundles = opts.localeBundles ?? {};
        const supportedLocales = Object.keys(bundles).length > 0 ? Object.keys(bundles) : ["en"];
        const req = locale ?? opts.locale ?? "en";
        const matched =
          bundles[req] ??
          bundles.en ??
          Object.values(bundles)[0] ?? {
            schema_version: 1 as const,
            locale: "en",
            messages: {},
          };
        return {
          ...matched,
          activeLocale: matched.locale || req,
          defaultLocale: "en",
          supportedLocales,
        };
      },
    },
    plugin: {
      getDocs: async (locale?: string) =>
        opts.docs ?? {
          locale: locale ?? opts.locale ?? "en",
          supportedLocales:
            Object.keys(opts.localeBundles ?? {}).length > 0
              ? Object.keys(opts.localeBundles ?? {})
              : ["en"],
          guide: { summary: "Mock guide summary", sections: [] },
          changelog: [],
        },
      reportError: async (message: string, detail?: Record<string, unknown>) => {
        reportedErrors.push({ message, detail });
        return { recorded: true };
      },
    },
    config: {
      get: async <T extends Record<string, unknown> = Record<string, unknown>>() =>
        ({ ...state }) as T,
      set: async <T extends Record<string, unknown> = Record<string, unknown>>(
        patch: Record<string, unknown>
      ) => {
        state = { ...state, ...patch };
        return { ...state } as T;
      },
      reset: async <T extends Record<string, unknown> = Record<string, unknown>>() => {
        state = { ...defaults };
        return { ...state } as T;
      },
    },
    storage: {
      getJson: async <T = unknown>(key: string) => {
        validateStorageKeyClient(key);
        const val = kvStorage.has(key) ? (kvStorage.get(key) as T) : null;
        return { key, value: val };
      },
      setJson: async (key: string, value: unknown) => {
        validateStorageKeyClient(key);
        const raw = JSON.stringify(value ?? null);
        if (raw.length > MAX_STORAGE_JSON_BYTES) {
          throw new Error("storage payload exceeds 256 KiB limit");
        }
        kvStorage.set(key, JSON.parse(raw));
        storageRevision += 1;
        mock.emit("storage.changed", { revision: storageRevision });
        return { ok: true, key };
      },
    },
    ui: {
      ready: async () => {
        mock.isReady = true;
        return { ok: true };
      },
      reportHeight: async (height: number) => {
        mock.reportedHeight = Math.max(1, Math.round(height));
        mock.isReady = true;
        return { ok: true };
      },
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
      setWindowFullscreen: async (req) => {
        mock.windowFullscreen = req.toggle ? !mock.windowFullscreen : Boolean(req.fullscreen);
        return { fullscreen: mock.windowFullscreen };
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
      getHostGuardStyle: async () => (mock.hostGuardStyle ? { ...mock.hostGuardStyle } : null),
      setHostGuardStyle: async (style: PluginHostGuardStyleSpec) => {
        const saved = { pluginId, ...style };
        mock.hostGuardStyle = saved;
        return { ok: true, style: { ...saved } };
      },
      resetHostGuardStyle: async () => {
        mock.hostGuardStyle = null;
      },
    },
    devices: {
      list: async () => ({
        hosts: [...mockHosts],
        activeHostId,
        activeTargetId,
      }),
      listInventory: async () => ({
        hosts:
          opts.inventory?.hosts ??
          mockHosts.map((h) => ({
            host_id: h.host_id,
            host_name: h.host_name,
            host_platform: h.host_platform,
            connected: h.connected,
            online: h.online,
            transport_kind: "lan_direct",
            rtt_ms: 12,
            is_lan: true,
            targets: h.targets.map((tg) => ({
              ...tg,
              resolution: [1920, 1080] as [number, number],
              refresh_rate: 60,
              battery_pct: null,
              capabilities: {
                remote_control: true,
                terminal: true,
                file_transfer: true,
                vm_lifecycle: false,
                amoled_blackout: false,
              },
            })),
          })),
        cloudNodes: opts.inventory?.cloudNodes ?? [],
        discovered: opts.inventory?.discovered ?? [],
        bookmarks: opts.inventory?.bookmarks ?? [],
        connectingHostIds: opts.inventory?.connectingHostIds ?? [],
        thumbnails: opts.inventory?.thumbnails ?? {},
        windowFullscreen: mock.windowFullscreen,
        capabilities: opts.inventory?.capabilities ?? {
          canOpenTerminal: true,
          canOpenTransfer: true,
          canToggleFullscreen: true,
        },
      }),
      getActive: async () => ({
        hostId: activeHostId,
        targetId: activeTargetId,
      }),
      captureThumbnail: async (req) => ({
        dataUrl: "data:image/png;base64,iVBORw0KGgo=",
        dhashHex: req.knownDhash ?? "0123456789abcdef",
        unchanged: Boolean(req.knownDhash),
        capturedAtMs: Date.now(),
      }),
      connect: async () => ({ ok: true }),
      openSession: async () => ({ ok: true }),
      controlTarget: async () => ({ ok: true }),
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
        fsOperations.push({ op: "createRemoteDir", payload: { hostId, targetId, path: dirPath } });
      },
      deleteLocal: async (filePath: string) => {
        validateFsPathClient(filePath);
        fsOperations.push({ op: "deleteLocal", payload: { path: filePath } });
      },
      deleteRemote: async (hostId: string, targetId: string, filePath: string) => {
        validateFsPathClient(filePath);
        fsOperations.push({ op: "deleteRemote", payload: { hostId, targetId, path: filePath } });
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
      getWorkspaceState: async <T = Record<string, unknown>>() => ({ ...fsWorkspaceState }) as T,
      selectTarget: async (req) => {
        fsWorkspaceState = {
          ...fsWorkspaceState,
          selectedHostId: req.hostId,
          selectedTargetId: req.targetId ?? null,
        };
        return { ok: true };
      },
      enqueueTransfers: async (items) => {
        fsOperations.push({ op: "enqueueTransfers", payload: { count: items.length } });
        return { ok: true };
      },
      clearFinishedTransfers: async () => {
        fsOperations.push({ op: "clearFinishedTransfers", payload: {} });
        return { ok: true };
      },
      pickUploadFiles: async () => ({ ok: true, files: [] }),
      requestAllFilesPermission: async () => ({ ok: true, granted: true }),
      rememberDir: async (req) => {
        fsOperations.push({ op: "rememberDir", payload: { ...req } });
        return { ok: true };
      },
    },
    apps: {
      getState: async <T = Record<string, unknown>>() => ({ ...appsState }) as T,
      selectTarget: async (req) => {
        appsState = { ...appsState, selectedHostId: req.hostId, selectedTargetId: req.targetId ?? null };
        return { ok: true };
      },
      refresh: async () => ({ ok: true }),
      launch: async (packageName, orientation) => ({ ok: true, packageName, orientation: orientation ?? null }),
      pinShortcut: async (packageName) => ({ ok: true, packageName }),
      downloadWebClip: async (packageName) => ({ ok: true, packageName }),
      pickApk: async () => ({ ok: true, path: null }),
      inspectApk: async (apkPath) => {
        validateFsPathClient(apkPath);
        return { ok: true, path: apkPath, packageName: "com.example.app" };
      },
      installApk: async (apkPath) => {
        if (apkPath) validateFsPathClient(apkPath);
        return { ok: true, path: apkPath ?? null };
      },
    },
    portMapping: {
      getState: async <T = Record<string, unknown>>() => ({ ...portMappingState }) as T,
      selectDevice: async (deviceId) => {
        portMappingState = { ...portMappingState, selectedDeviceId: deviceId };
        return { ok: true };
      },
      connectTunnelOnly: async (deviceId) => ({ ok: true, deviceId }),
      upsertRule: async (rule) => {
        const rules = Array.isArray(portMappingState.rules) ? [...portMappingState.rules] : [];
        rules.push(rule);
        portMappingState = { ...portMappingState, rules };
        return { ok: true, rule };
      },
      deleteRule: async (ruleId) => ({ ok: true, ruleId }),
      toggleRule: async (ruleId, enabled) => ({ ok: true, ruleId, enabled }),
      probeTarget: async () => ({ reachable: true, latencyMs: 4 }),
      pickFreePort: async () => ({ port: 18080 }),
      closeEphemeral: async (tunnelId) => ({ ok: true, tunnelId }),
      openLocalHttp: async () => ({ ok: true }),
      triggerRemoteUpgrade: async (hostId) => ({ ok: true, hostId }),
    },
    virtualDisplay: {
      getState: async <T = Record<string, unknown>>() => ({ ...virtualDisplayState }) as T,
      launch: async (req) => {
        virtualDisplayState = { active: true, error: null, ...req };
        return { ok: true };
      },
      openRemoteToAuth: async (hostId) => ({ ok: true, hostId }),
      dismissError: async () => {
        virtualDisplayState = { ...virtualDisplayState, error: null };
        return { ok: true };
      },
    },
    powerControl: {
      getState: async <T = Record<string, unknown>>() => ({ ...powerControlState }) as T,
      wakeDevice: async (deviceId) => ({ ok: true, deviceId }),
      setHostWol: async (req) => {
        powerControlState = { ...powerControlState, hostWolEnabled: req.enabled };
        return { ok: true };
      },
      inspectHostWol: async () => ({ supported: true, enabled: Boolean(powerControlState.hostWolEnabled) }),
      applyHostWolSetup: async () => ({ ok: true }),
    },
    keymap: {
      getState: async <T = Record<string, unknown>>() => ({ ...keymapState }) as T,
      activatePreset: async (presetId) => {
        keymapState = { ...keymapState, activePresetId: presetId };
        return { ok: true, presetId };
      },
      disableActive: async () => {
        keymapState = { ...keymapState, activePresetId: null };
        return { ok: true };
      },
      importShareCode: async (code) => ({ ok: true, imported: Boolean(code) }),
      exportShareCode: async () => ({ code: "kuku-keymap://v1/mock" }),
    },
    hostControl: {
      getState: async <T = Record<string, unknown>>() => ({ ...hostControlState }) as T,
      setPolicy: async (patch) => {
        hostControlState = {
          ...hostControlState,
          policy: { ...(hostControlState.policy as Record<string, unknown>), ...patch },
        };
        return { ok: true };
      },
      openSurface: async (target) => ({ ok: true, target }),
      copyText: async (text) => {
        copiedTexts.push(text);
        return { ok: true };
      },
    },
    ext: extBridge,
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
      writeBytes: async (streamId, bytes, sOpts) => {
        const wantComp = sOpts?.compression ?? "none";
        const data = wantComp !== "none" ? (await compressBytes(bytes, wantComp)).bytes : bytes;
        const dataBase64 = bytesToBase64(data);
        streamsLog.push({ op: "writeBytes", streamId, detail: `${dataBase64.length}:${wantComp}` });
        return { ok: true, bytes: data.byteLength };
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
    sendExt: extBridge.send,
    sendBinaryExt: extBridge.sendBinary,
    on: (event, handler) => {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      const wrapped = handler as (payload: unknown) => void;
      set.add(wrapped);
      return () => {
        set?.delete(wrapped);
      };
    },
  };

  return mock;
}
