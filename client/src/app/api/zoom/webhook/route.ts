import { forgetZoomUser, verifyZoom, zoomChallenge } from "@/server/oauth";

/**
 * Zoom's event address (Zoom app → Features → Access: Secret Token = ZOOM_WEBHOOK_SECRET; also the
 * app's Deauthorization Notification Endpoint). Answers Zoom's address check, and on
 * app_deauthorized deletes that Zoom user's tokens. Everything else is ignored.
 */
export async function POST(request: Request) {
  const secret = process.env["ZOOM_WEBHOOK_SECRET"]?.trim();
  if (!secret) return new Response("Not set up", { status: 503 });
  const raw = await request.text();
  if (raw.length > 64_000) return new Response("Too big", { status: 413 });
  const h = request.headers;
  if (!verifyZoom(raw, h.get("x-zm-request-timestamp"), h.get("x-zm-signature"), secret)) {
    return new Response("Bad signature", { status: 401 });
  }
  try {
    const body = JSON.parse(raw) as { event?: string; payload?: { plainToken?: unknown; user_id?: unknown } };
    if (body.event === "endpoint.url_validation" && typeof body.payload?.plainToken === "string") {
      return Response.json(zoomChallenge(body.payload.plainToken.slice(0, 200), secret));
    }
    if (body.event === "app_deauthorized" && typeof body.payload?.user_id === "string") {
      const n = await forgetZoomUser(body.payload.user_id.slice(0, 200));
      console.info(`[zoom] removed by a user, ${n} connection(s) deleted`);
    }
    return new Response("ok");
  } catch (e) {
    console.error("zoom webhook", (e as Error)?.message?.slice(0, 200));
    return new Response("Try again", { status: 500 });
  }
}
