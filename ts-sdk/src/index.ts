/**
 * @kuku-remote/plugin-sdk (Apache-2.0)
 * Public TypeScript contracts for KuKu Remote plugins (Host <-> Plugin ABI v1.6.0).
 * Zero dependency on internal host client modules.
 */

export const HOST_PLUGIN_API_VERSION = 1;
export const HOST_PLUGIN_ABI_VERSION = "1.6.0";

export const CANONICAL_PLUGIN_LOCALES = [
  "en",
  "zh-CN",
  "zh-TW",
  "ja",
  "es",
  "de",
  "pt-BR",
  "ru",
  "ko",
  "fr",
] as const;

export const PLUGIN_ICON_WHITELIST = [
  "puzzle",
  "sparkles",
  "bot",
  "folder-sync",
  "folder",
  "terminal",
  "network",
  "globe",
  "palette",
  "keyboard",
  "gamepad",
  "monitor",
  "mic",
  "power",
  "shield",
  "bell",
  "activity",
  "sliders",
  "wrench",
  "eye",
  "camera",
  "scissors",
  "clipboard",
  "clock",
  "compass",
  "cpu",
  "database",
  "download",
  "upload",
  "file-text",
  "flame",
  "heart",
  "layers",
  "lock",
  "search",
  "star",
  "zap",
] as const;

export type PluginIconName = (typeof PLUGIN_ICON_WHITELIST)[number];

export type PluginSlotActionKind =
  | "open_floating"
  | "open_drawer"
  | "open_modal"
  | "open_workspace"
  | "toggle"
  | "command";

export interface PluginSlotUiDeclaration {
  label: LocalizedText;
  short_label?: LocalizedText;
  tooltip?: LocalizedText;
  icon?: PluginIconName;
  action?: PluginSlotActionKind;
  order?: number;
  pin_priority?: "auto" | "primary" | "overflow";
  when?: {
    session?: "any" | "connected" | "disconnected";
    platforms?: Array<"desktop" | "mobile" | "web">;
    host_os?: Array<"windows" | "macos" | "linux" | "android" | "ios" | "harmony">;
  };
  floating?: {
    width?: number;
    height?: number;
  };
  drawer?: {
    width?: number;
  };
}

export interface PluginSlotDynamicState {
  label?: LocalizedText | string;
  tooltip?: LocalizedText | string;
  badge?: string | number | null;
  active?: boolean;
  disabled?: boolean;
}

export interface PluginDesignTokens {
  theme: string;
  dir: "ltr" | "rtl";
  tokens: Record<string, string>;
}

export type PluginSlotId =
  | "settings.section"
  | "stage.toolbar"
  | "stage.overlay"
  | "stage.sidebar"
  | "device.action"
  | "nav.workspace"
  | "floating.panel"
  | "theme.pack";

export type PluginTrustTier = "official" | "verified" | "local_dev";
export type PluginRuntimeTier = 1 | 2 | 3;
export type PluginTopology = "controller_only" | "host_only" | "dual_peer";
export type PluginCategory = "ops" | "display" | "input" | "security";
export type PluginSettingScope = "controller" | "host" | "shared";
export type PluginSettingFieldType =
  | "boolean"
  | "select"
  | "number"
  | "string"
  | "hotkey"
  | "secret";

export type PluginCapabilityScope =
  | "storage.local"
  | "ui.settings"
  | "ui.toolbar"
  | "ui.workspace"
  | "ui.notifications"
  | "ui.ime"
  | "ui.hud.layout"
  | "device.list:read"
  | "session.lifecycle:read"
  | "session.frame:snapshot"
  | "session.input:inject"
  | "gesture.bind"
  | "stage.cursor"
  | "stage.viewport"
  | "input.policy:read"
  | "input.policy:write"
  | "input.speech"
  | "theme.write"
  | "network.policy:read"
  | "network.policy:write"
  | "media.qos:write"
  | "krp.ext:send"
  | "krp.stream:binary"
  | "clipboard:readwrite"
  | `net.https:${string}`
  | `fs.scoped:${string}`;

export interface LocalizedText {
  en: string;
  "zh-CN"?: string;
  [locale: string]: string | undefined;
}

export interface PluginI18nConfig {
  default_locale?: string;
  locales_dir?: string;
  supported_locales?: string[];
}

export interface PluginGuideSection {
  id: string;
  title: LocalizedText;
  body: LocalizedText;
}

export interface PluginGuide {
  summary: LocalizedText;
  sections: PluginGuideSection[];
}

export type PluginChangelogItemType =
  | "feat"
  | "fix"
  | "perf"
  | "security"
  | "docs"
  | "breaking"
  | "chore";

export interface PluginChangelogItem {
  type: PluginChangelogItemType;
  text: LocalizedText;
}

export interface PluginChangelogEntry {
  version: string;
  date: string;
  changes: PluginChangelogItem[];
}

