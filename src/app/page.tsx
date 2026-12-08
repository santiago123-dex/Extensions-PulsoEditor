"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Code2,
  Copy,
  Download,
  Package,
  Search,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import type { ExtensionPreviewData } from "@/lib/preview";
import { ExtensionPreviewCard } from "@/components/ExtensionPreviewCard";

interface ExtensionItem {
  id: string;
  name: string;
  displayName: string;
  description: string;
  category: string;
  tags: string[];
  icon: string | null;
  latestVersion: string;
  downloads: number;
  verified: boolean;
  preview?: ExtensionPreviewData;
  publisher: {
    username: string;
    displayName: string;
  };
}

const CATEGORIES = [
  { id: "All", label: "Todas" },
  { id: "Productivity", label: "Productividad" },
  { id: "Formatters", label: "Formateadores" },
  { id: "Themes", label: "Temas" },
  { id: "Tools", label: "Herramientas" },
  { id: "Languages", label: "Lenguajes" },
  { id: "Snippets", label: "Snippets" },
  { id: "AI", label: "IA" },
];

export default function MarketplacePage() {
  const [extensions, setExtensions] = useState<ExtensionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("downloads");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const fetchExtensions = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category !== "All") params.set("category", category);
        params.set("sort", sort);
        const res = await fetch(`/api/v1/extensions?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        setExtensions(data.extensions || []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        setLoading(false);
      }
    };
    const timer = setTimeout(fetchExtensions, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, category, sort]);

  const copyId = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-8">
      {/* Clean Hero */}
      <section className="rounded-2xl border border-pulso-border bg-gradient-to-br from-pulso-surface via-pulso-panel to-indigo-950/35 p-6 sm:p-10 space-y-6">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Todas las extensiones pasan revisión de seguridad antes de publicarse
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Extensiones para <span className="text-indigo-400">PulsoEditor</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
            Explora extensiones verificadas listas para usar en tu editor, o sube las tuyas mediante
            código para que sean revisadas y publicadas.
          </p>
        </div>

        {/* 3-Step Visual Explainer */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-1">
          <div className="rounded-xl border border-pulso-border/80 bg-pulso-bg/70 p-4">
            <div className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
              <Code2 className="h-4 w-4" /> 1. Sube tu código
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Desde el formulario guiado en la web o usando el comando <code>pulso publish</code>.
            </p>
          </div>
          <div className="rounded-xl border border-pulso-border/80 bg-pulso-bg/70 p-4">
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4" /> 2. Revisión de seguridad
            </div>
            <p className="text-xs text-slate-400 mt-1">
              El escáner automático analiza riesgos y un administrador revisa el código antes de aprobarlo.
            </p>
          </div>
          <div className="rounded-xl border border-pulso-border/80 bg-pulso-bg/70 p-4">
            <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> 3. Lista en PulsoEditor
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Solo las extensiones aprobadas aparecen aquí y pueden instalarse en el editor.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
          >
            <UploadCloud className="h-4 w-4" />
            Subir una extensión
          </Link>
          <Link
            href="/review"
            className="inline-flex items-center gap-2 rounded-xl border border-pulso-border bg-pulso-surface px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-pulso-panel transition"
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Panel de revisión
          </Link>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar extensiones por nombre, función o etiqueta..."
              className="w-full rounded-xl border border-pulso-border bg-pulso-surface py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-pulso-border bg-pulso-surface px-3.5 py-2.5 text-sm text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="downloads">Más populares</option>
            <option value="recent">Más recientes</option>
            <option value="name">Orden alfabético</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                category === cat.id
                  ? "bg-indigo-600 text-white"
                  : "border border-pulso-border bg-pulso-surface text-slate-300 hover:bg-pulso-panel"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </section>

      {/* Catalog Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-xl border border-pulso-border bg-pulso-surface"
            />
          ))}
        </div>
      ) : extensions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-pulso-border bg-pulso-surface/50 p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-500 mb-3" />
          <h3 className="text-base font-semibold text-white">No encontramos extensiones</h3>
          <p className="text-sm text-slate-400 mt-1">
            Prueba con otra búsqueda o sube una nueva extensión para revisión.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {extensions.map((ext) => (
            <Link
              key={ext.id}
              href={`/extensions/${encodeURIComponent(ext.id)}`}
              className="group flex flex-col justify-between rounded-xl border border-pulso-border bg-pulso-surface p-5 hover:border-indigo-500/60 hover:bg-pulso-panel/80 transition"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xl">
                      {ext.icon || "🧩"}
                    </div>
                    <div>
                      <h2 className="font-semibold text-white group-hover:text-indigo-300 transition flex items-center gap-1.5">
                        {ext.displayName}
                        {ext.verified && (
                          <span title="Revisada y aprobada">
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                          </span>
                        )}
                      </h2>
                      <p className="text-xs text-slate-400">por @{ext.publisher.username}</p>
                    </div>
                  </div>
                  <span className="rounded-md bg-black/40 px-2 py-0.5 text-[11px] font-mono text-indigo-300 border border-pulso-border">
                    v{ext.latestVersion}
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-300 line-clamp-2 leading-relaxed">
                  {ext.description}
                </p>

                <ExtensionPreviewCard preview={ext.preview} />

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                    {ext.category}
                  </span>
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 border border-emerald-500/20">
                    Revisada
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-pulso-border/70 pt-3 text-xs text-slate-400">
                <span className="flex items-center gap-1 text-slate-300">
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                  {ext.downloads.toLocaleString()} instalaciones
                </span>
                <button
                  onClick={(e) => copyId(ext.id, e)}
                  className="inline-flex items-center gap-1 rounded-md border border-pulso-border bg-pulso-bg px-2 py-1 text-[11px] text-slate-300 hover:border-indigo-500 hover:text-white transition"
                  title="Copiar identificador"
                >
                  <Copy className="h-3 w-3" />
                  {copiedId === ext.id ? "Copiado" : "Copiar ID"}
                </button>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
