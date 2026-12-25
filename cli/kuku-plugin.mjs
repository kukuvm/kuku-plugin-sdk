#!/usr/bin/env node
/**
 * kuku-plugin CLI (Apache-2.0) — ABI v1.6.0
 * Zero-dependency Node ESM CLI for KuKu Remote plugin authors:
 *   init <declarative|ui-sandbox|wasm|sidecar> <target-dir> [--id dev.acme.sample] [--name "Sample"]
 *   keygen <out-prefix>
 *   lint <dir-or-kpk> [--json] [--strict-locales]
 *   verify <file.kpk> [--pubkey <hex-or-file>] [--json] [--strict-locales]
 *   pack <dir> [-o <out.kpk>] [--sign-key <ed25519-private.pem>]
 *   dev <dir> [--port 4173]
 *   i18n-extract <dir> [-o <dir>/locales/en.json]
 *   i18n-check <dir> [--strict-locales]
 *   publish <file.kpk> --api <https://...> --token <jwt> [--platform any]
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const CLI_DIR = path.dirname(fileURLToPath(import.meta.url));
const SDK_ROOT = path.resolve(CLI_DIR, "..");

const HOST_PLUGIN_API_VERSION = 1;
const HOST_PLUGIN_ABI_VERSION = "1.6.0";
const MAX_KPK_COMPRESSED_BYTES = 15 * 1024 * 1024;
const MAX_KPK_UNCOMPRESSED_BYTES = 40 * 1024 * 1024;
const MAX_KPK_ENTRIES = 256;
const MAX_ZIP_BOMB_RATIO = 40;
const ZIP_BOMB_MIN_UNCOMPRESSED_BYTES = 1024 * 1024;

const FORBIDDEN_PERMISSION_PREFIXES = [
  "account.",
  "e2ee.",
  "pin.",
  "totp.",
  "antifraud.",
  "ota.",
  "service.",
  "keyhook.",
];

const EXACT_CAPABILITY_SCOPES = new Set([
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
]);

const NATIVE_BINARY_EXTENSIONS = new Set([
  ".exe",
  ".dll",
  ".so",
  ".dylib",
  ".dex",
  ".sys",
  ".node",
]);

const TEXT_EXTENSIONS = new Set([
  ".json",
  ".js",
  ".mjs",
  ".css",
  ".html",
  ".htm",
  ".md",
  ".toml",
  ".txt",
  ".svg",
]);

const SCRIPT_EXTENSIONS = new Set([".js", ".mjs", ".html", ".htm"]);

/** Exact W3C XML/SVG namespace strings allowed inside script/markup files (never treated as network egress). */
const ALLOWED_XML_NAMESPACE_URLS = new Set([
  "http://www.w3.org/2000/svg",
  "http://www.w3.org/1999/xhtml",
  "http://www.w3.org/1999/xlink",
]);

const CANONICAL_LOCALES = [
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
];

const PLUGIN_ICON_WHITELIST = new Set([
  "puzzle", "sparkles", "bot", "folder-sync", "folder", "terminal",
  "network", "globe", "palette", "keyboard", "gamepad", "monitor",
  "mic", "power", "shield", "bell", "activity", "sliders",
  "wrench", "eye", "camera", "scissors", "clipboard", "clock",
  "compass", "cpu", "database", "download", "upload", "file-text",
  "flame", "heart", "layers", "lock", "search", "star", "zap",
]);

const PLUGIN_SLOT_ACTIONS = new Set([
  "open_floating",
  "open_drawer",
  "open_modal",
  "open_workspace",
  "toggle",
  "command",
]);

const CHANGELOG_ITEM_TYPES = new Set([
  "feat",
  "fix",
  "perf",
  "security",
  "docs",
  "breaking",
  "chore",
]);

const ABI_V1_6_CAPABILITIES = [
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

const SEMVER3_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SECTION_ID_RE = /^[a-z][a-z0-9_-]{0,47}$/;
const LOCALES_DIR_RE = /^[a-zA-Z0-9._-]+(\/[a-zA-Z0-9._-]+)*$/;
const DOMAIN_PATTERN_RE = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const OFFICIAL_ID_RE = /^kuku\.[a-z0-9-]+$/;
const COMMUNITY_ID_RE = /^dev\.[a-z0-9-]+\.[a-z0-9-]+$/;
const FS_SCOPE_RE = /^fs\.scoped:[a-zA-Z0-9._/-]+$/;

function isBlockedSsrfHost(host) {
  const h = String(host || "").trim().toLowerCase().replace(/^\*\./, "");
  if (!h || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const parts = h.split(".").map(Number);
    if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function hostMatchesDomainPattern(host, pattern) {
  const h = String(host || "").toLowerCase();
  const p = String(pattern || "").toLowerCase();
  if (!h || !p) return false;
  if (p.startsWith("*.")) {
    const suffix = p.slice(2);
    return h === suffix || h.endsWith(`.${suffix}`);
  }
  return h === p;
}

function isValidCapabilityScope(perm) {
  if (EXACT_CAPABILITY_SCOPES.has(perm)) return true;
  if (perm.startsWith("net.https:")) {
    const d = perm.slice("net.https:".length);
    return DOMAIN_PATTERN_RE.test(d) && !isBlockedSsrfHost(d);
  }
  if (FS_SCOPE_RE.test(perm) && !perm.includes("..")) {
    return true;
  }
  return false;
}

function validateLocalizedPlainText(val, fieldPath, maxChars, requireEn, strictLocales, allowNewline, add) {
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    add("gate4_manifest_and_scopes", "manifest.json", `${fieldPath} must be an object mapping locale -> string`);
    return;
  }
  if (requireEn && (typeof val.en !== "string" || !val.en.trim())) {
    add("gate4_manifest_and_scopes", "manifest.json", `${fieldPath} must include non-empty 'en'`);
  }
  if (strictLocales) {
    for (const loc of CANONICAL_LOCALES) {
      if (typeof val[loc] !== "string" || !val[loc].trim()) {
        add("gate4_manifest_and_scopes", "manifest.json", `${fieldPath} missing canonical locale '${loc}' (--strict-locales)`);
      }
    }
  }
  for (const [loc, raw] of Object.entries(val)) {
    if (typeof raw !== "string") {
      add("gate4_manifest_and_scopes", "manifest.json", `${fieldPath}.${loc} must be a string`);
      continue;
    }
    const len = Array.from(raw).length;
    if (len === 0 || len > maxChars) {
      add("gate4_manifest_and_scopes", "manifest.json", `${fieldPath}.${loc} length ${len} exceeds 1..=${maxChars}`);
    }
    const hasBadCtrl = allowNewline
      ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw)
      : /[\u0000-\u001f\u007f]/.test(raw);
    if (raw.includes("<") || raw.includes(">") || hasBadCtrl) {
      add("gate4_manifest_and_scopes", "manifest.json", `${fieldPath}.${loc} must be plain text without HTML or control chars`);
    }
  }
}

function validateGuideAndChangelog(manifest, strictLocales, add) {
  validateLocalizedPlainText(manifest.display_name, "display_name", 120, true, strictLocales, false, add);
  validateLocalizedPlainText(manifest.description, "description", 400, true, strictLocales, false, add);

  const guide = manifest.guide;
  if (!guide || typeof guide !== "object" || Array.isArray(guide)) {
    add("gate4_manifest_and_scopes", "manifest.json", "guide object is required");
  } else {
    validateLocalizedPlainText(guide.summary, "guide.summary", 400, true, strictLocales, false, add);
    if (!Array.isArray(guide.sections) || guide.sections.length < 1 || guide.sections.length > 12) {
      add("gate4_manifest_and_scopes", "manifest.json", "guide.sections must be an array of 1..=12 sections");
    } else {
      const seenIds = new Set();
      guide.sections.forEach((sec, idx) => {
        if (!sec || typeof sec !== "object" || Array.isArray(sec)) {
          add("gate4_manifest_and_scopes", "manifest.json", `guide.sections[${idx}] must be an object`);
          return;
        }
        const sid = typeof sec.id === "string" ? sec.id : "";
        if (!SECTION_ID_RE.test(sid)) {
          add("gate4_manifest_and_scopes", "manifest.json", `guide.sections[${idx}].id '${sid}' is invalid`);
        } else if (seenIds.has(sid)) {
          add("gate4_manifest_and_scopes", "manifest.json", `guide.sections[${idx}].id '${sid}' is duplicated`);
        } else {
          seenIds.add(sid);
        }
        validateLocalizedPlainText(sec.title, `guide.sections[${idx}].title`, 80, true, strictLocales, false, add);
        validateLocalizedPlainText(sec.body, `guide.sections[${idx}].body`, 2000, true, strictLocales, true, add);
      });
    }
  }

  const changelog = manifest.changelog;
  if (!Array.isArray(changelog) || changelog.length < 1 || changelog.length > 50) {
    add("gate4_manifest_and_scopes", "manifest.json", "changelog must be an array of 1..=50 entries");
  } else {
    let matchesCurrent = false;
    changelog.forEach((entry, idx) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        add("gate4_manifest_and_scopes", "manifest.json", `changelog[${idx}] must be an object`);
        return;
      }
      const ver = typeof entry.version === "string" ? entry.version : "";
      if (!SEMVER3_RE.test(ver)) {
        add("gate4_manifest_and_scopes", "manifest.json", `changelog[${idx}].version '${ver}' must be SemVer X.Y.Z`);
      } else if (ver === manifest.version) {
        matchesCurrent = true;
      }
      const date = typeof entry.date === "string" ? entry.date : "";
      if (!DATE_RE.test(date)) {
        add("gate4_manifest_and_scopes", "manifest.json", `changelog[${idx}].date '${date}' must be YYYY-MM-DD`);
      }
      if (!Array.isArray(entry.changes) || entry.changes.length < 1 || entry.changes.length > 20) {
        add("gate4_manifest_and_scopes", "manifest.json", `changelog[${idx}].changes must be an array of 1..=20 items`);
      } else {
        entry.changes.forEach((item, jdx) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) {
            add("gate4_manifest_and_scopes", "manifest.json", `changelog[${idx}].changes[${jdx}] must be an object`);
            return;
          }
          if (!CHANGELOG_ITEM_TYPES.has(String(item.type || ""))) {
            add("gate4_manifest_and_scopes", "manifest.json", `changelog[${idx}].changes[${jdx}].type '${item.type}' is invalid`);
          }
          validateLocalizedPlainText(item.text, `changelog[${idx}].changes[${jdx}].text`, 300, true, strictLocales, false, add);
        });
      }
    });
    if (SEMVER3_RE.test(String(manifest.version || "")) && !matchesCurrent) {
      add("gate4_manifest_and_scopes", "manifest.json", `changelog must include an entry matching manifest version '${manifest.version}'`);
    }
  }
}

