import { clearSessionCookie } from "@/lib/auth";
import { jsonResponse, optionsResponse } from "@/lib/cors";

export async function OPTIONS() {
  return optionsResponse();
}

export async function POST() {
  await clearSessionCookie();
  return jsonResponse({ ok: true });
}
