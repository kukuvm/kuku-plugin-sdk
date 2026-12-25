//! Standalone `Apache-2.0` Rust SDK for KuKu Remote plugins (**ABI v1.6.0**).
//!
//! Supports both:
//! - **Tier 2B WASM guests** (`--no-default-features`, `no_std + alloc`): `wasm` module with
//!   linear-memory allocator, result buffer helpers, and `kuku_wasm_export!` macro.
//! - **Tier 3 native sidecars** (default `std` feature): `SidecarFrame`, `HeartbeatWatchdog`,
//!   and `sidecar::serve_stdio` zero-dep JSON-RPC 2.0 server loop.
//!
//! Zero external dependencies so third-party authors and offline CI builds stay fast and clean.

#![cfg_attr(not(feature = "std"), no_std)]

extern crate alloc;

use alloc::format;
#[cfg(feature = "std")]
use alloc::string::String;
#[cfg(feature = "std")]
use alloc::vec::Vec;

/// Current host-to-plugin API major version.
pub const HOST_PLUGIN_API_VERSION: u32 = 1;
/// Current host-to-plugin JSON-RPC ABI semver.
pub const HOST_PLUGIN_ABI_VERSION: &str = "1.6.0";
/// Hard ceiling for a single length-prefixed sidecar JSON-RPC frame (`4 MiB`).
pub const MAX_SIDECAR_FRAME_BYTES: usize = 4 * 1024 * 1024;
/// Hard ceiling for scoped filesystem paths passed over the plugin bridge.
pub const MAX_PLUGIN_FS_PATH_BYTES: usize = 1024;
/// Hard ceiling for `storage.setJson` serialized JSON payload (`256 KiB`).
pub const MAX_STORAGE_JSON_BYTES: usize = 256 * 1024;

// ---------------------------------------------------------------------------
// Canonical ABI v1.6.0 JSON-RPC 2.0 method names (all 120 + `plugin.error`)
// ---------------------------------------------------------------------------

pub const METHOD_HOST_INFO: &str = "host.info";
pub const METHOD_I18N_GET_BUNDLE: &str = "i18n.getBundle";
pub const METHOD_PLUGIN_GET_DOCS: &str = "plugin.getDocs";
pub const METHOD_PLUGIN_ERROR: &str = "plugin.error";

pub const METHOD_CONFIG_GET: &str = "config.get";
pub const METHOD_CONFIG_SET: &str = "config.set";
pub const METHOD_CONFIG_RESET: &str = "config.reset";
pub const METHOD_STORAGE_GET_JSON: &str = "storage.getJson";
pub const METHOD_STORAGE_SET_JSON: &str = "storage.setJson";

pub const METHOD_UI_TOAST: &str = "ui.toast";
pub const METHOD_UI_OPEN_SLOT: &str = "ui.openSlot";
pub const METHOD_UI_OPEN_FLOATING: &str = "ui.openFloating";
pub const METHOD_UI_CLOSE_FLOATING: &str = "ui.closeFloating";
pub const METHOD_UI_SET_FLOATING_BOUNDS: &str = "ui.setFloatingBounds";
pub const METHOD_UI_SET_SLOT_STATE: &str = "ui.setSlotState";
pub const METHOD_UI_SET_WINDOW_FULLSCREEN: &str = "ui.setWindowFullscreen";
pub const METHOD_UI_GET_DESIGN_TOKENS: &str = "ui.getDesignTokens";
pub const METHOD_UI_REPORT_HEIGHT: &str = "ui.reportHeight";
pub const METHOD_UI_READY: &str = "ui.ready";
pub const METHOD_NOTIFICATIONS_SEND: &str = "notifications.send";

pub const METHOD_THEME_LIST: &str = "theme.list";
pub const METHOD_THEME_REGISTER: &str = "theme.register";
pub const METHOD_THEME_APPLY: &str = "theme.apply";
pub const METHOD_THEME_RESET: &str = "theme.reset";
pub const METHOD_THEME_GET_HOST_GUARD_STYLE: &str = "theme.getHostGuardStyle";
pub const METHOD_THEME_SET_HOST_GUARD_STYLE: &str = "theme.setHostGuardStyle";
pub const METHOD_THEME_RESET_HOST_GUARD_STYLE: &str = "theme.resetHostGuardStyle";

pub const METHOD_DEVICES_LIST: &str = "devices.list";
pub const METHOD_DEVICES_LIST_INVENTORY: &str = "devices.listInventory";
pub const METHOD_DEVICES_GET_ACTIVE: &str = "devices.getActive";
pub const METHOD_DEVICES_CAPTURE_THUMBNAIL: &str = "devices.captureThumbnail";
pub const METHOD_DEVICES_CONNECT: &str = "devices.connect";
pub const METHOD_DEVICES_OPEN_SESSION: &str = "devices.openSession";
pub const METHOD_DEVICES_CONTROL_TARGET: &str = "devices.controlTarget";

pub const METHOD_SESSION_GET_STATE: &str = "session.getState";
pub const METHOD_SESSION_SNAPSHOT_FRAME: &str = "session.snapshotFrame";
pub const METHOD_SESSION_INJECT_INPUT: &str = "session.injectInput";
pub const METHOD_SESSION_EMERGENCY_STOP: &str = "session.emergencyStop";

pub const METHOD_STAGE_SET_CURSOR: &str = "stage.setCursor";
pub const METHOD_STAGE_RESET_CURSOR: &str = "stage.resetCursor";
pub const METHOD_STAGE_GET_VIEWPORT: &str = "stage.getViewport";
pub const METHOD_STAGE_SET_VIEWPORT: &str = "stage.setViewport";

pub const METHOD_INPUT_GET_POLICY: &str = "input.getPolicy";
pub const METHOD_INPUT_SET_POLICY: &str = "input.setPolicy";
pub const METHOD_IME_SHOW: &str = "ime.show";
pub const METHOD_IME_HIDE: &str = "ime.hide";
pub const METHOD_IME_GET_STATE: &str = "ime.getState";
pub const METHOD_SPEECH_START_RECOGNITION: &str = "speech.startRecognition";
pub const METHOD_SPEECH_STOP_RECOGNITION: &str = "speech.stopRecognition";

pub const METHOD_HUD_GET_POLICY: &str = "hud.getPolicy";
pub const METHOD_HUD_SET_POLICY: &str = "hud.setPolicy";
pub const METHOD_HUD_DOCK_GET_LAYOUT: &str = "hud.dock.getLayout";
pub const METHOD_HUD_DOCK_SET_LAYOUT: &str = "hud.dock.setLayout";
pub const METHOD_HUD_DOCK_RESET: &str = "hud.dock.reset";

pub const METHOD_GESTURE_REGISTER: &str = "gesture.register";
pub const METHOD_GESTURE_UNREGISTER: &str = "gesture.unregister";
pub const METHOD_GESTURE_LIST: &str = "gesture.list";