function checkNoHtmlInValue(val, entryName, pathLabel, add) {
  if (typeof val === "string") {
    if (val.includes("<") || val.includes(">") || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(val)) {
      add("gate4_manifest_and_scopes", entryName, `${pathLabel} must be plain text without HTML or control chars`);
    }
    return;
  }
  if (Array.isArray(val)) {
    val.forEach((item, i) => checkNoHtmlInValue(item, entryName, `${pathLabel}[${i}]`, add));
    return;
  }
  if (val && typeof val === "object") {
    for (const [k, v] of Object.entries(val)) {
      checkNoHtmlInValue(v, entryName, `${pathLabel}.${k}`, add);
    }
  }
}

function validateLocaleBundles(manifest, map, strictLocales, add) {
  const i18nCfg = manifest.i18n;
  if (i18nCfg === undefined || i18nCfg === null) return;
  if (typeof i18nCfg !== "object" || Array.isArray(i18nCfg)) {
    add("gate4_manifest_and_scopes", "manifest.json", "i18n must be an object");
    return;
  }
  const localesDir = i18nCfg.locales_dir;
  if (!localesDir) return;
  if (typeof localesDir !== "string" || !LOCALES_DIR_RE.test(localesDir) || localesDir.includes("..")) {
    add("gate4_manifest_and_scopes", "manifest.json", `i18n.locales_dir '${localesDir}' is invalid`);
    return;
  }
  const prefix = `${localesDir.replace(/\/+$/, "")}/`;
  const enEntry = `${prefix}en.json`;
  if (!map.has(enEntry)) {
    add("gate4_manifest_and_scopes", enEntry, `missing required default locale bundle '${enEntry}'`);
    return;
  }
  const bundles = new Map();
  for (const [name, buf] of map.entries()) {
    if (!name.startsWith(prefix) || !name.endsWith(".json")) continue;
    const stem = name.slice(prefix.length, -".json".length);
    if (stem.includes("/")) continue;
    try {
      const parsed = JSON.parse(buf.toString("utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        add("gate4_manifest_and_scopes", name, "locale bundle must be a JSON object");
        continue;
      }
      if (parsed.schema_version !== 1) {
        add("gate4_manifest_and_scopes", name, `locale bundle schema_version must be 1`);
      }
      if (parsed.locale !== stem) {
        add("gate4_manifest_and_scopes", name, `locale bundle 'locale' (${parsed.locale}) must match filename '${stem}'`);
      }
      checkNoHtmlInValue(parsed, name, stem, add);
      bundles.set(stem, parsed);
    } catch (err) {
      add("gate4_manifest_and_scopes", name, `invalid locale bundle JSON: ${err.message}`);
    }
  }
  if (strictLocales) {
    const enDoc = bundles.get("en");
    const enMsgKeys = Object.keys(enDoc?.messages || {}).sort();
    for (const loc of CANONICAL_LOCALES) {
      const doc = bundles.get(loc);
      if (!doc) {
        add("gate4_manifest_and_scopes", `${prefix}${loc}.json`, `missing canonical locale bundle '${loc}' (--strict-locales)`);
        continue;
      }
      for (const mk of enMsgKeys) {
        if (typeof doc.messages?.[mk] !== "string" || !doc.messages[mk].trim()) {
          add("gate4_manifest_and_scopes", `${prefix}${loc}.json`, `missing messages.${mk} (--strict-locales)`);
        }
      }
    }
  }
}

function validateSlotLocalizedText(val, fieldName, maxChars, requireBase, strictLocales, add) {
  if (!val || typeof val !== "object" || Array.isArray(val)) {
    add("gate4_manifest_and_scopes", "manifest.json", `slots[].ui.${fieldName} must be an object`);
    return;
  }
  if (requireBase) {
    if (typeof val.en !== "string" || !val.en.trim()) {
      add("gate4_manifest_and_scopes", "manifest.json", `slots[].ui.${fieldName} must include non-empty 'en'`);
    }
  }
  if (strictLocales) {
    for (const loc of CANONICAL_LOCALES) {
      if (typeof val[loc] !== "string" || !val[loc].trim()) {
        add("gate4_manifest_and_scopes", "manifest.json", `slots[].ui.${fieldName} missing canonical locale '${loc}' (--strict-locales)`);
      }
    }
  }
  for (const [loc, raw] of Object.entries(val)) {
    if (typeof raw !== "string") {
      add("gate4_manifest_and_scopes", "manifest.json", `slots[].ui.${fieldName}.${loc} must be a string`);
      continue;
    }
    const len = Array.from(raw).length;
    if (len === 0 || len > maxChars) {
      add("gate4_manifest_and_scopes", "manifest.json", `slots[].ui.${fieldName}.${loc} length ${len} exceeds 1..=${maxChars}`);
    }
    if (raw.includes("<") || raw.includes(">") || /[\u0000-\u001f\u007f]/.test(raw)) {
      add("gate4_manifest_and_scopes", "manifest.json", `slots[].ui.${fieldName}.${loc} must be plain text without HTML or control chars`);
    }
  }
}

function validateSlotUiEntry(slot, idx, strictLocales, add) {
  if (!slot || typeof slot !== "object" || slot.ui === undefined) return;
  const ui = slot.ui;
  if (!ui || typeof ui !== "object" || Array.isArray(ui)) {
    add("gate4_manifest_and_scopes", "manifest.json", `slots[${idx}].ui must be an object`);
    return;
  }
  if (ui.label === undefined) {
    add("gate4_manifest_and_scopes", "manifest.json", `slots[${idx}].ui.label is required`);
  } else {
    validateSlotLocalizedText(ui.label, "label", 24, true, strictLocales, add);
  }
  if (ui.short_label !== undefined) {
    validateSlotLocalizedText(ui.short_label, "short_label", 10, false, strictLocales, add);
  }
  if (ui.tooltip !== undefined) {
    validateSlotLocalizedText(ui.tooltip, "tooltip", 80, false, strictLocales, add);
  }
  if (ui.icon !== undefined && (typeof ui.icon !== "string" || !PLUGIN_ICON_WHITELIST.has(ui.icon))) {
    add("gate4_manifest_and_scopes", "manifest.json", `slots[${idx}].ui.icon is not in the approved Lucide whitelist`);
  }
  if (ui.action !== undefined && (typeof ui.action !== "string" || !PLUGIN_SLOT_ACTIONS.has(ui.action))) {
    add("gate4_manifest_and_scopes", "manifest.json", `slots[${idx}].ui.action must be a valid slot action kind`);
  }
}

const ALLOWED_LICENSES = new Set([
  "Apache-2.0",
  "MIT",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "MPL-2.0",
  ["A", "GPL-3.0-only"].join(""),
  "GPL-3.0-only",
  "LGPL-3.0-only",
  "Unlicense",
  "CC0-1.0",
]);

// ---------- CRC32 & Deterministic Pure-Node ZIP Codec ----------

const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[i] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildDeterministicZip(entries) {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of sorted) {
    const nameBuf = Buffer.from(name, "utf8");
    const rawBuf = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const compressed = zlib.deflateRawSync(rawBuf, { level: 9 });
    const method = compressed.length < rawBuf.length ? 8 : 0;
    const payload = method === 8 ? compressed : rawBuf;
    const sum = crc32(rawBuf);

    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0, 6);
    lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(0, 10);
    lh.writeUInt16LE(0x5c21, 12);
    lh.writeUInt32LE(sum, 14);
    lh.writeUInt32LE(payload.length, 18);
    lh.writeUInt32LE(rawBuf.length, 22);
    lh.writeUInt16LE(nameBuf.length, 26);
    lh.writeUInt16LE(0, 28);
    localParts.push(lh, nameBuf, payload);

    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(0x0314, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0, 8);
    ch.writeUInt16LE(method, 10);
    ch.writeUInt16LE(0, 12);
    ch.writeUInt16LE(0x5c21, 14);
    ch.writeUInt32LE(sum, 16);
    ch.writeUInt32LE(payload.length, 20);
    ch.writeUInt32LE(rawBuf.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28);
    ch.writeUInt16LE(0, 30);
    ch.writeUInt16LE(0, 32);
    ch.writeUInt16LE(0, 34);
    ch.writeUInt16LE(0, 36);
    ch.writeUInt32LE((0o644 << 16) >>> 0, 38);
    ch.writeUInt32LE(offset, 42);
    centralParts.push(ch, nameBuf);

    offset += lh.length + nameBuf.length + payload.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

function parseZipEntries(zipBuf) {
  let eocdPos = -1;
  const minPos = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minPos; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) {
    throw new Error("missing ZIP end-of-central-directory record");
  }
  const totalEntries = zipBuf.readUInt16LE(eocdPos + 10);
  const cdOffset = zipBuf.readUInt32LE(eocdPos + 16);
  const entries = [];
  let pos = cdOffset;
  let totalUncompressed = 0;
  for (let idx = 0; idx < totalEntries; idx++) {
    if (pos + 46 > zipBuf.length || zipBuf.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error("corrupted ZIP central directory");
    }
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const uncompSize = zipBuf.readUInt32LE(pos + 24);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const lhOffset = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;

    if (lhOffset + 30 > zipBuf.length || zipBuf.readUInt32LE(lhOffset) !== 0x04034b50) {
      throw new Error(`corrupted local header for '${name}'`);
    }
    const lhNameLen = zipBuf.readUInt16LE(lhOffset + 26);
    const lhExtraLen = zipBuf.readUInt16LE(lhOffset + 28);
    const dataStart = lhOffset + 30 + lhNameLen + lhExtraLen;
    const compData = zipBuf.subarray(dataStart, dataStart + compSize);
    if (name.endsWith("/")) continue;
    let data;
    if (method === 0) {
      data = Buffer.from(compData);
    } else if (method === 8) {
      data = zlib.inflateRawSync(compData, { maxOutputLength: MAX_KPK_UNCOMPRESSED_BYTES });
    } else {
      throw new Error(`unsupported compression method ${method} for '${name}'`);
    }
    totalUncompressed += data.length;
    entries.push({ name, data, uncompressedSize: uncompSize, compressedSize: compSize });
  }
  return { entries, compressedArchiveBytes: zipBuf.length, totalUncompressedBytes: totalUncompressed };
}

