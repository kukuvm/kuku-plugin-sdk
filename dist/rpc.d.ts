/**
 * JSON-RPC 2.0 iframe client & offline Mock Host for `@kuku-remote/plugin-sdk`.
 * Matches the full ABI v1.6.0 contract implemented by KuKu Remote's `PluginIframeSandbox`.
 */
import { type PluginCompressionKind, type PluginCursorSpec, type PluginDeviceHostSummary, type PluginDeviceInventory, type PluginEventName, type PluginEventPayloadMap, type PluginFilesListing, type PluginHostGuardStyleSpec, type PluginHostInfo, type PluginInjectInputAction, type PluginLocaleBundle, type PluginNetFetchOptions, type PluginNetFetchResponse, type PluginNotificationPayload, type PluginResolvedDocs, type PluginSdkBridge, type PluginSlotDynamicState, type PluginSlotTarget } from "./index.js";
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
export declare const ABI_V1_6_CAPABILITIES: readonly string[];
/** Backward-compatible capability aliases. */
export declare const ABI_V1_5_CAPABILITIES: readonly string[];
export declare const ABI_V1_4_CAPABILITIES: readonly string[];
export declare const ABI_V1_3_CAPABILITIES: readonly string[];
export declare const ABI_V1_2_CAPABILITIES: readonly string[];
/**
 * Convenience wrapper over `createPluginIframeClient` that targets `window.parent`
 * inside a sandboxed plugin iframe and automatically reads `?theme=` & `?surface=`.
 */
export declare function createPluginClient(pluginId: string, options?: PluginIframeClientOptions & {
    targetWindow?: PostMessageTarget;
}): PluginIframeClient;
export declare function createPluginIframeClient(pluginId: string, targetWindow: PostMessageTarget, options?: PluginIframeClientOptions): PluginIframeClient;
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
    readonly sentExtensions: Array<{
        schema: string;
        payload: Record<string, unknown>;
    }>;
    readonly sentBinaryExtensions: Array<{
        schema: string;
        dataBase64: string;
        compression: PluginCompressionKind;
    }>;
    readonly toasts: string[];
    readonly openedSlots: PluginSlotTarget[];
    readonly notificationsLog: PluginNotificationPayload[];
    readonly injectedInputs: PluginInjectInputAction[];
    readonly fsOperations: Array<{
        op: string;
        payload: Record<string, unknown>;
    }>;
    readonly streamsLog: Array<{
        op: string;
        streamId: string;
        detail?: string;
    }>;
    readonly reportedErrors: Array<{
        message: string;
        detail?: Record<string, unknown>;
    }>;
    readonly slotStates: Record<string, PluginSlotDynamicState>;
    readonly copiedTexts: string[];
    floatingOpen: boolean;
    isReady: boolean;
    reportedHeight: number | null;
    windowFullscreen: boolean;
    activeThemeId: string | null;
    activeCursor: PluginCursorSpec | null;
    hostGuardStyle: (PluginHostGuardStyleSpec & {
        pluginId: string;
    }) | null;
    emit<E extends PluginEventName>(event: E, payload?: PluginEventPayloadMap[E]): void;
    snapshotConfig(): Record<string, unknown>;
    snapshotStorage(): Record<string, unknown>;
}
/**
 * In-memory Mock Host for offline unit testing of KuKu plugins outside the desktop app.
 * Covers every ABI v1.6.0 namespace.
 */
export declare function createMockPluginHost(pluginId: string, initialConfig?: Record<string, unknown>, hostPluginApiOrOpts?: number | MockPluginHostOptions): MockPluginHost;
