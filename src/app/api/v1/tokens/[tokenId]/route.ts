import { NextRequest } from "next/server";
import { authenticateRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";

export async function OPTIONS() {
  return optionsResponse();
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ tokenId: string }> }
) {
  const user = await authenticateRequest(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const { tokenId } = await context.params;
  const existing = await prisma.apiToken.findFirst({
    where: { id: tokenId, userId: user.id },
  });

  if (!existing) {
    return jsonResponse({ error: "Token not found" }, 404);
  }

  await prisma.apiToken.delete({ where: { id: tokenId } });
  return jsonResponse({ deleted: true });
}
