import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { CATEGORIES } from "./instagram";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  posts: z
    .array(z.object({ id: z.string(), text: z.string().max(600), author: z.string().max(100) }))
    .min(1)
    .max(60),
});

export type Classified = { id: string; category: string; summary: string };

const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export const classifyPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<{ results: Classified[]; error?: string }> => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        results: [],
        error: "GEMINI_API_KEY 환경 변수가 설정되지 않았어요. 배포 환경 변수에 키를 추가해 주세요.",
      };
    }

    const list = data.posts
      .map((p) => `[${p.id}] 작성자: ${p.author || "알 수 없음"}\n${p.text || "(내용 없음)"}`)
      .join("\n\n---\n\n");

    const systemInstruction = `너는 인스타그램 저장 게시물 정리 도우미야. 각 게시물을 다음 카테고리 중 하나로 분류해: ${CATEGORIES.join(", ")}.
- 사업: 창업, 브랜딩, 마케팅, 경영, 1인기업
- 부업: N잡, 재테크, 프리랜서 일감, 부수입
- 인물/비주얼: 사람, 패션, 스타일, 사진, 디자인 레퍼런스
- 맛집: 음식점, 카페, 레시피
- 여행, 자기계발(공부, 습관, 운동), 기타
summary는 한국어로 25자 이내 한 줄 요약. 모든 id를 빠짐없이 포함해.`;

    try {
      const response = await fetch(GEMINI_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: list }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              required: ["results"],
              properties: {
                results: {
                  type: "ARRAY",
                  items: {
                    type: "OBJECT",
                    required: ["id", "category", "summary"],
                    properties: {
                      id: { type: "STRING" },
                      category: { type: "STRING", enum: [...CATEGORIES] },
                      summary: { type: "STRING" },
                    },
                  },
                },
              },
            },
          },
        }),
      });

      if (response.status === 429) {
        return { results: [], error: "요청이 많아요. 잠시 후 다시 시도해 주세요." };
      }

      if (!response.ok) {
        const errText = await response.text();
        console.error("Gemini API error:", response.status, errText);
        return { results: [], error: "AI 분류 중 문제가 생겼어요. 다시 시도해 주세요." };
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '{"results":[]}';
      const parsed = JSON.parse(rawText) as { results?: Classified[] };

      return { results: Array.isArray(parsed.results) ? parsed.results : [] };
    } catch (e) {
      console.error("classify failed", e);
      return { results: [], error: "AI 분류 중 문제가 생겼어요. 다시 시도해 주세요." };
    }
  });
