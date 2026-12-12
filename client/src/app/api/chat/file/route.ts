import { z } from "zod";
import { chatAccess } from "@/server/chat-access";
import { storage, type StoredFile } from "@/server/chat-storage";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    const access = await chatAccess(
      params.get("client") ?? "",
      params.get("portal") === "1",
    );
    const file = await access.query<StoredFile>({
      op: "file",
      id: z.uuid().parse(params.get("message")),
    });
    if (!/^[a-f0-9]{64}$/.test(file.path)) throw Error();
    const download = file.type === "file" || params.has("download");
    const bucket = await storage();
    const { data } = await bucket.createSignedUrl(
      file.path,
      download ? 60 : 300,
      {},
    );
    if (data) {
      const url = new URL(data.signedUrl);
      if (download) url.searchParams.set("download", file.name);
      return new Response(null, {
        status: 307,
        headers: { ...headers, Location: url.href },
      });
    }
  } catch {
    /* Never disclose private paths or the existence of a foreign file. */
  }
  return new Response("Attachment unavailable", { status: 404, headers });
}
