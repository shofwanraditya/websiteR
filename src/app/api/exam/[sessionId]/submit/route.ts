import { z } from "zod";

import { examPost } from "@/server/http/exam-api";
import { submitExam } from "@/server/services/exam.service";

export const runtime = "nodejs";

const emptySchema = z.object({}).loose();

export function POST(request: Request, ctx: { params: Promise<{ sessionId: string }> }) {
  return examPost(request, ctx, emptySchema, (user, sessionId) => submitExam(user, sessionId));
}
