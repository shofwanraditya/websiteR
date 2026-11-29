import { proctorEventSchema } from "@/lib/validation/exam";
import { examPost } from "@/server/http/exam-api";
import { recordProctorEvent } from "@/server/services/exam.service";

export const runtime = "nodejs";

export function POST(request: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  return examPost(request, ctx, proctorEventSchema, (user, sessionId, input) => recordProctorEvent(user, sessionId, input));
}
