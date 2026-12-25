//! Standalone `Apache-2.0` Rust SDK for KuKu Remote plugins (`Tier 3` sidecar framing).
//! Zero external dependencies so third-party authors and offline CI builds stay fast and clean.

use std::io::{self, Read, Write};
use std::time::{Duration, Instant};

/// Current host-to-plugin API version.
pub const HOST_PLUGIN_API_VERSION: u32 = 1;
/// Current host-to-plugin JSON-RPC ABI semver.
pub const HOST_PLUGIN_ABI_VERSION: &str = "1.3.0";
/// Hard ceiling for a single length-prefixed sidecar JSON-RPC frame (`4 MiB`).
pub const MAX_SIDECAR_FRAME_BYTES: usize = 4 * 1024 * 1024;
/// Hard ceiling for scoped filesystem paths passed over the plugin bridge.
pub const MAX_PLUGIN_FS_PATH_BYTES: usize = 1024;

// Canonical ABI v1.2 JSON-RPC 2.0 method names shared with `@kuku-remote/plugin-sdk`.
pub const METHOD_HOST_INFO: &str = "host.info";
pub const METHOD_CONFIG_GET: &str = "config.get";
pub const METHOD_CONFIG_SET: &str = "config.set";
pub const METHOD_CONFIG_RESET: &str = "config.reset";
pub const METHOD_UI_TOAST: &str = "ui.toast";
pub const METHOD_UI_OPEN_SLOT: &str = "ui.openSlot";
pub const METHOD_UI_OPEN_FLOATING: &str = "ui.openFloating";
pub const METHOD_UI_CLOSE_FLOATING: &str = "ui.closeFloating";
pub const METHOD_UI_SET_FLOATING_BOUNDS: &str = "ui.setFloatingBounds";
pub const METHOD_UI_SET_SLOT_STATE: &str = "ui.setSlotState";
pub const METHOD_UI_GET_DESIGN_TOKENS: &str = "ui.getDesignTokens";
pub const METHOD_NOTIFICATIONS_SEND: &str = "notifications.send";
pub const METHOD_THEME_LIST: &str = "theme.list";
pub const METHOD_THEME_REGISTER: &str = "theme.register";
pub const METHOD_THEME_APPLY: &str = "theme.apply";
pub const METHOD_THEME_RESET: &str = "theme.reset";
pub const METHOD_DEVICES_LIST: &str = "devices.list";
pub const METHOD_DEVICES_GET_ACTIVE: &str = "devices.getActive";
pub const METHOD_SESSION_GET_STATE: &str = "session.getState";
pub const METHOD_SESSION_SNAPSHOT_FRAME: &str = "session.snapshotFrame";
pub const METHOD_SESSION_INJECT_INPUT: &str = "session.injectInput";
pub const METHOD_SESSION_EMERGENCY_STOP: &str = "session.emergencyStop";
pub const METHOD_STAGE_SET_CURSOR: &str = "stage.setCursor";
pub const METHOD_STAGE_RESET_CURSOR: &str = "stage.resetCursor";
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
pub const METHOD_FS_PUSH_FILE: &str = "fs.pushFile";
pub const METHOD_FS_PULL_FILE: &str = "fs.pullFile";
pub const METHOD_EXT_SEND: &str = "ext.send";
pub const METHOD_EXT_SEND_BINARY: &str = "ext.sendBinary";
pub const METHOD_STREAM_OPEN: &str = "stream.open";
pub const METHOD_STREAM_WRITE: &str = "stream.write";
pub const METHOD_STREAM_CLOSE: &str = "stream.close";
pub const METHOD_NET_FETCH: &str = "net.fetch";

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
        let payload_utf8 = String::from_utf8(buf)
            .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "non-UTF8 sidecar frame"))?;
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

/// Validates that a declared capability scope matches the public ABI v1.1 allowlist.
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
        "device.list:read",
        "session.lifecycle:read",
        "session.frame:snapshot",
        "session.input:inject",
        "gesture.bind",
        "stage.cursor",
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
        if !domain.is_empty()
            && domain
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'.' | b'-'))
        {
            return Ok(());
        }
        return Err("invalid net.https domain scope");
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

/// Validates a filesystem path passed through ABI v1.2 `fs.*` RPC methods.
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
    if let Ok(ip) = host.parse::<std::net::Ipv4Addr>() {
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn sidecar_frame_roundtrip_and_bounds() {
        let frame = SidecarFrame::new(r#"{"jsonrpc":"2.0","method":"ping"}"#).unwrap();
        let bytes = frame.encode().unwrap();
        let decoded = SidecarFrame::read_from(&mut Cursor::new(bytes)).unwrap();
        assert_eq!(decoded, frame);

        let oversized_hdr = ((MAX_SIDECAR_FRAME_BYTES as u32) + 1).to_be_bytes();
        assert!(SidecarFrame::read_from(&mut Cursor::new(oversized_hdr)).is_err());
        assert!(SidecarFrame::read_from(&mut Cursor::new(0u32.to_be_bytes())).is_err());
    }

    #[test]
    fn heartbeat_watchdog_detects_expiry() {
        let t0 = Instant::now();
        let mut wd = HeartbeatWatchdog::new(Duration::from_secs(5));
        wd.record_beat(t0);
        assert!(!wd.is_expired(t0 + Duration::from_secs(4)));
        assert!(wd.is_expired(t0 + Duration::from_secs(6)));
    }

    #[test]
    fn ext_schema_validation_enforces_namespace() {
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.kuku.terminal.resize").is_ok());
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.other.resize").is_err());
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.kuku.terminal.").is_err());
        assert!(validate_ext_schema("kuku.terminal", "ext.plugin.kuku.terminal.BAD!").is_err());
    }

    #[test]
    fn capability_scope_and_fs_path_validation() {
        assert_eq!(HOST_PLUGIN_ABI_VERSION, "1.3.0");
        assert!(validate_slot_plain_text("Folder Sync", 24).is_ok());
        assert!(validate_slot_plain_text("<b>Bad</b>", 24).is_err());
        assert!(validate_slot_plain_text("Line1\nLine2", 24).is_err());
        assert!(validate_slot_plain_text("12345678901", 10).is_err());
        assert!(validate_capability_scope("fs.scoped:readwrite").is_ok());
        assert!(validate_capability_scope("ui.notifications").is_ok());
        assert!(validate_capability_scope("gesture.bind").is_ok());
        assert!(validate_capability_scope("stage.cursor").is_ok());
        assert!(validate_capability_scope("theme.write").is_ok());
        assert!(validate_capability_scope("network.policy:write").is_ok());
        assert!(validate_capability_scope("media.qos:write").is_ok());
        assert!(validate_capability_scope("krp.stream:binary").is_ok());
        assert!(validate_capability_scope("device.list:read").is_ok());
        assert!(validate_capability_scope("net.https:api.example.com").is_ok());
        assert!(validate_capability_scope("account.session").is_err());
        assert!(validate_capability_scope("fs.scoped:../root").is_err());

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
}
