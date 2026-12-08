import { z } from "zod";

export const EXTENSION_CATEGORIES = [
  "Tools",
  "Productivity",
  "Themes",
  "Languages",
  "Formatters",
  "Snippets",
  "AI",
  "Debuggers",
] as const;

export const ALLOWED_PERMISSIONS = [
  "editor:read",
  "editor:write",
  "commands:register",
  "statusbar:write",
  "theme:register",
  "filesystem:read",
  "filesystem:write",
  "network:fetch",
  "storage:local",
  "ui:panel",
] as const;

export const ManifestSchema = z.object({
  name: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "name must be lowercase alphanumeric with hyphens"),
  displayName: z.string().min(2).max(80),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+(-[a-zA-Z0-9.-]+)?$/, "version must be valid semver (e.g. 1.0.0)"),
  description: z.string().min(5).max(500),
  publisher: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "publisher must be lowercase alphanumeric with hyphens")
    .optional(),
  main: z.string().min(1).default("index.js"),
  engines: z
    .object({
      pulso: z.string().default(">=0.1.0"),
    })
    .optional(),
  category: z.string().default("Tools"),
  tags: z.array(z.string().max(30)).max(10).default([]),
  license: z.string().max(40).default("MIT"),
  repository: z.string().url().optional().or(z.literal("")),
  homepage: z.string().url().optional().or(z.literal("")),
  icon: z.string().max(200).optional(),
  activationEvents: z.array(z.string()).default(["*"]),
  permissions: z.array(z.string()).default(["editor:read"]),
  preview: z
    .object({
      kind: z.enum(["theme", "formatter", "statusbar", "command"]).default("command"),
      tagline: z.string().max(160).optional(),
      sampleLanguage: z.string().max(30).default("typescript"),
      sampleCode: z.string().max(4000).optional(),
      sampleOutput: z.string().max(4000).optional(),
      statusBarText: z.string().max(120).optional(),
      notificationText: z.string().max(240).optional(),
      demoActionLabel: z.string().max(80).optional(),
      themeColors: z
        .object({
          background: z.string(),
          sidebar: z.string(),
          panel: z.string(),
          foreground: z.string(),
          accent: z.string(),
          selection: z.string(),
          keyword: z.string(),
          string: z.string(),
          func: z.string(),
          number: z.string(),
          comment: z.string(),
          isLight: z.boolean().optional(),
        })
        .optional(),
    })
    .optional(),
  contributes: z
    .object({
      commands: z
        .array(
          z.object({
            command: z.string(),
            title: z.string(),
            keybinding: z.string().optional(),
          })
        )
        .optional(),
      themes: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            uiTheme: z.enum(["pulso-dark", "pulso-light"]).default("pulso-dark"),
            path: z.string(),
          })
        )
        .optional(),
      languages: z
        .array(
          z.object({
            id: z.string(),
            extensions: z.array(z.string()),
            aliases: z.array(z.string()).optional(),
          })
        )
        .optional(),
      statusBar: z
        .array(
          z.object({
            id: z.string(),
            alignment: z.enum(["left", "right"]).default("right"),
            text: z.string().optional(),
          })
        )
        .optional(),
    })
    .passthrough()
    .default({}),
});

export type ExtensionManifest = z.infer<typeof ManifestSchema>;
