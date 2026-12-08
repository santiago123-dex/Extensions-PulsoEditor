import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";
import { readExtensionBundle } from "@/lib/storage";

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
    const { searchParams } = new URL(req.url);
    const requestedVersion = searchParams.get("version");
    const countInstall = searchParams.get("install") === "true";

    const currentUser = await authenticateRequest(req);
    const isAdmin = currentUser?.role === "ADMIN";

    const ext = await prisma.extension.findUnique({
      where: { id: decodedId },
    });
    if (!ext) {
      return jsonResponse({ error: "Extension not found" }, 404);
    }

    const ver = requestedVersion
      ? await prisma.extensionVersion.findUnique({
          where: {
            extensionId_version: {
              extensionId: decodedId,
              version: requestedVersion,
            },
          },
        })
      : await prisma.extensionVersion.findFirst({
          where: {
            extensionId: decodedId,
            ...(isAdmin ? {} : { status: "APPROVED" }),
          },
          orderBy: { createdAt: "desc" },
        });

    if (!ver || (!isAdmin && ver.status !== "APPROVED")) {
      return jsonResponse(
        { error: "No approved version available for this extension" },
        403
      );
    }

    const bundle = await readExtensionBundle(ver.packagePath);

    if (countInstall) {
      await prisma.$transaction([
        prisma.extension.update({
          where: { id: decodedId },
          data: { downloads: { increment: 1 } },
        }),
        prisma.extensionVersion.update({
          where: { id: ver.id },
          data: { downloads: { increment: 1 } },
        }),
      ]);
    }

    return jsonResponse({
      id: ext.id,
      version: ver.version,
      status: ver.status,
      sha256: ver.sha256,
      engineVersion: ver.engineVersion,
      main: ver.main,
      manifest: bundle.manifest,
      entryCode: bundle.entryCode,
      files: bundle.files,
    });
  } catch (err) {
    console.error("Bundle fetch error:", err);
    return jsonResponse({ error: "Failed to load extension bundle" }, 500);
  }
}