export interface PluginLocaleBundle {
  schema_version: 1;
  locale: string;
  display_name?: string;
  description?: string;
  guide?: {
    summary?: string;
    sections?: Array<{ id: string; title: string; body: string }>;
  };
  changelog?: Record<string, Array<{ type: PluginChangelogItemType; text: string }>>;
  messages?: Record<string, string>;
}

export interface PluginResolvedDocs {
  locale: string;
  supportedLocales: string[];
  guide: {
    summary: string;
    sections: Array<{ id: string; title: string; body: string }>;
  };
  changelog: Array<{
    version: string;
    date: string;
    changes: Array<{ type: PluginChangelogItemType; text: string }>;
  }>;
}

export interface PluginSettingOption {
  value: string;
  label: LocalizedText;
}

export interface PluginSettingField {
  key: string;
  type: PluginSettingFieldType;
  scope: PluginSettingScope;
  default: boolean | number | string;
  min?: number;
  max?: number;
  step?: number;
  options?: PluginSettingOption[];
  label: LocalizedText;
  description?: LocalizedText;
}

export interface PluginSlotDeclaration {
  id: PluginSlotId;
  mode?: "schema_auto" | "custom_panel" | "entry";
  entry?: string;
  ui?: PluginSlotUiDeclaration;
}

export interface KukuPluginManifest {
  schema_version: 1;
  id: string;
  version: string;
  publisher: string;
  trust_tier: PluginTrustTier;
  runtime_tier: PluginRuntimeTier;
  topology: PluginTopology;
  min_app_semver: string;
  host_plugin_api: number;
  min_os_version?: {
    windows?: string;
    macos?: string;
    linux_glibc?: string;
  };
  supported_platforms: string[];
  display_name: LocalizedText;
  description: LocalizedText;
  i18n?: PluginI18nConfig;
  guide: PluginGuide;
  changelog: PluginChangelogEntry[];
  category: PluginCategory;
  license: string;
  repository_url?: string;
  support_url?: string;
  activation_events?: string[];
  permissions: PluginCapabilityScope[];
  declared_domains?: string[];
  slots: PluginSlotDeclaration[];
  search_keywords?: string[];
  settings_schema: PluginSettingField[];
}

export interface PluginHostInfo {
  host_plugin_api: number;
  abi_version: string;
  app_version: string;
  platform: string;
  locale: string;
  theme: string;
  plugin_id: string;
  granted_permissions: string[];
  capabilities: string[];
}

export interface PluginDeviceTargetSummary {
  id: string;
  name: string;
  status: string;
  node_kind: string;
}

export interface PluginDeviceHostSummary {
  host_id: string;
  host_name: string;
  host_platform: string;
  connected: boolean;
  online: boolean;
  targets: PluginDeviceTargetSummary[];
}

export interface PluginInventoryTargetSummary {
  id: string;
  name: string;
  status: string;
  resolution: [number, number];
  refresh_rate: number;
  battery_pct: number | null;
  node_kind: string;
  capabilities: {
    remote_control: boolean;
    terminal: boolean;
    file_transfer: boolean;
    vm_lifecycle: boolean;
    amoled_blackout: boolean;
  };
}

export interface PluginInventoryHostSummary {
  host_id: string;
  host_name: string;
  host_platform: string;
  connected: boolean;
  online: boolean;
  transport_kind: string;
  rtt_ms: number;
  is_lan: boolean;
  targets: PluginInventoryTargetSummary[];
}

export interface PluginInventoryCloudNodeSummary {
  device_id: string;
  display_name: string;
  os_platform: string;
  node_kind: string;
  online: boolean;
  is_self: boolean;
  requires_pin: boolean;
  battery_pct: number | null;
  last_seen_ms: number;
  targets: PluginDeviceTargetSummary[];
}

export interface PluginInventoryDiscoveredPeer {
  device_id: string;
  host_name: string;
  platform: string;
  addr: string;
  requires_pin: boolean;
}

export interface PluginInventoryBookmark {
  id: string;
  host_id: string;
  name: string;
  addr: string;
  platform: string;
  requires_pin: boolean;
}

export interface PluginDeviceInventory {
  hosts: PluginInventoryHostSummary[];
  cloudNodes: PluginInventoryCloudNodeSummary[];
  discovered: PluginInventoryDiscoveredPeer[];
  bookmarks: PluginInventoryBookmark[];
  connectingHostIds: string[];
  thumbnails: Record<string, string>;
  windowFullscreen: boolean;
  capabilities: {
    canOpenTerminal: boolean;
    canOpenTransfer: boolean;
    canToggleFullscreen: boolean;
  };
}

export interface PluginCaptureThumbnailRequest {
  hostId: string;
  targetId: string;
  maxWidth?: number;
  knownDhash?: string | null;
}