// ---------- 6-Gate Static Security Scanner ----------

function isSafeEntryPath(raw) {
  if (!raw || raw.startsWith("/") || raw.startsWith("\\") || raw.includes("\0")) return false;
  if (/^[a-zA-Z]:/.test(raw)) return false;
  const parts = raw.replace(/\\/g, "/").split("/");
  return parts.every((seg) => seg !== ".." && seg !== "");
}

function hasTrojanBidiOrZeroWidth(text) {
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (
      (cp >= 0x202a && cp <= 0x202e) ||
      (cp >= 0x2066 && cp <= 0x2069) ||
      (cp >= 0x200b && cp <= 0x200f) ||
      cp === 0xfeff
    ) {
      return true;
    }
  }
  return false;
}

function detectNativeBinaryMagic(buf) {
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return "PE/MZ";
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return "ELF";
  }
  if (buf.length >= 4) {
    const u32 = buf.readUInt32BE(0);
    if (
      u32 === 0xfeedface ||
      u32 === 0xfeedfacf ||
      u32 === 0xcefaedfe ||
      u32 === 0xcffaedfe ||
      u32 === 0xcafebabe
    ) {
      return "Mach-O";
    }
    if (buf[0] === 0x64 && buf[1] === 0x65 && buf[2] === 0x78 && buf[3] === 0x0a) {
      return "DEX";
    }
  }
  return null;
}