pub const METHOD_NETWORK_GET_STATS: &str = "network.getStats";
pub const METHOD_NETWORK_GET_POLICY: &str = "network.getPolicy";
pub const METHOD_NETWORK_SET_POLICY: &str = "network.setPolicy";
pub const METHOD_MEDIA_GET_QOS: &str = "media.getQos";
pub const METHOD_MEDIA_SET_QOS: &str = "media.setQos";

pub const METHOD_FS_LIST_LOCAL: &str = "fs.listLocal";
pub const METHOD_FS_LIST_REMOTE: &str = "fs.listRemote";
pub const METHOD_FS_CREATE_LOCAL_DIR: &str = "fs.createLocalDir";
pub const METHOD_FS_CREATE_REMOTE_DIR: &str = "fs.createRemoteDir";
pub const METHOD_FS_DELETE_LOCAL: &str = "fs.deleteLocal";
pub const METHOD_FS_DELETE_REMOTE: &str = "fs.deleteRemote";
pub const METHOD_FS_PUSH_FILE: &str = "fs.pushFile";
pub const METHOD_FS_PULL_FILE: &str = "fs.pullFile";
pub const METHOD_FS_GET_WORKSPACE_STATE: &str = "fs.getWorkspaceState";
pub const METHOD_FS_SELECT_TARGET: &str = "fs.selectTarget";
pub const METHOD_FS_ENQUEUE_TRANSFERS: &str = "fs.enqueueTransfers";
pub const METHOD_FS_CLEAR_FINISHED_TRANSFERS: &str = "fs.clearFinishedTransfers";
pub const METHOD_FS_PICK_UPLOAD_FILES: &str = "fs.pickUploadFiles";
pub const METHOD_FS_REQUEST_ALL_FILES_PERMISSION: &str = "fs.requestAllFilesPermission";
pub const METHOD_FS_REMEMBER_DIR: &str = "fs.rememberDir";

pub const METHOD_APPS_GET_STATE: &str = "apps.getState";
pub const METHOD_APPS_SELECT_TARGET: &str = "apps.selectTarget";
pub const METHOD_APPS_REFRESH: &str = "apps.refresh";
pub const METHOD_APPS_LAUNCH: &str = "apps.launch";
pub const METHOD_APPS_PIN_SHORTCUT: &str = "apps.pinShortcut";
pub const METHOD_APPS_DOWNLOAD_WEB_CLIP: &str = "apps.downloadWebClip";
pub const METHOD_APPS_PICK_APK: &str = "apps.pickApk";
pub const METHOD_APPS_INSPECT_APK: &str = "apps.inspectApk";
pub const METHOD_APPS_INSTALL_APK: &str = "apps.installApk";

pub const METHOD_PORT_MAPPING_GET_STATE: &str = "portMapping.getState";
pub const METHOD_PORT_MAPPING_SELECT_DEVICE: &str = "portMapping.selectDevice";
pub const METHOD_PORT_MAPPING_CONNECT_TUNNEL_ONLY: &str = "portMapping.connectTunnelOnly";
pub const METHOD_PORT_MAPPING_UPSERT_RULE: &str = "portMapping.upsertRule";
pub const METHOD_PORT_MAPPING_DELETE_RULE: &str = "portMapping.deleteRule";
pub const METHOD_PORT_MAPPING_TOGGLE_RULE: &str = "portMapping.toggleRule";
pub const METHOD_PORT_MAPPING_PROBE_TARGET: &str = "portMapping.probeTarget";
pub const METHOD_PORT_MAPPING_PICK_FREE_PORT: &str = "portMapping.pickFreePort";
pub const METHOD_PORT_MAPPING_CLOSE_EPHEMERAL: &str = "portMapping.closeEphemeral";
pub const METHOD_PORT_MAPPING_OPEN_LOCAL_HTTP: &str = "portMapping.openLocalHttp";
pub const METHOD_PORT_MAPPING_TRIGGER_REMOTE_UPGRADE: &str = "portMapping.triggerRemoteUpgrade";

pub const METHOD_VIRTUAL_DISPLAY_GET_STATE: &str = "virtualDisplay.getState";
pub const METHOD_VIRTUAL_DISPLAY_LAUNCH: &str = "virtualDisplay.launch";
pub const METHOD_VIRTUAL_DISPLAY_OPEN_REMOTE_TO_AUTH: &str = "virtualDisplay.openRemoteToAuth";
pub const METHOD_VIRTUAL_DISPLAY_DISMISS_ERROR: &str = "virtualDisplay.dismissError";

pub const METHOD_POWER_CONTROL_GET_STATE: &str = "powerControl.getState";
pub const METHOD_POWER_CONTROL_WAKE_DEVICE: &str = "powerControl.wakeDevice";
pub const METHOD_POWER_CONTROL_SET_HOST_WOL: &str = "powerControl.setHostWol";
pub const METHOD_POWER_CONTROL_INSPECT_HOST_WOL: &str = "powerControl.inspectHostWol";
pub const METHOD_POWER_CONTROL_APPLY_HOST_WOL_SETUP: &str = "powerControl.applyHostWolSetup";

pub const METHOD_KEYMAP_GET_STATE: &str = "keymap.getState";
pub const METHOD_KEYMAP_ACTIVATE_PRESET: &str = "keymap.activatePreset";
pub const METHOD_KEYMAP_DISABLE_ACTIVE: &str = "keymap.disableActive";
pub const METHOD_KEYMAP_IMPORT_SHARE_CODE: &str = "keymap.importShareCode";
pub const METHOD_KEYMAP_EXPORT_SHARE_CODE: &str = "keymap.exportShareCode";

pub const METHOD_HOST_CONTROL_GET_STATE: &str = "hostControl.getState";
pub const METHOD_HOST_CONTROL_SET_POLICY: &str = "hostControl.setPolicy";
pub const METHOD_HOST_CONTROL_OPEN_SURFACE: &str = "hostControl.openSurface";
pub const METHOD_HOST_CONTROL_COPY_TEXT: &str = "hostControl.copyText";

pub const METHOD_EXT_SEND: &str = "ext.send";
pub const METHOD_EXT_SEND_BINARY: &str = "ext.sendBinary";
pub const METHOD_STREAM_OPEN: &str = "stream.open";
pub const METHOD_STREAM_WRITE: &str = "stream.write";
pub const METHOD_STREAM_CLOSE: &str = "stream.close";
pub const METHOD_NET_FETCH: &str = "net.fetch";