export interface PluginCaptureThumbnailResult {
  dataUrl: string | null;
  dhashHex: string | null;
  unchanged: boolean;
  capturedAtMs: number;
}

export interface PluginDeviceConnectRequest {
  hostId: string;
  targetId?: string;
  label?: string;
  platform?: string;
  savedAddr?: string | null;
}

export type PluginSessionOpenMode = "control" | "view_only" | "terminal" | "transfer";
export type PluginTargetControlAction = "start" | "stop" | "blackout_on" | "blackout_off";

export interface PluginRemoteFileEntry {
  name: string;
  path: string;
  is_dir: boolean;
  size_bytes: number;
  modified_ms: number;
}

export interface PluginFilesListing {
  target_id: string;
  current_path: string;
  parent_path?: string | null;
  entries: PluginRemoteFileEntry[];
}

export type PluginSlotTarget = "devices" | "settings" | "transfer" | "terminal";

export interface PluginFloatingBounds {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface PluginFloatingOpenOptions extends PluginFloatingBounds {
  title?: string;
  entryPath?: string;
  minimized?: boolean;
}

export interface PluginNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  urgency?: "low" | "normal" | "high";
  clickSlot?: PluginSlotTarget;
}

export type PluginHostGuardLayoutPreset = "default" | "compact" | "pill" | "card";

export interface PluginHostGuardSizeBounds {
  expanded?: { width?: number; height?: number };
  collapsed?: { width?: number; height?: number };
  consent?: { width?: number; height?: number };
}

export interface PluginHostGuardStyleSpec {
  layoutPreset?: PluginHostGuardLayoutPreset;
  background?: string;
  foreground?: string;
  mutedForeground?: string;
  borderColor?: string;
  borderWidthPx?: number;
  borderRadiusPx?: number;
  accentColor?: string;
  dangerColor?: string;
  fontSizePx?: number;
  paddingX?: number;
  paddingY?: number;
  opacity?: number;
  size?: PluginHostGuardSizeBounds;
}

export interface PluginThemeDefinition {
  id: string;
  name: string;
  mode?: "light" | "dark" | "auto";
  tokens: Record<string, string>;
  hostGuard?: PluginHostGuardStyleSpec;
}

export interface PluginSessionState {
  connected: boolean;
  hostId: string | null;
  hostName: string | null;
  targetId: string | null;
  targetName: string | null;
  viewportWidth: number;
  viewportHeight: number;
  fps: number;
  rttMs: number;
  transportKind: string;
}

export interface PluginFrameSnapshotOptions {
  maxWidth?: number;
  quality?: number;
  format?: "image/jpeg" | "image/png";
}

export interface PluginFrameSnapshotResult {
  dataUrl: string;
  width: number;
  height: number;
  format: "image/jpeg" | "image/png";
  capturedAtMs: number;
}

export type PluginInjectInputAction =
  | { kind: "mouse_move"; x: number; y: number; relative?: boolean }
  | { kind: "mouse_down"; x: number; y: number; button?: "left" | "right" | "middle" }
  | { kind: "mouse_up"; x: number; y: number; button?: "left" | "right" | "middle" }
  | { kind: "mouse_click"; x: number; y: number; button?: "left" | "right" | "middle" }
  | {
      kind: "mouse_long_press";
      x: number;
      y: number;
      button?: "left" | "right" | "middle";
      holdMs?: number;
    }
  | { kind: "mouse_wheel"; dx: number; dy: number; lineUnits?: boolean }
  | { kind: "trackpad_gesture"; gestureKind: number; phase: number; value: number; auxValue?: number }
  | { kind: "key_combo"; combo: string }
  | { kind: "text_type"; text: string };

export interface PluginCursorSpec {
  style: "default" | "crosshair" | "spotlight" | "ring" | "custom_svg";
  color?: string;
  sizePx?: number;
  hotspotX?: number;
  hotspotY?: number;
  svgDataUri?: string;
  hideNativeCursor?: boolean;
}

export type PluginViewportFitMode = "fit" | "actual" | "stretch" | "custom";

export interface PluginViewportState {
  scale: number;
  panX: number;
  panY: number;
  fitMode: PluginViewportFitMode;
}

export interface PluginViewportPatch {
  scale?: number;
  panX?: number;
  panY?: number;
  fitMode?: PluginViewportFitMode;
  reset?: boolean;
}

export interface PluginInputPolicy {
  enableLeftClick: boolean;
  enableRightClick: boolean;
  enableWheel: boolean;
  rightLongPressMs: number;
  disableBuiltinLongPress: boolean;
  persistScope: "global" | "host";
}

export interface PluginImeState {
  visible: boolean;
  heightPx: number;
  decoupled: boolean;
}

export interface PluginSpeechStartOptions {
  locale?: string;
  partialResults?: boolean;
}

