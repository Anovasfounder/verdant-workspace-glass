// The hourly pass of Lee's brain (src/server/lee-brain.ts). Open to any caller on purpose: it takes
// no input, returns only counts, and the database lets it run at most once every 45 minutes.
import { runBrain } from "@/server/lee-brain";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const r = await runBrain();
    return Response.json(r, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ran: false }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