/// Canonical ABI v1.6.0 method list (120 capability methods + `plugin.error` = 121).
pub const ALL_ABI_METHODS: &[&str] = &[
    METHOD_HOST_INFO,
    METHOD_I18N_GET_BUNDLE,
    METHOD_PLUGIN_GET_DOCS,
    METHOD_PLUGIN_ERROR,
    METHOD_CONFIG_GET,
    METHOD_CONFIG_SET,
    METHOD_CONFIG_RESET,
    METHOD_STORAGE_GET_JSON,
    METHOD_STORAGE_SET_JSON,
    METHOD_UI_TOAST,
    METHOD_UI_OPEN_SLOT,
    METHOD_UI_OPEN_FLOATING,
    METHOD_UI_CLOSE_FLOATING,
    METHOD_UI_SET_FLOATING_BOUNDS,
    METHOD_UI_SET_SLOT_STATE,
    METHOD_UI_SET_WINDOW_FULLSCREEN,
    METHOD_UI_GET_DESIGN_TOKENS,
    METHOD_UI_REPORT_HEIGHT,
    METHOD_UI_READY,
    METHOD_NOTIFICATIONS_SEND,
    METHOD_THEME_LIST,
    METHOD_THEME_REGISTER,
    METHOD_THEME_APPLY,
    METHOD_THEME_RESET,
    METHOD_THEME_GET_HOST_GUARD_STYLE,
    METHOD_THEME_SET_HOST_GUARD_STYLE,
    METHOD_THEME_RESET_HOST_GUARD_STYLE,
    METHOD_DEVICES_LIST,
    METHOD_DEVICES_LIST_INVENTORY,
    METHOD_DEVICES_GET_ACTIVE,
    METHOD_DEVICES_CAPTURE_THUMBNAIL,
    METHOD_DEVICES_CONNECT,
    METHOD_DEVICES_OPEN_SESSION,
    METHOD_DEVICES_CONTROL_TARGET,
    METHOD_SESSION_GET_STATE,
    METHOD_SESSION_SNAPSHOT_FRAME,
    METHOD_SESSION_INJECT_INPUT,
    METHOD_SESSION_EMERGENCY_STOP,
    METHOD_STAGE_SET_CURSOR,
    METHOD_STAGE_RESET_CURSOR,
    METHOD_STAGE_GET_VIEWPORT,
    METHOD_STAGE_SET_VIEWPORT,
    METHOD_INPUT_GET_POLICY,
    METHOD_INPUT_SET_POLICY,
    METHOD_IME_SHOW,
    METHOD_IME_HIDE,
    METHOD_IME_GET_STATE,
    METHOD_SPEECH_START_RECOGNITION,
    METHOD_SPEECH_STOP_RECOGNITION,
    METHOD_HUD_GET_POLICY,
    METHOD_HUD_SET_POLICY,
    METHOD_HUD_DOCK_GET_LAYOUT,
    METHOD_HUD_DOCK_SET_LAYOUT,
    METHOD_HUD_DOCK_RESET,
    METHOD_GESTURE_REGISTER,
    METHOD_GESTURE_UNREGISTER,
    METHOD_GESTURE_LIST,
    METHOD_NETWORK_GET_STATS,
    METHOD_NETWORK_GET_POLICY,
    METHOD_NETWORK_SET_POLICY,
    METHOD_MEDIA_GET_QOS,
    METHOD_MEDIA_SET_QOS,
    METHOD_FS_LIST_LOCAL,
    METHOD_FS_LIST_REMOTE,
    METHOD_FS_CREATE_LOCAL_DIR,
    METHOD_FS_CREATE_REMOTE_DIR,
    METHOD_FS_DELETE_LOCAL,
    METHOD_FS_DELETE_REMOTE,
    METHOD_FS_PUSH_FILE,
    METHOD_FS_PULL_FILE,
    METHOD_FS_GET_WORKSPACE_STATE,
    METHOD_FS_SELECT_TARGET,
    METHOD_FS_ENQUEUE_TRANSFERS,
    METHOD_FS_CLEAR_FINISHED_TRANSFERS,
    METHOD_FS_PICK_UPLOAD_FILES,
    METHOD_FS_REQUEST_ALL_FILES_PERMISSION,
    METHOD_FS_REMEMBER_DIR,
    METHOD_APPS_GET_STATE,
    METHOD_APPS_SELECT_TARGET,
    METHOD_APPS_REFRESH,
    METHOD_APPS_LAUNCH,
    METHOD_APPS_PIN_SHORTCUT,
    METHOD_APPS_DOWNLOAD_WEB_CLIP,
    METHOD_APPS_PICK_APK,
    METHOD_APPS_INSPECT_APK,
    METHOD_APPS_INSTALL_APK,
    METHOD_PORT_MAPPING_GET_STATE,
    METHOD_PORT_MAPPING_SELECT_DEVICE,
    METHOD_PORT_MAPPING_CONNECT_TUNNEL_ONLY,
    METHOD_PORT_MAPPING_UPSERT_RULE,
    METHOD_PORT_MAPPING_DELETE_RULE,
    METHOD_PORT_MAPPING_TOGGLE_RULE,
    METHOD_PORT_MAPPING_PROBE_TARGET,
    METHOD_PORT_MAPPING_PICK_FREE_PORT,
    METHOD_PORT_MAPPING_CLOSE_EPHEMERAL,
    METHOD_PORT_MAPPING_OPEN_LOCAL_HTTP,
    METHOD_PORT_MAPPING_TRIGGER_REMOTE_UPGRADE,
    METHOD_VIRTUAL_DISPLAY_GET_STATE,
    METHOD_VIRTUAL_DISPLAY_LAUNCH,
    METHOD_VIRTUAL_DISPLAY_OPEN_REMOTE_TO_AUTH,
    METHOD_VIRTUAL_DISPLAY_DISMISS_ERROR,
    METHOD_POWER_CONTROL_GET_STATE,
    METHOD_POWER_CONTROL_WAKE_DEVICE,
    METHOD_POWER_CONTROL_SET_HOST_WOL,
    METHOD_POWER_CONTROL_INSPECT_HOST_WOL,
    METHOD_POWER_CONTROL_APPLY_HOST_WOL_SETUP,
    METHOD_KEYMAP_GET_STATE,
    METHOD_KEYMAP_ACTIVATE_PRESET,
    METHOD_KEYMAP_DISABLE_ACTIVE,
    METHOD_KEYMAP_IMPORT_SHARE_CODE,
    METHOD_KEYMAP_EXPORT_SHARE_CODE,
    METHOD_HOST_CONTROL_GET_STATE,
    METHOD_HOST_CONTROL_SET_POLICY,
    METHOD_HOST_CONTROL_OPEN_SURFACE,
    METHOD_HOST_CONTROL_COPY_TEXT,
    METHOD_EXT_SEND,
    METHOD_EXT_SEND_BINARY,
    METHOD_STREAM_OPEN,
    METHOD_STREAM_WRITE,
    METHOD_STREAM_CLOSE,
    METHOD_NET_FETCH,
];

// ---------------------------------------------------------------------------
// Canonical ABI v1.6.0 host-pushed event names (all 21)
// ---------------------------------------------------------------------------

