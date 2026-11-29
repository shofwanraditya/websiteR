import { serveFile } from "@/server/http/file-response";

export const runtime = "nodejs";

/** Unduh file (attachment). */
export async function GET(_request: Request, ctx: RouteContext<"/api/files/[id]">) {
  const { id } = await ctx.params;
  return serveFile(id, "attachment");
}
