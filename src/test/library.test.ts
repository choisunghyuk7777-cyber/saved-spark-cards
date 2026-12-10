import { describe, expect, it } from "vitest";
import { cardSchema, sourceKey } from "@/lib/library";

const card = { id: "p0", url: "https://www.instagram.com/p/example/", title: "창업", caption: "마케팅", author: "creator", collection: "", savedAt: null, category: "사업", summary: "창업 마케팅" };
describe("saved library rules", () => {
  it("keeps the same post identity when an export uses a different local id", async () => {
    expect(await sourceKey(card)).toBe(await sourceKey({ ...card, title: "새 제목" }));
    expect(await sourceKey(card)).not.toBe(await sourceKey({ ...card, url: "https://www.instagram.com/p/other/" }));
  });
  it("distinguishes posts without links by their content", async () => {
    expect(await sourceKey({ ...card, url: "" })).not.toBe(await sourceKey({ ...card, url: "", caption: "다른 내용" }));
  });
  it("accepts the requested business category", () => {
    expect(cardSchema.parse(card).category).toBe("사업");
  });
  it("rejects categories outside the saved taxonomy", () => {
    expect(cardSchema.safeParse({ ...card, category: "unknown" }).success).toBe(false);
  });
  it("rejects unsafe external links in uploaded data", () => {
    expect(cardSchema.safeParse({ ...card, url: "javascript:alert(1)" }).success).toBe(false);
  });
});
