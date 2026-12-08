import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CORS_HEADERS, jsonResponse, optionsResponse } from "@/lib/cors";
import { readExtensionPackage } from "@/lib/storage";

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
        { error: "No approved version available to download" },
        403
      );
    }

    const buffer = await readExtensionPackage(ver.packagePath);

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

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${decodedId}-${ver.version}.pulsoext"`,
        "X-Pulso-SHA256": ver.sha256,
        "X-Pulso-Version": ver.version,
      },
    });
  } catch (err) {
    console.error("Download error:", err);
    return jsonResponse({ error: "Failed to download extension package" }, 500);
  }
}