function extractUrls(text) {
  const out = [];
  const re = /\b(https?|wss?):\/\/([a-zA-Z0-9.-]+)(\/[a-zA-Z0-9._~:/?#[\]@!$&'()*+,;=-]*)?/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const scheme = `${m[1]}://`;
    const host = m[2].toLowerCase();
    const rest = m[3] || "";
    const full = `${scheme}${host}${rest}`.replace(/['"`)\s,;]+$/, "");
    out.push({ scheme, host, full });
  }
  return out;
}

function sha256Hex(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function parseChecksums(text) {
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(trimmed);
    if (!m) throw new Error(`malformed CHECKSUMS.sha256 line: ${trimmed}`);
    map.set(m[2].trim(), m[1].toLowerCase());
  }
  return map;
}

function collectDirectoryEntries(dirPath) {
  const out = [];
  const walk = (cur) => {
    for (const ent of fs.readdirSync(cur, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.name === ".git" || ent.name === "node_modules" || ent.name === ".DS_Store" || ent.name === "target") continue;
      const full = path.join(cur, ent.name);
      const st = fs.lstatSync(full);
      if (st.isSymbolicLink()) {
        throw new Error(`symlink forbidden inside plugin package: ${path.relative(dirPath, full)}`);
      }
      if (st.isDirectory()) {
        walk(full);
      } else if (st.isFile()) {
        out.push({
          name: path.relative(dirPath, full).split(path.sep).join("/"),
          data: fs.readFileSync(full),
        });
      }
    }
  };
  walk(dirPath);
  return out;
}

function parseEd25519PublicKeyHex(input) {
  let raw = String(input || "").trim();
  if (!raw) throw new Error("empty Ed25519 public key");
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
    if (fs.existsSync(raw)) {
      const fileContent = fs.readFileSync(raw, "utf8").trim();
      if (fileContent.includes("BEGIN PUBLIC KEY")) {
        const keyObj = crypto.createPublicKey(fileContent);
        const spki = keyObj.export({ type: "spki", format: "der" });
        raw = spki.subarray(spki.length - 32).toString("hex");
      } else {
        raw = fileContent;
      }
    }
  }
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error("Ed25519 public key must be 64 hex chars or a valid PEM/hex file");
  }
  return raw.toLowerCase();
}

export function scanEntries(entries, options = {}) {
  const requireChecksums = Boolean(options.requireChecksums);
  const strictLocales = Boolean(options.strictLocales);
  const compressedArchiveBytes = Number(options.compressedArchiveBytes || 0);
  const pubkeyHex = options.pubkeyHex ? parseEd25519PublicKeyHex(options.pubkeyHex) : null;
  const findings = [];
  const add = (gate, entry, message) => {
    findings.push({ gate, severity: "error", entry: entry || null, message });
  };

  if (entries.length > MAX_KPK_ENTRIES) {
    add("gate1_archive_bounds", null, `entry count ${entries.length} exceeds ${MAX_KPK_ENTRIES}`);
  }

  let totalBytes = 0;
  const map = new Map();
  for (const e of entries) {
    if (!isSafeEntryPath(e.name)) {
      add("gate1_archive_bounds", e.name, "unsafe archive entry path (traversal or absolute)");
      continue;
    }
    totalBytes += e.data.length;
    map.set(e.name, e.data);
  }
  if (totalBytes > MAX_KPK_UNCOMPRESSED_BYTES) {
    add("gate1_archive_bounds", null, `total uncompressed bytes ${totalBytes} exceeds limit`);
  }
  if (
    compressedArchiveBytes > 0 &&
    totalBytes > ZIP_BOMB_MIN_UNCOMPRESSED_BYTES &&
    totalBytes / compressedArchiveBytes > MAX_ZIP_BOMB_RATIO
  ) {
    add(
      "gate1_archive_bounds",
      null,
      `suspicious compression ratio ${(totalBytes / compressedArchiveBytes).toFixed(1)}x exceeds ${MAX_ZIP_BOMB_RATIO}x zip-bomb limit`
    );
  }

  // Gate 4: manifest, id/trust_tier, ABI v1.6.0 scopes, declared_domains <-> net.https:*
  let manifest = null;
  if (!map.has("manifest.json")) {
    add("gate4_manifest_and_scopes", null, "missing required manifest.json");
  } else {
    try {
      manifest = JSON.parse(map.get("manifest.json").toString("utf8"));
      if (manifest.schema_version !== 1) {
        add("gate4_manifest_and_scopes", "manifest.json", `unsupported schema_version ${manifest.schema_version}`);
      }
      if (manifest.host_plugin_api !== HOST_PLUGIN_API_VERSION) {
        add("gate4_manifest_and_scopes", "manifest.json", `incompatible host_plugin_api ${manifest.host_plugin_api}`);
      }
      if (!SEMVER3_RE.test(String(manifest.version || ""))) {
        add("gate4_manifest_and_scopes", "manifest.json", "version must be strict 3-segment SemVer X.Y.Z");
      }
      const trustTierVal = manifest.trust_tier;
      if (!["official", "verified", "local_dev"].includes(trustTierVal)) {
        add("gate4_manifest_and_scopes", "manifest.json", `invalid trust_tier '${trustTierVal}'`);
      }
      const idStr = String(manifest.id || "");
      if (trustTierVal === "official") {
        if (!OFFICIAL_ID_RE.test(idStr)) {
          add("gate4_manifest_and_scopes", "manifest.json", `official plugins must use 'kuku.<slug>' id (got '${idStr}')`);
        }
      } else if (trustTierVal === "verified" || trustTierVal === "local_dev") {
        if (!COMMUNITY_ID_RE.test(idStr)) {
          add("gate4_manifest_and_scopes", "manifest.json", `third-party plugins must use 'dev.<handle>.<slug>' id (got '${idStr}')`);
        }
      }

      if (Array.isArray(manifest.slots)) {
        manifest.slots.forEach((slot, idx) => validateSlotUiEntry(slot, idx, strictLocales, add));
      }
      validateGuideAndChangelog(manifest, strictLocales, add);
      validateLocaleBundles(manifest, map, strictLocales, add);
      for (const field of ["repository_url", "support_url"]) {
        if (manifest[field] !== undefined && manifest[field] !== null && manifest[field] !== "") {
          const val = String(manifest[field]);
          if (val.length > 256 || !val.startsWith("https://") || /[\s\u0000-\u001f\u007f]/.test(val)) {
            add("gate4_manifest_and_scopes", "manifest.json", `${field} must be a valid https:// URL (<= 256 chars)`);
          }
        }
      }

      const netPermDomains = new Set();
      for (const perm of manifest.permissions || []) {
        const permStr = String(perm).trim();
        const lower = permStr.toLowerCase();
        if (FORBIDDEN_PERMISSION_PREFIXES.some((p) => lower.startsWith(p))) {
          add("gate4_manifest_and_scopes", "manifest.json", `forbidden core permission '${permStr}'`);
          continue;
        }
        if (!isValidCapabilityScope(permStr)) {
          add("gate4_manifest_and_scopes", "manifest.json", `unsupported or invalid ABI v1.6.0 capability scope '${permStr}'`);
          continue;
        }
        if (permStr.startsWith("net.https:")) {
          netPermDomains.add(permStr.slice("net.https:".length).toLowerCase());
        }
      }

      const declaredArr = Array.isArray(manifest.declared_domains) ? manifest.declared_domains : [];
      const declaredSet = new Set();
      for (const d of declaredArr) {
        const ds = String(d || "").trim().toLowerCase();
        if (!DOMAIN_PATTERN_RE.test(ds) || isBlockedSsrfHost(ds)) {
          add("gate4_manifest_and_scopes", "manifest.json", `invalid or SSRF-blocked declared_domain '${ds}'`);
          continue;
        }
        declaredSet.add(ds);
        const coveredByPerm = [...netPermDomains].some((p) => hostMatchesDomainPattern(ds.replace(/^\*\./, ""), p) || p === ds);
        if (!coveredByPerm) {
          add("gate4_manifest_and_scopes", "manifest.json", `declared_domain '${ds}' is missing matching 'net.https:${ds}' permission`);
        }
      }
      for (const np of netPermDomains) {
        if (declaredArr.length > 0 && !declaredSet.has(np)) {
          const coveredByDecl = [...declaredSet].some((d) => hostMatchesDomainPattern(np.replace(/^\*\./, ""), d));
          if (!coveredByDecl) {
            add("gate4_manifest_and_scopes", "manifest.json", `permission 'net.https:${np}' must also be listed in declared_domains`);
          }
        }
      }

      if (manifest.license && !ALLOWED_LICENSES.has(String(manifest.license))) {
        add("gate6_checksums_and_signature", "manifest.json", `unrecognized SPDX license '${manifest.license}'`);
      }
    } catch (err) {
      add("gate4_manifest_and_scopes", "manifest.json", `invalid JSON: ${err.message}`);
    }
  }

  const trustTier = manifest?.trust_tier || "verified";
  const allowedDomainsList = [
    ...(manifest?.declared_domains || []).map((d) => String(d).trim().toLowerCase()),
    ...(manifest?.permissions || [])
      .filter((p) => String(p).startsWith("net.https:"))
      .map((p) => String(p).slice("net.https:".length).trim().toLowerCase()),
  ].filter(Boolean);

  if (trustTier !== "official" && manifest?.runtime_tier === 3) {
    add("gate5_native_binary_block", "manifest.json", "third-party plugins cannot declare runtime_tier 3");
  }

  for (const [name, buf] of map.entries()) {
    const ext = path.extname(name).toLowerCase();
    if (TEXT_EXTENSIONS.has(ext)) {
      const text = buf.toString("utf8");
      if (hasTrojanBidiOrZeroWidth(text)) {
        add("gate2_trojan_bidi", name, "forbidden Unicode Bidi control or zero-width character detected");
      }
      if (SCRIPT_EXTENSIONS.has(ext)) {
        if (/\beval\s*\(/.test(text) || text.includes("new Function(")) {
          add("gate3_dynamic_eval_and_egress", name, "forbidden dynamic execution (eval / new Function)");
        }
        if (/\.\s*(innerHTML|outerHTML)\b/.test(text) || /\bdocument\.write\s*\(/.test(text)) {
          add("gate3_dynamic_eval_and_egress", name, "forbidden unsafe DOM sink (innerHTML / outerHTML / document.write)");
        }
        for (const { scheme, host, full } of extractUrls(text)) {
          if (ALLOWED_XML_NAMESPACE_URLS.has(full)) {
            continue;
          }
          if (scheme === "http://" || scheme === "ws://") {
            if (host !== "localhost" && host !== "127.0.0.1") {
              add("gate3_dynamic_eval_and_egress", name, `insecure cleartext URL '${scheme}${host}'`);
            }
          } else {
            const ok = allowedDomainsList.some((pat) => hostMatchesDomainPattern(host, pat));
            if (!ok) {
              add("gate3_dynamic_eval_and_egress", name, `undeclared egress domain '${host}'`);
            }
          }
        }
      }
    }

    if (trustTier !== "official") {
      if (NATIVE_BINARY_EXTENSIONS.has(ext)) {
        add("gate5_native_binary_block", name, "native executable/library extension forbidden");
      } else {
        const magic = detectNativeBinaryMagic(buf);
        if (magic) {
          add("gate5_native_binary_block", name, `disguised native binary header (${magic}) forbidden`);
        }
      }
    }
  }

  let signatureVerified = false;
  if (requireChecksums) {
    if (!map.has("CHECKSUMS.sha256")) {
      add("gate6_checksums_and_signature", null, "missing required CHECKSUMS.sha256");
    } else {
      const checksumBuf = map.get("CHECKSUMS.sha256");
      try {
        const expected = parseChecksums(checksumBuf.toString("utf8"));
        for (const [name, buf] of map.entries()) {
          if (name === "CHECKSUMS.sha256" || name === "SIGNATURE.ed25519") continue;
          const expHash = expected.get(name);
          if (!expHash) {
            add("gate6_checksums_and_signature", name, "entry missing from CHECKSUMS.sha256");
          } else if (sha256Hex(buf) !== expHash) {
            add("gate6_checksums_and_signature", name, "SHA-256 mismatch against CHECKSUMS.sha256");
          }
        }
        for (const listed of expected.keys()) {
          if (!map.has(listed)) {
            add("gate6_checksums_and_signature", listed, "CHECKSUMS.sha256 references missing entry");
          }
        }

        if (pubkeyHex) {
          if (!map.has("SIGNATURE.ed25519")) {
            add("gate6_checksums_and_signature", "SIGNATURE.ed25519", "missing required SIGNATURE.ed25519 for signature verification");
          } else {
            const sigHex = map.get("SIGNATURE.ed25519").toString("utf8").trim();
            if (!/^[0-9a-fA-F]{128}$/.test(sigHex)) {
              add("gate6_checksums_and_signature", "SIGNATURE.ed25519", "SIGNATURE.ed25519 must be 128 hex characters (64-byte Ed25519 signature)");
            } else {
              const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
              const pubKey = crypto.createPublicKey({
                key: Buffer.concat([spkiPrefix, Buffer.from(pubkeyHex, "hex")]),
                format: "der",
                type: "spki",
              });
              const ok = crypto.verify(null, checksumBuf, pubKey, Buffer.from(sigHex, "hex"));
              if (!ok) {
                add("gate6_checksums_and_signature", "SIGNATURE.ed25519", "Ed25519 signature verification failed");
              } else {
                signatureVerified = true;
              }
            }
          }
        }
      } catch (err) {
        add("gate6_checksums_and_signature", "CHECKSUMS.sha256", err.message);
      }
    }
  }

  return {
    passed: findings.length === 0,
    manifest,
    entryCount: entries.length,
    totalBytes,
    signatureVerified,
    findings,
  };
}

// ---------- Commands ----------

function cmdInit(args) {
  const template = args[0];
  const targetDir = args[1];
  if (!["declarative", "ui-sandbox", "wasm", "sidecar"].includes(template) || !targetDir) {
    console.error("Usage: kuku-plugin init <declarative|ui-sandbox|wasm|sidecar> <dir> [--id dev.acme.sample] [--name Sample]");
    return 1;
  }
  const idIdx = args.indexOf("--id");
  const nameIdx = args.indexOf("--name");
  const defaultId = template === "sidecar" ? "kuku.sample-sidecar" : "dev.acme.sample";
  const pluginId = idIdx >= 0 && args[idIdx + 1] ? args[idIdx + 1] : defaultId;
  const pluginName = nameIdx >= 0 && args[nameIdx + 1] ? args[nameIdx + 1] : "Sample Plugin";

  const runtimeTier = template === "declarative" ? 1 : template === "sidecar" ? 3 : 2;
  const trustTier = runtimeTier === 3 ? "official" : "verified";
  const publisher = runtimeTier === 3 ? "kuku-official" : (pluginId.split(".")[1] || "developer");

  const manifest = {
    schema_version: 1,
    id: pluginId,
    version: "1.0.0",
    publisher,
    trust_tier: trustTier,
    runtime_tier: runtimeTier,
    topology: template === "sidecar" ? "dual_peer" : "controller_only",
    min_app_semver: "0.1.9",
    host_plugin_api: 1,
    supported_platforms:
      template === "sidecar"
        ? ["windows", "macos", "linux"]
        : ["windows", "macos", "linux", "web"],
    display_name: { "zh-CN": pluginName, en: pluginName },
    description: {
      "zh-CN": `${pluginName} 插件（ABI v${HOST_PLUGIN_ABI_VERSION}）`,
      en: `${pluginName} plugin (ABI v${HOST_PLUGIN_ABI_VERSION})`,
    },
    i18n: {
      default_locale: "en",
      locales_dir: "locales",
      supported_locales: ["en", "zh-CN"],
    },
    guide: {
      summary: {
        en: `Overview and usage guide for ${pluginName}.`,
        "zh-CN": `${pluginName} 的概览与使用说明。`,
      },
      sections: [
        {
          id: "quick-start",
          title: { en: "Quick Start", "zh-CN": "快速开始" },
          body: {
            en: `1. Enable ${pluginName} in Plugin Center.\n2. Open its slot button or settings panel to configure options.`,
            "zh-CN": `1. 在插件中心启用 ${pluginName}。\n2. 点击槽位入口或设置面板完成配置。`,
          },
        },
        {
          id: "permissions",
          title: { en: "Permissions & Safety", "zh-CN": "权限与安全" },
          body: {
            en: "This plugin runs inside the KuKu least-privilege sandbox and only uses declared permissions.",
            "zh-CN": "本插件运行在 KuKu 最小权限沙箱内，仅使用声明的权限范围。",
          },
        },
      ],
    },
    changelog: [
      {
        version: "1.0.0",
        date: "2026-12-25",
        changes: [
          {
            type: "feat",
            text: {
              en: `Initial ABI v${HOST_PLUGIN_ABI_VERSION} release of ${pluginName}.`,
              "zh-CN": `${pluginName} 首个 ABI v${HOST_PLUGIN_ABI_VERSION} 版本。`,
            },
          },
        ],
      },
    ],
    category: "ops",
    license: "Apache-2.0",
    activation_events: ["onSlot:settings.section"],
    permissions:
      template === "sidecar"
        ? ["storage.local", "ui.settings", "krp.ext:send"]
        : ["storage.local", "ui.settings", "ui.toolbar", "ui.workspace"],
    declared_domains: [],
    slots: [
      {
        id: "settings.section",
        mode: template === "declarative" ? "schema_auto" : "entry",
        ...(template === "declarative" ? {} : { entry: "ui/index.html" }),
        ui: {
          label: { "zh-CN": pluginName.slice(0, 24), en: pluginName.slice(0, 24) },
          icon: "puzzle",
          action: "open_modal",
        },
      },
      ...(template === "ui-sandbox" || template === "wasm"
        ? [
            {
              id: "device.action",
              mode: "entry",
              entry: "ui/index.html",
              ui: {
                label: { "zh-CN": pluginName.slice(0, 24), en: pluginName.slice(0, 24) },
                short_label: { "zh-CN": pluginName.slice(0, 10), en: pluginName.slice(0, 10) },
                tooltip: {
                  "zh-CN": `打开 ${pluginName}`.slice(0, 80),
                  en: `Open ${pluginName}`.slice(0, 80),
                },
                icon: template === "wasm" ? "cpu" : "sparkles",
                action: "open_modal",
                order: 100,
                when: { session: "any", platforms: ["desktop", "mobile", "web"] },
              },
            },
          ]
        : []),
      ...(template === "declarative"
        ? [{ id: "theme.pack", mode: "schema_auto" }]
        : []),
    ],
    search_keywords: [pluginId, pluginName.toLowerCase()],
    settings_schema: [
      {
        key: "greeting",
        type: "string",
        scope: "controller",
        default: "hello",
        label: { "zh-CN": "问候语", en: "Greeting" },
      },
      ...(template === "declarative"
        ? [
            {
              key: "enabled_preset",
              type: "select",
              scope: "controller",
              default: "balanced",
              options: [
                { value: "balanced", label: { "zh-CN": "均衡", en: "Balanced" } },
                { value: "compact", label: { "zh-CN": "紧凑", en: "Compact" } },
              ],
              label: { "zh-CN": "默认预设", en: "Default Preset" },
            },
          ]
        : []),
    ],
  };

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  const localesDir = path.join(targetDir, "locales");
  fs.mkdirSync(localesDir, { recursive: true });
  fs.writeFileSync(
    path.join(localesDir, "en.json"),
    JSON.stringify(extractLocaleBundle(manifest, "en", { ready: "Ready", toggle: "Toggle Badge" }), null, 2) + "\n"
  );
  fs.writeFileSync(
    path.join(localesDir, "zh-CN.json"),
    JSON.stringify(extractLocaleBundle(manifest, "zh-CN", { ready: "就绪", toggle: "切换徽标" }), null, 2) + "\n"
  );

  if (template === "declarative") {
    const dataDir = path.join(targetDir, "data");
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(
      path.join(dataDir, "presets.json"),
      JSON.stringify({ schema_version: 1, presets: [{ id: "balanced", label: "Balanced" }, { id: "compact", label: "Compact" }] }, null, 2) + "\n"
    );
  } else {
    const uiDir = path.join(targetDir, "ui");
    fs.mkdirSync(uiDir, { recursive: true });
    fs.writeFileSync(
      path.join(uiDir, "index.html"),
      `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>${pluginName}</title>
    <style>
      :root { --kuku-bg: #f8fafc; --kuku-surface: #ffffff; --kuku-fg: #0f172a; --kuku-muted: #64748b; --kuku-border: #e2e8f0; --kuku-primary: #2563eb; --kuku-primary-fg: #ffffff; --kuku-radius: 8px; --kuku-font: system-ui, sans-serif; }
      :root[data-kuku-theme="dark"] { --kuku-bg: #0f172a; --kuku-surface: #1e293b; --kuku-fg: #f8fafc; --kuku-muted: #94a3b8; --kuku-border: #334155; --kuku-primary: #3b82f6; }
      body { margin: 0; padding: 14px; font: 13px/1.45 var(--kuku-font); color: var(--kuku-fg); background: var(--kuku-bg); }
      .card { background: var(--kuku-surface); border: 1px solid var(--kuku-border); border-radius: var(--kuku-radius); padding: 12px; }
      button { background: var(--kuku-primary); color: var(--kuku-primary-fg); border: 0; border-radius: var(--kuku-radius); padding: 6px 12px; cursor: pointer; }
      pre { margin: 10px 0 0; font-size: 12px; overflow: auto; }
    </style>
  </head>
  <body>
    <div class="card">
      <h3 id="title">${pluginName}</h3>
      <button id="badgeBtn" type="button">Toggle Badge</button>
      <pre id="out">Connecting to KuKu host...</pre>
    </div>
    <script src="./app.js"></script>
  </body>
</html>
`
    );
    fs.writeFileSync(
      path.join(uiDir, "app.js"),
      `/* SPDX-License-Identifier: Apache-2.0 */
(function () {
  "use strict";
  var seq = 1;
  var pending = {};
  var active = false;
  var outEl = document.getElementById("out");

  function call(method, params) {
    var id = seq++;
    return new Promise(function (resolve, reject) {
      pending[id] = { resolve: resolve, reject: reject };
      window.parent.postMessage({ jsonrpc: "2.0", id: id, method: method, params: params || {} }, "*");
    });
  }

  function applyTokens(payload) {
    if (!payload) return;
    if (payload.theme) document.documentElement.dataset.kukuTheme = payload.theme;
    if (payload.dir) document.documentElement.dir = payload.dir;
    if (payload.tokens) {
      Object.keys(payload.tokens).forEach(function (k) {
        if (k.indexOf("--kuku-") === 0) {
          document.documentElement.style.setProperty(k, String(payload.tokens[k]));
        }
      });
    }
  }

  window.addEventListener("message", function (ev) {
    var msg = ev.data;
    if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") return;
    if (msg.method === "event.theme.tokensChanged") { applyTokens(msg.params); return; }
    var p = pending[msg.id];
    if (!p) return;
    delete pending[msg.id];
    if (msg.error) p.reject(new Error(msg.error.message));
    else p.resolve(msg.result);
  });

  document.getElementById("badgeBtn").addEventListener("click", function () {
    active = !active;
    call("ui.setSlotState", { slotId: "settings.section", active: active, badge: active ? "ON" : "" })
      .then(function (r) { outEl.textContent = JSON.stringify(r, null, 2); });
  });

  Promise.all([call("host.info"), call("ui.getDesignTokens"), call("config.get")])
    .then(function (res) {
      applyTokens(res[1]);
      outEl.textContent = JSON.stringify({ abi: res[0].abi_version, config: res[2] }, null, 2);
      return call("ui.ready");
    })
    .then(function () {
      return call("ui.reportHeight", { height: document.body.scrollHeight || 220 });
    })
    .catch(function (err) {
      outEl.textContent = String(err);
    });
})();
`
    );
  }

  if (template === "wasm") {
    const crateDir = path.join(targetDir, "wasm");
    fs.mkdirSync(path.join(crateDir, "src"), { recursive: true });
    fs.writeFileSync(
      path.join(crateDir, "Cargo.toml"),
      `[package]
name = "${pluginId.replace(/[^a-z0-9]/gi, "_")}_wasm"
version = "0.1.0"
edition = "2024"
license = "Apache-2.0"

[lib]
crate-type = ["cdylib"]

[workspace]

[dependencies]
# Adjust path to your local kuku-plugin-sdk checkout or crates.io version.
# kuku-plugin-sdk = { path = "../../rust-sdk", default-features = false }
`
    );
    fs.writeFileSync(
      path.join(crateDir, "src", "lib.rs"),
      `#![no_std]
//! Build with: rustc --target wasm32-unknown-unknown --crate-type cdylib -O src/lib.rs -o ../ui/plugin.wasm

#[unsafe(no_mangle)]
pub extern "C" fn add_u32(a: u32, b: u32) -> u32 {
    a.wrapping_add(b)
}
`
    );
  } else if (template === "sidecar") {
    fs.mkdirSync(path.join(targetDir, "src"), { recursive: true });
    fs.writeFileSync(
      path.join(targetDir, "Cargo.toml"),
      `[package]
name = "${pluginId.replace(/[^a-z0-9]/gi, "_")}_sidecar"
version = "0.1.0"
edition = "2024"
license = "Apache-2.0"

[workspace]

[dependencies]
`
    );
    fs.writeFileSync(
      path.join(targetDir, "src", "main.rs"),
      `fn main() {
    println!("${pluginName} Tier-3 sidecar skeleton — link kuku-plugin-sdk and call sidecar::serve_stdio");
}
`
    );
  }

  fs.writeFileSync(
    path.join(targetDir, "README.md"),
    `# ${pluginName}\n\nScaffolded with \`kuku-plugin init ${template}\` (ABI v${HOST_PLUGIN_ABI_VERSION}, Apache-2.0).\n`
  );
  console.log(`Initialized ${template} plugin '${pluginId}' at ${targetDir}`);
  return 0;
}

function loadTargetForLint(target) {
  const st = fs.statSync(target);
  if (st.isDirectory()) {
    return { entries: collectDirectoryEntries(target), isArchive: false, compressedArchiveBytes: 0 };
  }
  const raw = fs.readFileSync(target);
  if (raw.length > MAX_KPK_COMPRESSED_BYTES) {
    throw new Error(`archive exceeds ${MAX_KPK_COMPRESSED_BYTES} byte limit`);
  }
  const parsed = parseZipEntries(raw);
  return { entries: parsed.entries, isArchive: true, compressedArchiveBytes: parsed.compressedArchiveBytes };
}

function cmdLint(args) {
  const target = args.find((a) => !a.startsWith("-"));
  const asJson = args.includes("--json");
  const strictLocales = args.includes("--strict-locales");
  if (!target) {
    console.error("Usage: kuku-plugin lint <dir-or-kpk> [--json] [--strict-locales]");
    return 1;
  }
  try {
    const { entries, isArchive, compressedArchiveBytes } = loadTargetForLint(target);
    const res = scanEntries(entries, {
      requireChecksums: isArchive,
      strictLocales,
      compressedArchiveBytes,
    });
    if (asJson) {
      console.log(JSON.stringify(res, null, 2));
    } else if (res.passed) {
      console.log(`PASS: ${target} (${res.entryCount} entries, 0 findings)`);
    } else {
      console.error(`FAIL: ${target} (${res.findings.length} finding(s))`);
      for (const f of res.findings) {
        console.error(`  [${f.gate}] ${f.entry || "-"}: ${f.message}`);
      }
    }
    return res.passed ? 0 : 1;
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 1;
  }
}

function cmdVerify(args) {
  const flagsWithValues = new Set(["--pubkey"]);
  let target = null;
  let pubkey = "";
  for (let i = 0; i < args.length; i++) {
    if (flagsWithValues.has(args[i])) {
      pubkey = args[i + 1] || "";
      i += 1;
    } else if (!args[i].startsWith("-") && !target) {
      target = args[i];
    }
  }
  const asJson = args.includes("--json");
  const strictLocales = args.includes("--strict-locales");
  if (!target) {
    console.error("Usage: kuku-plugin verify <file.kpk> [--pubkey <hex-or-file>] [--json] [--strict-locales]");
    return 1;
  }
  try {
    const raw = fs.readFileSync(target);
    if (raw.length > MAX_KPK_COMPRESSED_BYTES) {
      throw new Error(`archive exceeds ${MAX_KPK_COMPRESSED_BYTES} byte limit`);
    }
    const parsed = parseZipEntries(raw);
    const res = scanEntries(parsed.entries, {
      requireChecksums: true,
      strictLocales,
      compressedArchiveBytes: parsed.compressedArchiveBytes,
      pubkeyHex: pubkey || undefined,
    });
    if (asJson) {
      console.log(JSON.stringify({ ...res, sha256: sha256Hex(raw) }, null, 2));
    } else if (res.passed) {
      const sigTag = res.signatureVerified ? "ed25519=VERIFIED" : "ed25519=unchecked";
      console.log(`VERIFIED: ${target} (${res.entryCount} entries, ${sigTag}, sha256=${sha256Hex(raw)})`);
    } else {
      console.error(`VERIFY FAIL: ${target} (${res.findings.length} finding(s))`);
      for (const f of res.findings) {
        console.error(`  [${f.gate}] ${f.entry || "-"}: ${f.message}`);
      }
    }
    return res.passed ? 0 : 1;
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    return 1;
  }
}

function cmdKeygen(args) {
  const prefix = args.find((a) => !a.startsWith("-"));
  if (!prefix) {
    console.error("Usage: kuku-plugin keygen <out-prefix>");
    return 1;
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const privPem = privateKey.export({ type: "pkcs8", format: "pem" });
  const spkiDer = publicKey.export({ type: "spki", format: "der" });
  const rawPubHex = spkiDer.subarray(spkiDer.length - 32).toString("hex");
  const privPath = `${prefix}.pem`;
  const pubPath = `${prefix}.pub.hex`;
  fs.mkdirSync(path.dirname(path.resolve(privPath)), { recursive: true });
  fs.writeFileSync(privPath, privPem, { mode: 0o600 });
  fs.writeFileSync(pubPath, `${rawPubHex}\n`, "utf8");
  console.log(rawPubHex);
  return 0;
}

function cmdPack(args) {
  const flagsWithValues = new Set(["-o", "--sign-key"]);
  let dir = null;
  let outArg = "";
  let signKeyPath = "";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-o") { outArg = args[i + 1] || ""; i += 1; }
    else if (args[i] === "--sign-key") { signKeyPath = args[i + 1] || ""; i += 1; }
    else if (!flagsWithValues.has(args[i]) && !args[i].startsWith("-") && !dir) { dir = args[i]; }
  }
  if (!dir) {
    console.error("Usage: kuku-plugin pack <dir> [-o <out.kpk>] [--sign-key <ed25519-private.pem>]");
    return 1;
  }
  if (args.includes("--sign-key") && (!signKeyPath || !fs.existsSync(signKeyPath))) {
    console.error(`ERROR: --sign-key file missing: ${signKeyPath || "(empty)"}`);
    return 1;
  }
  const entries = collectDirectoryEntries(dir).filter(
    (e) => e.name !== "CHECKSUMS.sha256" && e.name !== "SIGNATURE.ed25519"
  );
  const preScan = scanEntries(entries, { requireChecksums: false });
  if (!preScan.passed) {
    console.error("FAIL: refusing to pack plugin with security findings:");
    for (const f of preScan.findings) {
      console.error(`  [${f.gate}] ${f.entry || "-"}: ${f.message}`);
    }
    return 1;
  }
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const checksumText = sorted.map((e) => `${sha256Hex(e.data)}  ${e.name}`).join("\n") + "\n";
  const checksumBuf = Buffer.from(checksumText, "utf8");
  const allEntries = [...sorted, { name: "CHECKSUMS.sha256", data: checksumBuf }];
  if (signKeyPath) {
    const privPem = fs.readFileSync(signKeyPath, "utf8");
    const privKey = crypto.createPrivateKey(privPem);
    const sigHex = crypto.sign(null, checksumBuf, privKey).toString("hex");
    allEntries.push({
      name: "SIGNATURE.ed25519",
      data: Buffer.from(`${sigHex}\n`, "utf8"),
    });
  }
  const zipBuf = buildDeterministicZip(allEntries);
  const outPath = outArg || `${preScan.manifest.id}-${preScan.manifest.version}.kpk`;
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, zipBuf);
  const signedTag = signKeyPath ? ", signed=ed25519" : "";
  console.log(`PACKED: ${outPath} (${zipBuf.length} bytes, sha256=${sha256Hex(zipBuf)}${signedTag})`);
  return 0;
}

function cmdDev(args) {
  const dir = args.find((a) => !a.startsWith("-"));
  const portIdx = args.indexOf("--port");
  const port = portIdx >= 0 && args[portIdx + 1] ? Number(args[portIdx + 1]) : 4173;
  if (!dir) {
    console.error("Usage: kuku-plugin dev <dir> [--port 4173]");
    return 1;
  }
  const mime = (p) => {
    const ext = path.extname(p).toLowerCase();
    if (ext === ".html") return "text/html; charset=utf-8";
    if (ext === ".js" || ext === ".mjs") return "application/javascript; charset=utf-8";
    if (ext === ".css") return "text/css; charset=utf-8";
    if (ext === ".json") return "application/json; charset=utf-8";
    if (ext === ".svg") return "image/svg+xml";
    if (ext === ".wasm") return "application/wasm";
    return "application/octet-stream";
  };
  const root = path.resolve(dir);
  const readManifest = () => {
    try {
      return JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
    } catch {
      return { id: path.basename(root), display_name: { en: path.basename(root) }, guide: { summary: { en: "" }, sections: [] }, changelog: [] };
    }
  };
  const readLocaleBundle = (loc) => {
    const m = readManifest();
    const localesDir = m.i18n?.locales_dir || "locales";
    const tryLocs = [loc, "en"];
    for (const candidate of tryLocs) {
      const fp = path.join(root, localesDir, `${candidate}.json`);
      if (fs.existsSync(fp)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(fp, "utf8"));
          return { ...parsed, activeLocale: candidate, defaultLocale: m.i18n?.default_locale || "en", supportedLocales: m.i18n?.supported_locales || ["en"] };
        } catch {
          // Fall through.
        }
      }
    }
    return { schema_version: 1, locale: loc || "en", activeLocale: loc || "en", defaultLocale: "en", supportedLocales: ["en"], messages: {} };
  };

  const server = http.createServer((req, res) => {
    const reqUrl = (req.url || "/").split("?")[0];
    if (reqUrl === "/__dev/manifest") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(readManifest()));
      return;
    }
    if (reqUrl.startsWith("/__dev/locale/")) {
      const loc = decodeURIComponent(reqUrl.slice("/__dev/locale/".length));
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(readLocaleBundle(loc)));
      return;
    }
    if (reqUrl.startsWith("/sdk/")) {
      const sdkRel = reqUrl.slice("/sdk/".length);
      const sdkTarget =
        sdkRel === "kuku-ui.css"
          ? path.join(SDK_ROOT, "ts-sdk", "kuku-ui.css")
          : path.join(SDK_ROOT, "dist", path.basename(sdkRel));
      if (sdkTarget.startsWith(SDK_ROOT) && fs.existsSync(sdkTarget) && fs.statSync(sdkTarget).isFile()) {
        res.writeHead(200, { "content-type": mime(sdkTarget) });
        res.end(fs.readFileSync(sdkTarget));
        return;
      }
      res.writeHead(404);
      res.end("sdk asset not found");
      return;
    }
    if (reqUrl === "/") {
      const manifest = readManifest();
      const firstEntry = (manifest.slots || []).find((s) => s.entry)?.entry || "ui/index.html";
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(
        `<!doctype html><html><body style="font-family:system-ui,sans-serif;margin:0;background:#f1f5f9">
        <div style="background:#fef3c7;color:#92400e;padding:8px 14px;font-size:12px;border-bottom:1px solid #f59e0b;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <strong>LOCAL DEV (ABI v${HOST_PLUGIN_ABI_VERSION}) — ${manifest.id || path.basename(root)}</strong>
          <label>Surface:
            <select id="surfaceSel">
              <option value="workspace">workspace</option>
              <option value="modal">modal</option>
              <option value="settings">settings</option>
              <option value="toolbar">toolbar</option>
            </select>
          </label>
          <button id="evSlotBtn" type="button">Emit slot.clicked</button>
          <button id="evLocaleBtn" type="button">Toggle Locale</button>
          <button id="evThemeBtn" type="button">Toggle Theme</button>
          <span id="statusOut" style="margin-left:auto;font-family:monospace"></span>
        </div>
        <div style="padding:12px">
          <iframe id="pluginFrame" src="/${firstEntry}?surface=workspace&theme=light" sandbox="allow-scripts" style="border:1px solid #cbd5e1;border-radius:8px;width:100%;height:calc(100vh - 76px);background:#fff"></iframe>
        </div>
        <script>
          const devConfig = {};
          const devStorage = {};
          let devTheme = "light";
          let devLocale = "zh-CN";
          let devFullscreen = false;
          const getDevTokens = (t) => t === "dark" ? {
            "--kuku-bg": "#0f172a", "--kuku-surface": "#1e293b", "--kuku-fg": "#f8fafc",
            "--kuku-muted": "#94a3b8", "--kuku-border": "#334155", "--kuku-primary": "#3b82f6",
            "--kuku-primary-fg": "#ffffff", "--kuku-danger": "#ef4444", "--kuku-radius": "8px",
            "--kuku-font": "system-ui, sans-serif"
          } : {
            "--kuku-bg": "#f8fafc", "--kuku-surface": "#ffffff", "--kuku-fg": "#0f172a",
            "--kuku-muted": "#64748b", "--kuku-border": "#e2e8f0", "--kuku-primary": "#2563eb",
            "--kuku-primary-fg": "#ffffff", "--kuku-danger": "#dc2626", "--kuku-radius": "8px",
            "--kuku-font": "system-ui, sans-serif"
          };
          const frame = document.getElementById("pluginFrame");
          const statusOut = document.getElementById("statusOut");
          const surfaceSel = document.getElementById("surfaceSel");
          const reloadFrame = () => {
            frame.src = "/${firstEntry}?surface=" + encodeURIComponent(surfaceSel.value) + "&theme=" + encodeURIComponent(devTheme);
          };
          surfaceSel.onchange = reloadFrame;
          frame.onload = () => {
            frame.contentWindow.postMessage({ jsonrpc: "2.0", method: "event.host.ready", params: { abiVersion: "${HOST_PLUGIN_ABI_VERSION}" } }, "*");
            frame.contentWindow.postMessage({ jsonrpc: "2.0", method: "event.theme.tokensChanged", params: { theme: devTheme, dir: "ltr", tokens: getDevTokens(devTheme) } }, "*");
          };
          document.getElementById("evSlotBtn").onclick = () => frame.contentWindow.postMessage({ jsonrpc: "2.0", method: "event.slot.clicked", params: { slotId: "stage.toolbar", active: true, hostId: "dev-host-1", deviceId: "display-0" } }, "*");
          document.getElementById("evLocaleBtn").onclick = () => { devLocale = devLocale === "zh-CN" ? "en" : "zh-CN"; frame.contentWindow.postMessage({ jsonrpc: "2.0", method: "event.locale.changed", params: { locale: devLocale, dir: "ltr" } }, "*"); };
          document.getElementById("evThemeBtn").onclick = () => { devTheme = devTheme === "light" ? "dark" : "light"; frame.contentWindow.postMessage({ jsonrpc: "2.0", method: "event.theme.tokensChanged", params: { theme: devTheme, dir: "ltr", tokens: getDevTokens(devTheme) } }, "*"); };
          const devHosts = [{ host_id: "dev-host-1", host_name: "Mock Desktop", host_platform: "macos", connected: true, online: true, transport_kind: "lan_direct", rtt_ms: 12, is_lan: true, targets: [{ id: "display-0", name: "Main", status: "online", resolution: [1920, 1080], refresh_rate: 60, battery_pct: null, node_kind: "macos_desktop", capabilities: { remote_control: true, terminal: true, file_transfer: true, vm_lifecycle: false, amoled_blackout: false } }] }];
          const reply = (ev, result, error) => {
            if (!ev.source || ev.data.id === undefined) return;
            ev.source.postMessage(error ? { jsonrpc: "2.0", id: ev.data.id, error } : { jsonrpc: "2.0", id: ev.data.id, result }, "*");
          };
          window.addEventListener("message", async (ev) => {
            const msg = ev.data;
            if (!msg || msg.jsonrpc !== "2.0" || !msg.method) return;
            const p = msg.params || {};
            switch (msg.method) {
              case "host.info": {
                const m = await fetch("/__dev/manifest").then((r) => r.json());
                reply(ev, { host_plugin_api: 1, abi_version: "${HOST_PLUGIN_ABI_VERSION}", app_version: "0.1.9-dev", platform: "dev", locale: devLocale, theme: devTheme, plugin_id: m.id, granted_permissions: m.permissions || [], capabilities: ${JSON.stringify(ABI_V1_6_CAPABILITIES)} });
                break;
              }
              case "i18n.getBundle": {
                const b = await fetch("/__dev/locale/" + encodeURIComponent(p.locale || devLocale)).then((r) => r.json());
                reply(ev, b); break;
              }
              case "plugin.getDocs": {
                const m = await fetch("/__dev/manifest").then((r) => r.json());
                reply(ev, { locale: p.locale || devLocale, supportedLocales: (m.i18n && m.i18n.supported_locales) || ["en"], guide: m.guide || { summary: "", sections: [] }, changelog: m.changelog || [] });
                break;
              }
              case "plugin.error": console.error("[plugin error]", p.message); reply(ev, { recorded: true }); break;
              case "config.get": reply(ev, { ...devConfig }); break;
              case "config.set": Object.assign(devConfig, p.patch || p); reply(ev, { ...devConfig }); break;
              case "config.reset": for (const k of Object.keys(devConfig)) delete devConfig[k]; reply(ev, {}); break;
              case "storage.getJson": reply(ev, { key: p.key, value: devStorage[p.key] ?? null }); break;
              case "storage.setJson": devStorage[p.key] = p.value; reply(ev, { ok: true, key: p.key }); break;
              case "ui.ready": statusOut.textContent = "ready"; reply(ev, { ok: true }); break;
              case "ui.reportHeight": if (p.height > 0) frame.style.height = Math.max(180, Math.min(900, Math.round(p.height))) + "px"; reply(ev, { ok: true }); break;
              case "ui.setWindowFullscreen": devFullscreen = p.toggle ? !devFullscreen : Boolean(p.fullscreen); reply(ev, { fullscreen: devFullscreen }); break;
              case "ui.toast": console.log("[plugin toast]", p.message); statusOut.textContent = "toast: " + p.message; reply(ev, { ok: true }); break;
              case "ui.setSlotState": statusOut.textContent = "slot:" + (p.slotId || "") + " active=" + Boolean(p.active) + (p.badge ? " [" + p.badge + "]" : ""); reply(ev, { ok: true }); break;
              case "ui.getDesignTokens": reply(ev, { theme: devTheme, dir: "ltr", tokens: getDevTokens(devTheme) }); break;
              case "ui.openSlot":
              case "ui.openFloating":
              case "ui.closeFloating":
              case "ui.setFloatingBounds":
                reply(ev, { ok: true }); break;
              case "notifications.send": reply(ev, { delivered: true, channel: "dev" }); break;
              case "theme.list": reply(ev, []); break;
              case "theme.getHostGuardStyle": reply(ev, null); break;
              case "theme.setHostGuardStyle": reply(ev, { ok: true, style: p.style || p }); break;
              case "theme.resetHostGuardStyle":
              case "theme.reset": reply(ev, { ok: true }); break;
              case "theme.register":
              case "theme.apply": reply(ev, { ok: true, id: p.id || p.themeId || "dev" }); break;
              case "devices.list": reply(ev, { hosts: devHosts, activeHostId: "dev-host-1", activeTargetId: "display-0" }); break;
              case "devices.listInventory": reply(ev, { hosts: devHosts, cloudNodes: [], discovered: [], bookmarks: [], connectingHostIds: [], thumbnails: {}, windowFullscreen: devFullscreen, capabilities: { canOpenTerminal: true, canOpenTransfer: true, canToggleFullscreen: true } }); break;
              case "devices.getActive": reply(ev, { hostId: "dev-host-1", targetId: "display-0" }); break;
              case "devices.captureThumbnail": reply(ev, { dataUrl: "data:image/png;base64,iVBORw0KGgo=", dhashHex: "0123456789abcdef", unchanged: false, capturedAtMs: Date.now() }); break;
              case "devices.connect":
              case "devices.openSession":
              case "devices.controlTarget": reply(ev, { ok: true }); break;
              case "session.getState": reply(ev, { connected: true, hostId: "dev-host-1", hostName: "Mock Desktop", targetId: "display-0", targetName: "Main", viewportWidth: 1920, viewportHeight: 1080, fps: 60, rttMs: 12, transportKind: "lan_direct" }); break;
              case "session.snapshotFrame": reply(ev, { dataUrl: "data:image/png;base64,iVBORw0KGgo=", width: p.maxWidth || 640, height: 360, format: p.format || "image/jpeg", capturedAtMs: Date.now() }); break;
              case "session.injectInput": reply(ev, { ok: true }); break;
              case "session.emergencyStop": reply(ev, { stopped: true }); break;
              case "stage.setCursor":
              case "stage.resetCursor": reply(ev, { ok: true }); break;
              case "stage.getViewport": reply(ev, { scale: 1, panX: 0, panY: 0, fitMode: "fit" }); break;
              case "stage.setViewport": reply(ev, Object.assign({ scale: 1, panX: 0, panY: 0, fitMode: "fit" }, p.reset ? {} : p)); break;
              case "input.getPolicy": reply(ev, { enableLeftClick: true, enableRightClick: true, enableWheel: true, rightLongPressMs: 380, disableBuiltinLongPress: false, persistScope: "global" }); break;
              case "input.setPolicy": reply(ev, Object.assign({ enableLeftClick: true, enableRightClick: true, enableWheel: true, rightLongPressMs: 380, disableBuiltinLongPress: false, persistScope: "global" }, p)); break;
              case "ime.show": reply(ev, { ok: true, visible: true }); break;
              case "ime.hide": reply(ev, { ok: true, visible: false }); break;
              case "ime.getState": reply(ev, { visible: false, heightPx: 0, decoupled: false }); break;
              case "speech.startRecognition": reply(ev, { started: true, supported: true }); break;
              case "speech.stopRecognition": reply(ev, { stopped: true }); break;
              case "hud.getPolicy": reply(ev, { showImeHint: true, showImeShortcutBar: true, decoupleSystemIme: false, keepSideDockOnIme: false, topBarLeftAction: "disconnect" }); break;
              case "hud.setPolicy": reply(ev, Object.assign({ showImeHint: true, showImeShortcutBar: true, decoupleSystemIme: false, keepSideDockOnIme: false, topBarLeftAction: "disconnect" }, p)); break;
              case "hud.dock.getLayout": reply(ev, { edge: "right", order: [], hiddenIds: [] }); break;
              case "hud.dock.setLayout": reply(ev, Object.assign({ edge: "right", order: [], hiddenIds: [] }, p)); break;
              case "hud.dock.reset": reply(ev, { edge: "right", order: [], hiddenIds: [] }); break;
              case "gesture.register": reply(ev, { ok: true, id: p.id || "g" }); break;
              case "gesture.unregister": reply(ev, { ok: true }); break;
              case "gesture.list": reply(ev, []); break;
              case "network.getStats": reply(ev, { transportKind: "lan_direct", rttMs: 12, fps: 60, connected: true }); break;
              case "network.getPolicy": reply(ev, { prefer_lan: true, route_mode: "auto", relay_fallback_ms: 1500, p2p_retry_limit: 3 }); break;
              case "network.setPolicy": reply(ev, Object.assign({ prefer_lan: true, route_mode: "auto", relay_fallback_ms: 1500, p2p_retry_limit: 3 }, p)); break;
              case "media.getQos": reply(ev, { profile: "auto", max_bitrate_kbps: 12000, target_fps: 60, preferred_codec: "auto", data_compression: "balanced" }); break;
              case "media.setQos": reply(ev, Object.assign({ profile: "auto", max_bitrate_kbps: 12000, target_fps: 60, preferred_codec: "auto", data_compression: "balanced" }, p)); break;
              case "fs.listLocal":
              case "fs.listRemote": reply(ev, { target_id: p.targetId || "local", current_path: p.path || "/", parent_path: null, entries: [] }); break;
              case "fs.getWorkspaceState":
              case "apps.getState":
              case "portMapping.getState":
              case "virtualDisplay.getState":
              case "powerControl.getState":
              case "keymap.getState":
              case "hostControl.getState": reply(ev, {}); break;
              case "portMapping.pickFreePort": reply(ev, { port: 18080 }); break;
              case "portMapping.probeTarget": reply(ev, { reachable: true, latencyMs: 4 }); break;
              case "keymap.exportShareCode": reply(ev, { code: "kuku-keymap://v1/dev" }); break;
              case "powerControl.inspectHostWol": reply(ev, { supported: true, enabled: false }); break;
              case "stream.open": reply(ev, { streamId: "dev__plg_" + (p.tag || "s") + "_1" }); break;
              case "stream.write": reply(ev, { ok: true, bytes: (p.dataBase64 || "").length }); break;
              case "net.fetch": reply(ev, { status: 200, headers: { "content-type": "application/json" }, bodyText: "{}" }); break;
              case "fs.createLocalDir":
              case "fs.createRemoteDir":
              case "fs.deleteLocal":
              case "fs.deleteRemote":
              case "fs.pushFile":
              case "fs.pullFile":
              case "fs.selectTarget":
              case "fs.enqueueTransfers":
              case "fs.clearFinishedTransfers":
              case "fs.pickUploadFiles":
              case "fs.requestAllFilesPermission":
              case "fs.rememberDir":
              case "apps.selectTarget":
              case "apps.refresh":
              case "apps.launch":
              case "apps.pinShortcut":
              case "apps.downloadWebClip":
              case "apps.pickApk":
              case "apps.inspectApk":
              case "apps.installApk":
              case "portMapping.selectDevice":
              case "portMapping.connectTunnelOnly":
              case "portMapping.upsertRule":
              case "portMapping.deleteRule":
              case "portMapping.toggleRule":
              case "portMapping.closeEphemeral":
              case "portMapping.openLocalHttp":
              case "portMapping.triggerRemoteUpgrade":
              case "virtualDisplay.launch":
              case "virtualDisplay.openRemoteToAuth":
              case "virtualDisplay.dismissError":
              case "powerControl.wakeDevice":
              case "powerControl.setHostWol":
              case "powerControl.applyHostWolSetup":
              case "keymap.activatePreset":
              case "keymap.disableActive":
              case "keymap.importShareCode":
              case "hostControl.setPolicy":
              case "hostControl.openSurface":
              case "hostControl.copyText":
              case "ext.send":
              case "ext.sendBinary":
              case "stream.close":
                reply(ev, { ok: true }); break;
              default:
                reply(ev, null, { code: -32601, message: "unsupported method: " + msg.method });
            }
          });
        </script>
        </body></html>`
      );
      return;
    }
    const rel = path.normalize(reqUrl).replace(/^(\.\.(\/|\\|$))+/, "").replace(/^\/+/, "");
    const fp = path.resolve(root, rel);
    if (!fp.startsWith(root) || !fs.existsSync(fp) || !fs.statSync(fp).isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": mime(fp) });
    res.end(fs.readFileSync(fp));
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(`kuku-plugin dev preview (ABI v${HOST_PLUGIN_ABI_VERSION}) running at http://127.0.0.1:${port}/`);
  });
  return 0;
}

