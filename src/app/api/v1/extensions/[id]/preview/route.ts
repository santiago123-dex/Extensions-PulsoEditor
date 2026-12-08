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
  try {
    const { id } = await context.params;
    const decodedId = decodeURIComponent(id);
    const currentUser = await authenticateRequest(req);
    const isAdmin = currentUser?.role === "ADMIN";

    const ext = await prisma.extension.findUnique({
      where: { id: decodedId },
      include: {
        publisher: { select: { username: true, displayName: true } },
      },
    });
    if (!ext) return jsonResponse({ error: "Extension not found" }, 404);

    const ver = await prisma.extensionVersion.findFirst({
      where: {
        extensionId: decodedId,
        ...(isAdmin ? {} : { status: "APPROVED" }),
      },
      orderBy: { createdAt: "desc" },
    });

    if (!ver) {
      return jsonResponse({ error: "No approved preview available" }, 403);
    }

    const manifest = JSON.parse(ver.manifestJson || "{}");
    const preview = buildPreviewFromManifest(manifest);

    let themeDefinition: Record<string, unknown> | null = null;
    try {
      const bundle = await readExtensionBundle(ver.packagePath);
      if (bundle.files["theme.json"]) {
        themeDefinition = JSON.parse(bundle.files["theme.json"]);
      }
    } catch {
      themeDefinition = null;
    }

    return jsonResponse({
      id: ext.id,
      displayName: ext.displayName,
      description: ext.description,
      category: ext.category,
      icon: ext.icon,
      version: ver.version,
      publisher: ext.publisher,
      preview,
      themeDefinition,
    });
  } catch (err) {
    console.error("Preview fetch error:", err);
    return jsonResponse({ error: "Failed to build extension preview" }, 500);
  }
}
