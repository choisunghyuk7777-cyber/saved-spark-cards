import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cardSchema, sourceKey, type Card } from "./library";

export const listSavedPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Card[]> => {
    const cards: Card[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await context.supabase.from("saved_posts")
        .select("id,url,title,caption,author,collection,saved_at,category,summary")
        .eq("user_id", context.userId).order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
      if (error) throw new Error("저장한 게시물을 불러오지 못했어요.");
      for (const row of data ?? []) cards.push(cardSchema.parse({ ...row, savedAt: row.saved_at }));
      if ((data ?? []).length < 500) break;
    }
    return cards;
  });

export const savePosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ posts: z.array(cardSchema).min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    const rows = await Promise.all(data.posts.map(async (p) => ({
      user_id: context.userId, source_key: await sourceKey(p), url: p.url, title: p.title, caption: p.caption,
      author: p.author, collection: p.collection, saved_at: p.savedAt, category: p.category, summary: p.summary,
    })));
    const unique = [...new Map(rows.map((r) => [r.source_key, r])).values()];
    const { error } = await context.supabase.from("saved_posts").upsert(unique, { onConflict: "user_id,source_key" });
    if (error) throw new Error("게시물 저장에 실패했어요. 파일을 다시 올려 주세요.");
    return { saved: unique.length };
  });
