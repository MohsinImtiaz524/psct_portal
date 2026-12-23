import { NextResponse } from "next/server";
import { z } from "zod";
import { currentPrincipal } from "@/modules/auth/server/principal";
import { getDb } from "@/lib/server/db";
import { isArenaEnabled } from "@/modules/arena/flag";
import { ARENA_CONFIG } from "@/modules/arena/config";
import { karachiDateKey } from "@/modules/arena/time";
import { updateRestDay } from "@/modules/arena/server";

const profileSchema = z.object({
  sparkName: z.string().trim().min(1).max(ARENA_CONFIG.spark.maxNameLength).optional(),
  sparkColor: z.enum(ARENA_CONFIG.spark.colors).optional(),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  restDayOfWeek: z.number().int().min(1).max(7).optional(),
  completeWelcome: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  if (!isArenaEnabled()) {
    return NextResponse.json({ error: { message: "Arena is currently disabled." } }, { status: 404 });
  }

  const principal = await currentPrincipal();
  if (!principal) {
    return NextResponse.json({ error: { message: "Sign in required." } }, { status: 401 });
  }

  const raw = await request.json().catch(() => null);
  if (principal.role !== "STUDENT") {
    return NextResponse.json({ error: { message: "Arena is available to students." } }, { status: 403 });
  }
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: { message: "Invalid Arena profile input." } }, { status: 400 });
  }

  const { sparkName, sparkColor, examDate, restDayOfWeek, completeWelcome } = parsed.data;
  const studentId = principal.id;
  const db = getDb();
  const todayKey = karachiDateKey();

  if (restDayOfWeek !== undefined) {
    await updateRestDay(studentId, restDayOfWeek);
  }

  const updated = await db.arenaStudentState.upsert({
    where: { studentId },
    create: {
      studentId,
      lastEvaluatedDate: todayKey,
      ...(sparkName !== undefined ? { sparkName } : {}),
      ...(sparkColor !== undefined ? { sparkColor } : {}),
      ...(examDate !== undefined ? { examDate } : {}),
      ...(completeWelcome ? { welcomeCompletedAt: new Date() } : {}),
    },
    update: {
      ...(sparkName !== undefined ? { sparkName } : {}),
      ...(sparkColor !== undefined ? { sparkColor } : {}),
      ...(examDate !== undefined ? { examDate } : {}),
      ...(completeWelcome ? { welcomeCompletedAt: new Date() } : {}),
    },
  });

  return NextResponse.json({ data: updated });
}
