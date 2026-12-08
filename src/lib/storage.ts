import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import AdmZip from "adm-zip";
import { ManifestSchema, type ExtensionManifest } from "./manifest";

const STORAGE_ROOT = path.join(process.cwd(), "storage", "packages");

export async function ensureStorageDir() {
  await fs.mkdir(STORAGE_ROOT, { recursive: true });
}

export interface StoredPackageInfo {
  packagePath: string; // relative path inside storage/packages
  packageSize: number;
  sha256: string;
  manifest: ExtensionManifest;
  readme: string;
  changelog: string;
}

export function extractPackageMetadata(zipBuffer: Buffer): {
  manifest: ExtensionManifest;
  readme: string;
  changelog: string;
  entryCode: string;
  files: string[];
  filesContent: Record<string, string>;
} {
  const zip = new AdmZip(zipBuffer);
  const entries = zip.getEntries();

  const findEntry = (filename: string) =>
    entries.find(
      (e) =>
        !e.isDirectory &&
        (e.entryName === filename ||
          e.entryName.toLowerCase() === filename.toLowerCase() ||
          e.entryName.replace(/^\.\//, "") === filename)
    );

  const manifestEntry = findEntry("manifest.json");
  if (!manifestEntry) {
    throw new Error("Package is missing required manifest.json at root");
  }

  let rawManifest: unknown;
  try {
    rawManifest = JSON.parse(manifestEntry.getData().toString("utf8"));
  } catch {
    throw new Error("manifest.json is not valid JSON");
  }

  const parsed = ManifestSchema.safeParse(rawManifest);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid manifest.json: ${issues}`);
  }

  const manifest = parsed.data;
  const mainEntry = findEntry(manifest.main.replace(/^\.\//, ""));
  if (!mainEntry) {
    throw new Error(`Entry point "${manifest.main}" declared in manifest.json was not found in package`);
  }

  const readmeEntry = findEntry("README.md");
  const changelogEntry = findEntry("CHANGELOG.md");

  const filesContent: Record<string, string> = {};
  for (const entry of entries) {
    if (entry.isDirectory) continue;
    if (
      /\.(js|mjs|cjs|ts|tsx|jsx|json|css|md|txt|html)$/i.test(entry.entryName) &&
      entry.header.size <= 512 * 1024
    ) {
      filesContent[entry.entryName] = entry.getData().toString("utf8");
    }
  }

  return {
    manifest,
    readme: readmeEntry ? readmeEntry.getData().toString("utf8") : "",
    changelog: changelogEntry ? changelogEntry.getData().toString("utf8") : "",
    entryCode: mainEntry.getData().toString("utf8"),
    files: entries.filter((e) => !e.isDirectory).map((e) => e.entryName),
    filesContent,
  };
}

export function buildZipFromFiles(
  manifest: Record<string, unknown>,
  files: Record<string, string>
): Buffer {
  const zip = new AdmZip();
  zip.addFile("manifest.json", Buffer.from(JSON.stringify(manifest, null, 2), "utf8"));
  for (const [filePath, content] of Object.entries(files)) {
    const normalized = filePath.replace(/^\/+/, "").replace(/\.\./g, "");
    if (!normalized || normalized === "manifest.json") continue;
    zip.addFile(normalized, Buffer.from(content, "utf8"));
  }
  return zip.toBuffer();
}

export async function saveExtensionPackage(
  extensionId: string,
  version: string,
  zipBuffer: Buffer
): Promise<StoredPackageInfo> {
  await ensureStorageDir();

  const { manifest, readme, changelog } = extractPackageMetadata(zipBuffer);
  const sha256 = crypto.createHash("sha256").update(zipBuffer).digest("hex");

  const safeFileName = `${extensionId.replace(/[^a-zA-Z0-9._-]/g, "_")}-${version}.pulsoext`;
  const fullPath = path.join(STORAGE_ROOT, safeFileName);
  await fs.writeFile(fullPath, zipBuffer);

  return {
    packagePath: safeFileName,
    packageSize: zipBuffer.length,
    sha256,
    manifest,
    readme,
    changelog,
  };
}

export async function readExtensionPackage(packagePath: string): Promise<Buffer> {
  const fullPath = path.join(STORAGE_ROOT, path.basename(packagePath));
  return fs.readFile(fullPath);
}

export async function readExtensionBundle(packagePath: string): Promise<{
  manifest: ExtensionManifest;
  entryCode: string;
  readme: string;
  files: Record<string, string>;
}> {
  const buffer = await readExtensionPackage(packagePath);
  const meta = extractPackageMetadata(buffer);
  const zip = new AdmZip(buffer);
  const files: Record<string, string> = {};

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    if (
      /\.(js|mjs|cjs|ts|json|css|md|txt)$/i.test(entry.entryName) &&
      entry.header.size <= 512 * 1024
    ) {
      files[entry.entryName] = entry.getData().toString("utf8");
    }
  }

  return {
    manifest: meta.manifest,
    entryCode: meta.entryCode,
    readme: meta.readme,
    files,
  };
}
