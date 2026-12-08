import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";
import { readExtensionBundle } from "@/lib/storage";
import { buildPreviewFromManifest } from "@/lib/preview";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  const currentUser = await authenticateRequest(req);

  const ext = await prisma.extension.findUnique({
    where: { id: decodedId },
    include: {
      publisher: {
        select: { id: true, username: true, displayName: true },
      },
      versions: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!ext) {
    return jsonResponse({ error: "Extension not found" }, 404);
  }

  const isPrivileged =
    currentUser?.role === "ADMIN" || currentUser?.id === ext.publisher.id;

  const visibleVersions = isPrivileged
    ? ext.versions
    : ext.versions.filter((v) => v.status === "APPROVED");

  if (!isPrivileged && (ext.status !== "APPROVED" || visibleVersions.length === 0)) {
    return jsonResponse({ error: "Extension is not published yet" }, 404);
  }

  const origin = new URL(req.url).origin;
  const latest = visibleVersions[0];

  let files: Record<string, string> = {};
  if (latest) {
    try {
      const bundle = await readExtensionBundle(latest.packagePath);
      files = bundle.files;
    } catch {
      files = {};
    }
  }

  const parsedManifest = latest ? JSON.parse(latest.manifestJson) : null;
  let themeDefinition: Record<string, unknown> | null = null;
  if (files["theme.json"]) {
    try {
      themeDefinition = JSON.parse(files["theme.json"]);
    } catch {
      themeDefinition = null;
    }
  }

  return jsonResponse({
    extension: {
      id: ext.id,
      name: ext.name,
      displayName: ext.displayName,
      description: ext.description,
      category: ext.category,
      tags: JSON.parse(ext.tags || "[]"),
      license: ext.license,
      repository: ext.repository,
      homepage: ext.homepage,
      icon: ext.icon,
      latestVersion: latest?.version ?? ext.latestVersion,
      status: latest?.status ?? ext.status,
      riskLevel: latest?.riskLevel ?? "LOW",
      reviewedAt: latest?.reviewedAt ?? null,
      reviewedBy: latest?.reviewedBy ?? null,
      reviewNotes: latest?.reviewNotes ?? ext.reviewNotes,
      downloads: ext.downloads,
      verified: ext.verified,
      publisher: {
        username: ext.publisher.username,
        displayName: ext.publisher.displayName,
      },
      readme: latest?.readme ?? "",
      manifest: parsedManifest,
      preview: buildPreviewFromManifest(parsedManifest),
      themeDefinition,
      permissions: latest ? JSON.parse(latest.permissions || "[]") : [],
      contributes: latest ? JSON.parse(latest.contributes || "{}") : {},
      files,
      downloadUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/download`,
      bundleUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/bundle`,
      previewUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/preview`,
      versions: visibleVersions.map((v) => ({
        id: v.id,
        version: v.version,
        status: v.status,
        riskLevel: v.riskLevel,
        engineVersion: v.engineVersion,
        main: v.main,
        packageSize: v.packageSize,
        sha256: v.sha256,
        downloads: v.downloads,
        reviewedAt: v.reviewedAt,
        createdAt: v.createdAt,
        downloadUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/download?version=${v.version}`,
        bundleUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/bundle?version=${v.version}`,
      })),
      createdAt: ext.createdAt,
      updatedAt: ext.updatedAt,
    },
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await authenticateRequest(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);

  const ext = await prisma.extension.findUnique({ where: { id: decodedId } });
  if (!ext) return jsonResponse({ error: "Extension not found" }, 404);
  if (ext.publisherId !== user.id && user.role !== "ADMIN") {
    return jsonResponse({ error: "Forbidden: you do not own this extension" }, 403);
  }

  await prisma.extension.delete({ where: { id: decodedId } });
  return jsonResponse({ deleted: true, id: decodedId });
}
