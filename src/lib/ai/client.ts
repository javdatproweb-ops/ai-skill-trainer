export interface LlmJsonCallOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}

function extractFirstJsonObject(raw: string): unknown | null {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function callCloudLlmJson<T>(
  opts: LlmJsonCallOptions
): Promise<{ data: T; provider: string } | null> {
  const temperature = opts.temperature ?? 0.35;

  // 1. Groq Free Tier (llama-3.3-70b-versatile)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    try {
      const res = await fetchWithTimeout(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            temperature,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: opts.systemPrompt },
              { role: "user", content: opts.userPrompt },
            ],
          }),
        },
        14000
      );
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = extractFirstJsonObject(content) as T | null;
          if (parsed) return { data: parsed, provider: "groq" };
        }
      }
    } catch {
      // Переход к следующему провайдеру
    }
  }

  // 2. Google Gemini Free Tier
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      try {
        const res = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: opts.systemPrompt }] },
              contents: [
                { role: "user", parts: [{ text: opts.userPrompt }] },
              ],
              generationConfig: {
                temperature,
                responseMimeType: "application/json",
              },
            }),
          },
          14000
        );
        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          };
          const text = json.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? "")
            .join("");
          if (text) {
            const parsed = extractFirstJsonObject(text) as T | null;
            if (parsed) return { data: parsed, provider: "gemini" };
          }
        }
      } catch {
        // Следующий алиас модели
      }
    }
  }

  // 3. Neon AI Gateway (OpenAI-compatible /v1/chat/completions)
  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.trim();
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN?.trim();
  if (neonBase && neonToken) {
    try {
      const res = await fetchWithTimeout(
        `${neonBase.replace(/\/$/, "")}/v1/chat/completions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${neonToken}`,
          },
          body: JSON.stringify({
            model: "gpt-5-mini",
            temperature,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: opts.systemPrompt },
              { role: "user", content: opts.userPrompt },
            ],
          }),
        },
        14000
      );
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = extractFirstJsonObject(content) as T | null;
          if (parsed) return { data: parsed, provider: "neon-ai-gateway" };
        }
      }
    } catch {
      // Переход к резервному облачному провайдеру
    }
  }

  // 4. Бесплатный облачный OpenAI-совместимый провайдер без ключа (с коротким таймаутом 6.5с)
  if (process.env.DISABLE_KEYLESS_CLOUD_AI !== "1") {
    try {
      const res = await fetchWithTimeout(
        "https://text.pollinations.ai/openai",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "openai",
            temperature,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: opts.systemPrompt },
              { role: "user", content: opts.userPrompt },
            ],
          }),
        },
        6500
      );
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = extractFirstJsonObject(content) as T | null;
          if (parsed) return { data: parsed, provider: "pollinations-openai" };
        }
      }
    } catch {
      // Fallback к встроенному экспертному анализатору
    }
  }

  return null;
}
