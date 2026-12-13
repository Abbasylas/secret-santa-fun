import { ping, storageKind } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Says which storage this deployment uses and whether it answers.
 * storage: "upstash" | "redis" (good on Vercel), "file" (local only),
 * "none" (on Vercel with no database connected: draws can't be saved).
 */
export async function GET() {
  let ok = false;
  let error: string | undefined;
  try {
    await ping();
    ok = true;
  } catch (e) {
    error = e instanceof Error ? e.message : "Storage didn’t answer.";
  }
  return Response.json(
    { storage: storageKind, ok, ...(error && { error }) },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
