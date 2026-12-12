import { NextResponse } from "next/server";
import { addSessionHint } from "@/lib/sessions-service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await addSessionHint(id);
    return NextResponse.json({ session });
  } catch (err) {
    if (err instanceof Error && err.message === "EXAM_NO_HINTS") {
      return NextResponse.json(
        { error: "В режиме экзамена подсказки запрещены" },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: "Не удалось сформировать подсказку" },
      { status: 500 }
    );
  }
}
