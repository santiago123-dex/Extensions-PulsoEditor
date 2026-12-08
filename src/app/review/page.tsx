"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock,
  FileCode2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { describePermission } from "@/lib/permissions";

interface Finding {
  severity: "high" | "medium" | "low";
  rule: string;
  message: string;
  file: string;
  line: number;
  snippet: string;
}

interface ReviewItem {
  versionId: string;
  extensionId: string;
  displayName: string;
  description: string;
  category: string;
  icon: string | null;
  publisher: { username: string; displayName: string; email: string };
  version: string;
  status: string;
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  riskScore: number;
  findings: Finding[];
  permissions: string[];
  files: Record<string, string>;
  aiReviewPrompt: string;
  reviewNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export default function ReviewPanelPage() {
  const [statusFilter, setStatusFilter] = useState<"PENDING_REVIEW" | "APPROVED" | "REJECTED">(
    "PENDING_REVIEW"
  );
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadQueue = async (filter: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch(`/api/v1/review?status=${filter}`);
      if (res.status === 401 || res.status === 403) {
        setAuthError(
          "Necesitas iniciar sesión con una cuenta de Administrador (ej. pulso-team) para revisar extensiones."
        );
        setItems([]);
        return;
      }
      const data = await res.json();
      const loaded: ReviewItem[] = data.items || [];
      setItems(loaded);
      setCounts(data.counts || { pending: 0, approved: 0, rejected: 0 });
      if (loaded.length > 0) {
        setSelectedId(loaded[0].versionId);
        const firstFile = Object.keys(loaded[0].files)[0] || "";
        setActiveFile(firstFile);
        setNotes(loaded[0].reviewNotes || "");
      } else {
        setSelectedId(null);
        setActiveFile("");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue(statusFilter);
  }, [statusFilter]);

  const selected = items.find((i) => i.versionId === selectedId) || null;

  const selectItem = (item: ReviewItem) => {
    setSelectedId(item.versionId);
    setActiveFile(Object.keys(item.files)[0] || "");
    setNotes(item.reviewNotes || "");
    setFeedback(null);
  };

  const copyForAi = () => {
    if (!selected) return;
    navigator.clipboard.writeText(selected.aiReviewPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2200);
  };

  const handleDecision = async (action: "APPROVE" | "REJECT") => {
    if (!selected) return;
    if (action === "REJECT" && !notes.trim()) {
      setFeedback("Escribe un motivo breve en el campo de notas antes de rechazar.");
      return;
    }
    setActionBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/review/${selected.versionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Error al guardar la decisión");
        return;
      }
      setFeedback(
        action === "APPROVE"
          ? `✔ ${selected.extensionId}@${selected.version} aprobada y publicada en el Marketplace.`
          : `✖ ${selected.extensionId}@${selected.version} rechazada.`
      );
      await loadQueue(statusFilter);
    } finally {
      setActionBusy(false);
    }
  };

