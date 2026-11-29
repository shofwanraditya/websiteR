import { heartbeatSchema } from "@/lib/validation/exam";
import { examPost } from "@/server/http/exam-api";
import { heartbeat } from "@/server/services/exam.service";

export const runtime = "nodejs";

export function POST(request: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  return examPost(request, ctx, heartbeatSchema, (user, sessionId, input) => heartbeat(user, sessionId, input));
}
