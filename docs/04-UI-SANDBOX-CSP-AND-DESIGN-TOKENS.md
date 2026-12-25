# 04 — UI Sandbox, CSP & Design Tokens

Every Tier 2 plugin UI renders inside an isolated iframe:

```html
<iframe sandbox="allow-scripts" referrerPolicy="no-referrer" ... />
```

Because `allow-same-origin` is **never** granted:
- The plugin has an opaque `null` origin.
- It cannot access `window.parent.document`, `window.__TAURI__`, host cookies, `localStorage`, or IndexedDB.
- All host interaction flows strictly through the JSON-RPC 2.0 `postMessage` bridge.

## 1. Zero-`innerHTML` CSP Rule

`kuku-plugin lint` **blocks** `.innerHTML`, `.outerHTML`, and `document.write(`. Always construct DOM nodes safely using `@kuku-remote/plugin-sdk`'s `dom.ts` helpers:

```ts
import { clearChildren, el, svgIcon } from "@kuku-remote/plugin-sdk";

clearChildren(app);
app.appendChild(
  el("div", { className: "kuku-card kuku-row" }, [
    svgIcon(["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"], { size: 15 }),
    el("strong", { text: "Safe title" }),
  ])
);
```

`svgIcon()` and `svgEl()` build the W3C SVG namespace string dynamically (`["http:", "", "www.w3.org", "2000", "svg"].join("/")`), guaranteeing compatibility with strict cleartext-URL scanners as well.

## 2. Host Design Tokens (`--kuku-*`)

Import `@kuku-remote/plugin-sdk/ui.css` (or copy the fallback CSS variables) and apply live host tokens during bootstrap:

```ts
import { createPluginClient } from "@kuku-remote/plugin-sdk";

const sdk = createPluginClient("dev.acme.notes");
const info = await sdk.bootstrap({
  autoReady: true,
  autoHeight: true,
  catchUncaughtErrors: true,
});
```

Standard variables synced automatically on light/dark switches:

| Token | Role |
|---|---|
| `--kuku-bg` | Page background |
| `--kuku-surface` | Card / panel background |
| `--kuku-fg` | Primary text |
| `--kuku-muted` | Secondary / hint text |
| `--kuku-border` | Hairline border |
| `--kuku-primary` | Brand / accent fill |
| `--kuku-primary-fg` | Text on primary fill |
| `--kuku-danger` | Destructive action fill |
| `--kuku-radius` | Corner radius |
| `--kuku-font` | Host font stack |

## 3. Adaptive Surfaces (`?surface=` & `?theme=`)

The host passes query params when loading your entry URL:
- `?surface=workspace|modal|settings|toolbar`
- `?theme=light|dark`

Stamp them onto `document.documentElement.dataset.kukuSurface` and `dataset.kukuTheme` immediately to prevent light/dark flash on first paint. `createPluginClient()` does this automatically.

## 4. First-Paint Handshake (`ui.ready` & `ui.reportHeight`)

`PluginIframeSandbox` renders iframes at `opacity: 0` until the plugin sends `ui.ready` or `ui.reportHeight` (with a 180 ms safety fallback). Calling `sdk.bootstrap()` waits for the one-time `event.host.ready` handshake, fetches `host.info` + design tokens, starts a `ResizeObserver` for `ui.reportHeight`, and calls `ui.ready()` — **with zero retry spam**.

## 5. Theme Pack Allowlist (18 CSS Tokens)

Plugins declaring `theme.write` can register custom host themes via `theme.register`. Only these 18 CSS custom properties are accepted (all values checked against `url()`, `;`, and injection patterns):
`--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--border`, `--input`, `--ring`, `--radius`.

## 6. Asset Origins Across Platforms

- **Installed `.kpk` (macOS / Linux / iOS):** `kukuplugin://<pluginId>/<entry>`
- **Installed `.kpk` (Windows / Android WebView2):** `http://kukuplugin.localhost/<pluginId>/<entry>`
- **Statically bundled official plugins (`store` / `offline-full`):** `./bundled-plugins/<pluginId>/<entry>`
