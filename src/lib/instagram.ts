export type SavedPost = {
  id: string;
  url: string;
  title: string;
  caption: string;
  author: string;
  collection: string;
  savedAt: number | null;
};

// Instagram exports store UTF-8 bytes as Latin-1 code points ("ì\u009d´ë¦" for "이름").
export function fixText(s: string): string {
  if (!/[\u0080-\u00ff]/.test(s) || /[^\u0000-\u00ff]/.test(s)) return s;
  try {
    const bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return s;
  }
}

type LabelObj = { label?: string; value?: string; href?: string; timestamp_value?: number; dict?: unknown };

function isLabelArray(a: unknown[]): a is LabelObj[] {
  return a.length > 0 && a.every((x) => typeof x === "object" && x !== null);
}

function findAuthor(o: unknown): string {
  if (Array.isArray(o)) {
    for (const x of o) {
      const r = findAuthor(x);
      if (r) return r;
    }
  } else if (o && typeof o === "object") {
    const l = o as LabelObj;
    if (l.label && fixText(l.label) === "사용자 이름" && l.value) return fixText(l.value);
    for (const v of Object.values(o)) {
      const r = findAuthor(v);
      if (r) return r;
    }
  }
  return "";
}

export function parseSavedJson(data: unknown): SavedPost[] {
  const posts: SavedPost[] = [];
  const seen = new Set<string>();

  const walk = (o: unknown, collection: string, savedAt: number | null) => {
    if (Array.isArray(o)) {
      if (isLabelArray(o)) {
        const get = (name: string) => o.find((x) => x.label !== undefined && fixText(x.label) === name);
        const nameObj = get("이름") ?? get("Name");
        const caption = get("캡션") ?? get("Caption");
        const title = get("제목") ?? get("Title");
        const url = get("URL");
        if (caption || title) {
          const link = url?.href ?? url?.value ?? "";
          const text = fixText(caption?.value ?? "");
          const key = link || text;
          if (key && !seen.has(key)) {
            seen.add(key);
            posts.push({
              id: `p${posts.length}`,
              url: link,
              title: fixText(title?.value ?? ""),
              caption: text,
              author: findAuthor(o),
              collection,
              savedAt,
            });
          }
          return;
        }
        if (nameObj?.value && get("유형")) {
          const t = get("업데이트 시간")?.timestamp_value ?? null;
          for (const x of o) walk(x, fixText(nameObj.value), t);
          return;
        }
      }
      for (const x of o) walk(x, collection, savedAt);
    } else if (o && typeof o === "object") {
      const rec = o as Record<string, unknown>;
      const ts = typeof rec["timestamp"] === "number" ? (rec["timestamp"] as number) : savedAt;
      for (const v of Object.values(rec)) walk(v, collection, ts);
    }
  };
  walk(data, "", null);
  return posts;
}

export const CATEGORIES = ["사업", "부업", "인물/비주얼", "맛집", "여행", "자기계발", "기타"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_EMOJI: Record<Category, string> = {
  사업: "💼",
  부업: "💰",
  "인물/비주얼": "📸",
  맛집: "🍜",
  여행: "✈️",
  자기계발: "📚",
  기타: "✨",
};
