import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, generateApiToken, verifyPassword } from "@/lib/auth";
import { jsonResponse, optionsResponse } from "@/lib/cors";

const LoginSchema = z.object({
  identifier: z.string().min(2), // username or email
  password: z.string().min(1),
  issueToken: z.boolean().optional(),
  tokenName: z.string().max(60).optional(),
});

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse({ error: "Invalid credentials payload" }, 400);
    }

    const { identifier, password, issueToken, tokenName } = parsed.data;
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return jsonResponse({ error: "Invalid username/email or password" }, 401);
    }

    await createSessionCookie(user.id);

    let apiToken: string | undefined;
    if (issueToken) {
      const generated = generateApiToken();
      await prisma.apiToken.create({
        data: {
          name: tokenName || "CLI Token",
          tokenPrefix: generated.prefix,
          tokenHash: generated.hash,
          userId: user.id,
        },
      });
      apiToken = generated.rawToken;
    }

    return jsonResponse({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        email: user.email,
        role: user.role,
      },
      ...(apiToken ? { token: apiToken } : {}),
    });
  } catch (err) {
    console.error("Login error:", err);
    return jsonResponse({ error: "Internal server error" }, 500);
  }
}
