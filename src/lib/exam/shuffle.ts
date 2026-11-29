// Pengacakan soal & opsi (murni, dapat diuji). Urutan dibangun sekali saat
// sesi dibuat dan disimpan di exam_sessions.question_order / option_order.

export type Rng = () => number; // [0, 1)

/** PRNG mulberry32 deterministik — berguna untuk urutan yang dapat direproduksi/diuji. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates memakai rng; mengembalikan salinan baru (input tak diubah). */
export function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = a[i]!;
    a[i] = a[j]!;
    a[j] = tmp;
  }
  return a;
}

export type OrderableQuestion = { id: string; optionIds: string[] };
export type ExamOrder = { questionOrder: string[]; optionOrder: Record<string, string[]> };

/**
 * Bangun urutan soal & opsi untuk satu sesi. questionCount (bila diset) memilih
 * subset acak setelah pengacakan soal. Opsi hanya diurut untuk soal terpilih.
 */
export function buildExamOrder(
  questions: readonly OrderableQuestion[],
  opts: { shuffleQuestions: boolean; shuffleOptions: boolean; questionCount: number | null; rng: Rng },
): ExamOrder {
  let order = opts.shuffleQuestions ? shuffled(questions, opts.rng) : questions.slice();
  if (opts.questionCount != null && opts.questionCount < order.length) {
    order = order.slice(0, opts.questionCount);
  }
  const optionOrder: Record<string, string[]> = {};
  for (const q of order) {
    if (q.optionIds.length === 0) continue;
    optionOrder[q.id] = opts.shuffleOptions ? shuffled(q.optionIds, opts.rng) : q.optionIds.slice();
  }
  return { questionOrder: order.map((q) => q.id), optionOrder };
}

/** Susun ulang soal (dan opsinya) sesuai urutan tersimpan, untuk ditampilkan ke klien. */
export function applyExamOrder<Q extends { id: string }, O extends { id: string }>(
  questions: readonly Q[],
  optionsByQuestion: Record<string, readonly O[]>,
  order: ExamOrder,
): Array<Q & { options: O[] }> {
  const qById = new Map(questions.map((q) => [q.id, q] as const));
  const out: Array<Q & { options: O[] }> = [];
  for (const qid of order.questionOrder) {
    const q = qById.get(qid);
    if (!q) continue;
    const opts = optionsByQuestion[qid] ?? [];
    const optOrder = order.optionOrder[qid];
    const oById = new Map(opts.map((o) => [o.id, o] as const));
    const ordered = optOrder
      ? optOrder.map((id) => oById.get(id)).filter((o): o is O => Boolean(o))
      : opts.slice();
    out.push({ ...q, options: ordered });
  }
  return out;
}