  const riskBadge = (level: "LOW" | "MEDIUM" | "HIGH", score: number) => {
    if (level === "HIGH") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 border border-red-500/40 px-2.5 py-0.5 text-xs font-semibold text-red-300">
          <ShieldAlert className="h-3.5 w-3.5" /> Riesgo Alto ({score}/100)
        </span>
      );
    }
    if (level === "MEDIUM") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5" /> Riesgo Medio ({score}/100)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
        <ShieldCheck className="h-3.5 w-3.5" /> Riesgo Bajo ({score}/100)
      </span>
    );
  };

  if (authError) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-pulso-border bg-pulso-surface p-8 text-center space-y-4">
        <ShieldCheck className="mx-auto h-10 w-10 text-indigo-400" />
        <h1 className="text-xl font-bold text-white">Panel de Revisión de Seguridad</h1>
        <p className="text-sm text-slate-300">{authError}</p>
        <Link
          href="/dashboard"
          className="inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Ir a Iniciar Sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
            Panel de Revisión de Extensiones
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Inspecciona el código, cópialo con 1 clic para auditarlo con tu IA y decide qué llega a PulsoEditor.
          </p>
        </div>

        <div className="flex rounded-xl border border-pulso-border bg-pulso-surface p-1 text-xs font-medium">
          <button
            onClick={() => setStatusFilter("PENDING_REVIEW")}
            className={`rounded-lg px-3 py-1.5 transition ${
              statusFilter === "PENDING_REVIEW"
                ? "bg-amber-500/20 text-amber-200 border border-amber-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Pendientes ({counts.pending})
          </button>
          <button
            onClick={() => setStatusFilter("APPROVED")}
            className={`rounded-lg px-3 py-1.5 transition ${
              statusFilter === "APPROVED"
                ? "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Aprobadas ({counts.approved})
          </button>
          <button
            onClick={() => setStatusFilter("REJECTED")}
            className={`rounded-lg px-3 py-1.5 transition ${
              statusFilter === "REJECTED"
                ? "bg-red-500/20 text-red-200 border border-red-500/40"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Rechazadas ({counts.rejected})
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="h-72 animate-pulse rounded-2xl border border-pulso-border bg-pulso-surface" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-pulso-border bg-pulso-surface/50 p-12 text-center space-y-2">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
          <h2 className="text-base font-semibold text-white">No hay extensiones en esta bandeja</h2>
          <p className="text-sm text-slate-400">
            Cuando alguien suba una nueva extensión o versión, aparecerá aquí antes de publicarse.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Queue List */}
          <div className="lg:col-span-4 space-y-2.5">
            {items.map((item) => {
              const isSelected = item.versionId === selected?.versionId;
              return (
                <button
                  key={item.versionId}
                  onClick={() => selectItem(item)}
                  className={`w-full text-left rounded-xl border p-4 transition ${
                    isSelected
                      ? "border-indigo-500 bg-pulso-panel"
                      : "border-pulso-border bg-pulso-surface hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">{item.icon || "🧩"}</span>
                      <div>
                        <div className="font-semibold text-sm text-white">{item.displayName}</div>
                        <div className="text-xs font-mono text-slate-400">
                          {item.extensionId} · v{item.version}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    {riskBadge(item.riskLevel, item.riskScore)}
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inspector */}
          {selected && (
            <div className="lg:col-span-8 space-y-5">
              {/* Summary + 1-Click Copy for User's AI */}
              <div className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold text-white">{selected.displayName}</h2>
                      <span className="rounded bg-black/40 px-2 py-0.5 text-xs font-mono text-indigo-300 border border-pulso-border">
                        v{selected.version}
                      </span>
                      {riskBadge(selected.riskLevel, selected.riskScore)}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Autor: <span className="text-slate-200">@{selected.publisher.username}</span> ({selected.publisher.email})
                    </p>
                    <p className="text-sm text-slate-300 mt-2">{selected.description}</p>
                  </div>

                  <button
                    onClick={copyForAi}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 shadow-lg shadow-indigo-950/50 transition shrink-0"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-300" />
                        ¡Copiado! Pégalo en tu IA
                      </>
                    ) : (
                      <>
                        <ClipboardCopy className="h-4 w-4" />
                        Copiar todo para revisar con mi IA
                      </>
                    )}
                  </button>
                </div>

                {/* Automatic Static Scan Findings */}
                <div className="rounded-xl border border-pulso-border bg-pulso-bg p-4 space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Escáner automático de seguridad ({selected.findings.length} hallazgos)
                  </div>
                  {selected.findings.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      No se detectaron patrones sospechosos (eval, cookies, child_process, red no declarada, etc.).
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selected.findings.map((f, idx) => (
                        <div
                          key={idx}
                          className={`rounded-lg border p-3 text-xs ${
                            f.severity === "high"
                              ? "border-red-500/40 bg-red-500/10 text-red-200"
                              : "border-amber-500/40 bg-amber-500/10 text-amber-200"
                          }`}
                        >
                          <div className="font-semibold">
                            [{f.severity.toUpperCase()}] {f.file}:{f.line} — {f.message}
                          </div>
                          <code className="block mt-1.5 rounded bg-black/50 px-2 py-1 text-[11px] text-slate-200 overflow-x-auto">
                            {f.snippet}
                          </code>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Permissions in Plain Spanish */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    ¿Qué permisos solicita?
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {selected.permissions.map((p) => {
                      const info = describePermission(p);
                      return (
                        <div
                          key={p}
                          className={`rounded-lg border p-2.5 text-xs ${
                            info.sensitivity === "high"
                              ? "border-red-500/30 bg-red-500/5"
                              : "border-pulso-border bg-pulso-bg"
                          }`}
                        >
                          <div className="font-semibold text-white">{info.label}</div>
                          <div className="text-slate-400 mt-0.5">{info.description}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Source Code Inspector */}
              <div className="rounded-2xl border border-pulso-border bg-pulso-surface overflow-hidden">
                <div className="flex items-center gap-2 border-b border-pulso-border bg-pulso-bg px-4 py-2.5 overflow-x-auto">
                  <FileCode2 className="h-4 w-4 text-indigo-400 shrink-0" />
                  {Object.keys(selected.files).map((fileName) => (
                    <button
                      key={fileName}
                      onClick={() => setActiveFile(fileName)}
                      className={`rounded-md px-2.5 py-1 text-xs font-mono transition shrink-0 ${
                        activeFile === fileName
                          ? "bg-indigo-600 text-white"
                          : "text-slate-400 hover:bg-pulso-panel hover:text-white"
                      }`}
                    >
                      {fileName}
                    </button>
                  ))}
                </div>
                <div className="max-h-96 overflow-auto bg-black/70 p-4">
                  <pre className="text-xs font-mono text-slate-200 leading-relaxed">
                    {(selected.files[activeFile] || "")
                      .split("\n")
                      .map((line, i) => `${String(i + 1).padStart(3, " ")} | ${line}`)
                      .join("\n")}
                  </pre>
                </div>
              </div>

              {/* Approve / Reject Controls */}
              <div className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Notas de revisión (obligatorio si rechazas; visible para el desarrollador)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej. Código revisado y limpio, aprobado para PulsoEditor / Rechazado por uso de eval() en index.js..."
                    className="w-full rounded-xl border border-pulso-border bg-pulso-bg p-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    disabled={actionBusy}
                    onClick={() => handleDecision("APPROVE")}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Aprobar y publicar en Marketplace
                  </button>
                  <button
                    disabled={actionBusy}
                    onClick={() => handleDecision("REJECT")}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-5 py-2.5 text-sm font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-50 transition"
                  >
                    <XCircle className="h-4 w-4" />
                    Rechazar extensión
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
