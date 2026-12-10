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

export const classifyPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<{ results: Classified[]; error?: string }> => {
    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    const list = data.posts
      .map((p) => `[${p.id}] 작성자: ${p.author || "알 수 없음"}\n${p.text || "(내용 없음)"}`)
      .join("\n\n---\n\n");
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions: `너는 인스타그램 저장 게시물 정리 도우미야. 각 게시물을 다음 카테고리 중 하나로 분류해: ${CATEGORIES.join(", ")}.
- 사업: 창업, 브랜딩, 마케팅, 경영, 1인기업
- 부업: N잡, 재테크, 프리랜서 일감, 부수입
- 인물/비주얼: 사람, 패션, 스타일, 사진, 디자인 레퍼런스
- 맛집: 음식점, 카페, 레시피
- 여행, 자기계발(공부, 습관, 운동), 기타
summary는 한국어로 25자 이내 한 줄 요약. 모든 id를 빠짐없이 포함해.`,
        input: list,
        text: {
          format: {
            type: "json_schema",
            name: "classification",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["results"],
              properties: {
                results: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["id", "category", "summary"],
                    properties: {
                      id: { type: "string" },
                      category: { type: "string", enum: [...CATEGORIES] },
                      summary: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
      });
      let out = "";
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") out += ev.delta;
      }
      const parsed = JSON.parse(out) as { results: Classified[] };
      return { results: parsed.results };
    } catch (e) {
      console.error("classify failed", e);
      if (e instanceof GatewayError && e.httpStatus === 402)
        return { results: [], error: "AI 사용 한도가 부족해요. 크레딧을 충전한 뒤 다시 시도해 주세요." };
      if (e instanceof GatewayError && e.httpStatus === 429)
        return { results: [], error: "요청이 많아요. 잠시 후 다시 시도해 주세요." };
      return { results: [], error: "AI 분류 중 문제가 생겼어요. 다시 시도해 주세요." };
    }
  });
