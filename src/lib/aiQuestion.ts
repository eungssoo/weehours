import { CURATED_QUESTIONS } from "@/data/questions";
import { getGeminiApiKey } from "./cloudflareEnv";

export interface GeneratedQuestion {
  category: string;
  questionKo: string;
  questionEn: string;
  source: "ai" | "curated";
}

function normalizeForCompare(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9가-힣]/g, "");
}

function pickCuratedNonRepeating(previousQuestions: string[], seedStr: string): GeneratedQuestion {
  const seen = new Set(previousQuestions.map(normalizeForCompare));
  const unseen = CURATED_QUESTIONS.filter(
    (q) => !seen.has(normalizeForCompare(q.en)) && !seen.has(normalizeForCompare(q.ko))
  );
  const pool = unseen.length > 0 ? unseen : CURATED_QUESTIONS;

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const chosen = pool[Math.abs(hash) % pool.length];
  return {
    category: chosen.category,
    questionKo: chosen.ko,
    questionEn: chosen.en,
    source: "curated",
  };
}

export async function generateDailyQuestion(params: {
  cityA: string;
  cityB: string;
  previousQuestions: string[];
  dateKey: string;
  salt?: string;
}): Promise<GeneratedQuestion> {
  const apiKey = getGeminiApiKey();
  const seed = `${params.dateKey}:${params.previousQuestions.length}:${params.salt || ""}`;

  if (!apiKey) {
    return pickCuratedNonRepeating(params.previousQuestions, seed);
  }

  const recentList = params.previousQuestions.slice(0, 60);
  const avoidBlock =
    recentList.length > 0
      ? `Previously asked questions (NEVER repeat or paraphrase any of these):\n- ${recentList.join("\n- ")}`
      : "No previous questions yet.";

  const prompt = [
    `You are crafting ONE fresh daily question for a long-distance couple living in ${params.cityA} and ${params.cityB}.`,
    `The question should be warm, witty, conversational, and fun to answer in 1-3 sentences — never cheesy, never overly formal, and never generic corporate icebreakers.`,
    `Mix vibes across days: playful "would you rather", cozy everyday curiosity, cute hypothetical, light cultural contrast, or gentle emotional closeness.`,
    avoidBlock,
    `Respond ONLY with valid JSON (no markdown fences) matching this exact schema:`,
    `{"category":"daily|silly|deep|travel|cozy","question_ko":"자연스러운 반말 한국어 질문 1문장","question_en":"Natural warm English question in 1 sentence"}`,
  ].join("\n\n");

  const models = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];

  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7500);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 1.05,
              topP: 0.95,
              maxOutputTokens: 240,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      clearTimeout(timeout);

      if (!res.ok) continue;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!rawText) continue;

      const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const parsed = JSON.parse(cleaned) as {
        category?: string;
        question_ko?: string;
        question_en?: string;
      };
      const qKo = (parsed.question_ko || "").trim();
      const qEn = (parsed.question_en || "").trim();
      if (!qKo || !qEn) continue;

      const seen = new Set(params.previousQuestions.map(normalizeForCompare));
      if (seen.has(normalizeForCompare(qEn)) || seen.has(normalizeForCompare(qKo))) {
        continue;
      }

      const allowedCats = new Set(["daily", "silly", "deep", "travel", "cozy"]);
      const cat = parsed.category && allowedCats.has(parsed.category) ? parsed.category : "daily";

      return {
        category: cat,
        questionKo: qKo,
        questionEn: qEn,
        source: "ai",
      };
    } catch {
      // Try next model or fall back seamlessly
    }
  }

  return pickCuratedNonRepeating(params.previousQuestions, seed);
}
