"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  KeyRound,
  LogOut,
  Plus,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { PERMISSION_CATALOG } from "@/lib/permissions";

interface User {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role?: string;
}

interface ApiTokenItem {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: string;
}

interface MyExtension {
  id: string;
  displayName: string;
  latestVersion: string;
  status: string;
  reviewNotes?: string | null;
  riskLevel?: string;
  downloads: number;
  category: string;
}

const TEMPLATES = [
  {
    id: "command",
    label: "Comando rápido",
    name: "saludo-rapido",
    displayName: "Saludo Rápido",
    description: "Agrega un comando en PulsoEditor que muestra una notificación con el conteo de líneas.",
    category: "Tools",
    icon: "⚡",
    permissions: ["editor:read", "commands:register"],
    code: `export function activate(ctx) {
  ctx.commands.register("saludo-rapido.run", () => {
    const text = ctx.editor.getText() || "";
    const lines = text ? text.split("\\n").length : 0;
    ctx.ui.showNotification(\`Tu archivo tiene \${lines} líneas.\`);
  });
}

export function deactivate() {}
`,
  },
  {
    id: "formatter",
    label: "Transformador de texto",
    name: "limpiar-espacios",
    displayName: "Limpiar Espacios Finales",
    description: "Elimina espacios sobrantes al final de cada línea del archivo abierto.",
    category: "Formatters",
    icon: "✨",
    permissions: ["editor:read", "editor:write", "commands:register"],
    code: `export function activate(ctx) {
  ctx.commands.register("limpiar-espacios.trim", () => {
    const text = ctx.editor.getText() || "";
    const cleaned = text.split("\\n").map((l) => l.trimEnd()).join("\\n");
    ctx.editor.setText(cleaned);
    ctx.ui.showNotification("Espacios finales eliminados.");
  });
}

export function deactivate() {}
`,
  },
  {
    id: "statusbar",
    label: "Indicador en barra",
    name: "contador-caracteres",
    displayName: "Contador de Caracteres",
    description: "Muestra en la barra de estado cuántos caracteres tiene el documento actual.",
    category: "Productivity",
    icon: "📊",
    permissions: ["editor:read", "statusbar:write"],
    code: `export function activate(ctx) {
  const item = ctx.statusBar.createItem({
    id: "contador-caracteres.item",
    alignment: "right",
    text: "0 chars",
  });

  const update = () => {
    const len = (ctx.editor.getText() || "").length;
    item.setText(\`\${len} chars\`);
  };

  ctx.editor.onDidChangeText(update);
  update();
}

export function deactivate() {}
`,
  },
];

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  // Auth form
  const [identifier, setIdentifier] = useState("pulso-team");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("pulso-demo-pass");
  const [authError, setAuthError] = useState("");

  // Tokens & Extensions
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [tokenName, setTokenName] = useState("");
  const [newRawToken, setNewRawToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [myExtensions, setMyExtensions] = useState<MyExtension[]>([]);

  // Guided Publish Form
  const [advancedMode, setAdvancedMode] = useState(false);
  const [extSlug, setExtSlug] = useState(TEMPLATES[0].name);
  const [extDisplayName, setExtDisplayName] = useState(TEMPLATES[0].displayName);
  const [extVersion, setExtVersion] = useState("1.0.0");
  const [extDescription, setExtDescription] = useState(TEMPLATES[0].description);
  const [extCategory, setExtCategory] = useState(TEMPLATES[0].category);
  const [extIcon, setExtIcon] = useState(TEMPLATES[0].icon);
  const [extPermissions, setExtPermissions] = useState<string[]>(TEMPLATES[0].permissions);
  const [codeText, setCodeText] = useState(TEMPLATES[0].code);
  const [readmeText, setReadmeText] = useState("# Mi extensión\n\nDescribe brevemente cómo usarla.");
  const [rawManifestText, setRawManifestText] = useState("");
  const [publishStatus, setPublishStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [publishing, setPublishing] = useState(false);

  const buildManifestObject = () => ({
    name: extSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-"),
    displayName: extDisplayName.trim(),
    version: extVersion.trim(),
    description: extDescription.trim(),
    main: "index.js",
    category: extCategory,
    icon: extIcon.trim() || "🧩",
    permissions: extPermissions,
    tags: [extCategory.toLowerCase()],
  });

  const applyTemplate = (tpl: (typeof TEMPLATES)[number]) => {
    setExtSlug(tpl.name);
    setExtDisplayName(tpl.displayName);
    setExtDescription(tpl.description);
    setExtCategory(tpl.category);
    setExtIcon(tpl.icon);
    setExtPermissions(tpl.permissions);
    setCodeText(tpl.code);
    setPublishStatus(null);
  };

  const togglePermission = (permId: string) => {
    setExtPermissions((prev) =>
      prev.includes(permId) ? prev.filter((p) => p !== permId) : [...prev, permId]
    );
  };

  const loadAccountData = async () => {
    const [tokRes, extRes] = await Promise.all([
      fetch("/api/v1/tokens"),
      fetch("/api/v1/extensions?mine=true"),
    ]);
    if (tokRes.ok) {
      const d = await tokRes.json();
      setTokens(d.tokens || []);
    }
    if (extRes.ok) {
      const d = await extRes.json();
      setMyExtensions(d.extensions || []);
    }
  };

  useEffect(() => {
    fetch("/api/v1/auth/me")
      .then((r) => r.json())
      .then(async (d) => {
        if (d.user) {
          setUser(d.user);
          await loadAccountData();
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const endpoint =
      authMode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
    const payload =
      authMode === "login"
        ? { identifier, password }
        : { username, displayName, email, password };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || "Error de autenticación");
      return;
    }
    setUser(data.user);
    await loadAccountData();
  };

  const handleLogout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setUser(null);
    setTokens([]);
    setMyExtensions([]);
    setNewRawToken(null);
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    const res = await fetch("/api/v1/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: tokenName.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setNewRawToken(data.rawToken);
      setTokenName("");
      await loadAccountData();
    }
  };

  const handleRevokeToken = async (id: string) => {
    await fetch(`/api/v1/tokens/${id}`, { method: "DELETE" });
    await loadAccountData();
  };

  const handlePublishCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishStatus(null);
    setPublishing(true);
    try {
      const manifest = advancedMode ? JSON.parse(rawManifestText) : buildManifestObject();
      const mainFile = manifest.main || "index.js";
      const res = await fetch("/api/v1/extensions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manifest,
          files: {
            [mainFile]: codeText,
            "README.md": readmeText,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPublishStatus({ ok: false, msg: data.error || "No se pudo enviar la extensión" });
      } else {
        setPublishStatus({
          ok: true,
          msg: `Enviada ${data.extension.id}@${data.extension.version} a revisión de seguridad (Riesgo detectado: ${data.securityScan?.riskLevel || "LOW"}). Aparecerá en el Marketplace cuando sea aprobada.`,
        });
        await loadAccountData();
      }
    } catch (err) {
      setPublishStatus({
        ok: false,
        msg: err instanceof Error ? err.message : "Revisa los campos o el JSON del manifest",
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteExtension = async (id: string) => {
    if (!confirm(`¿Eliminar permanentemente ${id}?`)) return;
    await fetch(`/api/v1/extensions/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAccountData();
  };

  const statusBadge = (status: string) => {
    if (status === "APPROVED") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
          <CheckCircle2 className="h-3 w-3" /> Aprobada
        </span>
      );
    }
    if (status === "REJECTED") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[11px] font-medium text-red-300">
          <XCircle className="h-3 w-3" /> Rechazada
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium text-amber-300">
        <Clock className="h-3 w-3" /> En revisión
      </span>
    );
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-pulso-surface border border-pulso-border" />;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-pulso-border bg-pulso-surface p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Subir extensión</h1>
          <p className="text-sm text-slate-400 mt-1">
            Inicia sesión para subir tus extensiones a revisión o gestionar tus tokens del CLI.
          </p>
        </div>

        <div className="flex rounded-lg bg-pulso-bg p-1 border border-pulso-border">
          <button
            onClick={() => setAuthMode("login")}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
              authMode === "login" ? "bg-indigo-600 text-white" : "text-slate-400"
            }`}
          >
            Iniciar sesión
          </button>
          <button
            onClick={() => setAuthMode("register")}
            className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${
              authMode === "register" ? "bg-indigo-600 text-white" : "text-slate-400"
            }`}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          {authMode === "login" ? (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Usuario o Email
              </label>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Usuario (solo minúsculas y guiones, ej. mi-equipo)
                </label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="mi-equipo"
                  required
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nombre visible
                </label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Mi Equipo"
                  required
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {authError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {authError}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
          >
            {authMode === "login" ? "Entrar" : "Crear cuenta"}
          </button>
        </form>

        <div className="rounded-lg border border-pulso-border bg-pulso-bg p-3 text-xs text-slate-400">
          Cuenta Admin demo: <code className="text-indigo-300">pulso-team</code> /{" "}
          <code className="text-indigo-300">pulso-demo-pass</code>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-pulso-border bg-pulso-surface p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">{user.displayName}</h1>
              {user.role === "ADMIN" && (
                <span className="rounded-full bg-indigo-500/20 border border-indigo-500/40 px-2 py-0.5 text-[11px] font-semibold text-indigo-300">
                  Admin Revisor
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Tus extensiones se publicarán como <code className="text-indigo-300">{user.username}.*</code>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {user.role === "ADMIN" && (
            <Link
              href="/review"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <ShieldCheck className="h-4 w-4" /> Ir a Revisar Extensiones
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-pulso-border bg-pulso-panel px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <LogOut className="h-4 w-4" /> Salir
          </button>
        </div>
      </div>

      {/* Guided Publish Form */}
      <section className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Code2 className="h-5 w-5 text-indigo-400" />
              Enviar nueva extensión a revisión
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Completa los datos básicos y pega tu código. Pasará a la bandeja de revisión antes de aparecer en PulsoEditor.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!advancedMode) {
                setRawManifestText(JSON.stringify(buildManifestObject(), null, 2));
              }
              setAdvancedMode(!advancedMode);
            }}
            className="rounded-lg border border-pulso-border bg-pulso-bg px-3 py-1.5 text-xs text-slate-300 hover:text-white"
          >
            {advancedMode ? "← Volver a formulario guiado" : "Modo avanzado (manifest.json)"}
          </button>
        </div>

        {/* Starter Templates */}
        {!advancedMode && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" /> Plantillas rápidas:
            </span>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="rounded-full border border-pulso-border bg-pulso-bg px-3 py-1 text-xs text-slate-200 hover:border-indigo-500 transition"
              >
                {tpl.icon} {tpl.label}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handlePublishCode} className="space-y-5">
          {!advancedMode ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nombre visible de la extensión
                </label>
                <input
                  value={extDisplayName}
                  onChange={(e) => setExtDisplayName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Identificador (slug)
                  </label>
                  <input
                    value={extSlug}
                    onChange={(e) => setExtSlug(e.target.value)}
                    required
                    className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Versión</label>
                  <input
                    value={extVersion}
                    onChange={(e) => setExtVersion(e.target.value)}
                    required
                    className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm font-mono text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  ¿Qué hace tu extensión? (descripción clara)
                </label>
                <input
                  value={extDescription}
                  onChange={(e) => setExtDescription(e.target.value)}
                  required
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Categoría</label>
                <select
                  value={extCategory}
                  onChange={(e) => setExtCategory(e.target.value)}
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Tools">Herramientas (Tools)</option>
                  <option value="Productivity">Productividad (Productivity)</option>
                  <option value="Formatters">Formateadores (Formatters)</option>
                  <option value="Themes">Temas (Themes)</option>
                  <option value="Languages">Lenguajes (Languages)</option>
                  <option value="Snippets">Snippets</option>
                  <option value="AI">IA (AI)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Ícono (emoji)</label>
                <input
                  value={extIcon}
                  onChange={(e) => setExtIcon(e.target.value)}
                  className="w-full rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {/* Readable Permissions Checkboxes */}
              <div className="md:col-span-2 space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Permisos que necesita tu extensión
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {PERMISSION_CATALOG.slice(0, 8).map((perm) => {
                    const checked = extPermissions.includes(perm.id);
                    return (
                      <label
                        key={perm.id}
                        className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition ${
                          checked
                            ? "border-indigo-500 bg-indigo-500/10"
                            : "border-pulso-border bg-pulso-bg hover:border-slate-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePermission(perm.id)}
                          className="mt-0.5 accent-indigo-500"
                        />
                        <div>
                          <div className="font-medium text-white">{perm.label}</div>
                          <div className="text-[11px] text-slate-400">{perm.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-mono text-slate-300 mb-1.5">manifest.json</label>
              <textarea
                rows={12}
                value={rawManifestText}
                onChange={(e) => setRawManifestText(e.target.value)}
                className="w-full rounded-xl border border-pulso-border bg-black/60 p-3 font-mono text-xs text-indigo-200 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-mono text-slate-300 mb-1.5">
              Código de la extensión (index.js)
            </label>
            <textarea
              rows={11}
              value={codeText}
              onChange={(e) => setCodeText(e.target.value)}
              className="w-full rounded-xl border border-pulso-border bg-black/60 p-3 font-mono text-xs text-emerald-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Instrucciones de uso (README.md opcional)
            </label>
            <textarea
              rows={2}
              value={readmeText}
              onChange={(e) => setReadmeText(e.target.value)}
              className="w-full rounded-xl border border-pulso-border bg-black/60 p-3 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {publishStatus && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                publishStatus.ok
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                  : "border-red-500/40 bg-red-500/10 text-red-200"
              }`}
            >
              {publishStatus.msg}
            </div>
          )}

          <button
            type="submit"
            disabled={publishing}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
          >
            <Rocket className="h-4 w-4" />
            {publishing ? "Enviando..." : "Enviar extensión a revisión"}
          </button>
        </form>
      </section>

      {/* My Extensions + CLI Tokens */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-white">
            Tus Extensiones ({myExtensions.length})
          </h2>
          {myExtensions.length === 0 ? (
            <p className="text-xs text-slate-400">Aún no has enviado ninguna extensión.</p>
          ) : (
            <div className="space-y-2.5">
              {myExtensions.map((ext) => (
                <div
                  key={ext.id}
                  className="rounded-xl border border-pulso-border bg-pulso-bg p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        href={`/extensions/${encodeURIComponent(ext.id)}`}
                        className="text-sm font-semibold text-white hover:text-indigo-300"
                      >
                        {ext.displayName}
                      </Link>
                      {statusBadge(ext.status)}
                    </div>
                    <button
                      onClick={() => handleDeleteExtension(ext.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                      title="Eliminar extensión"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="text-xs font-mono text-slate-400">
                    {ext.id} · v{ext.latestVersion} · {ext.downloads} descargas
                  </div>
                  {ext.reviewNotes && (
                    <div className="text-xs text-slate-300 bg-pulso-surface rounded-lg px-2.5 py-1.5 border border-pulso-border">
                      <strong>Nota del revisor:</strong> {ext.reviewNotes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* API Tokens */}
        <section className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-400" />
            <h2 className="text-base font-bold text-white">Tokens para subir desde terminal (CLI)</h2>
          </div>
          <p className="text-xs text-slate-400">
            Genera un token si prefieres subir tus extensiones usando <code>pulso publish</code> desde tu terminal.
          </p>

          <form onSubmit={handleCreateToken} className="flex gap-2">
            <input
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Ej. Mi PC"
              className="flex-1 rounded-lg border border-pulso-border bg-pulso-bg px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" /> Crear
            </button>
          </form>

          {newRawToken && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-emerald-300">
                Guarda este token ahora (no se volverá a mostrar):
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 break-all rounded bg-black/50 px-2.5 py-1.5 text-xs text-white">
                  {newRawToken}
                </code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(newRawToken);
                    setCopiedToken(true);
                    setTimeout(() => setCopiedToken(false), 1500);
                  }}
                  className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white"
                >
                  {copiedToken ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {tokens.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg border border-pulso-border bg-pulso-bg px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-medium text-white">{t.name}</div>
                  <div className="font-mono text-slate-400">{t.tokenPrefix}</div>
                </div>
                <button
                  onClick={() => handleRevokeToken(t.id)}
                  className="text-slate-400 hover:text-red-400 p-1"
                  title="Revocar token"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