async function cmdPublish(args) {
  const kpkPath = args.find((a) => !a.startsWith("-"));
  const apiIdx = args.indexOf("--api");
  const tokIdx = args.indexOf("--token");
  const platIdx = args.indexOf("--platform");
  const apiBase = apiIdx >= 0 ? args[apiIdx + 1] : "";
  const token = tokIdx >= 0 ? args[tokIdx + 1] : "";
  const platformTarget = platIdx >= 0 && args[platIdx + 1] ? args[platIdx + 1] : "any";
  if (!kpkPath || !apiBase || !token) {
    console.error("Usage: kuku-plugin publish <file.kpk> --api <https://...> --token <jwt> [--platform any]");
    return 1;
  }
  const raw = fs.readFileSync(kpkPath);
  if (raw.length > MAX_KPK_COMPRESSED_BYTES) {
    console.error("ERROR: .kpk exceeds 15 MiB limit");
    return 1;
  }
  const parsed = parseZipEntries(raw);
  const scan = scanEntries(parsed.entries, {
    requireChecksums: true,
    compressedArchiveBytes: parsed.compressedArchiveBytes,
  });
  if (!scan.passed || !scan.manifest?.id) {
    console.error("FAIL: local 6-gate lint failed; aborting publish");
    for (const f of scan.findings) {
      console.error(`  [${f.gate}] ${f.entry || "-"}: ${f.message}`);
    }
    return 1;
  }
  const url = `${apiBase.replace(/\/+$/, "")}/v1/dev/plugins/${encodeURIComponent(scan.manifest.id)}/releases`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      platformTarget,
      kpkBase64: raw.toString("base64"),
    }),
  });
  const text = await resp.text();
  if (!resp.ok) {
    console.error(`FAIL: HTTP ${resp.status}: ${text}`);
    return 1;
  }
  console.log(`PUBLISHED: ${text}`);
  return 0;
}

