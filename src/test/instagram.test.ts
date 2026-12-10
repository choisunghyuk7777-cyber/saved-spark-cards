import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { fixText, parseSavedJson } from "../lib/instagram";

describe("instagram parser", () => {
  it("fixes Latin-1 mojibake", () => {
    expect(fixText("\u00ec\u009d\u00b4\u00eb\u00a6\u0084")).toBe("이름");
    expect(fixText("이미 한글")).toBe("이미 한글");
  });
  const p = "/mnt/user-uploads/projects/d2941aca-c3ff-40db-a145-c6576704f929/saved_collections.json";
  it.skipIf(!existsSync(p))("parses the sample export", () => {
    const posts = parseSavedJson(JSON.parse(readFileSync(p, "utf8")));
    expect(posts.length).toBeGreaterThan(0);
    expect(posts[0]?.url).toContain("instagram.com");
    expect(posts[0]?.collection).toBe("비즈니스-N잡");
  });
});