export type PluginCursorShapeKind =
  | "default"
  | "ibeam"
  | "pointer"
  | "resize"
  | "crosshair"
  | "move"
  | "wait"
  | "not_allowed"
  | "hidden";

export interface PluginHudPolicy {
  showImeHint: boolean;
  showImeShortcutBar: boolean;
  decoupleSystemIme: boolean;
  keepSideDockOnIme: boolean;
  topBarLeftAction: "collapse" | "disconnect";
}

export type PluginHudDockEdge = "left" | "right" | "top" | "bottom";

export interface PluginHudDockLayout {
  edge: PluginHudDockEdge;
  order: string[];
  hiddenIds: string[];
}

export type PluginGestureTrigger =
  | "mouse_long_press"
  | "two_finger_tap"
  | "three_finger_tap"
  | "three_finger_swipe_up"
  | "three_finger_swipe_down"
  | "three_finger_swipe_left"
  | "three_finger_swipe_right"
  | "edge_swipe_left"
  | "edge_swipe_right"
  | "pinch_in"
  | "pinch_out"
  | "long_press_drag";

export type PluginGestureAction =
  | "emit_event"
  | "right_click"
  | "middle_click"
  | "drag_lock"
  | "key_combo"
  | "open_floating";

export interface PluginGestureBinding {
  id: string;
  trigger: PluginGestureTrigger;
  button?: "left" | "right" | "middle";
  holdMs?: number;
  moveTolerancePx?: number;
  action: PluginGestureAction;
  keyCombo?: string;
}

export interface PluginNetworkStats {
  transportKind: string;
  rttMs: number;
  fps: number;
  connected: boolean;
}

export interface PluginNetworkPolicy {
  prefer_lan: boolean;
  route_mode: "auto" | "p2p_first" | "relay_only";
  relay_fallback_ms: number;
  p2p_retry_limit: number;
}

export interface PluginMediaQosPolicy {
  profile: "auto" | "quality" | "balanced" | "smooth" | "data_saver";
  max_bitrate_kbps: number;
  target_fps: number;
  preferred_codec: "auto" | "h264" | "hevc" | "av1" | "vp9";
  data_compression: "none" | "balanced" | "aggressive";
}

export type PluginCompressionKind = "none" | "gzip" | "deflate";

export interface PluginNetFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}

export interface PluginNetFetchResponse {
  status: number;
  headers: Record<string, string>;
  bodyText: string;
}

export interface PluginTargetSelector {
  hostId: string;
  targetId?: string;
  isCloud?: boolean;
}

export interface PluginPortProbeResult {
  reachable: boolean;
  latencyMs?: number;
  error?: string;
}

export interface PluginVirtualDisplayLaunchOptions {
  hostId: string;
  width: number;
  height: number;
  refreshRate: 60 | 120;
  hiDpi: boolean;
  touchMode: "touch" | "trackpad";
  hidePhysicalCursor: boolean;
}

/**
 * Strongly-typed map of all 21 host-pushed ABI v1.6.0 events.
 */
export interface PluginEventPayloadMap {
  "host.ready": { abiVersion: string };
  "theme.changed": { theme: string };
  "theme.tokensChanged": PluginDesignTokens;
  "locale.changed": { locale: string; dir: "ltr" | "rtl" };
  "devices.changed": { count: number; activeHostId: string | null; activeTargetId: string | null };
  "device.online": { hostId: string; targetId?: string | null };
  "device.offline": { hostId: string; targetId?: string | null };
  "session.connected": { hostId: string; targetId: string };
  "session.disconnected": { hostId: string | null; targetId: string | null; reason?: string };
  "storage.changed": { revision: number };
  "workspace.changed": { revision: number };
  "fs.nativeDrop": { kind: "drop"; paths: string[] };
  "stage.pointer": { kind: string; x: number; y: number; button?: string };
  "stage.viewportChanged": PluginViewportState;
  "stage.cursorShapeChanged": { shape: PluginCursorShapeKind; css?: string };
  "ime.visibilityChanged": PluginImeState;
  "speech.result": { text: string; isFinal: boolean; locale?: string; error?: string };
  "gesture.triggered": { id: string; trigger?: PluginGestureTrigger; x?: number; y?: number };
  "slot.clicked": {
    slotId: string;
    active?: boolean;
    deviceId?: string | null;
    hostId?: string | null;
    hostOs?: string | null;
  };
  "ext.received": { schema: string; payload: Record<string, unknown> };
  "stream.data": { streamId: string; dataBase64: string; bytes?: number };
}

export type PluginEventName = keyof PluginEventPayloadMap;

export interface PluginConfigBridge {
  get<T extends Record<string, unknown> = Record<string, unknown>>(): Promise<T>;
  set<T extends Record<string, unknown> = Record<string, unknown>>(
    patch: Record<string, unknown>
  ): Promise<T>;
  reset<T extends Record<string, unknown> = Record<string, unknown>>(): Promise<T>;
}