export function extractLocaleBundle(manifest, locale = "en", existingMessages = {}) {
  const pick = (map) => {
    if (!map || typeof map !== "object") return "";
    return typeof map[locale] === "string" ? map[locale] : typeof map.en === "string" ? map.en : "";
  };
  const guideSummary = pick(manifest.guide?.summary);
  const guideSections = Array.isArray(manifest.guide?.sections)
    ? manifest.guide.sections.map((sec) => ({
        id: sec.id,
        title: pick(sec.title),
        body: pick(sec.body),
      }))
    : [];
  const changelog = {};
  if (Array.isArray(manifest.changelog)) {
    for (const entry of manifest.changelog) {
      changelog[entry.version] = (entry.changes || []).map((c) => ({
        type: c.type,
        text: pick(c.text),
      }));
    }
  }
  return {
    schema_version: 1,
    locale,
    display_name: pick(manifest.display_name),
    description: pick(manifest.description),
    guide: {
      summary: guideSummary,
      sections: guideSections,
    },
    changelog,
    messages: { ...existingMessages },
  };
}

function cmdI18nExtract(args) {
  const dir = args.find((a) => !a.startsWith("-"));
  const outIdx = args.indexOf("-o");
  if (!dir) {
    console.error("Usage: kuku-plugin i18n-extract <dir> [-o <dir>/locales/en.json]");
    return 1;
  }
  const manifestPath = path.join(dir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`ERROR: missing ${manifestPath}`);
    return 1;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const localesDir = manifest.i18n?.locales_dir || "locales";
  const outPath =
    outIdx >= 0 && args[outIdx + 1]
      ? args[outIdx + 1]
      : path.join(dir, localesDir, "en.json");
  let existingMessages = {};
  if (fs.existsSync(outPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(outPath, "utf8"));
      if (prev && typeof prev.messages === "object" && prev.messages) {
        existingMessages = prev.messages;
      }
    } catch {
      // Overwrite malformed bundle cleanly.
    }
  }
  const bundle = extractLocaleBundle(manifest, "en", existingMessages);
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2) + "\n", "utf8");
  console.log(`EXTRACTED: ${outPath}`);
  return 0;
}

