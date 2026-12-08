export interface SecurityFinding {
  severity: "high" | "medium" | "low";
  rule: string;
  message: string;
  file: string;
  line: number;
  snippet: string;
}

export interface SecurityScanResult {
  riskLevel: "LOW" | "MEDIUM" | "HIGH";
  riskScore: number; // 0 - 100
  findings: SecurityFinding[];
}

interface RuleDef {
  id: string;
  severity: "high" | "medium" | "low";
  weight: number;
  regex: RegExp;
  message: string;
  requiresPermission?: string;
}

const RULES: RuleDef[] = [
  {
    id: "dynamic-eval",
    severity: "high",
    weight: 40,
    regex: /\b(eval|Function)\s*\(/,
    message: "Ejecución dinámica de código (eval / new Function), riesgo alto de código malicioso.",
  },
  {
    id: "child-process",
    severity: "high",
    weight: 45,
    regex: /\b(child_process|execSync|spawnSync|execFile)\b/,
    message: "Intento de ejecutar comandos del sistema operativo (child_process).",
  },
  {
    id: "cookie-theft",
    severity: "high",
    weight: 40,
    regex: /\bdocument\.cookie\b/,
    message: "Acceso a cookies del navegador (document.cookie).",
  },
  {
    id: "env-secrets",
    severity: "high",
    weight: 35,
    regex: /\bprocess\.env\b/,
    message: "Acceso a variables de entorno del sistema (process.env).",
  },
  {
    id: "dom-script-injection",
    severity: "high",
    weight: 35,
    regex: /(innerHTML\s*=|outerHTML\s*=|document\.write\s*\(|createElement\s*\(\s*['"]script['"]\s*\))/,
    message: "Inyección directa de HTML o etiquetas <script> en el DOM.",
  },
  {
    id: "network-call",
    severity: "medium",
    weight: 20,
    regex: /\b(fetch|XMLHttpRequest|WebSocket|navigator\.sendBeacon)\b/,
    message: "Realiza conexiones de red externas.",
    requiresPermission: "network:fetch",
  },
  {
    id: "browser-storage",
    severity: "medium",
    weight: 15,
    regex: /\b(localStorage|sessionStorage|indexedDB)\b/,
    message: "Accede al almacenamiento del navegador directamente.",
    requiresPermission: "storage:local",
  },
  {
    id: "obfuscation-base64",
    severity: "medium",
    weight: 20,
    regex: /\b(atob|Buffer\.from)\s*\([^)]*base64/i,
    message: "Decodificación Base64 detectada (revisar que no oculte código ofuscado).",
  },
  {
    id: "window-top-escape",
    severity: "medium",
    weight: 25,
    regex: /\b(window\.top|window\.parent|globalThis\.process)\b/,
    message: "Intento de acceder al contexto padre o global del host.",
  },
];

export function scanExtensionFiles(
  files: Record<string, string>,
  declaredPermissions: string[] = []
): SecurityScanResult {
  const findings: SecurityFinding[] = [];
  let score = 0;

  for (const [fileName, content] of Object.entries(files)) {
    // Only scan code files
    if (!/\.(js|mjs|cjs|ts|tsx|jsx|html)$/i.test(fileName)) continue;

    const lines = content.split("\n");

    // Check for suspiciously long single-line minified/obfuscated code
    const hasVeryLongLine = lines.some((l) => l.length > 600);
    if (hasVeryLongLine) {
      score += 20;
      findings.push({
        severity: "medium",
        rule: "minified-or-obfuscated",
        message: "El archivo contiene líneas muy largas (>600 caracteres); puede estar minificado u ofuscado.",
        file: fileName,
        line: lines.findIndex((l) => l.length > 600) + 1,
        snippet: "(Línea extensa — revisar legibilidad antes de aprobar)",
      });
    }

    lines.forEach((lineText, idx) => {
      for (const rule of RULES) {
        if (rule.regex.test(lineText)) {
          const undeclared =
            rule.requiresPermission && !declaredPermissions.includes(rule.requiresPermission);

          const effectiveSeverity = undeclared ? "high" : rule.severity;
          const weight = undeclared ? rule.weight + 20 : rule.weight;
          score += weight;

          findings.push({
            severity: effectiveSeverity,
            rule: rule.id,
            message: undeclared
              ? `${rule.message} Además, NO declaró el permiso "${rule.requiresPermission}".`
              : rule.message,
            file: fileName,
            line: idx + 1,
            snippet: lineText.trim().slice(0, 140),
          });
        }
      }
    });
  }

  // Flag high-sensitivity permissions even if code looks clean
  for (const perm of ["filesystem:write", "filesystem:read", "network:fetch"]) {
    if (declaredPermissions.includes(perm)) {
      score += 10;
    }
  }

  const riskScore = Math.min(100, score);
  const riskLevel: "LOW" | "MEDIUM" | "HIGH" =
    riskScore >= 40 || findings.some((f) => f.severity === "high")
      ? "HIGH"
      : riskScore >= 15
        ? "MEDIUM"
        : "LOW";

  return { riskLevel, riskScore, findings };
}

export function buildAiReviewPrompt(params: {
  extensionId: string;
  displayName: string;
  version: string;
  description: string;
  publisher: string;
  permissions: string[];
  riskLevel: string;
  riskScore: number;
  findings: SecurityFinding[];
  files: Record<string, string>;
}): string {
  const findingsText =
    params.findings.length === 0
      ? "Ninguna alerta automática detectada."
      : params.findings
          .map(
            (f) =>
              `- [${f.severity.toUpperCase()}] ${f.file}:${f.line} (${f.rule}): ${f.message}\n  Código: ${f.snippet}`
          )
          .join("\n");

  const filesText = Object.entries(params.files)
    .map(([name, code]) => `### Archivo: ${name}\n\`\`\`\n${code}\n\`\`\``)
    .join("\n\n");

  return `Actúa como auditor de seguridad para el Marketplace de PulsoEditor.
Analiza la siguiente extensión enviada por un desarrollador y dime en español claro:
1. ¿Qué hace realmente este código? (resumen sencillo)
2. ¿Coincide con su descripción y con los permisos declarados?
3. ¿Existe algún comportamiento malicioso, robo de datos, ofuscación o riesgo de seguridad?
4. Veredicto final recomendado: APROBAR o RECHAZAR (con motivo corto para el autor si se rechaza).

---
## Metadatos
- ID: ${params.extensionId}
- Nombre: ${params.displayName}
- Versión: ${params.version}
- Autor: @${params.publisher}
- Descripción: ${params.description}
- Permisos declarados: ${params.permissions.join(", ") || "Ninguno"}

## Resultado del escáner automático
- Nivel de riesgo: ${params.riskLevel} (Score: ${params.riskScore}/100)
${findingsText}

## Archivos incluidos en el paquete
${filesText}
`;
}
