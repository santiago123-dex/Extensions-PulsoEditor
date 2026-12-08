import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";

const AUTH_SECRET =
  process.env.PULSO_AUTH_SECRET || "pulso-dev-secret-change-in-production-32chars";
const SESSION_COOKIE = "pulso_session";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateApiToken(): { rawToken: string; prefix: string; hash: string } {
  const random = crypto.randomBytes(24).toString("hex");
  const rawToken = `pulso_pat_${random}`;
  return {
    rawToken,
    prefix: rawToken.slice(0, 16) + "...",
    hash: hashToken(rawToken),
  };
}

function signSession(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifySession(token: string): { userId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed.userId || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return { userId: parsed.userId };
  } catch {
    return null;
  }
}

export async function createSessionCookie(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, signSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function authenticateRequest(req?: NextRequest) {
  // 1. Check Bearer token (CLI / API / CI)
  const authHeader = req?.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const rawToken = authHeader.slice(7).trim();
    if (rawToken) {
      const tokenRecord = await prisma.apiToken.findUnique({
        where: { tokenHash: hashToken(rawToken) },
        include: { user: true },
      });
      if (tokenRecord) {
        await prisma.apiToken.update({
          where: { id: tokenRecord.id },
          data: { lastUsedAt: new Date() },
        });
        return tokenRecord.user;
      }
      return null;
    }
  }

  // 2. Check session cookie (Web dashboard)
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!sessionToken) return null;
  const session = verifySession(sessionToken);
  if (!session) return null;

  return prisma.user.findUnique({ where: { id: session.userId } });
}