export interface PluginStorageBridge {
  getJson<T = unknown>(key: string): Promise<{ key: string; value: T | null }>;
  setJson(key: string, value: unknown): Promise<{ ok: boolean; key: string }>;
}

export interface PluginHostBridge {
  info(): Promise<PluginHostInfo>;
}

export interface PluginI18nBridge {
  getBundle(locale?: string): Promise<
    PluginLocaleBundle & {
      activeLocale: string;
      defaultLocale: string;
      supportedLocales: string[];
    }
  >;
}

export interface PluginDocsBridge {
  getDocs(locale?: string): Promise<PluginResolvedDocs>;
  reportError(message: string, detail?: Record<string, unknown>): Promise<{ recorded: boolean }>;
}

export interface PluginUiBridge {
  ready(): Promise<{ ok: boolean }>;
  reportHeight(height: number): Promise<{ ok: boolean }>;
  toast(message: string): Promise<void>;
  openSlot(target: PluginSlotTarget): Promise<void>;
  openFloating(opts?: PluginFloatingOpenOptions): Promise<void>;
  closeFloating(): Promise<void>;
  setFloatingBounds(bounds: PluginFloatingBounds): Promise<void>;
  setSlotState(slotId: PluginSlotId, state: PluginSlotDynamicState): Promise<{ ok: boolean }>;
  setWindowFullscreen(req: { fullscreen?: boolean; toggle?: boolean }): Promise<{
    fullscreen: boolean;
  }>;
  getDesignTokens(): Promise<PluginDesignTokens>;
}

export interface PluginNotificationsBridge {
  send(payload: PluginNotificationPayload): Promise<{ delivered: boolean; channel: string }>;
}

export interface PluginThemeBridge {
  list(): Promise<PluginThemeDefinition[]>;
  register(theme: PluginThemeDefinition): Promise<{ ok: boolean; id: string }>;
  apply(themeId: string): Promise<{ ok: boolean; id: string }>;
  reset(): Promise<void>;
  getHostGuardStyle(): Promise<(PluginHostGuardStyleSpec & { pluginId: string }) | null>;
  setHostGuardStyle(
    style: PluginHostGuardStyleSpec
  ): Promise<{ ok: boolean; style: PluginHostGuardStyleSpec & { pluginId: string } }>;
  resetHostGuardStyle(): Promise<void>;
}

export interface PluginDevicesBridge {
  list(): Promise<{
    hosts: PluginDeviceHostSummary[];
    activeHostId: string | null;
    activeTargetId: string | null;
  }>;
  listInventory(): Promise<PluginDeviceInventory>;
  getActive(): Promise<{
    hostId: string | null;
    targetId: string | null;
  }>;
  captureThumbnail(req: PluginCaptureThumbnailRequest): Promise<PluginCaptureThumbnailResult>;
  connect(req: PluginDeviceConnectRequest): Promise<{ ok: boolean }>;
  openSession(req: {
    hostId: string;
    targetId: string;
    mode: PluginSessionOpenMode;
  }): Promise<{ ok: boolean }>;
  controlTarget(req: {
    hostId: string;
    targetId: string;
    action: PluginTargetControlAction;
  }): Promise<{ ok: boolean }>;
}

export interface PluginSessionBridge {
  getState(): Promise<PluginSessionState>;
  snapshotFrame(opts?: PluginFrameSnapshotOptions): Promise<PluginFrameSnapshotResult>;
  injectInput(action: PluginInjectInputAction): Promise<{ ok: boolean }>;
  emergencyStop(): Promise<{ stopped: boolean }>;
}

export interface PluginStageBridge {
  setCursor(spec: PluginCursorSpec): Promise<{ ok: boolean }>;
  resetCursor(): Promise<void>;
  getViewport(): Promise<PluginViewportState>;
  setViewport(patch: PluginViewportPatch): Promise<PluginViewportState>;
}

export interface PluginInputBridge {
  getPolicy(): Promise<PluginInputPolicy>;
  setPolicy(patch: Partial<PluginInputPolicy>): Promise<PluginInputPolicy>;
}

export interface PluginImeBridge {
  show(): Promise<{ ok: boolean; visible: boolean }>;
  hide(): Promise<{ ok: boolean; visible: boolean }>;
  getState(): Promise<PluginImeState>;
}

export interface PluginSpeechBridge {
  startRecognition(
    opts?: PluginSpeechStartOptions
  ): Promise<{ started: boolean; supported: boolean; reason?: string }>;
  stopRecognition(): Promise<{ stopped: boolean }>;
}

export interface PluginHudDockBridge {
  getLayout(): Promise<PluginHudDockLayout>;
  setLayout(patch: Partial<PluginHudDockLayout>): Promise<PluginHudDockLayout>;
  reset(): Promise<PluginHudDockLayout>;
}

