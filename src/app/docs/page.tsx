import { BookOpen, Code2, Terminal } from "lucide-react";

export default function DocsPage() {
  return (
    <div className="max-w-4xl space-y-8">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
          <BookOpen className="h-4 w-4" /> Developer &amp; Editor Integration Docs
        </div>
        <h1 className="text-3xl font-bold text-white">CLI &amp; REST API v1</h1>
        <p className="text-sm text-slate-300">
          Guía rápida para subir extensiones desde código usando el CLI{" "}
          <code className="text-indigo-300">pulso</code> y para conectar{" "}
          <strong>PulsoEditor</strong> a este registro.
        </p>
      </div>

      {/* CLI Section */}
      <section className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Terminal className="h-5 w-5 text-emerald-400" /> 1. Publicar desde Terminal con el CLI
        </h2>
        <pre className="overflow-x-auto rounded-xl bg-black/70 p-4 text-xs text-emerald-300 leading-relaxed">
{`# 1. Crear una nueva extensión desde plantilla
npm run pulso -- init ./mi-extension

# 2. Autenticarte contra el registro (guarda ~/.pulsorc.json)
npm run pulso -- login --registry http://localhost:3001 --token pulso_pat_demo_local_dev_token_12345

# 3. Empaquetar y publicar directamente desde tu carpeta de código
npm run pulso -- publish ./mi-extension`}
        </pre>
      </section>

      {/* REST API for PulsoEditor */}
      <section className="rounded-2xl border border-pulso-border bg-pulso-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Code2 className="h-5 w-5 text-indigo-400" /> 2. Endpoints para conectar PulsoEditor
        </h2>
        <p className="text-xs text-slate-400">
          Todos los endpoints bajo <code>/api/v1/*</code> incluyen headers CORS abiertos (<code>*</code>) para que PulsoEditor (web o Electron) los consuma directamente.
        </p>

        <div className="space-y-3 text-xs">
          <div className="rounded-xl border border-pulso-border bg-pulso-bg p-4">
            <div className="font-mono text-emerald-300 font-semibold">
              GET /api/v1/extensions?q=&amp;category=&amp;sort=downloads
            </div>
            <p className="text-slate-400 mt-1">
              Lista y busca extensiones para el panel de Marketplace dentro de PulsoEditor.
            </p>
          </div>

          <div className="rounded-xl border border-pulso-border bg-pulso-bg p-4">
            <div className="font-mono text-emerald-300 font-semibold">
              GET /api/v1/extensions/:id/bundle?version=1.0.0&amp;install=true
            </div>
            <p className="text-slate-400 mt-1">
              Ideal para editores web (React/Monaco): devuelve JSON con{" "}
              <code>{"{ id, version, manifest, entryCode, files, sha256 }"}</code> listo para ejecutar en sandbox.
            </p>
          </div>

          <div className="rounded-xl border border-pulso-border bg-pulso-bg p-4">
            <div className="font-mono text-emerald-300 font-semibold">
              GET /api/v1/extensions/:id/download?version=1.0.0
            </div>
            <p className="text-slate-400 mt-1">
              Ideal para editores de escritorio (Electron/Tauri): descarga el archivo{" "}
              <code>.pulsoext</code> (ZIP) con header <code>X-Pulso-SHA256</code>.
            </p>
          </div>

          <div className="rounded-xl border border-pulso-border bg-pulso-bg p-4">
            <div className="font-mono text-amber-300 font-semibold">
              POST /api/v1/extensions (Bearer Token)
            </div>
            <p className="text-slate-400 mt-1">
              Publica una nueva extensión o versión. Acepta{" "}
              <code>multipart/form-data</code> (campo <code>package</code>) o{" "}
              <code>application/json</code> (<code>{"{ manifest, files }"}</code>).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
