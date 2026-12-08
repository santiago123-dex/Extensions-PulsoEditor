import type { ExtensionManifest } from "./manifest";

export interface ThemePreviewPalette {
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
}

export interface ExtensionPreviewData {
  kind: "theme" | "formatter" | "statusbar" | "command";
  tagline?: string;
  sampleLanguage: string;
  sampleCode?: string;
  sampleOutput?: string;
  statusBarText?: string;
  notificationText?: string;
  demoActionLabel?: string;
  themeColors?: ThemePreviewPalette;
  commands: Array<{ command: string; title: string; keybinding?: string }>;
}

export function buildPreviewFromManifest(
  manifest: ExtensionManifest | Record<string, unknown> | null
): ExtensionPreviewData {
  if (!manifest) {
    return { kind: "command", sampleLanguage: "typescript", commands: [] };
  }

  const m = manifest as Partial<ExtensionManifest>;
  const commands = m.contributes?.commands ?? [];
  const p = m.preview;

  if (p) {
    return {
      kind: p.kind || (m.category === "Themes" ? "theme" : "command"),
      tagline: p.tagline,
      sampleLanguage: p.sampleLanguage || "typescript",
      sampleCode: p.sampleCode,
      sampleOutput: p.sampleOutput,
      statusBarText: p.statusBarText,
      notificationText: p.notificationText,
      demoActionLabel: p.demoActionLabel,
      themeColors: p.themeColors,
      commands,
    };
  }

  // Fallback automatic preview derived from contributes/category
  const isTheme = m.category === "Themes" || (m.contributes?.themes?.length ?? 0) > 0;
  const hasStatusBar = (m.contributes?.statusBar?.length ?? 0) > 0;

  return {
    kind: isTheme ? "theme" : hasStatusBar ? "statusbar" : "command",
    sampleLanguage: "typescript",
    statusBarText: m.contributes?.statusBar?.[0]?.text,
    commands,
  };
}
