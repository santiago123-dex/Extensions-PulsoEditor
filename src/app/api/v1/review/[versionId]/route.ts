import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";

const ReviewActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  notes: z.string().max(1000).optional(),
});

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ versionId: string }> }
) {
  const user = await authenticateRequest(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
  if (user.role !== "ADMIN") {
    return jsonResponse({ error: "Forbidden: Admin role required" }, 403);
  }

  const { versionId } = await context.params;
  const body = await req.json();
  const parsed = ReviewActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid review action payload" }, 400);
  }

  const version = await prisma.extensionVersion.findUnique({
    where: { id: versionId },
    include: { extension: true },
  });
  if (!version) {
    return jsonResponse({ error: "Extension version not found" }, 404);
  }

  const { action, notes } = parsed.data;
  const newStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
  const now = new Date();

  await prisma.extensionVersion.update({
    where: { id: versionId },
    data: {
      status: newStatus,
      reviewNotes: notes?.trim() || null,
      reviewedAt: now,
      reviewedBy: user.username,
    },
  });

  if (action === "APPROVE") {
    const manifest = JSON.parse(version.manifestJson || "{}");
    await prisma.extension.update({
      where: { id: version.extensionId },
      data: {
        status: "APPROVED",
        latestVersion: version.version,
        displayName: manifest.displayName || version.extension.displayName,
        description: manifest.description || version.extension.description,
        category: manifest.category || version.extension.category,
        tags: JSON.stringify(manifest.tags || []),
        icon: manifest.icon || version.extension.icon,
        verified: true,
        reviewNotes: notes?.trim() || null,
      },
    });
  } else {
    // Only mark parent extension as REJECTED if it has no other approved versions
    const otherApproved = await prisma.extensionVersion.findFirst({
      where: {
        extensionId: version.extensionId,
        status: "APPROVED",
      },
      orderBy: { createdAt: "desc" },
    });

    await prisma.extension.update({
      where: { id: version.extensionId },
      data: {
        status: otherApproved ? "APPROVED" : "REJECTED",
        latestVersion: otherApproved ? otherApproved.version : version.version,
        reviewNotes: notes?.trim() || "Rechazada durante la revisión de seguridad.",
      },
    });
  }

  return jsonResponse({
    ok: true,
    versionId,
    extensionId: version.extensionId,
    version: version.version,
    status: newStatus,
  });
}