export interface PluginHudBridge {
  getPolicy(): Promise<PluginHudPolicy>;
  setPolicy(patch: Partial<PluginHudPolicy>): Promise<PluginHudPolicy>;
  readonly dock: PluginHudDockBridge;
}

export interface PluginGestureBridge {
  register(binding: PluginGestureBinding): Promise<{ ok: boolean; id: string }>;
  unregister(id: string): Promise<void>;
  list(): Promise<PluginGestureBinding[]>;
}

export interface PluginNetworkBridge {
  getStats(): Promise<PluginNetworkStats>;
  getPolicy(): Promise<PluginNetworkPolicy>;
  setPolicy(patch: Partial<PluginNetworkPolicy>): Promise<PluginNetworkPolicy>;
}

export interface PluginMediaBridge {
  getQos(): Promise<PluginMediaQosPolicy>;
  setQos(patch: Partial<PluginMediaQosPolicy>): Promise<PluginMediaQosPolicy>;
}

export interface PluginFsBridge {
  listLocal(path?: string): Promise<PluginFilesListing>;
  listRemote(hostId: string, targetId: string, path?: string): Promise<PluginFilesListing>;
  createLocalDir(path: string): Promise<void>;
  createRemoteDir(hostId: string, targetId: string, path: string): Promise<void>;
  deleteLocal(path: string): Promise<void>;
  deleteRemote(hostId: string, targetId: string, path: string): Promise<void>;
  pushFile(params: {
    hostId: string;
    targetId: string;
    localPath: string;
    remoteDir: string;
  }): Promise<{ ok: boolean; detail?: string }>;
  pullFile(params: {
    hostId: string;
    targetId: string;
    remotePath: string;
    localDir: string;
  }): Promise<{ ok: boolean; detail?: string }>;
  getWorkspaceState<T = Record<string, unknown>>(): Promise<T>;
  selectTarget(req: PluginTargetSelector): Promise<{ ok: boolean }>;
  enqueueTransfers(items: Array<Record<string, unknown>>): Promise<{ ok: boolean }>;
  clearFinishedTransfers(): Promise<{ ok: boolean }>;
  pickUploadFiles(req: {
    hostId: string;
    targetId: string;
    remoteDir: string;
  }): Promise<unknown>;
  requestAllFilesPermission(): Promise<unknown>;
  rememberDir(req: {
    side: "local" | "remote";
    targetKey?: string;
    path: string;
  }): Promise<{ ok: boolean }>;
}

export interface PluginAppsBridge {
  getState<T = Record<string, unknown>>(): Promise<T>;
  selectTarget(req: PluginTargetSelector): Promise<unknown>;
  refresh(): Promise<unknown>;
  launch(packageName: string, orientation?: string | null): Promise<unknown>;
  pinShortcut(packageName: string): Promise<unknown>;
  downloadWebClip(packageName: string): Promise<unknown>;
  pickApk(): Promise<unknown>;
  inspectApk(path: string): Promise<unknown>;
  installApk(path?: string): Promise<unknown>;
}

export interface PluginPortMappingBridge {
  getState<T = Record<string, unknown>>(): Promise<T>;
  selectDevice(deviceId: string): Promise<{ ok: boolean }>;
  connectTunnelOnly(deviceId: string): Promise<unknown>;
  upsertRule(rule: Record<string, unknown>): Promise<unknown>;
  deleteRule(ruleId: string): Promise<unknown>;
  toggleRule(ruleId: string, enabled: boolean): Promise<unknown>;
  probeTarget(req: {
    deviceId: string;
    targetHost: string;
    targetPort: number;
  }): Promise<PluginPortProbeResult>;
  pickFreePort(bindIp?: string): Promise<{ port: number }>;
  closeEphemeral(tunnelId: string): Promise<unknown>;
  openLocalHttp(req: { port: number; host?: string; https?: boolean }): Promise<{ ok: boolean }>;
  triggerRemoteUpgrade(hostId: string): Promise<unknown>;
}

export interface PluginVirtualDisplayBridge {
  getState<T = Record<string, unknown>>(): Promise<T>;
  launch(req: PluginVirtualDisplayLaunchOptions): Promise<unknown>;
  openRemoteToAuth(hostId: string): Promise<unknown>;
  dismissError(): Promise<{ ok: boolean }>;
}

export interface PluginPowerControlBridge {
  getState<T = Record<string, unknown>>(): Promise<T>;
  wakeDevice(deviceId: string): Promise<unknown>;
  setHostWol(req: { enabled: boolean; broadcastAddrs?: string[] }): Promise<unknown>;
  inspectHostWol(): Promise<Record<string, unknown>>;
  applyHostWolSetup(): Promise<unknown>;
}

