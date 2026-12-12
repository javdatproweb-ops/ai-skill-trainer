import { NextResponse } from "next/server";
import { z } from "zod";
import { submitSessionAnswer } from "@/lib/sessions-service";

const answerSchema = z.object({
  answer: z.string().trim().min(1, "Ответ не может быть пустым"),
  selectedOption: z.enum(["A", "B", "C", "D"]).nullable().optional(),
  inputMode: z.enum(["text", "voice", "quiz"]).optional().default("text"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = answerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Пустой ответ" },
        { status: 400 }
      );
    }

    const session = await submitSessionAnswer({
      sessionId: id,
      answer: parsed.data.answer,
      selectedOption: parsed.data.selectedOption,
      inputMode: parsed.data.inputMode,
    });

    return NextResponse.json({ session });
  } catch (err) {
    console.error("Answer session error:", err);
    return NextResponse.json(
      { error: "Не удалось обработать и оценить ответ" },
      { status: 500 }
    );
  }
}
