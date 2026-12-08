"use client";

import { useEffect, useRef, useState } from "react";
import type { ExtensionPreviewData } from "@/lib/preview";
import { Check, Copy, Play, RotateCcw, Sparkles, Terminal } from "lucide-react";

interface LivePreviewProps {
  extensionId: string;
  displayName: string;
  preview?: ExtensionPreviewData;
  entryCode?: string;
  isApproved: boolean;
}

interface RegisteredCmd {
  id: string;
  title: string;
  handler: () => void;
}

export function ExtensionLivePreview({
  displayName,
  preview,
  entryCode,
  isApproved,
}: LivePreviewProps) {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [sampleTab, setSampleTab] = useState<"ts" | "json">("ts");

  // Interactive sandbox state for functional extensions
  const initialCode =
    preview?.sampleCode ||
    `// Escribe aquí para probar ${displayName}\nconst message = "Hola PulsoEditor";`;
  const [code, setCode] = useState(initialCode);
  const codeRef = useRef(code);
  codeRef.current = code;

  const [statusLeft, setStatusLeft] = useState<string>("PulsoEditor · Preview");
  const [statusRight, setStatusRight] = useState<string>(
    preview?.statusBarText || "UTF-8"
  );
  const [notification, setNotification] = useState<{
    text: string;
    level: string;
  } | null>(null);
  const [commands, setCommands] = useState<RegisteredCmd[]>([]);
  const listenersRef = useRef<Array<(text: string) => void>>([]);
  const [runtimeReady, setRuntimeReady] = useState(false);

  useEffect(() => {
    setCode(initialCode);
    setNotification(null);
  }, [initialCode]);

  // Mount approved non-theme extension in a lightweight browser sandbox for interactive preview
  useEffect(() => {
    if (!isApproved || !entryCode || preview?.kind === "theme") return;

    let active = true;
    let deactivateFn: (() => void) | undefined;
    listenersRef.current = [];
    const registered: RegisteredCmd[] = [];

    const ctx = {
      editor: {
        getText: () => codeRef.current,
        setText: (val: string) => {
          codeRef.current = val;
          setCode(val);
          listenersRef.current.forEach((fn) => fn(val));
        },
        onDidChangeText: (fn: (t: string) => void) => {
          listenersRef.current.push(fn);
          return () => {
            listenersRef.current = listenersRef.current.filter((f) => f !== fn);
          };
        },
      },
      commands: {
        register: (id: string, handler: () => void) => {
          const meta = preview?.commands?.find((c) => c.command === id);
          registered.push({
            id,
            title: meta?.title || id,
            handler,
          });
        },
      },
      statusBar: {
        createItem: (opts: { id: string; alignment?: "left" | "right"; text?: string }) => {
          const setVal = (text: string) => {
            if (opts.alignment === "left") setStatusLeft(text);
            else setStatusRight(text);
          };
          if (opts.text) setVal(opts.text);
          return {
            setText: setVal,
            dispose: () => {},
          };
        },
      },
      themes: {
        register: () => {},
      },
      ui: {
        showNotification: (text: string, level = "info") => {
          setNotification({ text, level });
        },
      },
    };

    const load = async () => {
      const blob = new Blob([entryCode], { type: "text/javascript" });
      const url = URL.createObjectURL(blob);
      try {
        const mod = await import(/* webpackIgnore: true */ url);
        if (!active) return;
        if (typeof mod.activate === "function") {
          await mod.activate(ctx);
        }
        deactivateFn = typeof mod.deactivate === "function" ? mod.deactivate : undefined;
        setCommands([...registered]);
        setRuntimeReady(true);
      } catch (err) {
        console.error("Preview sandbox error:", err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };

    load();
    return () => {
      active = false;
      try {
        deactivateFn?.();
      } catch {}
    };
  }, [entryCode, isApproved, preview]);

  if (!preview) return null;

  // =========================================================================
  // 1. THEME LIVE PREVIEW
  // =========================================================================
  if (preview.kind === "theme" && preview.themeColors) {
    const c = preview.themeColors;
    const swatches = [
      { label: "Fondo", hex: c.background },
      { label: "Sidebar", hex: c.sidebar },
      { label: "Acento", hex: c.accent },
      { label: "Keywords", hex: c.keyword },
      { label: "Strings", hex: c.string },
      { label: "Funciones", hex: c.func },
      { label: "Números", hex: c.number },
      { label: "Comentarios", hex: c.comment },
    ];

    const copyHex = (hex: string) => {
      navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      setTimeout(() => setCopiedHex(null), 1400);
    };

    return (
      <div className="space-y-4">
        <div
          className="overflow-hidden rounded-2xl border border-pulso-border shadow-2xl font-mono text-xs"
          style={{ backgroundColor: c.background, color: c.foreground }}
        >
          {/* Titlebar */}
          <div
            className="flex items-center justify-between px-4 py-2.5 border-b border-black/20"
            style={{ backgroundColor: c.sidebar }}
          >
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-rose-400/90" />
              <span className="h-3 w-3 rounded-full bg-amber-400/90" />
              <span className="h-3 w-3 rounded-full bg-emerald-400/90" />
              <span className="ml-2 text-[11px] opacity-80">PulsoEditor — {displayName}</span>
            </div>
            <div className="flex gap-1.5 text-[11px]">
              <button
                onClick={() => setSampleTab("ts")}
                className="rounded px-2.5 py-0.5 transition"
                style={{
                  backgroundColor: sampleTab === "ts" ? c.panel : "transparent",
                  color: sampleTab === "ts" ? c.accent : c.foreground,
                }}
              >
                editor.ts
              </button>
              <button
                onClick={() => setSampleTab("json")}
                className="rounded px-2.5 py-0.5 transition"
                style={{
                  backgroundColor: sampleTab === "json" ? c.panel : "transparent",
                  color: sampleTab === "json" ? c.accent : c.foreground,
                }}
              >
                manifest.json
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="grid grid-cols-12 min-h-[240px]">
            <div
              className="hidden sm:block sm:col-span-3 p-3.5 space-y-2 border-r border-black/20 text-[11px]"
              style={{ backgroundColor: c.sidebar }}
            >
              <div className="uppercase tracking-wider text-[10px] opacity-60">Explorer</div>
              <div className="rounded px-2 py-1 font-semibold" style={{ backgroundColor: c.panel, color: c.accent }}>
                ▸ src/editor.ts
              </div>
              <div className="px-2 py-0.5 opacity-75">manifest.json</div>
              <div className="px-2 py-0.5 opacity-75">theme.json</div>
              <div className="px-2 py-0.5 opacity-75">README.md</div>
            </div>

            <div className="col-span-12 sm:col-span-9 p-4 space-y-1 leading-6 overflow-x-auto">
              {sampleTab === "ts" ? (
                <>
                  <div>
                    <span className="mr-4 opacity-40 select-none">1</span>
                    <span style={{ color: c.comment }}>
                      {"// Vista previa en vivo del tema " + displayName}
                    </span>
                  </div>
                  <div>
                    <span className="mr-4 opacity-40 select-none">2</span>
                    <span style={{ color: c.keyword }}>export async function</span>{" "}
                    <span style={{ color: c.func }}>loadTheme</span>(
                    <span style={{ color: c.foreground }}>id</span>:{" "}
                    <span style={{ color: c.accent }}>string</span>) {"{"}
                  </div>
                  <div className="rounded px-1 -mx-1" style={{ backgroundColor: c.selection }}>
                    <span className="mr-4 opacity-40 select-none">3</span>
                    {"  "}
                    <span style={{ color: c.keyword }}>const</span>{" "}
                    <span style={{ color: c.foreground }}>maxLatency</span> ={" "}
                    <span style={{ color: c.number }}>120</span>;
                  </div>
                  <div>
                    <span className="mr-4 opacity-40 select-none">4</span>
                    {"  "}
                    <span style={{ color: c.keyword }}>const</span>{" "}
                    <span style={{ color: c.foreground }}>label</span> ={" "}
                    <span style={{ color: c.string }}>&quot;{displayName}&quot;</span>;
                  </div>
                  <div>
                    <span className="mr-4 opacity-40 select-none">5</span>
                    {"  "}
                    <span style={{ color: c.keyword }}>return</span> {"{ "}
                    id, label, ready: <span style={{ color: c.number }}>true</span>, maxLatency
                    {" };"}
                  </div>
                  <div>
                    <span className="mr-4 opacity-40 select-none">6</span>
                    {"}"}
                  </div>
                </>
              ) : (
                <>
                  <div>{"{"}</div>
                  <div>
                    {"  "}
                    <span style={{ color: c.keyword }}>&quot;theme&quot;</span>:{" "}
                    <span style={{ color: c.string }}>&quot;{displayName}&quot;</span>,
                  </div>
                  <div>
                    {"  "}
                    <span style={{ color: c.keyword }}>&quot;accent&quot;</span>:{" "}
                    <span style={{ color: c.string }}>&quot;{c.accent}&quot;</span>,
                  </div>
                  <div>
                    {"  "}
                    <span style={{ color: c.keyword }}>&quot;version&quot;</span>:{" "}
                    <span style={{ color: c.number }}>1.1</span>
                  </div>
                  <div>{"}"}</div>
                </>
              )}
            </div>
          </div>

          {/* Status Bar */}
          <div
            className="flex items-center justify-between px-4 py-1.5 text-[11px] border-t border-black/20"
            style={{ backgroundColor: c.panel }}
          >
            <span style={{ color: c.accent }}>● {displayName}</span>
            <span className="opacity-75">TypeScript · UTF-8 · PulsoEditor</span>
          </div>
        </div>

        {/* Palette Swatches */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {swatches.map((s) => (
            <button
              key={s.label}
              onClick={() => copyHex(s.hex)}
              className="flex items-center justify-between rounded-xl border border-pulso-border bg-pulso-surface px-3 py-2 text-xs hover:border-indigo-500 transition"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 rounded-md border border-white/20 shrink-0"
                  style={{ backgroundColor: s.hex }}
                />
                <span className="text-slate-200">{s.label}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400 flex items-center gap-1">
                {copiedHex === s.hex ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <>
                    {s.hex}
                    <Copy className="h-3 w-3 opacity-60" />
                  </>
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. FUNCTIONAL EXTENSION INTERACTIVE SANDBOX PREVIEW
  // =========================================================================
  const handleCodeChange = (nextVal: string) => {
    codeRef.current = nextVal;
    setCode(nextVal);
    listenersRef.current.forEach((fn) => fn(nextVal));
  };

  return (
    <div className="rounded-2xl border border-pulso-border bg-pulso-surface overflow-hidden shadow-xl">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pulso-border bg-pulso-bg px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <Sparkles className="h-4 w-4 text-indigo-400" />
          Vista previa interactiva en vivo
          {runtimeReady && (
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              Sandbox activo
            </span>
          )}
        </div>
        <button
          onClick={() => {
            handleCodeChange(initialCode);
            setNotification(null);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-pulso-border bg-pulso-panel px-2.5 py-1 text-xs text-slate-300 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Restaurar ejemplo
        </button>
      </div>

      {/* Command Buttons */}
      {commands.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-pulso-border bg-pulso-panel/50 px-4 py-2.5">
          <span className="text-[11px] text-slate-400 flex items-center gap-1 mr-1">
            <Terminal className="h-3.5 w-3.5 text-emerald-400" /> Probar comandos:
          </span>
          {commands.map((cmd) => (
            <button
              key={cmd.id}
              onClick={() => cmd.handler()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600/90 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 transition"
            >
              <Play className="h-3 w-3" />
              {cmd.title}
            </button>
          ))}
        </div>
      )}

      {/* Editable Mini-Editor */}
      <div className="bg-[#090c14] p-4">
        <textarea
          rows={7}
          value={code}
          onChange={(e) => handleCodeChange(e.target.value)}
          spellCheck={false}
          className="w-full resize-y rounded-xl border border-pulso-border bg-black/50 p-3.5 font-mono text-xs text-emerald-100 leading-relaxed focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {/* Notification Banner */}
      {notification && (
        <div
          className={`mx-4 mb-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
            notification.level === "error"
              ? "border-red-500/40 bg-red-500/10 text-red-200"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
          }`}
        >
          🔔 {notification.text}
        </div>
      )}

      {/* Simulated PulsoEditor Status Bar */}
      <div className="flex items-center justify-between border-t border-pulso-border bg-indigo-950/60 px-4 py-2 text-[11px] font-mono">
        <span className="text-indigo-200">{statusLeft}</span>
        <span className="font-semibold text-emerald-300">{statusRight}</span>
      </div>
    </div>
  );
}
