import { z } from "zod";
import { CATEGORIES, type SavedPost, type Category } from "./instagram";

export type Card = SavedPost & { category: Category; summary: string };
export const cardSchema = z.object({
  id: z.string().max(100), url: z.string().max(2000).refine((v) => !v || /^https:\/\/(www\.)?instagram\.com\//i.test(v), "인스타그램 링크만 저장할 수 있어요."),
  title: z.string().max(10000), caption: z.string().max(100000), author: z.string().max(1000), collection: z.string().max(1000),
  savedAt: z.number().int().nullable(), category: z.enum(CATEGORIES), summary: z.string().max(1000),
});
export async function sourceKey(post: Pick<Card, "url" | "title" | "caption" | "author">) {
  const value = post.url || JSON.stringify([post.title, post.caption, post.author]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
