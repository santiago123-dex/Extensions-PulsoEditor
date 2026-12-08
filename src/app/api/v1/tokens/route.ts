import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateRequest, generateApiToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonResponse, optionsResponse } from "@/lib/cors";

const CreateTokenSchema = z.object({
  name: z.string().min(2).max(60),
});

export async function OPTIONS() {
  return optionsResponse();
}

export async function GET(req: NextRequest) {
  const user = await authenticateRequest(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const tokens = await prisma.apiToken.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      tokenPrefix: true,
      lastUsedAt: true,
      createdAt: true,
    },
  });

  return jsonResponse({ tokens });
}

export async function POST(req: NextRequest) {
  const user = await authenticateRequest(req);
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const body = await req.json();
  const parsed = CreateTokenSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "Token name must be 2-60 characters" }, 400);
  }

  const generated = generateApiToken();
  const record = await prisma.apiToken.create({
    data: {
      name: parsed.data.name,
      tokenPrefix: generated.prefix,
      tokenHash: generated.hash,
      userId: user.id,
    },
    select: {
      id: true,
      name: true,
      tokenPrefix: true,
      createdAt: true,
    },
  });

  return jsonResponse({ token: record, rawToken: generated.rawToken }, 201);
}
