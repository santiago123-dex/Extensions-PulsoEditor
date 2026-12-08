# PulsoEditor ↔ Pulso Extensions Registry — Integration Guide

This document defines the exact API contract, extension manifest schema, and runtime host interface so **PulsoEditor** (from another workspace/agent) can seamlessly browse, install, verify, and execute extensions hosted on this platform.

---

## 1. Base URL, CORS & Security Guarantee

- **Default Local Registry URL:** `http://localhost:3001`
- **API Prefix:** `/api/v1`
- **CORS:** Enabled (`Access-Control-Allow-Origin: *`) for all `/api/v1/*` endpoints, so web-based and Electron/Tauri builds of PulsoEditor can call the registry directly.
- **Moderation Guarantee:** Every uploaded extension starts in `PENDING_REVIEW` and is automatically scanned for dangerous patterns (`eval`, `child_process`, `document.cookie`, undeclared network calls, etc.). Public endpoints (`GET /api/v1/extensions`, `/bundle`, `/download`) **ONLY serve `APPROVED` versions**. PulsoEditor will never receive unreviewed extensions.

### Enforcing Permissions Inside PulsoEditor
When building the `ctx` object passed to `activate(ctx)`, PulsoEditor should check `bundle.manifest.permissions`:
- Only expose `ctx.editor.setText` if `permissions.includes("editor:write")`.
- Only expose `ctx.statusBar` if `permissions.includes("statusbar:write")`.
- Only expose `ctx.themes` if `permissions.includes("theme:register")`.

### Health Check
```http
GET http://localhost:3001/api/v1/health
```

---

## 2. Consuming Extensions from PulsoEditor

### A. Search / Browse Marketplace Catalog
```http
GET /api/v1/extensions?q=json&category=Formatters&sort=downloads&page=1&limit=20
```
- `q` (optional): search by `id`, `name`, `displayName`, `description`, `tags`
- `category` (optional): `Tools`, `Productivity`, `Themes`, `Languages`, `Formatters`, `Snippets`, `AI`, `Debuggers`
- `sort` (optional): `downloads` (default) | `recent` | `name`

**Response:**
```json
{
  "extensions": [
    {
      "id": "pulso-team.word-count",
      "name": "word-count",
      "displayName": "Pulso Word & Char Counter",
      "description": "Displays live word, character, and reading-time statistics...",
      "category": "Productivity",
      "tags": ["statusbar", "writing"],
      "icon": "📊",
      "latestVersion": "1.0.0",
      "downloads": 412,
      "verified": true,
      "publisher": { "username": "pulso-team", "displayName": "Pulso Core Team" },
      "engineVersion": ">=0.1.0",
      "permissions": ["editor:read", "statusbar:write", "commands:register"],
      "sha256": "...",
      "packageSize": 1824,
      "downloadUrl": "http://localhost:3001/api/v1/extensions/pulso-team.word-count/download",
      "bundleUrl": "http://localhost:3001/api/v1/extensions/pulso-team.word-count/bundle"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 3, "totalPages": 1 }
}
```

### B. Get Extension Details + Version History
```http
GET /api/v1/extensions/:id
```

### C. Install / Load in Web-based PulsoEditor (JSON Runtime Bundle)
```http
GET /api/v1/extensions/:id/bundle?install=true
```
(Optionally pass `&version=1.0.0`.)

**Response:**
```json
{
  "id": "pulso-team.word-count",
  "version": "1.0.0",
  "sha256": "...",
  "engineVersion": ">=0.1.0",
  "main": "index.js",
  "manifest": { "...": "..." },
  "entryCode": "export function activate(ctx) { ... }",
  "files": {
    "manifest.json": "...",
    "index.js": "...",
    "README.md": "..."
  }
}
```

### D. Install in Desktop/Electron PulsoEditor (`.pulsoext` ZIP Archive)
```http
GET /api/v1/extensions/:id/download?version=1.0.0
```
Returns `application/zip` with headers:
- `X-Pulso-SHA256`: SHA-256 checksum to verify integrity before unzipping
- `X-Pulso-Version`: exact resolved version

