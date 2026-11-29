import { answerSaveSchema } from "@/lib/validation/exam";
import { examPost } from "@/server/http/exam-api";
import { saveAnswer } from "@/server/services/exam.service";

export const runtime = "nodejs";

export function POST(request: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  return examPost(request, ctx, answerSaveSchema, (user, sessionId, input) => saveAnswer(user, sessionId, input));
}
