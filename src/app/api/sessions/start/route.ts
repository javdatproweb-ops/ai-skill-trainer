import { NextResponse } from "next/server";
import { z } from "zod";
import { getActorIdentity } from "@/lib/auth";
import { startNewTrainingSession } from "@/lib/sessions-service";

const startSchema = z.object({
  track: z.enum(["sales", "interview"]),
  isExam: z.boolean().optional().default(false),
  examDurationSec: z.number().int().min(60).max(3600).optional(),
  methodology: z.string().optional(),
  businessSphere: z.string().optional(),
  clientPersona: z.string().optional(),
  direction: z.string().optional(),
  specialization: z.string().optional(),
  difficulty: z
    .enum(["junior", "middle", "senior", "adaptive"])
    .optional()
    .default("adaptive"),
  format: z.string().min(1),
  questionsCount: z.number().int().min(1).max(8).optional().default(3),
  vacancyText: z.string().optional(),
  scenarioId: z.string().uuid().optional(),
  resumeIntakeId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = startSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Неверные параметры старта" },
        { status: 400 }
      );
    }

    const { user, guestToken } = await getActorIdentity();
    const session = await startNewTrainingSession({
      userId: user?.id ?? null,
      guestToken,
      source: "web",
      ...parsed.data,
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    console.error("Start session error:", err);
    return NextResponse.json(
      { error: "Не удалось создать тренировочную сессию" },
      { status: 500 }
    );
  }
}