pub const EVENT_HOST_READY: &str = "host.ready";
pub const EVENT_THEME_CHANGED: &str = "theme.changed";
pub const EVENT_THEME_TOKENS_CHANGED: &str = "theme.tokensChanged";
pub const EVENT_LOCALE_CHANGED: &str = "locale.changed";
pub const EVENT_DEVICES_CHANGED: &str = "devices.changed";
pub const EVENT_DEVICE_ONLINE: &str = "device.online";
pub const EVENT_DEVICE_OFFLINE: &str = "device.offline";
pub const EVENT_SESSION_CONNECTED: &str = "session.connected";
pub const EVENT_SESSION_DISCONNECTED: &str = "session.disconnected";
pub const EVENT_STORAGE_CHANGED: &str = "storage.changed";
pub const EVENT_WORKSPACE_CHANGED: &str = "workspace.changed";
pub const EVENT_FS_NATIVE_DROP: &str = "fs.nativeDrop";
pub const EVENT_STAGE_POINTER: &str = "stage.pointer";
pub const EVENT_STAGE_VIEWPORT_CHANGED: &str = "stage.viewportChanged";
pub const EVENT_STAGE_CURSOR_SHAPE_CHANGED: &str = "stage.cursorShapeChanged";
pub const EVENT_IME_VISIBILITY_CHANGED: &str = "ime.visibilityChanged";
pub const EVENT_SPEECH_RESULT: &str = "speech.result";
pub const EVENT_GESTURE_TRIGGERED: &str = "gesture.triggered";
pub const EVENT_SLOT_CLICKED: &str = "slot.clicked";
pub const EVENT_EXT_RECEIVED: &str = "ext.received";
pub const EVENT_STREAM_DATA: &str = "stream.data";

pub const ALL_ABI_EVENTS: &[&str] = &[
    EVENT_HOST_READY,
    EVENT_THEME_CHANGED,
    EVENT_THEME_TOKENS_CHANGED,
    EVENT_LOCALE_CHANGED,
    EVENT_DEVICES_CHANGED,
    EVENT_DEVICE_ONLINE,
    EVENT_DEVICE_OFFLINE,
    EVENT_SESSION_CONNECTED,
    EVENT_SESSION_DISCONNECTED,
    EVENT_STORAGE_CHANGED,
    EVENT_WORKSPACE_CHANGED,
    EVENT_FS_NATIVE_DROP,
    EVENT_STAGE_POINTER,
    EVENT_STAGE_VIEWPORT_CHANGED,
    EVENT_STAGE_CURSOR_SHAPE_CHANGED,
    EVENT_IME_VISIBILITY_CHANGED,
    EVENT_SPEECH_RESULT,
    EVENT_GESTURE_TRIGGERED,
    EVENT_SLOT_CLICKED,
    EVENT_EXT_RECEIVED,
    EVENT_STREAM_DATA,
];

/// Approved extension slot IDs in `manifest.json`.
pub const ALLOWED_SLOT_IDS: &[&str] = &[
    "settings.section",
    "stage.toolbar",
    "stage.overlay",
    "stage.sidebar",
    "device.action",
    "nav.workspace",
    "floating.panel",
    "theme.pack",
];

/// Approved Lucide icon names for `slots[].ui.icon`.
pub const PLUGIN_ICON_WHITELIST: &[&str] = &[
    "puzzle", "sparkles", "bot", "folder-sync", "folder", "terminal",
    "network", "globe", "palette", "keyboard", "gamepad", "monitor",
    "mic", "power", "shield", "bell", "activity", "sliders",
    "wrench", "eye", "camera", "scissors", "clipboard", "clock",
    "compass", "cpu", "database", "download", "upload", "file-text",
    "flame", "heart", "layers", "lock", "search", "star", "zap",
];

// ---------------------------------------------------------------------------
// `no_std + alloc` validators shared across WASM guests, sidecars & hosts
// ---------------------------------------------------------------------------

/// Validates that a plugin extension schema stays strictly scoped under `ext.plugin.<plugin_id>.<action>`.
pub fn validate_ext_schema(plugin_id: &str, schema: &str) -> Result<(), &'static str> {
    let pid = plugin_id.trim();
    let sc = schema.trim();
    if pid.is_empty() || sc.is_empty() {
        return Err("plugin_id and schema must be non-empty");
    }
    let expected_prefix = format!("ext.plugin.{pid}.");
    if !sc.starts_with(&expected_prefix) {
        return Err("schema must start with ext.plugin.<plugin_id>.");
    }
    let tail = &sc[expected_prefix.len()..];
    if tail.is_empty() || tail.len() > 64 {
        return Err("schema action suffix length out of bounds");
    }
    if !tail
        .bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'.' | b'_' | b'-'))
    {
        return Err("schema action suffix contains invalid characters");
    }
    Ok(())
}

/// Validates a `storage.getJson` / `storage.setJson` key (`/^[a-zA-Z0-9._-]{1,64}$/`).
pub fn validate_storage_key(key: &str) -> Result<(), &'static str> {
    let k = key.trim();
    if k.is_empty() || k.len() > 64 {
        return Err("storage key length must be 1..=64");
    }
    if !k
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'-'))
    {
        return Err("storage key contains invalid characters");
    }
    Ok(())
}

/// Validates that a declared capability scope matches the public ABI v1.6.0 allowlist.
pub fn validate_capability_scope(scope: &str) -> Result<(), &'static str> {
    let sc = scope.trim();
    if sc.is_empty() {
        return Err("capability scope must be non-empty");
    }
    const EXACT_SCOPES: &[&str] = &[
        "storage.local",
        "ui.settings",
        "ui.toolbar",
        "ui.workspace",
        "ui.notifications",
        "ui.ime",
        "ui.hud.layout",
        "device.list:read",
        "session.lifecycle:read",
        "session.frame:snapshot",
        "session.input:inject",
        "gesture.bind",
        "stage.cursor",
        "stage.viewport",
        "input.policy:read",
        "input.policy:write",
        "input.speech",
        "theme.write",
        "network.policy:read",
        "network.policy:write",
        "media.qos:write",
        "krp.ext:send",
        "krp.stream:binary",
        "clipboard:readwrite",
    ];
    if EXACT_SCOPES.contains(&sc) {
        return Ok(());
    }
    if let Some(domain) = sc.strip_prefix("net.https:") {
        return validate_declared_domain(domain);
    }
    if let Some(fs_scope) = sc.strip_prefix("fs.scoped:") {
        if !fs_scope.is_empty()
            && !fs_scope.contains("..")
            && fs_scope
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'/' | b'-'))
        {
            return Ok(());
        }
        return Err("invalid fs.scoped permission");
    }
    Err("unsupported capability scope")
}

/// Validates a domain pattern in `declared_domains` or `net.https:<domain>` (supports `*.domain.tld`).
pub fn validate_declared_domain(domain: &str) -> Result<(), &'static str> {
    let d = domain.trim();
    if d.is_empty() || d.len() > 253 {
        return Err("invalid net.https domain scope");
    }
    let bare = d.strip_prefix("*.").unwrap_or(d);
    let mut parts = bare.split('.');
    let mut count = 0usize;
    for part in parts.by_ref() {
        count += 1;
        if part.is_empty()
            || part.starts_with('-')
            || part.ends_with('-')
            || !part
                .bytes()
                .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return Err("invalid net.https domain scope");
        }
    }
    if count < 2 {
        return Err("net.https domain must contain at least one dot (e.g. api.example.com)");
    }
    Ok(())
}