export interface PluginKeymapBridge {
  getState<T = Record<string, unknown>>(): Promise<T>;
  activatePreset(presetId: string): Promise<unknown>;
  disableActive(): Promise<unknown>;
  importShareCode(code: string): Promise<unknown>;
  exportShareCode(): Promise<Record<string, unknown>>;
}

export interface PluginHostControlBridge {
  getState<T = Record<string, unknown>>(): Promise<T>;
  setPolicy(patch: Record<string, unknown>): Promise<unknown>;
  openSurface(target: string, params?: Record<string, unknown>): Promise<unknown>;
  copyText(text: string): Promise<{ ok: boolean }>;
}

export interface PluginExtBridge {
  send(schema: string, payload: Record<string, unknown>): Promise<void>;
  sendBinary(
    schema: string,
    dataBase64: string,
    compression?: PluginCompressionKind
  ): Promise<void>;
  sendBytes(
    schema: string,
    bytes: Uint8Array,
    opts?: { compression?: PluginCompressionKind; transfer?: boolean }
  ): Promise<void>;
}

export interface PluginStreamBridge {
  open(tag: string, opts?: { compression?: PluginCompressionKind }): Promise<{ streamId: string }>;
  write(streamId: string, dataBase64: string): Promise<{ ok: boolean; bytes: number }>;
  writeBytes(
    streamId: string,
    bytes: Uint8Array,
    opts?: { compression?: PluginCompressionKind; transfer?: boolean }
  ): Promise<{ ok: boolean; bytes: number }>;
  close(streamId: string): Promise<void>;
}

export interface PluginNetBridge {
  fetch(url: string, opts?: PluginNetFetchOptions): Promise<PluginNetFetchResponse>;
}

export interface PluginSdkBridge {
  readonly pluginId: string;
  readonly hostPluginApi: number;
  readonly host: PluginHostBridge;
  readonly i18n: PluginI18nBridge;
  readonly plugin: PluginDocsBridge;
  readonly config: PluginConfigBridge;
  readonly storage: PluginStorageBridge;
  readonly ui: PluginUiBridge;
  readonly notifications: PluginNotificationsBridge;
  readonly theme: PluginThemeBridge;
  readonly devices: PluginDevicesBridge;
  readonly session: PluginSessionBridge;
  readonly stage: PluginStageBridge;
  readonly input: PluginInputBridge;
  readonly ime: PluginImeBridge;
  readonly speech: PluginSpeechBridge;
  readonly hud: PluginHudBridge;
  readonly gesture: PluginGestureBridge;
  readonly network: PluginNetworkBridge;
  readonly media: PluginMediaBridge;
  readonly fs: PluginFsBridge;
  readonly apps: PluginAppsBridge;
  readonly portMapping: PluginPortMappingBridge;
  readonly virtualDisplay: PluginVirtualDisplayBridge;
  readonly powerControl: PluginPowerControlBridge;
  readonly keymap: PluginKeymapBridge;
  readonly hostControl: PluginHostControlBridge;
  readonly ext: PluginExtBridge;
  readonly stream: PluginStreamBridge;
  readonly net: PluginNetBridge;
  /** Top-level alias for `ext.send`. */
  sendExt(schema: string, payload: Record<string, unknown>): Promise<void>;
  /** Top-level alias for `ext.sendBinary`. */
  sendBinaryExt(
    schema: string,
    dataBase64: string,
    compression?: PluginCompressionKind
  ): Promise<void>;
  on<E extends PluginEventName>(
    event: E,
    handler: (payload: PluginEventPayloadMap[E]) => void
  ): () => void;
}

export interface KukuPluginDefinition {
  manifest: KukuPluginManifest;
  activate?: (sdk: PluginSdkBridge) => void | Promise<void>;
  deactivate?: () => void | Promise<void>;
}

export function resolveLocalizedText(
  text: Record<string, string | undefined> | string | undefined | null,
  locale: string | undefined | null,
  fallback = ""
): string {
  if (typeof text === "string") {
    return text.trim() || fallback;
  }
  if (!text || typeof text !== "object") {
    return fallback;
  }
  const map = new Map<string, string>();
  for (const [k, v] of Object.entries(text)) {
    if (typeof v !== "string") continue;
    const trimmed = v.trim();
    if (!trimmed) continue;
    map.set(k.replace(/_/g, "-").toLowerCase(), trimmed);
  }
  if (map.size === 0) return fallback;

  const rawLoc = (locale ?? "").trim().replace(/_/g, "-").toLowerCase();
  if (rawLoc) {
    const direct = map.get(rawLoc);
    if (direct) return direct;
    const base = rawLoc.split("-")[0];
    if (base === "zh") {
      if (rawLoc === "zh-hk" || rawLoc === "zh-mo" || rawLoc === "zh-hant") {
        const trad = map.get("zh-tw");
        if (trad) return trad;
      }
      const simp = map.get("zh-cn");
      if (simp) return simp;
    }
    if (base === "pt") {
      const br = map.get("pt-br");
      if (br) return br;
    }
    if (base === "en") {
      const en = map.get("en");
      if (en) return en;
    }
    for (const [k, v] of map.entries()) {
      if (k === base || k.startsWith(`${base}-`)) return v;
    }
  }
  return map.get("en") ?? map.get("zh-cn") ?? map.values().next().value ?? fallback;
}

