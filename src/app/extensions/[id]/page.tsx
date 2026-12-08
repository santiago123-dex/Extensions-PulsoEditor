"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  ShieldCheck,
} from "lucide-react";
import { describePermission } from "@/lib/permissions";
import type { ExtensionPreviewData } from "@/lib/preview";
import { ExtensionLivePreview } from "@/components/ExtensionLivePreview";

interface ExtensionDetail {
  id: string;
  name: string;
  displayName: string;
  description: string;
  category: string;
  tags: string[];
  license: string;
  icon: string | null;
  latestVersion: string;
  status: string;
  riskLevel: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  downloads: number;
  verified: boolean;
  publisher: { username: string; displayName: string };
  readme: string;
  manifest: Record<string, unknown>;
  preview?: ExtensionPreviewData;
  permissions: string[];
  files: Record<string, string>;
  downloadUrl: string;
  bundleUrl: string;
  versions: Array<{
    version: string;
    status: string;
    engineVersion: string;
    packageSize: number;
    sha256: string;
    downloads: number;
    createdAt: string;
    downloadUrl: string;
    bundleUrl: string;
  }>;
}

export default function ExtensionDetailPage() {
  const params = useParams<{ id: string }>();
  const [ext, setExt] = useState<ExtensionDetail | null>(null);
  const [tab, setTab] = useState<"readme" | "code" | "manifest" | "versions">("readme");
  const [selectedFile, setSelectedFile] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!params?.id) return;
    fetch(`/api/v1/extensions/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.extension) {
          setExt(d.extension);
          const firstFile =
            Object.keys(d.extension.files || {}).find((f) => f.endsWith(".js") || f.endsWith(".ts")) ||
            Object.keys(d.extension.files || {})[0] ||
            "";
          setSelectedFile(firstFile);
        }
      })
      .finally(() => setLoading(false));
  }, [params?.id]);

  if (loading) {
    return <div className="h-64 animate-pulse rounded-2xl bg-pulso-surface border border-pulso-border" />;
  }

  if (!ext) {
    return (
      <div className="rounded-2xl border border-pulso-border bg-pulso-surface p-10 text-center space-y-3">
        <h1 className="text-xl font-bold text-white">Extensión no disponible</h1>
        <p className="text-sm text-slate-400">
          Puede que no exista o que todavía esté pendiente de revisión de seguridad.
        </p>
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-indigo-400 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Volver al Marketplace
        </Link>
      </div>
    );
  }

  const copyId = () => {
    navigator.clipboard.writeText(ext.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition"
      >
        <ArrowLeft className="h-4 w-4" /> Volver a Explorar
      </Link>

      {/* Header Card */}
      <div className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 sm:p-8 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-3xl">
            {ext.icon || "🧩"}
          </div>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-white">{ext.displayName}</h1>
              {ext.status === "APPROVED" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300 border border-emerald-500/30">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Revisada y aprobada
                </span>
              )}
              <span className="rounded bg-black/50 px-2 py-0.5 text-xs font-mono text-indigo-300 border border-pulso-border">
                v{ext.latestVersion}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Creada por <span className="text-slate-200 font-medium">{ext.publisher.displayName}</span> (@{ext.publisher.username}) · ID: <code className="text-indigo-300">{ext.id}</code>
            </p>
            <p className="text-sm text-slate-300 max-w-2xl pt-1 leading-relaxed">
              {ext.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <a
            href={ext.downloadUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition"
          >
            <Download className="h-4 w-4" />
            Descargar paquete
          </a>
          <button
            onClick={copyId}
            className="inline-flex items-center gap-2 rounded-xl border border-pulso-border bg-pulso-panel px-4 py-2.5 text-sm font-medium text-slate-200 hover:border-indigo-500 transition"
          >
            <Copy className="h-4 w-4" />
            {copied ? "ID copiado" : "Copiar ID"}
          </button>
        </div>
      </div>

      {/* Live Interactive Preview */}
      <ExtensionLivePreview
        extensionId={ext.id}
        displayName={ext.displayName}
        preview={ext.preview}
        entryCode={
          ext.files?.[
            (typeof ext.manifest?.main === "string" ? ext.manifest.main : "index.js")
          ] || ext.files?.["index.js"]
        }
        isApproved={ext.status === "APPROVED"}
      />

      {/* Main Content + Readable Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-pulso-border pb-2">
            {(
              [
                { id: "readme", label: "Descripción" },
                { id: "code", label: "Código fuente" },
                { id: "manifest", label: "manifest.json" },
                { id: "versions", label: `Versiones (${ext.versions.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                  tab === t.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:bg-pulso-surface hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "readme" && (
            <div className="rounded-xl border border-pulso-border bg-pulso-surface p-6">
              {ext.readme ? (
                <pre className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed font-sans">
                  {ext.readme}
                </pre>
              ) : (
                <p className="text-sm text-slate-400">{ext.description}</p>
              )}
            </div>
          )}

          {tab === "code" && (
            <div className="rounded-xl border border-pulso-border bg-pulso-surface overflow-hidden">
              <div className="flex items-center gap-2 border-b border-pulso-border bg-pulso-bg px-4 py-2.5 overflow-x-auto">
                <FileCode2 className="h-4 w-4 text-indigo-400 shrink-0" />
                {Object.keys(ext.files || {}).map((fileName) => (
                  <button
                    key={fileName}
                    onClick={() => setSelectedFile(fileName)}
                    className={`rounded-md px-2.5 py-1 text-xs font-mono transition shrink-0 ${
                      selectedFile === fileName
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:bg-pulso-panel hover:text-white"
                    }`}
                  >
                    {fileName}
                  </button>
                ))}
              </div>
              <div className="max-h-[420px] overflow-auto bg-black/70 p-4">
                <pre className="text-xs font-mono text-emerald-100 leading-relaxed">
                  {(ext.files?.[selectedFile] || "")
                    .split("\n")
                    .map((line, i) => `${String(i + 1).padStart(3, " ")} | ${line}`)
                    .join("\n")}
                </pre>
              </div>
            </div>
          )}

          {tab === "manifest" && (
            <div className="rounded-xl border border-pulso-border bg-black/60 p-5 overflow-x-auto">
              <pre className="text-xs text-indigo-200 leading-relaxed">
                {JSON.stringify(ext.manifest, null, 2)}
              </pre>
            </div>
          )}

          {tab === "versions" && (
            <div className="space-y-2.5">
              {ext.versions.map((v) => (
                <div
                  key={v.version}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-pulso-border bg-pulso-surface p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-white">v{v.version}</span>
                      <span className="text-xs text-slate-400">
                        {(v.packageSize / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 mt-1 break-all">
                      SHA-256: {v.sha256}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={v.downloadUrl}
                      className="rounded-md bg-indigo-600/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                    >
                      Descargar .pulsoext
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Human-readable Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> Revisión de seguridad
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Esta extensión fue analizada y aprobada antes de publicarse en el Marketplace. Puedes
              inspeccionar su código completo en la pestaña <strong>Código fuente</strong>.
            </p>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
              <div className="rounded-lg bg-pulso-bg p-2.5 border border-pulso-border">
                <div className="text-slate-400">Instalaciones</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {ext.downloads.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-pulso-bg p-2.5 border border-pulso-border">
                <div className="text-slate-400">Licencia</div>
                <div className="text-base font-bold text-white mt-0.5">{ext.license}</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-pulso-border bg-pulso-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">¿Qué puede hacer esta extensión?</h3>
            <div className="space-y-2">
              {ext.permissions.map((perm) => {
                const info = describePermission(perm);
                return (
                  <div
                    key={perm}
                    className="rounded-lg border border-pulso-border bg-pulso-bg p-3 text-xs"
                  >
                    <div className="font-semibold text-slate-100">{info.label}</div>
                    <div className="text-slate-400 mt-0.5">{info.description}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
