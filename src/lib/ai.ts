/**
 * Free AI helper for the daily brief.
 *
 * Uses the Google Gemini free tier over plain HTTPS: no extra dependency, and
 * the key never leaves the server. When the key is missing this module reports
 * "not configured" and the app keeps working with the rule-based notes only.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 20_000;

/** True when a free Gemini key is set in the environment. */
export function aiConfigured(): boolean {
  return Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);
}

export function aiModel(): string {
  return process.env.GOOGLE_GENERATIVE_AI_MODEL?.trim() || DEFAULT_MODEL;
}

export const AI_SYSTEM_PROMPT = `You summarise a training log inside a home hypertrophy app.
Follow these rules in order:
1. Use only the facts in the user message. Never invent a number, exercise or date.
2. Never give medical advice. Never say that an injury or a restriction is fine.
3. If a restriction is listed, say that the app keeps that loading locked until the user records clearance.
4. Never claim that a measurement proves muscle gain or fat loss. Report the number only.
5. Write three short sentences, 70 words at most. Plain English, no emoji, no markdown, no lists.
6. Finish with one concrete action the user can do today.`;

type GeminiPart = { text?: string };

/**
 * Ask the free model for a short brief. Returns null when no key is set.
 * Throws on a network error or a rejected request.
 */
export async function generateAiBrief(userFacts: string): Promise<string | null> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) return null;

  const response = await fetch(`${ENDPOINT}/${encodeURIComponent(aiModel())}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: userFacts }] }],
      generationConfig: {
        temperature: 0.4,
        topP: 0.9,
        maxOutputTokens: 400,
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`AI request failed with status ${response.status}. ${detail.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    candidates?: { content?: { parts?: GeminiPart[] } }[];
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part?.text ?? "")
    .join("")
    .trim();

  return text || null;
}
