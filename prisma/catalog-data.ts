export interface SeedExtensionEntry {
  manifest: Record<string, unknown> & { name: string; version: string };
  files: Record<string, string>;
  downloads: number;
  verified: boolean;
}

function makeThemeExtension(cfg: {
  name: string;
  displayName: string;
  themeId: string;
  label: string;
  description: string;
  icon: string;
  tags: string[];
  downloads: number;
  base: "vs-dark" | "vs";
  uiTheme: "pulso-dark" | "pulso-light";
  palette: {
    background: string;
    sidebar: string;
    panel: string;
    foreground: string;
    accent: string;
    selection: string;
    keyword: string;
    string: string;
    func: string;
    number: string;
    comment: string;
    isLight?: boolean;
  };
}): SeedExtensionEntry {
  const stripHash = (hex: string) => hex.replace(/^#/, "");
  const themeJson = {
    id: cfg.themeId,
    label: cfg.label,
    base: cfg.base,
    inherit: true,
    ui: {
      background: cfg.palette.background,
      sidebar: cfg.palette.sidebar,
      panel: cfg.palette.panel,
      foreground: cfg.palette.foreground,
      accent: cfg.palette.accent,
      isLight: Boolean(cfg.palette.isLight),
    },
    colors: {
      "editor.background": cfg.palette.background,
      "editor.foreground": cfg.palette.foreground,
      "editorCursor.foreground": cfg.palette.accent,
      "editor.selectionBackground": cfg.palette.selection,
      "editor.lineHighlightBackground": cfg.palette.panel,
      "editorLineNumber.foreground": cfg.palette.comment,
      "editorLineNumber.activeForeground": cfg.palette.accent,
    },
    rules: [
      { token: "keyword", foreground: stripHash(cfg.palette.keyword), fontStyle: "bold" },
      { token: "string", foreground: stripHash(cfg.palette.string) },
      { token: "entity.name.function", foreground: stripHash(cfg.palette.func) },
      { token: "identifier", foreground: stripHash(cfg.palette.foreground) },
      { token: "number", foreground: stripHash(cfg.palette.number) },
      { token: "comment", foreground: stripHash(cfg.palette.comment), fontStyle: "italic" },
      { token: "type", foreground: stripHash(cfg.palette.accent) },
    ],
  };

  return {
    manifest: {
      name: cfg.name,
      displayName: cfg.displayName,
      version: "1.1.0",
      description: cfg.description,
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Themes",
      tags: cfg.tags,
      license: "MIT",
      icon: cfg.icon,
      activationEvents: ["*"],
      permissions: ["theme:register"],
      preview: {
        kind: "theme",
        tagline: `Tema ${cfg.palette.isLight ? "claro" : "oscuro"} listo para Monaco y PulsoEditor`,
        sampleLanguage: "typescript",
        themeColors: cfg.palette,
      },
      contributes: {
        themes: [
          {
            id: cfg.themeId,
            label: cfg.label,
            uiTheme: cfg.uiTheme,
            path: "theme.json",
          },
        ],
      },
    },
    files: {
      "theme.json": JSON.stringify(themeJson, null, 2),
      "index.js": `const THEME = ${JSON.stringify(themeJson, null, 2)};

export function activate(ctx) {
  ctx.themes?.register(THEME.id, THEME);
  ctx.ui?.showNotification?.("Tema '" + THEME.label + "' disponible en PulsoEditor.");
}

export function deactivate() {}
`,
      "README.md": `# ${cfg.displayName}

${cfg.description}

## Paleta incluida
- **Fondo del editor:** \`${cfg.palette.background}\`
- **Barra lateral:** \`${cfg.palette.sidebar}\`
- **Acento principal:** \`${cfg.palette.accent}\`
- **Palabras clave:** \`${cfg.palette.keyword}\`
- **Strings:** \`${cfg.palette.string}\`

Compatible con **Monaco Editor** y el shell de **PulsoEditor**.
`,
    },
    downloads: cfg.downloads,
    verified: true,
  };
}

export const CATALOG_EXTENSIONS: SeedExtensionEntry[] = [
  // =========================================================================
  // 6 EXTENSIONES REALES Y ÚTILES PARA PULSOEDITOR
  // =========================================================================
  {
    manifest: {
      name: "word-count",
      displayName: "Word, Char & Reading Metrics",
      version: "1.1.0",
      description:
        "Muestra en tiempo real palabras, caracteres, líneas y tiempo estimado de lectura en la barra de estado de PulsoEditor.",
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Productivity",
      tags: ["statusbar", "writing", "markdown", "metrics"],
      license: "MIT",
      icon: "📊",
      activationEvents: ["*"],
      permissions: ["editor:read", "statusbar:write", "commands:register"],
      preview: {
        kind: "statusbar",
        tagline: "Métricas en vivo en la barra inferior al escribir",
        sampleLanguage: "markdown",
        sampleCode: `# Notas de arquitectura PulsoEditor\n\nEste editor soporta extensiones modulares cargadas desde el registro oficial.\nCada extensión declara sus permisos y comandos de forma segura.`,
        statusBarText: "22 palabras · 169 chars · ~1 min lectura",
        demoActionLabel: "Mostrar estadísticas",
      },
      contributes: {
        commands: [
          {
            command: "pulso-team.word-count.showStats",
            title: "Word Count: Mostrar estadísticas del documento",
            keybinding: "Ctrl+Shift+W",
          },
        ],
        statusBar: [
          {
            id: "pulso-team.word-count.status",
            alignment: "right",
            text: "0 palabras",
          },
        ],
      },
    },
    files: {
      "index.js": `export function activate(ctx) {
  const statusItem = ctx.statusBar.createItem({
    id: "pulso-team.word-count.status",
    alignment: "right",
    text: "0 palabras",
  });

  const compute = () => {
    const content = ctx.editor.getText() || "";
    const words = content.trim() ? content.trim().split(/\\s+/).length : 0;
    const chars = content.length;
    const lines = content ? content.split("\\n").length : 0;
    const minutes = Math.max(1, Math.ceil(words / 200));
    return { words, chars, lines, minutes };
  };

  const update = () => {
    const { words, chars, minutes } = compute();
    statusItem.setText(\`\${words} palabras · \${chars} chars · ~\${minutes} min\`);
  };

  ctx.editor.onDidChangeText(update);

  ctx.commands.register("pulso-team.word-count.showStats", () => {
    const { words, chars, lines, minutes } = compute();
    ctx.ui.showNotification(
      \`Palabras: \${words} | Líneas: \${lines} | Caracteres: \${chars} | Lectura: ~\${minutes} min\`
    );
  });

  update();
}

export function deactivate() {}
`,
      "README.md": `# Word, Char & Reading Metrics

Muestra métricas en vivo dentro de la barra de estado de **PulsoEditor**.

## Funciones
- Conteo en tiempo real de palabras y caracteres.
- Tiempo estimado de lectura (~200 palabras/min).
- Comando \`Word Count: Mostrar estadísticas del documento\` (\`Ctrl+Shift+W\`).
`,
    },
    downloads: 940,
    verified: true,
  },
  {
    manifest: {
      name: "json-pretty",
      displayName: "JSON Pretty, Sort & Validator",
      version: "1.3.0",
      description:
        "Formatea JSON con 2 espacios, minifica, ordena claves alfabéticamente y valida errores de sintaxis en un clic.",
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Formatters",
      tags: ["json", "formatter", "validator", "sort"],
      license: "MIT",
      icon: "✨",
      activationEvents: ["onLanguage:json"],
      permissions: ["editor:read", "editor:write", "commands:register"],
      preview: {
        kind: "formatter",
        tagline: "Formatea, ordena claves o minifica cualquier JSON al instante",
        sampleLanguage: "json",
        sampleCode: `{"version":"1.0.0","editor":"PulsoEditor","features":["themes","preview","security"],"active":true}`,
        sampleOutput: `{\n  "active": true,\n  "editor": "PulsoEditor",\n  "features": [\n    "themes",\n    "preview",\n    "security"\n  ],\n  "version": "1.0.0"\n}`,
        demoActionLabel: "Formatear y ordenar JSON",
      },
      contributes: {
        commands: [
          {
            command: "pulso-team.json-pretty.format",
            title: "JSON: Formatear documento (2 espacios)",
            keybinding: "Ctrl+Shift+J",
          },
          {
            command: "pulso-team.json-pretty.sortKeys",
            title: "JSON: Formatear y ordenar claves A-Z",
          },
          {
            command: "pulso-team.json-pretty.minify",
            title: "JSON: Minificar documento",
          },
        ],
      },
    },
    files: {
      "index.js": `function sortDeep(value) {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((acc, k) => {
        acc[k] = sortDeep(value[k]);
        return acc;
      }, {});
  }
  return value;
}

export function activate(ctx) {
  ctx.commands.register("pulso-team.json-pretty.format", () => {
    try {
      const parsed = JSON.parse(ctx.editor.getText());
      ctx.editor.setText(JSON.stringify(parsed, null, 2));
      ctx.ui.showNotification("JSON formateado correctamente.");
    } catch (err) {
      ctx.ui.showNotification("JSON inválido: " + err.message, "error");
    }
  });

  ctx.commands.register("pulso-team.json-pretty.sortKeys", () => {
    try {
      const parsed = JSON.parse(ctx.editor.getText());
      ctx.editor.setText(JSON.stringify(sortDeep(parsed), null, 2));
      ctx.ui.showNotification("JSON formateado y ordenado A-Z.");
    } catch (err) {
      ctx.ui.showNotification("JSON inválido: " + err.message, "error");
    }
  });

  ctx.commands.register("pulso-team.json-pretty.minify", () => {
    try {
      const parsed = JSON.parse(ctx.editor.getText());
      ctx.editor.setText(JSON.stringify(parsed));
      ctx.ui.showNotification("JSON minificado.");
    } catch (err) {
      ctx.ui.showNotification("JSON inválido: " + err.message, "error");
    }
  });
}

export function deactivate() {}
`,
      "README.md": `# JSON Pretty, Sort & Validator

Herramienta esencial para trabajar con archivos JSON en **PulsoEditor**.

## Comandos
- \`JSON: Formatear documento (2 espacios)\` (\`Ctrl+Shift+J\`)
- \`JSON: Formatear y ordenar claves A-Z\`
- \`JSON: Minificar documento\`
`,
    },
    downloads: 1420,
    verified: true,
  },
  {
    manifest: {
      name: "todo-tracker",
      displayName: "TODO, FIXME & NOTE Tracker",
      version: "1.0.0",
      description:
        "Detecta comentarios TODO, FIXME, HACK y NOTE en tu archivo activo, los cuenta en la barra de estado y te lista sus líneas.",
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Productivity",
      tags: ["todo", "fixme", "comments", "tasks"],
      license: "MIT",
      icon: "📝",
      activationEvents: ["*"],
      permissions: ["editor:read", "statusbar:write", "commands:register"],
      preview: {
        kind: "statusbar",
        tagline: "Nunca pierdas un pendiente dentro de tu código",
        sampleLanguage: "typescript",
        sampleCode: `function connectRegistry(url: string) {\n  // TODO: agregar reintento automático con backoff\n  const timeout = 5000;\n  // FIXME: validar formato de URL antes de conectar\n  return fetch(url);\n}`,
        statusBarText: "2 pendientes (1 TODO · 1 FIXME)",
        demoActionLabel: "Escanear TODOs ahora",
      },
      contributes: {
        commands: [
          {
            command: "pulso-team.todo-tracker.scan",
            title: "TODO Tracker: Listar pendientes del archivo",
            keybinding: "Ctrl+Shift+T",
          },
        ],
        statusBar: [
          {
            id: "pulso-team.todo-tracker.badge",
            alignment: "left",
            text: "0 pendientes",
          },
        ],
      },
    },
    files: {
      "index.js": `export function activate(ctx) {
  const badge = ctx.statusBar.createItem({
    id: "pulso-team.todo-tracker.badge",
    alignment: "left",
    text: "0 pendientes",
  });

  const scan = () => {
    const lines = (ctx.editor.getText() || "").split("\\n");
    const items = [];
    lines.forEach((line, idx) => {
      const m = line.match(/\\b(TODO|FIXME|HACK|NOTE)\\b[:\\s-]*(.*)/i);
      if (m) {
        items.push({ tag: m[1].toUpperCase(), line: idx + 1, text: m[2].trim() });
      }
    });
    badge.setText(items.length === 1 ? "1 pendiente" : \`\${items.length} pendientes\`);
    return items;
  };

  ctx.editor.onDidChangeText(scan);

  ctx.commands.register("pulso-team.todo-tracker.scan", () => {
    const items = scan();
    if (items.length === 0) {
      ctx.ui.showNotification("No se encontraron comentarios TODO/FIXME en este archivo.");
      return;
    }
    const summary = items.map((i) => \`L\${i.line} [\${i.tag}] \${i.text}\`).join(" | ");
    ctx.ui.showNotification(\`\${items.length} encontrados → \${summary}\`);
  });

  scan();
}

export function deactivate() {}
`,
      "README.md": `# TODO, FIXME & NOTE Tracker

Rastrea automáticamente tus notas técnicas dentro del código en **PulsoEditor**.

## Etiquetas soportadas
- \`TODO\`
- \`FIXME\`
- \`HACK\`
- \`NOTE\`
`,
    },
    downloads: 780,
    verified: true,
  },
  {
    manifest: {
      name: "case-toolkit",
      displayName: "Code Case & Lines Toolkit",
      version: "1.0.0",
      description:
        "Convierte identificadores entre camelCase, snake_case y kebab-case, ordena líneas alfabéticamente y elimina duplicados.",
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Tools",
      tags: ["text", "case", "sort", "dedupe"],
      license: "MIT",
      icon: "🔤",
      activationEvents: ["*"],
      permissions: ["editor:read", "editor:write", "commands:register"],
      preview: {
        kind: "formatter",
        tagline: "Transforma texto, ordena líneas y elimina repetidos en segundos",
        sampleLanguage: "plaintext",
        sampleCode: `pulso_editor_theme\nuser_profile_id\npulso_editor_theme\napi_token_hash`,
        sampleOutput: `apiTokenHash\npulsoEditorTheme\nuserProfileId`,
        demoActionLabel: "Ordenar, deduplicar y camelCase",
      },
      contributes: {
        commands: [
          {
            command: "pulso-team.case-toolkit.sortUnique",
            title: "Text: Ordenar líneas y eliminar duplicados",
          },
          {
            command: "pulso-team.case-toolkit.toCamel",
            title: "Text: Convertir líneas a camelCase",
          },
          {
            command: "pulso-team.case-toolkit.toSnake",
            title: "Text: Convertir líneas a snake_case",
          },
        ],
      },
    },
    files: {
      "index.js": `function toWords(str) {
  return str
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\\s+/)
    .filter(Boolean);
}

export function activate(ctx) {
  ctx.commands.register("pulso-team.case-toolkit.sortUnique", () => {
    const lines = (ctx.editor.getText() || "").split("\\n");
    const unique = Array.from(new Set(lines.map((l) => l.trim()).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );
    ctx.editor.setText(unique.join("\\n"));
    ctx.ui.showNotification(\`Listo: \${unique.length} líneas únicas ordenadas.\`);
  });

  ctx.commands.register("pulso-team.case-toolkit.toCamel", () => {
    const result = (ctx.editor.getText() || "")
      .split("\\n")
      .map((line) => {
        const w = toWords(line);
        if (!w.length) return "";
        return w
          .map((part, idx) =>
            idx === 0
              ? part.toLowerCase()
              : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
          )
          .join("");
      })
      .join("\\n");
    ctx.editor.setText(result);
    ctx.ui.showNotification("Convertido a camelCase.");
  });

  ctx.commands.register("pulso-team.case-toolkit.toSnake", () => {
    const result = (ctx.editor.getText() || "")
      .split("\\n")
      .map((line) => toWords(line).map((w) => w.toLowerCase()).join("_"))
      .join("\\n");
    ctx.editor.setText(result);
    ctx.ui.showNotification("Convertido a snake_case.");
  });
}

export function deactivate() {}
`,
      "README.md": `# Code Case & Lines Toolkit

Utilidades rápidas de manipulación de texto y líneas para **PulsoEditor**.

## Comandos
- Ordenar líneas A-Z y eliminar duplicados.
- Convertir a \`camelCase\`.
- Convertir a \`snake_case\`.
`,
    },
    downloads: 615,
    verified: true,
  },
  {
    manifest: {
      name: "base64-url-codec",
      displayName: "Base64 & URL Encoder/Decoder",
      version: "1.0.0",
      description:
        "Codifica y decodifica texto en Base64 o URL-encode directamente dentro de PulsoEditor sin salir a páginas externas.",
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Tools",
      tags: ["base64", "url", "encode", "decode"],
      license: "MIT",
      icon: "🔐",
      activationEvents: ["*"],
      permissions: ["editor:read", "editor:write", "commands:register"],
      preview: {
        kind: "formatter",
        tagline: "Codifica/decodifica Base64 y URLs offline dentro del editor",
        sampleLanguage: "plaintext",
        sampleCode: `Hola PulsoEditor! Extensiones seguras v1`,
        sampleOutput: `SG9sYSBQdWxzb0VkaXRvciEgRXh0ZW5zaW9uZXMgc2VndXJhcyB2MQ==`,
        demoActionLabel: "Codificar a Base64",
      },
      contributes: {
        commands: [
          {
            command: "pulso-team.base64-url-codec.encodeBase64",
            title: "Codec: Codificar a Base64",
          },
          {
            command: "pulso-team.base64-url-codec.decodeBase64",
            title: "Codec: Decodificar desde Base64",
          },
          {
            command: "pulso-team.base64-url-codec.encodeUrl",
            title: "Codec: Codificar URL (encodeURIComponent)",
          },
          {
            command: "pulso-team.base64-url-codec.decodeUrl",
            title: "Codec: Decodificar URL (decodeURIComponent)",
          },
        ],
      },
    },
    files: {
      "index.js": `export function activate(ctx) {
  ctx.commands.register("pulso-team.base64-url-codec.encodeBase64", () => {
    try {
      const text = ctx.editor.getText() || "";
      const encoded = btoa(unescape(encodeURIComponent(text)));
      ctx.editor.setText(encoded);
      ctx.ui.showNotification("Texto codificado a Base64.");
    } catch (err) {
      ctx.ui.showNotification("Error al codificar Base64: " + err.message, "error");
    }
  });

  ctx.commands.register("pulso-team.base64-url-codec.decodeBase64", () => {
    try {
      const text = (ctx.editor.getText() || "").trim();
      const decoded = decodeURIComponent(escape(atob(text)));
      ctx.editor.setText(decoded);
      ctx.ui.showNotification("Base64 decodificado.");
    } catch (err) {
      ctx.ui.showNotification("Base64 inválido: " + err.message, "error");
    }
  });

  ctx.commands.register("pulso-team.base64-url-codec.encodeUrl", () => {
    ctx.editor.setText(encodeURIComponent(ctx.editor.getText() || ""));
    ctx.ui.showNotification("Texto codificado para URL.");
  });

  ctx.commands.register("pulso-team.base64-url-codec.decodeUrl", () => {
    try {
      ctx.editor.setText(decodeURIComponent(ctx.editor.getText() || ""));
      ctx.ui.showNotification("URL decodificada.");
    } catch (err) {
      ctx.ui.showNotification("URL inválida: " + err.message, "error");
    }
  });
}

export function deactivate() {}
`,
      "README.md": `# Base64 & URL Encoder/Decoder

Codifica y decodifica cadenas Base64 y URLs localmente sin depender de sitios web externos.
`,
    },
    downloads: 520,
    verified: true,
  },
  {
    manifest: {
      name: "line-cleaner",
      displayName: "Smart Code & Log Cleaner",
      version: "1.0.0",
      description:
        "Limpia espacios al final de línea, colapsa saltos de línea repetidos y elimina líneas de console.log() antes de hacer commit.",
      publisher: "pulso-team",
      main: "index.js",
      engines: { pulso: ">=0.1.0" },
      category: "Formatters",
      tags: ["clean", "console", "whitespace", "refactor"],
      license: "MIT",
      icon: "🧹",
      activationEvents: ["*"],
      permissions: ["editor:read", "editor:write", "commands:register"],
      preview: {
        kind: "formatter",
        tagline: "Deja tu código limpio antes de cada commit",
        sampleLanguage: "javascript",
        sampleCode: `function saveUser(user) {   \n  console.log("debug user:", user);\n\n\n  return { ok: true, id: user.id };  \n}`,
        sampleOutput: `function saveUser(user) {\n\n  return { ok: true, id: user.id };\n}`,
        demoActionLabel: "Limpiar código y console.log",
      },
      contributes: {
        commands: [
          {
            command: "pulso-team.line-cleaner.cleanWhitespace",
            title: "Cleaner: Eliminar espacios sobrantes y líneas vacías",
          },
          {
            command: "pulso-team.line-cleaner.removeConsoleLogs",
            title: "Cleaner: Eliminar líneas con console.log()",
          },
        ],
      },
    },
    files: {
      "index.js": `export function activate(ctx) {
  ctx.commands.register("pulso-team.line-cleaner.cleanWhitespace", () => {
    const cleaned = (ctx.editor.getText() || "")
      .split("\\n")
      .map((l) => l.trimEnd())
      .join("\\n")
      .replace(/\\n{3,}/g, "\\n\\n")
      .trimEnd();
    ctx.editor.setText(cleaned + "\\n");
    ctx.ui.showNotification("Espacios y líneas vacías limpiados.");
  });

  ctx.commands.register("pulso-team.line-cleaner.removeConsoleLogs", () => {
    const lines = (ctx.editor.getText() || "").split("\\n");
    const filtered = lines.filter((l) => !/^\\s*console\\.log\\s*\\(.*\\);?\\s*$/.test(l));
    const removed = lines.length - filtered.length;
    ctx.editor.setText(filtered.join("\\n"));
    ctx.ui.showNotification(\`Se eliminaron \${removed} líneas de console.log().\`);
  });
}

export function deactivate() {}
`,
      "README.md": `# Smart Code & Log Cleaner

Prepara tus archivos JS/TS antes de subir cambios eliminando espacios sobrantes y \`console.log()\` olvidados.
`,
    },
    downloads: 490,
    verified: true,
  },

  // =========================================================================
  // 5 THEMES COMPLETOS PARA PULSOEDITOR (CON PALETA COMPLETA + PREVIEW)
  // =========================================================================
  makeThemeExtension({
    name: "midnight-neon-theme",
    displayName: "Midnight Neon",
    themeId: "pulso-midnight-neon",
    label: "Midnight Neon",
    description:
      "Tema oscuro índigo profundo con acentos violeta eléctrico y sintaxis esmeralda de alto contraste.",
    icon: "🌌",
    tags: ["theme", "dark", "neon", "indigo"],
    downloads: 1850,
    base: "vs-dark",
    uiTheme: "pulso-dark",
    palette: {
      background: "#0b0e17",
      sidebar: "#070910",
      panel: "#131829",
      foreground: "#e2e8f0",
      accent: "#818cf8",
      selection: "#312e81",
      keyword: "#c084fc",
      string: "#34d399",
      func: "#60a5fa",
      number: "#fbbf24",
      comment: "#64748b",
    },
  }),
  makeThemeExtension({
    name: "dracula-pulse-theme",
    displayName: "Dracula Pulse",
    themeId: "pulso-dracula-pulse",
    label: "Dracula Pulse",
    description:
      "Inspirado en Dracula: fondo carbón-púrpura con rosa neón, verde menta y cian vibrante para sesiones nocturnas.",
    icon: "🧛",
    tags: ["theme", "dark", "dracula", "purple"],
    downloads: 1620,
    base: "vs-dark",
    uiTheme: "pulso-dark",
    palette: {
      background: "#282a36",
      sidebar: "#21222c",
      panel: "#343746",
      foreground: "#f8f8f2",
      accent: "#bd93f9",
      selection: "#44475a",
      keyword: "#ff79c6",
      string: "#f1fa8c",
      func: "#50fa7b",
      number: "#bd93f9",
      comment: "#6272a4",
    },
  }),
  makeThemeExtension({
    name: "nord-frost-theme",
    displayName: "Nord Frost",
    themeId: "pulso-nord-frost",
    label: "Nord Frost",
    description:
      "Paleta nórdica en tonos azul hielo y pizarra suave, diseñada para reducir fatiga visual durante horas de código.",
    icon: "❄️",
    tags: ["theme", "dark", "nord", "minimal"],
    downloads: 1340,
    base: "vs-dark",
    uiTheme: "pulso-dark",
    palette: {
      background: "#2e3440",
      sidebar: "#242933",
      panel: "#3b4252",
      foreground: "#eceff4",
      accent: "#88c0d0",
      selection: "#434c5e",
      keyword: "#81a1c1",
      string: "#a3be8c",
      func: "#88c0d0",
      number: "#b48ead",
      comment: "#616e88",
    },
  }),
  makeThemeExtension({
    name: "solarized-light-theme",
    displayName: "Solarized Warm Light",
    themeId: "pulso-solarized-light",
    label: "Solarized Warm Light",
    description:
      "Tema claro cálido tipo papel crema con contraste equilibrado para programar cómodamente con luz natural.",
    icon: "☀️",
    tags: ["theme", "light", "solarized", "daylight"],
    downloads: 910,
    base: "vs",
    uiTheme: "pulso-light",
    palette: {
      background: "#fdf6e3",
      sidebar: "#eee8d5",
      panel: "#f5efdc",
      foreground: "#475569",
      accent: "#268bd2",
      selection: "#d6d0be",
      keyword: "#859900",
      string: "#2aa198",
      func: "#268bd2",
      number: "#d33682",
      comment: "#93a1a1",
      isLight: true,
    },
  }),
  makeThemeExtension({
    name: "emerald-matrix-theme",
    displayName: "Emerald Terminal",
    themeId: "pulso-emerald-terminal",
    label: "Emerald Terminal",
    description:
      "Estética hacker minimalista: negro profundo con verde esmeralda brillante, cian y ámbar nítido.",
    icon: "💚",
    tags: ["theme", "dark", "terminal", "green"],
    downloads: 1120,
    base: "vs-dark",
    uiTheme: "pulso-dark",
    palette: {
      background: "#07100c",
      sidebar: "#040a07",
      panel: "#0e1d16",
      foreground: "#d1fae5",
      accent: "#10b981",
      selection: "#064e3b",
      keyword: "#34d399",
      string: "#fde68a",
      func: "#2dd4bf",
      number: "#fb923c",
      comment: "#4b7a68",
    },
  }),
];