### E. Extension & Theme Preview (In-Editor Preview before Install)
Every item returned by `GET /api/v1/extensions` already includes a `preview` object, and you can also fetch the full preview + Monaco theme JSON via:
```http
GET /api/v1/extensions/:id/preview
```
**Response (Theme example):**
```json
{
  "id": "pulso-team.dracula-pulse-theme",
  "displayName": "Dracula Pulse",
  "category": "Themes",
  "version": "1.1.0",
  "preview": {
    "kind": "theme",
    "tagline": "Tema oscuro listo para Monaco y PulsoEditor",
    "themeColors": {
      "background": "#282a36",
      "sidebar": "#21222c",
      "panel": "#343746",
      "foreground": "#f8f8f2",
      "accent": "#bd93f9",
      "selection": "#44475a",
      "keyword": "#ff79c6",
      "string": "#f1fa8c",
      "func": "#50fa7b",
      "number": "#bd93f9",
      "comment": "#6272a4"
    }
  },
  "themeDefinition": {
    "id": "pulso-dracula-pulse",
    "label": "Dracula Pulse",
    "base": "vs-dark",
    "inherit": true,
    "ui": { "...": "..." },
    "colors": { "editor.background": "#282a36", "...": "..." },
    "rules": [{ "token": "keyword", "foreground": "ff79c6", "fontStyle": "bold" }]
  }
}
```
Inside **PulsoEditor**, you can use `themeDefinition` directly with `monaco.editor.defineTheme(themeDefinition.id, themeDefinition)` and `monaco.editor.setTheme(themeDefinition.id)` to offer a **1-click Live Theme Preview** even before the user installs the theme!

For non-theme extensions (`kind: "formatter" | "statusbar" | "command"`), `preview` includes `sampleCode`, `sampleOutput`, `statusBarText`, and `commands` so PulsoEditor can display a rich preview card or interactive try-out panel.

---

## 3. Recommended Runtime Host Contract (`ctx`) in PulsoEditor

Extensions export ESM functions `activate(ctx)` and optional `deactivate()`:

```ts
export interface PulsoExtensionContext {
  editor: {
    getText(): string;
    setText(value: string): void;
    getLanguage?(): string;
    onDidChangeText(listener: (text: string) => void): () => void;
  };
  commands: {
    register(commandId: string, handler: (...args: unknown[]) => unknown): void;
  };
  statusBar: {
    createItem(options: {
      id: string;
      alignment: "left" | "right";
      text?: string;
    }): {
      setText(text: string): void;
      dispose(): void;
    };
  };
  themes?: {
    register(id: string, themeDefinition: Record<string, unknown>): void;
  };
  ui: {
    showNotification(message: string, level?: "info" | "warning" | "error"): void;
  };
}
```

### Minimal Web Loader Snippet (ES Module Blob URL)
```ts
export async function loadPulsoExtensionFromRegistry(
  registryUrl: string,
  extensionId: string,
  ctx: PulsoExtensionContext
) {
  const res = await fetch(
    `${registryUrl}/api/v1/extensions/${encodeURIComponent(extensionId)}/bundle?install=true`
  );
  if (!res.ok) throw new Error(`Failed to fetch extension ${extensionId}`);
  const bundle = await res.json();

  const blob = new Blob([bundle.entryCode], { type: "text/javascript" });
  const blobUrl = URL.createObjectURL(blob);
  try {
    const mod = await import(/* webpackIgnore: true */ blobUrl);
    if (typeof mod.activate === "function") {
      await mod.activate(ctx);
    }
    return {
      id: bundle.id,
      version: bundle.version,
      manifest: bundle.manifest,
      deactivate: () => mod.deactivate?.(),
    };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
```

---

## 4. Publishing Extensions via Code (CLI & API)

### Option A: CLI (`pulso`)
```bash
npm run pulso -- init ./my-ext
npm run pulso -- login --registry http://localhost:3001 --token pulso_pat_demo_local_dev_token_12345
npm run pulso -- publish ./my-ext
```

### Option B: REST API (JSON Payload)
```http
POST http://localhost:3001/api/v1/extensions
Authorization: Bearer pulso_pat_demo_local_dev_token_12345
Content-Type: application/json

{
  "manifest": {
    "name": "my-ext",
    "displayName": "My Extension",
    "version": "1.0.0",
    "description": "Published via JSON API",
    "main": "index.js",
    "category": "Tools",
    "permissions": ["editor:read", "commands:register"]
  },
  "files": {
    "index.js": "export function activate(ctx) { /* ... */ }",
    "README.md": "# My Extension"
  }
}
```

### Option C: REST API (Multipart `.pulsoext` / `.zip`)
```http
POST http://localhost:3001/api/v1/extensions
Authorization: Bearer <token>
Content-Type: multipart/form-data

package=@my-ext-1.0.0.pulsoext
```
