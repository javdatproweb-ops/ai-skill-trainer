import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof Blob)) {
      return NextResponse.json(
        { error: "Аудиофайл не передан" },
        { status: 400 }
      );
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!groqKey) {
      return NextResponse.json(
        {
          error:
            "Для серверной транскрибации в браузерах без Web Speech API укажите GROQ_API_KEY (Whisper) в .env или используйте Chrome/Edge",
        },
        { status: 422 }
      );
    }

    const upstream = new FormData();
    upstream.append("file", audio, "voice.webm");
    upstream.append("model", "whisper-large-v3-turbo");
    upstream.append("language", "ru");

    const res = await fetch(
      "https://api.groq.com/openai/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
        },
        body: upstream,
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Сервис распознавания речи вернул ошибку" },
        { status: 502 }
      );
    }

    const data = (await res.json()) as { text?: string };
    return NextResponse.json({ text: data.text?.trim() ?? "" });
  } catch (err) {
    console.error("Transcribe error:", err);
    return NextResponse.json(
      { error: "Сбой распознавания аудио" },
      { status: 500 }
    );
  }
}