export function applyDesignTokensToDocument(
  tokens: Record<string, string>,
  theme?: string,
  dir?: "ltr" | "rtl"
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (theme) root.dataset.kukuTheme = theme;
  if (dir) root.dir = dir;
  for (const [key, val] of Object.entries(tokens)) {
    if (key.startsWith("--kuku-") && typeof val === "string") {
      root.style.setProperty(key, val);
    }
  }
}

export interface PluginI18nInstance {
  getLocale(): string;
  setLocale(locale: string): void;
  getSupportedLocales(): string[];
  t(key: string, params?: Record<string, string | number>): string;
  resolve(
    map: Record<string, string | undefined> | string | undefined | null,
    fallback?: string
  ): string;
}

/**
 * Standard lightweight i18n helper for KuKu plugins using drop-in `locales/<locale>.json` bundles.
 * Always falls back deterministically to `defaultLocale` (defaults to `"en"`).
 */
export function createPluginI18n(options: {
  defaultLocale?: string;
  locale?: string;
  bundles: Record<string, PluginLocaleBundle>;
}): PluginI18nInstance {
  const defaultLocale = options.defaultLocale?.trim() || "en";
  let currentLocale = options.locale?.trim() || defaultLocale;
  const supported = Object.keys(options.bundles);

  const pickBundle = (loc: string): PluginLocaleBundle | undefined => {
    const normalized = new Map<string, PluginLocaleBundle>();
    for (const [k, v] of Object.entries(options.bundles)) {
      normalized.set(k.replace(/_/g, "-").toLowerCase(), v);
    }
    const raw = loc.trim().replace(/_/g, "-").toLowerCase();
    if (raw) {
      const exact = normalized.get(raw);
      if (exact) return exact;
      const base = raw.split("-")[0];
      if (base === "zh" && (raw === "zh-hk" || raw === "zh-mo" || raw === "zh-hant")) {
        const trad = normalized.get("zh-tw");
        if (trad) return trad;
      }
      if (base === "zh") {
        const simp = normalized.get("zh-cn");
        if (simp) return simp;
      }
      if (base === "pt") {
        const br = normalized.get("pt-br");
        if (br) return br;
      }
      for (const [k, v] of normalized.entries()) {
        if (k === base || k.startsWith(`${base}-`)) return v;
      }
    }
    return (
      normalized.get(defaultLocale.toLowerCase()) ??
      normalized.get("en") ??
      normalized.values().next().value
    );
  };

  return {
    getLocale: () => currentLocale,
    setLocale: (locale: string) => {
      if (locale && locale.trim()) currentLocale = locale.trim();
    },
    getSupportedLocales: () => [...supported],
    t: (key: string, params?: Record<string, string | number>) => {
      const active = pickBundle(currentLocale);
      const fallback = pickBundle(defaultLocale) ?? pickBundle("en");
      let tpl = active?.messages?.[key] ?? fallback?.messages?.[key] ?? key;
      if (params) {
        for (const [pk, pv] of Object.entries(params)) {
          tpl = tpl.replaceAll(`{${pk}}`, String(pv));
        }
      }
      return tpl;
    },
    resolve: (map, fallback = "") => resolveLocalizedText(map, currentLocale, fallback),
  };
}

export function defineKukuPlugin(def: KukuPluginDefinition): KukuPluginDefinition {
  return def;
}

export {
  ABI_V1_2_CAPABILITIES,
  ABI_V1_3_CAPABILITIES,
  ABI_V1_4_CAPABILITIES,
  ABI_V1_5_CAPABILITIES,
  ABI_V1_6_CAPABILITIES,
  createMockPluginHost,
  createPluginClient,
  createPluginIframeClient,
  type MessageEventSource,
  type MockPluginHost,
  type MockPluginHostOptions,
  type PluginBootstrapOptions,
  type PluginIframeClient,
  type PluginIframeClientOptions,
  type PostMessageTarget,
  type RpcMessageEvent,
} from "./rpc.ts";

export { clearChildren, el, setText, svgEl, svgIcon, type ElementProps, type SvgIconShape } from "./dom.ts";

export {
  base64ToBytes,
  base64ToUtf8,
  bytesToBase64,
  compressBytes,
  decompressBytes,
  loadPluginWasmModule,
  utf8ToBase64,
  type BinaryCompressionFormat,
} from "./binary.ts";