/// Validates a filesystem path passed through ABI v1.6.0 `fs.*` RPC methods.
pub fn validate_fs_path(path: &str) -> Result<(), &'static str> {
    if path.is_empty() || path.len() > MAX_PLUGIN_FS_PATH_BYTES {
        return Err("filesystem path length out of bounds");
    }
    if path.bytes().any(|b| b == 0) {
        return Err("filesystem path must not contain null bytes");
    }
    if path.replace('\\', "/").split('/').any(|seg| seg == "..") {
        return Err("filesystem path traversal segment '..' is forbidden");
    }
    Ok(())
}

/// Validates a theme pack CSS custom property name against the strict allowlist.
pub fn validate_theme_token_name(token: &str) -> Result<(), &'static str> {
    const ALLOWED: &[&str] = &[
        "--background",
        "--foreground",
        "--card",
        "--card-foreground",
        "--popover",
        "--popover-foreground",
        "--primary",
        "--primary-foreground",
        "--secondary",
        "--secondary-foreground",
        "--muted",
        "--muted-foreground",
        "--accent",
        "--accent-foreground",
        "--border",
        "--input",
        "--ring",
        "--radius",
    ];
    if ALLOWED.contains(&token.trim()) {
        Ok(())
    } else {
        Err("theme token is not in the allowlist")
    }
}

/// Validates plain-text slot button copy (no HTML tags, no control chars, strict char ceiling).
pub fn validate_slot_plain_text(raw: &str, max_chars: usize) -> Result<(), &'static str> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("slot button text must not be empty");
    }
    if trimmed.chars().count() > max_chars {
        return Err("slot button text exceeds max character limit");
    }
    if trimmed.contains('<') || trimmed.contains('>') || trimmed.chars().any(|c| c.is_control()) {
        return Err("slot button text must be plain text without HTML or control chars");
    }
    Ok(())
}

/// Validates an outbound `net.fetch` URL against HTTPS-only, domain allowlist, and SSRF rules.
pub fn validate_https_egress_url(url: &str, allowed_domains: &[&str]) -> Result<(), &'static str> {
    let rest = url
        .trim()
        .strip_prefix("https://")
        .ok_or("net.fetch requires https:// scheme")?;
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    if authority.is_empty() || authority.contains('@') {
        return Err("invalid URL authority or embedded credentials forbidden");
    }
    let host = if authority.starts_with('[') {
        return Err("IPv6 literals are blocked for plugin egress");
    } else {
        authority.split(':').next().unwrap_or("").to_ascii_lowercase()
    };
    if host.is_empty()
        || host == "localhost"
        || host.ends_with(".local")
        || host.ends_with(".internal")
    {
        return Err("local/internal hosts are blocked (SSRF guard)");
    }
    if let Ok(ip) = host.parse::<core::net::Ipv4Addr>() {
        let o = ip.octets();
        let blocked = ip.is_loopback()
            || ip.is_private()
            || ip.is_link_local()
            || ip.is_unspecified()
            || o[0] == 0;
        if blocked {
            return Err("private/loopback IPv4 literals are blocked (SSRF guard)");
        }
    }
    let matched = allowed_domains.iter().any(|raw| {
        let d = raw.trim().to_ascii_lowercase();
        if d.is_empty() {
            return false;
        }
        if let Some(suffix) = d.strip_prefix("*.") {
            host == suffix || host.ends_with(&format!(".{suffix}"))
        } else {
            host == d
        }
    });
    if !matched {
        return Err("domain is not declared in net.https:<domain> permissions");
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Tier 2B WASM guest linear-memory ABI helpers (`no_std + alloc`)
// ---------------------------------------------------------------------------

pub mod wasm {
    //! Minimal linear-memory ABI helpers for `wasm32-unknown-unknown` plugin guests.
    //!
    //! Protocol:
    //! 1. Host calls `wasm_alloc(len)` to allocate an input buffer and copies bytes into it.
    //! 2. Host invokes a plugin export `(ptr, len) -> status`.
    //! 3. Plugin writes its output via [`set_result_bytes`] / [`set_result_str`].
    //! 4. Host reads `(wasm_result_ptr(), wasm_result_len())` and frees input with `wasm_free`.

    use alloc::alloc::{alloc, dealloc, Layout};
    use alloc::vec::Vec;
    use core::cell::UnsafeCell;

    struct ResultCell(UnsafeCell<Vec<u8>>);
    // WASM guests are single-threaded inside a sandboxed WebAssembly instance.
    unsafe impl Sync for ResultCell {}

    static RESULT_BUF: ResultCell = ResultCell(UnsafeCell::new(Vec::new()));

    /// Allocate `len` bytes in guest linear memory (alignment 1).
    pub fn wasm_alloc(len: usize) -> *mut u8 {
        if len == 0 {
            return core::ptr::null_mut();
        }
        let Ok(layout) = Layout::from_size_align(len, 1) else {
            return core::ptr::null_mut();
        };
        // SAFETY: `len > 0` and alignment is 1.
        unsafe { alloc(layout) }
    }

    /// Free a buffer previously returned by [`wasm_alloc`].
    ///
    /// # Safety
    /// `ptr` must have been allocated by `wasm_alloc(len)` with the exact same `len`.
    pub unsafe fn wasm_free(ptr: *mut u8, len: usize) {
        if ptr.is_null() || len == 0 {
            return;
        }
        if let Ok(layout) = Layout::from_size_align(len, 1) {
            unsafe { dealloc(ptr, layout) };
        }
    }

    /// Replace the guest result buffer with arbitrary bytes.
    pub fn set_result_bytes(bytes: &[u8]) {
        // SAFETY: single-threaded guest access to `RESULT_BUF`.
        unsafe {
            let buf = &mut *RESULT_BUF.0.get();
            buf.clear();
            buf.extend_from_slice(bytes);
        }
    }

    /// Replace the guest result buffer with UTF-8 string bytes.
    pub fn set_result_str(text: &str) {
        set_result_bytes(text.as_bytes());
    }

    /// Pointer to the guest result buffer bytes.
    pub fn wasm_result_ptr() -> *const u8 {
        // SAFETY: single-threaded guest access to `RESULT_BUF`.
        unsafe { (*RESULT_BUF.0.get()).as_ptr() }
    }

    /// Length of the guest result buffer in bytes.
    pub fn wasm_result_len() -> usize {
        // SAFETY: single-threaded guest access to `RESULT_BUF`.
        unsafe { (*RESULT_BUF.0.get()).len() }
    }

    /// Construct a byte slice from a raw `(ptr, len)` pair passed by the host.
    ///
    /// # Safety
    /// `ptr` must be valid for reads of `len` bytes for the returned lifetime.
    pub unsafe fn slice_from_raw<'a>(ptr: *const u8, len: usize) -> &'a [u8] {
        if ptr.is_null() || len == 0 {
            return &[];
        }
        unsafe { core::slice::from_raw_parts(ptr, len) }
    }

    /// Construct a UTF-8 `&str` from a raw `(ptr, len)` pair passed by the host.
    ///
    /// # Safety
    /// `ptr` must be valid for reads of `len` bytes for the returned lifetime.
    pub unsafe fn str_from_raw<'a>(
        ptr: *const u8,
        len: usize,
    ) -> Result<&'a str, core::str::Utf8Error> {
        core::str::from_utf8(unsafe { slice_from_raw(ptr, len) })
    }

    /// Export standard `kuku_alloc`, `kuku_free`, `kuku_result_ptr`, and `kuku_result_len`
    /// C-ABI symbols for a `wasm32-unknown-unknown` `cdylib` plugin crate.
    #[macro_export]
    macro_rules! kuku_wasm_export {
        () => {
            #[unsafe(no_mangle)]
            pub extern "C" fn kuku_alloc(len: usize) -> *mut u8 {
                $crate::wasm::wasm_alloc(len)
            }

            #[unsafe(no_mangle)]
            pub extern "C" fn kuku_free(ptr: *mut u8, len: usize) {
                // SAFETY: host must pass matching `(ptr, len)` returned by `kuku_alloc`.
                unsafe { $crate::wasm::wasm_free(ptr, len) };
            }

            #[unsafe(no_mangle)]
            pub extern "C" fn kuku_result_ptr() -> *const u8 {
                $crate::wasm::wasm_result_ptr()
            }

            #[unsafe(no_mangle)]
            pub extern "C" fn kuku_result_len() -> usize {
                $crate::wasm::wasm_result_len()
            }
        };
    }
}