function cmdI18nCheck(args) {
  const dir = args.find((a) => !a.startsWith("-"));
  const strictLocales = args.includes("--strict-locales");
  if (!dir) {
    console.error("Usage: kuku-plugin i18n-check <dir> [--strict-locales]");
    return 1;
  }
  const manifestPath = path.join(dir, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    console.error(`ERROR: missing ${manifestPath}`);
    return 1;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const localesDir = manifest.i18n?.locales_dir || "locales";
  const absLocales = path.join(dir, localesDir);
  const enPath = path.join(absLocales, "en.json");
  if (!fs.existsSync(enPath)) {
    console.error(`FAIL: missing default English bundle ${enPath}`);
    return 1;
  }
  const findings = [];
  const add = (gate, entry, msg) => findings.push(`[${gate}] ${entry}: ${msg}`);
  const enDoc = JSON.parse(fs.readFileSync(enPath, "utf8"));
  const enSections = (enDoc.guide?.sections || []).map((s) => s.id);
  const enVersions = Object.keys(enDoc.changelog || {}).sort();
  const enMsgKeys = Object.keys(enDoc.messages || {}).sort();

  const files = fs.readdirSync(absLocales).filter((f) => f.endsWith(".json")).sort();
  const seen = new Set();
  for (const file of files) {
    const loc = file.slice(0, -".json".length);
    seen.add(loc);
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(path.join(absLocales, file), "utf8"));
    } catch (err) {
      add("i18n", file, `invalid JSON: ${err.message}`);
      continue;
    }
    if (doc.schema_version !== 1) add("i18n", file, "schema_version must be 1");
    if (doc.locale !== loc) add("i18n", file, `locale '${doc.locale}' != '${loc}'`);
    checkNoHtmlInValue(doc, file, loc, add);
    const secIds = new Set((doc.guide?.sections || []).map((s) => s.id));
    for (const sid of enSections) {
      if (!secIds.has(sid)) add("i18n", file, `missing guide section '${sid}'`);
    }
    for (const ver of enVersions) {
      if (!Array.isArray(doc.changelog?.[ver])) {
        add("i18n", file, `missing changelog version '${ver}'`);
      }
    }
    for (const mk of enMsgKeys) {
      if (typeof doc.messages?.[mk] !== "string" || !doc.messages[mk].trim()) {
        add("i18n", file, `missing messages.${mk}`);
      }
    }
  }
  if (strictLocales) {
    for (const loc of CANONICAL_LOCALES) {
      if (!seen.has(loc)) {
        add("i18n", `${loc}.json`, `missing canonical locale (--strict-locales)`);
      }
    }
  }
  if (findings.length > 0) {
    console.error(`FAIL: i18n-check ${dir} (${findings.length} finding(s))`);
    for (const f of findings) console.error(`  ${f}`);
    return 1;
  }
  console.log(`PASS: i18n-check ${dir} (${files.length} locale bundle(s))`);
  return 0;
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const [sub, ...rest] = process.argv.slice(2);
  let code = 0;
  if (sub === "init") code = cmdInit(rest);
  else if (sub === "keygen") code = cmdKeygen(rest);
  else if (sub === "lint") code = cmdLint(rest);
  else if (sub === "verify") code = cmdVerify(rest);
  else if (sub === "pack") code = cmdPack(rest);
  else if (sub === "dev") code = cmdDev(rest);
  else if (sub === "i18n-extract") code = cmdI18nExtract(rest);
  else if (sub === "i18n-check") code = cmdI18nCheck(rest);
  else if (sub === "publish") code = await cmdPublish(rest);
  else {
    console.error("Usage: kuku-plugin <init|keygen|lint|verify|pack|dev|i18n-extract|i18n-check|publish> ...");
    code = 1;
  }
  if (sub !== "dev" || code !== 0) process.exit(code);
}
