"use client";

import type { ExtensionPreviewData } from "@/lib/preview";
import { Terminal } from "lucide-react";

export function ExtensionPreviewCard({ preview }: { preview?: ExtensionPreviewData }) {
  if (!preview) return null;

  if (preview.kind === "theme" && preview.themeColors) {
    const c = preview.themeColors;
    return (
      <div
        className="mt-3 overflow-hidden rounded-lg border border-black/30 text-[10px] font-mono shadow-inner select-none"
        style={{ backgroundColor: c.background, color: c.foreground }}
      >
        <div
          className="flex items-center justify-between px-2.5 py-1.5"
          style={{ backgroundColor: c.sidebar }}
        >
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-400/80" />
            <span className="h-2 w-2 rounded-full bg-amber-400/80" />
            <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
          </div>
          <span className="text-[9px] opacity-75">pulso.ts</span>
          <div className="flex items-center gap-1">
            {[c.accent, c.keyword, c.string, c.func, c.number].map((hex, i) => (
              <span
                key={i}
                className="h-2 w-2 rounded-full border border-black/20"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-12">
          <div
            className="col-span-3 p-2 space-y-1 opacity-80"
            style={{ backgroundColor: c.sidebar }}
          >
            <div className="h-1.5 w-10 rounded" style={{ backgroundColor: c.accent, opacity: 0.7 }} />
            <div className="h-1.5 w-8 rounded" style={{ backgroundColor: c.comment, opacity: 0.5 }} />
            <div className="h-1.5 w-11 rounded" style={{ backgroundColor: c.comment, opacity: 0.4 }} />
          </div>
          <div className="col-span-9 p-2 space-y-0.5 leading-snug">
            <div>
              <span style={{ color: c.comment }}>{"// PulsoEditor theme"}</span>
            </div>
            <div>
              <span style={{ color: c.keyword }}>export function</span>{" "}
              <span style={{ color: c.func }}>hello</span>() {"{"}
            </div>
            <div className="rounded px-1" style={{ backgroundColor: c.selection }}>
              <span style={{ color: c.keyword }}>return</span>{" "}
              <span style={{ color: c.string }}>&quot;Pulso&quot;</span> +{" "}
              <span style={{ color: c.number }}>2026</span>;
            </div>
            <div>{"}"}</div>
          </div>
        </div>
      </div>
    );
  }

  if (preview.kind === "statusbar") {
    return (
      <div className="mt-3 overflow-hidden rounded-lg border border-pulso-border bg-[#0b0e17] text-[10px] font-mono">
        <div className="p-2.5 text-slate-400 line-clamp-2 leading-relaxed">
          {preview.sampleCode || "// Editor activo con métricas en vivo"}
        </div>
        <div className="flex items-center justify-between border-t border-pulso-border bg-indigo-950/60 px-2.5 py-1 text-[10px]">
          <span className="text-slate-400">PulsoEditor</span>
          <span className="font-semibold text-indigo-300 truncate">
            {preview.statusBarText || "Activo en barra"}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-pulso-border bg-[#0b0e17] text-[10px] font-mono">
      <div className="flex items-center justify-between border-b border-pulso-border bg-pulso-panel/70 px-2.5 py-1 text-slate-300">
        <span className="flex items-center gap-1 truncate">
          <Terminal className="h-3 w-3 text-emerald-400 shrink-0" />
          {preview.commands?.[0]?.title || preview.tagline || "Comando en PulsoEditor"}
        </span>
      </div>
      <div className="p-2.5 text-emerald-300/90 line-clamp-2 leading-relaxed">
        {preview.sampleOutput || preview.sampleCode || "Listo para ejecutar en PulsoEditor"}
      </div>
    </div>
  );
}
