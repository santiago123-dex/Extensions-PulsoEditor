import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";
import { readExtensionBundle } from "@/lib/storage";
import { buildAiReviewPrompt, type SecurityFinding } from "@/lib/security-scanner";

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(req: NextRequest) {
  const user = await authenticateRequest(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
  if (user.role !== "ADMIN") {
    return jsonResponse({ error: "Forbidden: Admin role required" }, 403);
  }

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status") || "PENDING_REVIEW";

  const where = statusFilter === "ALL" ? {} : { status: statusFilter };

  const [versions, pendingCount, approvedCount, rejectedCount] = await Promise.all([
    prisma.extensionVersion.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        extension: {
          include: {
            publisher: {
              select: { username: true, displayName: true, email: true },
            },
          },
        },
      },
    }),
    prisma.extensionVersion.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.extensionVersion.count({ where: { status: "APPROVED" } }),
    prisma.extensionVersion.count({ where: { status: "REJECTED" } }),
  ]);

  const items = await Promise.all(
    versions.map(async (v) => {
      let files: Record<string, string> = {};
      try {
        const bundle = await readExtensionBundle(v.packagePath);
        files = bundle.files;
      } catch {
        files = {};
      }

      const permissions: string[] = JSON.parse(v.permissions || "[]");
      const findings: SecurityFinding[] = JSON.parse(v.securityReport || "[]");
      const aiReviewPrompt = buildAiReviewPrompt({
        extensionId: v.extensionId,
        displayName: v.extension.displayName,
        version: v.version,
        description: v.extension.description,
        publisher: v.extension.publisher.username,
        permissions,
        riskLevel: v.riskLevel,
        riskScore: v.riskScore,
        findings,
        files,
      });

      return {
        versionId: v.id,
        extensionId: v.extensionId,
        displayName: v.extension.displayName,
        description: v.extension.description,
        category: v.extension.category,
        icon: v.extension.icon,
        publisher: v.extension.publisher,
        version: v.version,
        status: v.status,
        riskLevel: v.riskLevel,
        riskScore: v.riskScore,
        findings,
        permissions,
        manifest: JSON.parse(v.manifestJson || "{}"),
        files,
        aiReviewPrompt,
        reviewNotes: v.reviewNotes,
        reviewedBy: v.reviewedBy,
        reviewedAt: v.reviewedAt,
        createdAt: v.createdAt,
      };
    })
  );

  return jsonResponse({
    items,
    counts: {
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
    },
  });
}
