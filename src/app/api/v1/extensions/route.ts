import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";
import {
  buildZipFromFiles,
  extractPackageMetadata,
  saveExtensionPackage,
} from "@/lib/storage";
import { scanExtensionFiles } from "@/lib/security-scanner";
import { buildPreviewFromManifest } from "@/lib/preview";

const JsonPublishSchema = z.object({
  manifest: z.record(z.string(), z.unknown()),
  files: z.record(z.string(), z.string()),
});

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const publisher = (searchParams.get("publisher") || "").trim();
    const mine = searchParams.get("mine") === "true";
    const sort = searchParams.get("sort") || "downloads";
    const page = Math.max(1, Number(searchParams.get("page") || "1"));
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || "20")));

    const where: Record<string, unknown> = {};

    if (mine) {
      const user = await authenticateRequest(req);
      if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
      where.publisherId = user.id;
    } else {
      // Public Marketplace & PulsoEditor ONLY see APPROVED extensions
      where.status = "APPROVED";
      if (publisher) {
        where.publisher = { username: publisher };
      }
    }

    if (q) {
      where.OR = [
        { id: { contains: q } },
        { name: { contains: q } },
        { displayName: { contains: q } },
        { description: { contains: q } },
        { tags: { contains: q } },
      ];
    }
    if (category && category !== "All") {
      where.category = category;
    }

    const orderBy =
      sort === "recent"
        ? { updatedAt: "desc" as const }
        : sort === "name"
          ? { displayName: "asc" as const }
          : { downloads: "desc" as const };

    const [total, items] = await Promise.all([
      prisma.extension.count({ where }),
      prisma.extension.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          publisher: {
            select: { username: true, displayName: true },
          },
          versions: {
            where: mine ? {} : { status: "APPROVED" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              version: true,
              status: true,
              riskLevel: true,
              riskScore: true,
              reviewNotes: true,
              engineVersion: true,
              manifestJson: true,
              permissions: true,
              sha256: true,
              packageSize: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    const origin = new URL(req.url).origin;

    const extensions = items.map((ext) => {
      const latest = ext.versions[0];
      const latestManifest = latest ? JSON.parse(latest.manifestJson || "{}") : null;
      return {
        id: ext.id,
        name: ext.name,
        displayName: ext.displayName,
        description: ext.description,
        category: ext.category,
        tags: JSON.parse(ext.tags || "[]"),
        license: ext.license,
        icon: ext.icon,
        repository: ext.repository,
        homepage: ext.homepage,
        latestVersion: latest?.version ?? ext.latestVersion,
        status: mine ? (latest?.status ?? ext.status) : ext.status,
        reviewNotes: latest?.reviewNotes ?? ext.reviewNotes,
        riskLevel: latest?.riskLevel ?? "LOW",
        downloads: ext.downloads,
        verified: ext.verified,
        publisher: ext.publisher,
        engineVersion: latest?.engineVersion ?? ">=0.1.0",
        permissions: latest ? JSON.parse(latest.permissions || "[]") : [],
        preview: buildPreviewFromManifest(latestManifest),
        sha256: latest?.sha256 ?? null,
        packageSize: latest?.packageSize ?? 0,
        downloadUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/download`,
        bundleUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/bundle`,
        previewUrl: `${origin}/api/v1/extensions/${encodeURIComponent(ext.id)}/preview`,
        updatedAt: ext.updatedAt,
        createdAt: ext.createdAt,
      };
    });

    return jsonResponse({
      extensions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    console.error("List extensions error:", err);
    return jsonResponse({ error: "Failed to list extensions" }, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await authenticateRequest(req);
    if (!user) {
      return jsonResponse(
        { error: "Unauthorized. Provide a Bearer API token or sign in." },
        401
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let zipBuffer: Buffer;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("package");
      if (!file || !(file instanceof File)) {
        return jsonResponse(
          { error: 'Multipart upload must include a "package" (.zip or .pulsoext) file field' },
          400
        );
      }
      if (file.size > 15 * 1024 * 1024) {
        return jsonResponse({ error: "Package exceeds maximum size of 15MB" }, 413);
      }
      zipBuffer = Buffer.from(await file.arrayBuffer());
    } else if (contentType.includes("application/json")) {
      const body = await req.json();
      const parsed = JsonPublishSchema.safeParse(body);
      if (!parsed.success) {
        return jsonResponse(
          {
            error: "JSON publish requires { manifest: {...}, files: { 'index.js': '...' } }",
            details: parsed.error.flatten(),
          },
          400
        );
      }
      zipBuffer = buildZipFromFiles(parsed.data.manifest, parsed.data.files);
    } else {
      return jsonResponse(
        {
          error:
            "Unsupported Content-Type. Use multipart/form-data (field 'package') or application/json.",
        },
        415
      );
    }

    let meta;
    try {
      meta = extractPackageMetadata(zipBuffer);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : "Invalid extension package" },
        400
      );
    }

    if (meta.manifest.publisher && meta.manifest.publisher !== user.username) {
      return jsonResponse(
        {
          error: `manifest.publisher ("${meta.manifest.publisher}") does not match authenticated publisher ("${user.username}")`,
        },
        403
      );
    }

    const extensionId = `${user.username}.${meta.manifest.name}`;

    const existingVersion = await prisma.extensionVersion.findUnique({
      where: {
        extensionId_version: {
          extensionId,
          version: meta.manifest.version,
        },
      },
    });
    if (existingVersion) {
      return jsonResponse(
        {
          error: `Version ${meta.manifest.version} of ${extensionId} is already uploaded. Bump version in manifest.json.`,
        },
        409
      );
    }

    // Run automatic static security scan on all source files
    const scan = scanExtensionFiles(meta.filesContent, meta.manifest.permissions);
    const stored = await saveExtensionPackage(extensionId, meta.manifest.version, zipBuffer);

    const existingExt = await prisma.extension.findUnique({ where: { id: extensionId } });

    const extension = existingExt
      ? existingExt
      : await prisma.extension.create({
          data: {
            id: extensionId,
            name: stored.manifest.name,
            displayName: stored.manifest.displayName,
            description: stored.manifest.description,
            category: stored.manifest.category,
            tags: JSON.stringify(stored.manifest.tags),
            license: stored.manifest.license,
            repository: stored.manifest.repository || null,
            homepage: stored.manifest.homepage || null,
            icon: stored.manifest.icon || null,
            latestVersion: stored.manifest.version,
            status: "PENDING_REVIEW",
            publisherId: user.id,
          },
        });

    const versionRecord = await prisma.extensionVersion.create({
      data: {
        extensionId: extension.id,
        version: stored.manifest.version,
        engineVersion: stored.manifest.engines?.pulso ?? ">=0.1.0",
        main: stored.manifest.main,
        manifestJson: JSON.stringify({ ...stored.manifest, publisher: user.username }),
        readme: stored.readme,
        changelog: stored.changelog,
        permissions: JSON.stringify(stored.manifest.permissions),
        contributes: JSON.stringify(stored.manifest.contributes),
        packagePath: stored.packagePath,
        packageSize: stored.packageSize,
        sha256: stored.sha256,
        status: "PENDING_REVIEW",
        riskLevel: scan.riskLevel,
        riskScore: scan.riskScore,
        securityReport: JSON.stringify(scan.findings),
      },
    });

    const origin = new URL(req.url).origin;

    return jsonResponse(
      {
        published: true,
        status: "PENDING_REVIEW",
        message:
          "Extensión enviada a revisión de seguridad. Aparecerá en el Marketplace y PulsoEditor una vez sea aprobada.",
        securityScan: {
          riskLevel: scan.riskLevel,
          riskScore: scan.riskScore,
          findingsCount: scan.findings.length,
        },
        extension: {
          id: extension.id,
          versionId: versionRecord.id,
          displayName: stored.manifest.displayName,
          version: versionRecord.version,
          sha256: versionRecord.sha256,
          packageSize: versionRecord.packageSize,
          downloadUrl: `${origin}/api/v1/extensions/${encodeURIComponent(extension.id)}/download?version=${versionRecord.version}`,
          bundleUrl: `${origin}/api/v1/extensions/${encodeURIComponent(extension.id)}/bundle?version=${versionRecord.version}`,
        },
      },
      201
    );
  } catch (err) {
    console.error("Publish extension error:", err);
    return jsonResponse({ error: "Failed to publish extension" }, 500);
  }
}
