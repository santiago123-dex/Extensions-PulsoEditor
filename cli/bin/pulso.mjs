#!/usr/bin/env node
import fs from "fs/promises";
import path from "path";
import os from "os";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const AdmZip = require("adm-zip");

const CONFIG_PATH = path.join(os.homedir(), ".pulsorc.json");
const DEFAULT_REGISTRY = "http://localhost:3001";

async function loadConfig() {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return { registry: DEFAULT_REGISTRY, token: null };
  }
}

async function saveConfig(cfg) {
  await fs.writeFile(CONFIG_PATH, JSON.stringify(cfg, null, 2), "utf8");
}

function parseFlags(args) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

function printHelp() {
  console.log(`
Pulso Extensions CLI v1.0.0

Usage:
  pulso init [dir]                          Scaffold a new PulsoEditor extension
  pulso login --token <pat> [--registry <url>]  Save API token and registry URL
  pulso login --user <id> --password <pw>   Log in with credentials and issue a CLI token
  pulso pack [dir]                          Create a .pulsoext zip bundle locally
  pulso publish [dir] [--registry <url>] [--token <pat>]  Validate, pack, and publish to registry
  pulso whoami                              Verify current authenticated publisher
`);
}

async function cmdInit(dirArg) {
  const targetDir = path.resolve(process.cwd(), dirArg || "my-pulso-extension");
  const slug = path
    .basename(targetDir)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-");

  await fs.mkdir(targetDir, { recursive: true });

  const manifest = {
    name: slug,
    displayName: slug
      .split("-")
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" "),
    version: "1.0.0",
    description: "A custom extension for PulsoEditor.",
    main: "index.js",
    engines: { pulso: ">=0.1.0" },
    category: "Tools",
    tags: ["pulso", slug],
    license: "MIT",
    icon: "🧩",
    activationEvents: ["*"],
    permissions: ["editor:read", "commands:register"],
    contributes: {
      commands: [
        {
          command: `${slug}.run`,
          title: `${slug}: Run Extension`,
        },
      ],
    },
  };

  const entryCode = `export function activate(ctx) {
  ctx.commands.register("${slug}.run", () => {
    const text = ctx.editor.getText() || "";
    ctx.ui.showNotification(\`[${slug}] Document length: \${text.length} chars\`);
  });
}

export function deactivate() {}
`;

  const readme = `# ${manifest.displayName}

${manifest.description}

## Publish
\`\`\`bash
npm run pulso -- publish ${dirArg || "."}
\`\`\`
`;

  await fs.writeFile(
    path.join(targetDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );
  await fs.writeFile(path.join(targetDir, "index.js"), entryCode, "utf8");
  await fs.writeFile(path.join(targetDir, "README.md"), readme, "utf8");

  console.log(`✔ Extension scaffolded at ${targetDir}`);
  console.log(`  Next: edit manifest.json / index.js and run:`);
  console.log(`  pulso publish "${targetDir}"`);
}

async function cmdLogin(flags) {
  const existing = await loadConfig();
  const registry = (flags.registry || existing.registry || DEFAULT_REGISTRY).replace(/\/$/, "");

  if (flags.token) {
    const res = await fetch(`${registry}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${flags.token}` },
    });
    const data = await res.json();
    if (!res.ok || !data.user) {
      console.error("✖ Invalid API token for registry:", registry);
      process.exit(1);
    }
    await saveConfig({ registry, token: flags.token, username: data.user.username });
    console.log(`✔ Authenticated as @${data.user.username} on ${registry}`);
    return;
  }

  if (flags.user && flags.password) {
    const res = await fetch(`${registry}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: flags.user,
        password: flags.password,
        issueToken: true,
        tokenName: `CLI (${os.hostname()})`,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.token) {
      console.error("✖ Login failed:", data.error || res.statusText);
      process.exit(1);
    }
    await saveConfig({ registry, token: data.token, username: data.user.username });
    console.log(`✔ Logged in as @${data.user.username} and saved CLI token to ${CONFIG_PATH}`);
    return;
  }

  console.error("✖ Provide either --token <pat> or --user <username> --password <password>");
  process.exit(1);
}

async function cmdWhoami(flags) {
  const cfg = await loadConfig();
  const registry = (flags.registry || cfg.registry || DEFAULT_REGISTRY).replace(/\/$/, "");
  const token = flags.token || process.env.PULSO_TOKEN || cfg.token;

  if (!token) {
    console.error("✖ Not logged in. Run: pulso login --token <your-token>");
    process.exit(1);
  }

  const res = await fetch(`${registry}/api/v1/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!data.user) {
    console.error("✖ Token is invalid or expired.");
    process.exit(1);
  }
  console.log(`@${data.user.username} (${data.user.displayName}) — ${registry}`);
}

