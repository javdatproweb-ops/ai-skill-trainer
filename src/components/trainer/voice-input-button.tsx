"use client";

import { Loader2, Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

export function VoiceInputButton({
  onTranscript,
  disabled,
}: VoiceInputButtonProps) {
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  async function startServerFallbackRecording() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusNote("Браузер не поддерживает запись микрофона");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        if (blob.size === 0) return;
        setTranscribing(true);
        try {
          const formData = new FormData();
          formData.append("audio", blob, "voice.webm");
          const res = await fetch("/api/ai/transcribe", {
            method: "POST",
            body: formData,
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (res.ok && data.text) {
            onTranscript(data.text);
            setStatusNote(null);
          } else {
            setStatusNote(
              data.error ?? "Не удалось распознать запись на сервере"
            );
          }
        } catch {
          setStatusNote("Ошибка соединения с сервером распознавания");
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setStatusNote("Идёт запись голоса...");
    } catch {
      setStatusNote("Доступ к микрофону отклонён");
    }
  }

  function toggleVoice() {
    if (recording) {
      recognitionRef.current?.stop();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      void startServerFallbackRecording();
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = "ru-RU";
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        let chunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          if (event.results[i].isFinal) {
            chunk += `${event.results[i][0].transcript} `;
          }
        }
        if (chunk.trim()) {
          onTranscript(chunk.trim());
        }
      };
      recognition.onerror = () => {
        setRecording(false);
        setStatusNote("Проверьте доступ к микрофону в браузере");
      };
      recognition.onend = () => {
        setRecording(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setRecording(true);
      setStatusNote("Говорите — речь распознаётся");
    } catch {
      void startServerFallbackRecording();
    }
  }

  return (
    <div className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={disabled || transcribing}
        onClick={toggleVoice}
        aria-pressed={recording}
        aria-label={recording ? "Остановить голосовой ввод" : "Ответить голосом"}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
          recording
            ? "border-danger bg-danger-soft text-danger"
            : "border-border bg-surface text-foreground hover:bg-muted"
        )}
      >
        {transcribing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : recording ? (
          <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
        ) : (
          <Mic className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        )}
        <span>
          {transcribing
            ? "Распознавание..."
            : recording
              ? "Стоп запись"
              : "Голосом"}
        </span>
      </button>
      {statusNote && (
        <span className="text-[11px] text-muted-foreground">{statusNote}</span>
      )}
    </div>
  );
}
