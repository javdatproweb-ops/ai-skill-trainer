import { NextResponse } from "next/server";
import { finalizeTrainingSession } from "@/lib/sessions-service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await finalizeTrainingSession(id);
    return NextResponse.json({ session });
  } catch (err) {
    console.error("Complete session error:", err);
    return NextResponse.json(
      { error: "Не удалось завершить сессию" },
      { status: 500 }
    );
  }
}
