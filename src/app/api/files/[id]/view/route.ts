import { serveFile } from "@/server/http/file-response";

export const runtime = "nodejs";

/** Pratinjau PDF inline (dipakai iframe halaman penilaian). */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return serveFile(id, "inline");
}