// ---------------------------------------------------------------------------
// Tier 3 sidecar framing, watchdog, and zero-dep JSON-RPC 2.0 server (`std`)
// ---------------------------------------------------------------------------

#[cfg(feature = "std")]
mod std_sidecar {
    use super::*;
    use std::io::{self, Read, Write};
    use std::time::{Duration, Instant};

    /// A single length-prefixed UTF-8 JSON-RPC frame exchanged between host and sidecar process.
    #[derive(Debug, Clone, PartialEq, Eq)]
    pub struct SidecarFrame {
        pub payload_utf8: String,
    }

    impl SidecarFrame {
        pub fn new(payload_utf8: impl Into<String>) -> Result<Self, io::Error> {
            let s = payload_utf8.into();
            if s.len() > MAX_SIDECAR_FRAME_BYTES {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "sidecar frame exceeds MAX_SIDECAR_FRAME_BYTES",
                ));
            }
            Ok(Self { payload_utf8: s })
        }

        /// Encodes the frame as a 4-byte big-endian length prefix followed by UTF-8 bytes.
        pub fn encode(&self) -> Result<Vec<u8>, io::Error> {
            let raw = self.payload_utf8.as_bytes();
            if raw.len() > MAX_SIDECAR_FRAME_BYTES {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "sidecar frame exceeds MAX_SIDECAR_FRAME_BYTES",
                ));
            }
            let len = raw.len() as u32;
            let mut out = Vec::with_capacity(4 + raw.len());
            out.extend_from_slice(&len.to_be_bytes());
            out.extend_from_slice(raw);
            Ok(out)
        }

        /// Writes a length-prefixed frame to any writer and flushes immediately.
        pub fn write_to<W: Write>(&self, writer: &mut W) -> io::Result<()> {
            let buf = self.encode()?;
            writer.write_all(&buf)?;
            writer.flush()
        }

        /// Reads one length-prefixed UTF-8 frame from a reader.
        pub fn read_from<R: Read>(reader: &mut R) -> io::Result<Self> {
            let mut hdr = [0u8; 4];
            reader.read_exact(&mut hdr)?;
            let len = u32::from_be_bytes(hdr) as usize;
            if len == 0 || len > MAX_SIDECAR_FRAME_BYTES {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    "invalid sidecar frame length",
                ));
            }
            let mut buf = vec![0u8; len];
            reader.read_exact(&mut buf)?;
            let payload_utf8 = String::from_utf8(buf).map_err(|_| {
                io::Error::new(io::ErrorKind::InvalidData, "non-UTF8 sidecar frame")
            })?;
            Ok(Self { payload_utf8 })
        }
    }

    /// Parent-process liveness watchdog so orphaned sidecar plugins exit gracefully.
    #[derive(Debug, Clone)]
    pub struct HeartbeatWatchdog {
        timeout: Duration,
        last_beat: Instant,
    }

    impl HeartbeatWatchdog {
        pub fn new(timeout: Duration) -> Self {
            Self {
                timeout,
                last_beat: Instant::now(),
            }
        }

        pub fn record_beat(&mut self, at: Instant) {
            self.last_beat = at;
        }

        pub fn is_expired(&self, now: Instant) -> bool {
            now.saturating_duration_since(self.last_beat) > self.timeout
        }
    }

    pub mod sidecar {
        //! Zero-dependency JSON-RPC 2.0 server helpers for Tier-3 native sidecar executables.

        use super::*;

        /// Escape a plain string as a JSON string literal (with surrounding quotes).
        pub fn json_quote(s: &str) -> String {
            let mut out = String::with_capacity(s.len() + 2);
            out.push('"');
            for ch in s.chars() {
                match ch {
                    '"' => out.push_str("\\\""),
                    '\\' => out.push_str("\\\\"),
                    '\n' => out.push_str("\\n"),
                    '\r' => out.push_str("\\r"),
                    '\t' => out.push_str("\\t"),
                    c if (c as u32) < 0x20 => {
                        out.push_str(&format!("\\u{:04x}", c as u32));
                    }
                    c => out.push(c),
                }
            }
            out.push('"');
            out
        }

        /// Format a JSON-RPC 2.0 request envelope.
        pub fn jsonrpc_request(id: u64, method: &str, params_json: &str) -> String {
            format!(
                r#"{{"jsonrpc":"2.0","id":{id},"method":{},"params":{params_json}}}"#,
                json_quote(method)
            )
        }

        /// Format a JSON-RPC 2.0 success response envelope.
        pub fn jsonrpc_result(id_raw_json: &str, result_json: &str) -> String {
            format!(r#"{{"jsonrpc":"2.0","id":{id_raw_json},"result":{result_json}}}"#)
        }

        /// Format a JSON-RPC 2.0 error response envelope.
        pub fn jsonrpc_error(id_raw_json: &str, code: i32, message: &str) -> String {
            format!(
                r#"{{"jsonrpc":"2.0","id":{id_raw_json},"error":{{"code":{code},"message":{}}}}}"#,
                json_quote(message)
            )
        }

        /// Format a JSON-RPC 2.0 notification (no `id`).
        pub fn jsonrpc_notification(method: &str, params_json: &str) -> String {
            format!(
                r#"{{"jsonrpc":"2.0","method":{},"params":{params_json}}}"#,
                json_quote(method)
            )
        }

        /// Lightweight field extractor for a JSON string value like `"method":"foo"`.
        pub fn extract_json_string(json: &str, key: &str) -> Option<String> {
            let needle = format!("\"{key}\"");
            let mut idx = json.find(&needle)? + needle.len();
            let bytes = json.as_bytes();
            while idx < bytes.len() && bytes[idx].is_ascii_whitespace() {
                idx += 1;
            }
            if bytes.get(idx)? != &b':' {
                return None;
            }
            idx += 1;
            while idx < bytes.len() && bytes[idx].is_ascii_whitespace() {
                idx += 1;
            }
            if bytes.get(idx)? != &b'"' {
                return None;
            }
            idx += 1;
            let mut out = String::new();
            let chars = json[idx..].chars();
            let mut escaped = false;
            for ch in chars {
                if escaped {
                    match ch {
                        '"' => out.push('"'),
                        '\\' => out.push('\\'),
                        'n' => out.push('\n'),
                        'r' => out.push('\r'),
                        't' => out.push('\t'),
                        other => out.push(other),
                    }
                    escaped = false;
                } else if ch == '\\' {
                    escaped = true;
                } else if ch == '"' {
                    return Some(out);
                } else {
                    out.push(ch);
                }
            }
            None
        }

        /// Lightweight extractor for the raw JSON `id` token (number or quoted string).
        pub fn extract_json_id(json: &str) -> Option<String> {
            let needle = "\"id\"";
            let mut idx = json.find(needle)? + needle.len();
            let bytes = json.as_bytes();
            while idx < bytes.len() && bytes[idx].is_ascii_whitespace() {
                idx += 1;
            }
            if bytes.get(idx)? != &b':' {
                return None;
            }
            idx += 1;
            while idx < bytes.len() && bytes[idx].is_ascii_whitespace() {
                idx += 1;
            }
            let start = idx;
            if bytes.get(idx)? == &b'"' {
                idx += 1;
                while idx < bytes.len() {
                    if bytes[idx] == b'\\' {
                        idx += 2;
                        continue;
                    }
                    if bytes[idx] == b'"' {
                        return Some(json[start..=idx].to_string());
                    }
                    idx += 1;
                }
                return None;
            }
            while idx < bytes.len()
                && (bytes[idx].is_ascii_digit() || bytes[idx] == b'-')
            {
                idx += 1;
            }
            if idx > start {
                Some(json[start..idx].to_string())
            } else {
                None
            }
        }

        /// Stateful sidecar frame runner with automatic heartbeat pong and graceful shutdown.
        pub struct SidecarRunner<F>
        where
            F: FnMut(&str, &str) -> Result<String, (i32, String)>,
        {
            watchdog: HeartbeatWatchdog,
            handler: F,
        }

        impl<F> SidecarRunner<F>
        where
            F: FnMut(&str, &str) -> Result<String, (i32, String)>,
        {
            pub fn new(heartbeat_timeout: Duration, handler: F) -> Self {
                Self {
                    watchdog: HeartbeatWatchdog::new(heartbeat_timeout),
                    handler,
                }
            }

            pub fn is_expired(&self, now: Instant) -> bool {
                self.watchdog.is_expired(now)
            }

            /// Process one framed JSON-RPC message over arbitrary `Read` / `Write` streams.
            /// Returns `Ok(true)` to continue serving, or `Ok(false)` on EOF / `sidecar.shutdown`.
            pub fn step<R: Read, W: Write>(
                &mut self,
                reader: &mut R,
                writer: &mut W,
            ) -> io::Result<bool> {
                let frame = match SidecarFrame::read_from(reader) {
                    Ok(f) => f,
                    Err(e) if e.kind() == io::ErrorKind::UnexpectedEof => return Ok(false),
                    Err(e) => return Err(e),
                };
                self.watchdog.record_beat(Instant::now());
                let raw = &frame.payload_utf8;
                let method = extract_json_string(raw, "method").unwrap_or_default();
                let id_raw = extract_json_id(raw);

                if method == "sidecar.ping" || method == "host.heartbeat" {
                    if let Some(id) = id_raw {
                        let resp = jsonrpc_result(
                            &id,
                            &format!(
                                r#"{{"ok":true,"abiVersion":{}}}"#,
                                json_quote(HOST_PLUGIN_ABI_VERSION)
                            ),
                        );
                        SidecarFrame::new(resp)?.write_to(writer)?;
                    }
                    return Ok(true);
                }

                if method == "sidecar.shutdown" {
                    if let Some(id) = id_raw {
                        let resp = jsonrpc_result(&id, r#"{"ok":true,"stopping":true}"#);
                        SidecarFrame::new(resp)?.write_to(writer)?;
                    }
                    return Ok(false);
                }

                let response_json = match (self.handler)(&method, raw) {
                    Ok(res_json) => {
                        let id = id_raw.unwrap_or_else(|| "null".to_string());
                        jsonrpc_result(&id, &res_json)
                    }
                    Err((code, msg)) => {
                        let id = id_raw.unwrap_or_else(|| "null".to_string());
                        jsonrpc_error(&id, code, &msg)
                    }
                };
                SidecarFrame::new(response_json)?.write_to(writer)?;
                Ok(true)
            }

            /// Run the serving loop over `reader` / `writer` until EOF or `sidecar.shutdown`.
            pub fn serve<R: Read, W: Write>(
                &mut self,
                reader: &mut R,
                writer: &mut W,
            ) -> io::Result<()> {
                while self.step(reader, writer)? {}
                Ok(())
            }
        }

        /// Serve a Tier-3 sidecar plugin over `stdin` / `stdout` using length-prefixed JSON-RPC 2.0.
        pub fn serve_stdio<F>(heartbeat_timeout: Duration, handler: F) -> io::Result<()>
        where
            F: FnMut(&str, &str) -> Result<String, (i32, String)>,
        {
            let stdin = io::stdin();
            let stdout = io::stdout();
            let mut reader = stdin.lock();
            let mut writer = stdout.lock();
            let mut runner = SidecarRunner::new(heartbeat_timeout, handler);
            runner.serve(&mut reader, &mut writer)
        }
    }
}

#[cfg(feature = "std")]
pub use std_sidecar::{HeartbeatWatchdog, SidecarFrame, sidecar};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn abi_v1_6_constants_complete_and_unique() {
        assert_eq!(HOST_PLUGIN_API_VERSION, 1);
        assert_eq!(HOST_PLUGIN_ABI_VERSION, "1.6.0");
        assert_eq!(ALL_ABI_METHODS.len(), 121);
        assert_eq!(ALL_ABI_EVENTS.len(), 21);
        assert_eq!(ALLOWED_SLOT_IDS.len(), 8);
        assert_eq!(PLUGIN_ICON_WHITELIST.len(), 37);

        for (i, a) in ALL_ABI_METHODS.iter().enumerate() {
            for b in &ALL_ABI_METHODS[i + 1..] {
                assert_ne!(a, b, "duplicate ABI method constant: {a}");
            }
        }
        for (i, a) in ALL_ABI_EVENTS.iter().enumerate() {
            for b in &ALL_ABI_EVENTS[i + 1..] {
                assert_ne!(a, b, "duplicate ABI event constant: {a}");
            }
        }
    }

    #[test]
    fn ext_schema_and_storage_key_validation() {
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.kuku.terminal.resize").is_ok());
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.other.resize").is_err());
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.kuku.terminal.").is_err());
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.kuku.terminal.BAD!").is_err());

        assert!(validate_storage_key("prefs.v1_main-2").is_ok());
        assert!(validate_storage_key("").is_err());
        assert!(validate_storage_key("../escape").is_err());
        assert!(validate_storage_key(&"a".repeat(65)).is_err());
    }

    #[test]
    fn capability_scope_and_domain_validation_v1_6() {
        assert!(validate_slot_plain_text("Folder Sync", 24).is_ok());
        assert!(validate_slot_plain_text("<b>Bad</b>", 24).is_err());
        assert!(validate_slot_plain_text("Line1\nLine2", 24).is_err());
        assert!(validate_slot_plain_text("12345678901", 10).is_err());

        for valid in [
            "storage.local",
            "ui.ime",
            "ui.hud.layout",
            "stage.viewport",
            "input.policy:read",
            "input.policy:write",
            "input.speech",
            "fs.scoped:readwrite",
            "ui.notifications",
            "gesture.bind",
            "stage.cursor",
            "theme.write",
            "network.policy:write",
            "media.qos:write",
            "krp.stream:binary",
            "device.list:read",
            "net.https:api.example.com",
            "net.https:*.example.com",
        ] {
            assert!(validate_capability_scope(valid).is_ok(), "expected ok for {valid}");
        }

        for invalid in [
            "account.session",
            "fs.scoped:../root",
            "net.https:localhost",
            "net.https:API.EXAMPLE.COM",
            "net.https:*.*.example.com",
        ] {
            assert!(validate_capability_scope(invalid).is_err(), "expected err for {invalid}");
        }

        assert!(validate_fs_path("/Users/demo/Documents").is_ok());
        assert!(validate_fs_path("C:\\Work\\Project").is_ok());
        assert!(validate_fs_path("").is_err());
        assert!(validate_fs_path("/Users/demo/../secret").is_err());
        assert!(validate_fs_path("bad\0path").is_err());

        assert!(validate_theme_token_name("--primary").is_ok());
        assert!(validate_theme_token_name("--background").is_ok());
        assert!(validate_theme_token_name("--evil-injection").is_err());

        assert!(validate_https_egress_url("https://api.example.com/v1", &["api.example.com"]).is_ok());
        assert!(validate_https_egress_url("https://sub.example.com/x", &["*.example.com"]).is_ok());
        assert!(validate_https_egress_url("http://api.example.com/v1", &["api.example.com"]).is_err());
        assert!(validate_https_egress_url("https://127.0.0.1/admin", &["127.0.0.1"]).is_err());
        assert!(validate_https_egress_url("https://192.168.1.1/x", &["192.168.1.1"]).is_err());
        assert!(validate_https_egress_url("https://localhost/x", &["localhost"]).is_err());
        assert!(validate_https_egress_url("https://user:pass@api.example.com/", &["api.example.com"]).is_err());
        assert!(validate_https_egress_url("https://other.example.com/", &["api.example.com"]).is_err());
    }

    #[test]
    fn wasm_helpers_roundtrip_result_buffer() {
        let ptr = wasm::wasm_alloc(8);
        assert!(!ptr.is_null());
        unsafe {
            core::ptr::copy_nonoverlapping(b"kuku-abi".as_ptr(), ptr, 8);
            assert_eq!(wasm::str_from_raw(ptr, 8).unwrap(), "kuku-abi");
            wasm::wasm_free(ptr, 8);
        }
        wasm::set_result_str("ok:1.6.0");
        assert_eq!(wasm::wasm_result_len(), 8);
        unsafe {
            assert_eq!(
                wasm::str_from_raw(wasm::wasm_result_ptr(), wasm::wasm_result_len()).unwrap(),
                "ok:1.6.0"
            );
        }
    }

    #[cfg(feature = "std")]
    #[test]
    fn sidecar_frame_watchdog_and_runner_loop() {
        use std::io::Cursor;
        use std::time::{Duration, Instant};

        let frame = SidecarFrame::new(r#"{"jsonrpc":"2.0","method":"ping"}"#).unwrap();
        let bytes = frame.encode().unwrap();
        let decoded = SidecarFrame::read_from(&mut Cursor::new(bytes)).unwrap();
        assert_eq!(decoded, frame);

        let oversized_hdr = ((MAX_SIDECAR_FRAME_BYTES as u32) + 1).to_be_bytes();
        assert!(SidecarFrame::read_from(&mut Cursor::new(oversized_hdr)).is_err());
        assert!(SidecarFrame::read_from(&mut Cursor::new(0u32.to_be_bytes())).is_err());

        let t0 = Instant::now();
        let mut wd = HeartbeatWatchdog::new(Duration::from_secs(5));
        wd.record_beat(t0);
        assert!(!wd.is_expired(t0 + Duration::from_secs(4)));
        assert!(wd.is_expired(t0 + Duration::from_secs(6)));

        // Full sidecar serve loop: ping -> custom echo -> shutdown
        let mut input = Vec::new();
        input.extend(SidecarFrame::new(sidecar::jsonrpc_request(1, "sidecar.ping", "{}")).unwrap().encode().unwrap());
        input.extend(SidecarFrame::new(sidecar::jsonrpc_request(2, "agent.echo", r#"{"msg":"hi"}"#)).unwrap().encode().unwrap());
        input.extend(SidecarFrame::new(sidecar::jsonrpc_request(3, "sidecar.shutdown", "{}")).unwrap().encode().unwrap());

        let mut output = Vec::new();
        let mut runner = sidecar::SidecarRunner::new(Duration::from_secs(10), |method, raw| {
            if method == "agent.echo" {
                let msg = sidecar::extract_json_string(raw, "msg").unwrap_or_default();
                Ok(format!(r#"{{"echo":{}}}"#, sidecar::json_quote(&msg)))
            } else {
                Err((-32601, format!("unknown method: {method}")))
            }
        });
        runner.serve(&mut Cursor::new(input), &mut output).unwrap();

        let mut out_cur = Cursor::new(output);
        let r1 = SidecarFrame::read_from(&mut out_cur).unwrap();
        assert!(r1.payload_utf8.contains(r#""abiVersion":"1.6.0""#));
        let r2 = SidecarFrame::read_from(&mut out_cur).unwrap();
        assert!(r2.payload_utf8.contains(r#""echo":"hi""#));
        let r3 = SidecarFrame::read_from(&mut out_cur).unwrap();
        assert!(r3.payload_utf8.contains(r#""stopping":true"#));
    }
}
