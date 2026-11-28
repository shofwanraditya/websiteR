import "server-only";

import { db } from "@/server/db";

export async function getEnrollment(userId: string, academicPeriod: string) {
  return db.shiftEnrollment.findUnique({
    where: { userId_academicPeriod: { userId, academicPeriod } },
    include: {
      shift: {
        include: {
          assistants: { include: { user: { select: { name: true } } } },
        },
      },
    },
  });
}

/** Pengumuman terbit untuk semua shift atau shift praktikan. Disematkan di atas. */
export async function listAnnouncementsForShift(shiftId: string | null, limit = 10) {
  return db.announcement.findMany({
    where: {
      publishedAt: { not: null, lte: new Date() },
      OR: [{ shiftId: null }, ...(shiftId ? [{ shiftId }] : [])],
    },
    orderBy: [{ pinned: "desc" }, { publishedAt: "desc" }],
    take: limit,
    select: {
      id: true,
      title: true,
      body: true,
      pinned: true,
      publishedAt: true,
      shift: { select: { code: true } },
      author: { select: { name: true } },
    },
  });
}
