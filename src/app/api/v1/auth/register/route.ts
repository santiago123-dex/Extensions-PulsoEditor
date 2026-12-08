import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, generateApiToken, hashPassword } from "@/lib/auth";
import { jsonResponse, optionsResponse } from "@/lib/cors";

const RegisterSchema = z.object({
  username: z
    .string()
    .min(2)
    .max(30)
    .regex(/^[a-z0-9-]+$/, "username must be lowercase letters, numbers, or hyphens"),
  displayName: z.string().min(2).max(60),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  issueToken: z.boolean().optional(),
});

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return jsonResponse(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        400
      );
    }

    const { username, displayName, email, password, issueToken } = parsed.data;
    const existing = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
    });
    if (existing) {
      return jsonResponse({ error: "Username or email already registered" }, 409);
    }

    const user = await prisma.user.create({
      data: {
        username,
        displayName,
        email,
        passwordHash: hashPassword(password),
      },
    });

    await createSessionCookie(user.id);

    let apiToken: string | undefined;
    if (issueToken) {
      const generated = generateApiToken();
      await prisma.apiToken.create({
        data: {
          name: "CLI Initial Token",
          tokenPrefix: generated.prefix,
          tokenHash: generated.hash,
          userId: user.id,
        },
      });
      apiToken = generated.rawToken;
    }

    return jsonResponse(
      {
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          email: user.email,
          role: user.role,
        },
        ...(apiToken ? { token: apiToken } : {}),
      },
      201
    );
  } catch (err) {
    console.error("Register error:", err);
    return jsonResponse({ error: "Internal server error" }, 500);
  }
}