const IGNORED_NAMES = new Set(["node_modules", ".git", ".DS_Store", "dist.pulsoext"]);

async function packDirectory(targetDir) {
  const manifestPath = path.join(targetDir, "manifest.json");
  let manifest;
  try {
    manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  } catch {
    throw new Error(`Could not read valid manifest.json in ${targetDir}`);
  }

  const zip = new AdmZip();

  async function walk(currentDir, relPrefix = "") {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_NAMES.has(entry.name) || entry.name.endsWith(".pulsoext")) continue;
      const full = path.join(currentDir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await walk(full, rel);
      } else {
        const content = await fs.readFile(full);
        zip.addFile(rel, content);
      }
    }
  }

  await walk(targetDir);
  return { manifest, buffer: zip.toBuffer() };
}

async function cmdPack(dirArg) {
  const targetDir = path.resolve(process.cwd(), dirArg || ".");
  const { manifest, buffer } = await packDirectory(targetDir);
  const outName = `${manifest.name}-${manifest.version}.pulsoext`;
  const outPath = path.join(targetDir, outName);
  await fs.writeFile(outPath, buffer);
  console.log(`✔ Packed ${outPath} (${(buffer.length / 1024).toFixed(1)} KB)`);
}

async function cmdPublish(dirArg, flags) {
  const cfg = await loadConfig();
  const registry = (flags.registry || process.env.PULSO_REGISTRY || cfg.registry || DEFAULT_REGISTRY).replace(
    /\/$/,
    ""
  );
  const token = flags.token || process.env.PULSO_TOKEN || cfg.token;

  if (!token) {
    console.error("✖ Missing auth token. Run `pulso login --token <pat>` or pass --token.");
    process.exit(1);
  }

  const targetDir = path.resolve(process.cwd(), dirArg || ".");
  console.log(`→ Packing extension from ${targetDir}...`);
  const { manifest, buffer } = await packDirectory(targetDir);

  const form = new FormData();
  const blob = new Blob([buffer], { type: "application/zip" });
  form.append("package", blob, `${manifest.name}-${manifest.version}.pulsoext`);

  console.log(`→ Publishing ${manifest.name}@${manifest.version} to ${registry}...`);
  const res = await fetch(`${registry}/api/v1/extensions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  const data = await res.json();
  if (!res.ok) {
    console.error(`✖ Publish failed (${res.status}): ${data.error || JSON.stringify(data)}`);
    process.exit(1);
  }

  console.log(`✔ Uploaded ${data.extension.id}@${data.extension.version}`);
  console.log(`  Status:   ${data.status || "PENDING_REVIEW"} (requiere aprobación en ${registry}/review)`);
  if (data.securityScan) {
    console.log(
      `  Security: Risk ${data.securityScan.riskLevel} (${data.securityScan.riskScore}/100, ${data.securityScan.findingsCount} findings)`
    );
  }
  console.log(`  SHA-256:  ${data.extension.sha256}`);
  console.log(`  Bundle:   ${data.extension.bundleUrl}`);
  console.log(`  Download: ${data.extension.downloadUrl}`);
}

async function main() {
  const [, , command, ...rest] = process.argv;
  const { flags, positional } = parseFlags(rest);

  switch (command) {
    case "init":
      await cmdInit(positional[0]);
      break;
    case "login":
      await cmdLogin(flags);
      break;
    case "whoami":
      await cmdWhoami(flags);
      break;
    case "pack":
      await cmdPack(positional[0]);
      break;
    case "publish":
      await cmdPublish(positional[0], flags);
      break;
    default:
      printHelp();
      break;
  }
}

main().catch((err) => {
  console.error("✖ Error:", err.message);
  process.exit(1);
});
