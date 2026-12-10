import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount } from "@/components/auth-context";
import { AuthPanel } from "@/components/auth-panel";
import { AccountMenu } from "@/components/account-menu";
import { Button } from "@/components/ui/button";
import { listSavedPosts, savePosts } from "@/lib/library.functions";
import { cardSchema, type Card } from "@/lib/library";
import { classifyPosts } from "@/lib/classify.functions";
import { CATEGORIES, CATEGORY_EMOJI, parseSavedJson, type Category, type SavedPost } from "@/lib/instagram";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "저장정리 — 인스타 저장 게시물 AI 분류" },
      { name: "description", content: "인스타그램 저장 목록 파일을 올리면 AI가 사업, 부업, 맛집 등으로 정리해 드려요." },
      { property: "og:title", content: "저장정리 — 인스타 저장 게시물 AI 분류" },
      { property: "og:description", content: "저장만 해두고 잊은 게시물, AI가 카테고리별로 정리해 드려요." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const BATCH = 40;

function Index() {
  const { user, loading } = useAccount();
  const queryClient = useQueryClient();
  const classify = useServerFn(classifyPosts);
  const save = useServerFn(savePosts);
  const list = useServerFn(listSavedPosts);
  const library = useQuery({ queryKey: ["saved-posts", user?.id], enabled: Boolean(user), queryFn: () => list() });
  const fileRef = useRef<HTMLInputElement>(null);
  const cards = user ? library.data ?? null : null;
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState<Category | "전체">("전체");

  async function handleFile(file: File) {
    if (!user || progress) return;
    setError("");
    setActive("전체");
    let posts: SavedPost[];
    try {
      posts = parseSavedJson(JSON.parse(await file.text()));
    } catch {
      setError("파일을 읽지 못했어요. 인스타그램에서 받은 JSON 파일이 맞는지 확인해 주세요.");
      return;
    }
    if (posts.length === 0) {
      setError("저장된 게시물을 찾지 못했어요. 'saved_collections.json' 또는 'saved_posts.json' 파일을 올려 주세요.");
      return;
    }
    setProgress({ done: 0, total: posts.length });
    try {
    for (let i = 0; i < posts.length; i += BATCH) {
      const chunk = posts.slice(i, i + BATCH);
      const res = await classify({
        data: {
          posts: chunk.map((p) => ({
            id: p.id,
            text: `${p.title}\n${p.caption}`.trim().slice(0, 600),
            author: p.author.slice(0, 100),
          })),
        },
      });
      if (res.error) {
        setError(res.error);
        break;
      }
      const map = new Map(res.results.map((r) => [r.id, r]));
      const result: Card[] = [];
      for (const p of chunk) {
        const r = map.get(p.id);
        const cat = (CATEGORIES as readonly string[]).includes(r?.category ?? "") ? (r?.category as Category) : "기타";
        result.push(cardSchema.parse({ ...p, category: cat, summary: r?.summary ?? "" }));
      }
      await save({ data: { posts: result } });
      await queryClient.invalidateQueries({ queryKey: ["saved-posts", user.id] });
      setProgress({ done: Math.min(i + BATCH, posts.length), total: posts.length });
    }
    } catch {
      setError("정리 또는 저장 중 문제가 생겼어요. 이미 저장된 게시물은 유지됩니다. 파일을 다시 올려 주세요.");
    } finally { setProgress(null); }
  }

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const x of cards ?? []) c.set(x.category, (c.get(x.category) ?? 0) + 1);
    return c;
  }, [cards]);
  const shown = (cards ?? []).filter((c) => active === "전체" || c.category === active);
  const busy = progress !== null;

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 pb-16 pt-8">
      {user && <AccountMenu disabled={busy} />}
      <header className="mb-6">
        <p className="text-sm font-semibold text-primary">저장정리</p>
        <h1 className="mt-1 text-[1.7rem] font-extrabold leading-tight tracking-tight">
          저장만 해둔 인스타 게시물,
          <br />
          AI가 대신 정리해 드려요
        </h1>
      </header>

      {loading ? <p role="status">로그인 확인 중…</p> : !user ? <AuthPanel /> : library.isPending ? <p role="status">내 저장 목록을 불러오고 있어요…</p> : library.isError ? <section className="space-y-3"><p role="alert">저장 목록을 불러오지 못했어요.</p><Button onClick={() => void library.refetch()}>다시 불러오기</Button></section> : <>

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="JSON 파일 선택"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />

      {(!cards || cards.length === 0) && !busy && (
        <section className="space-y-4">
          <Button
            onClick={() => fileRef.current?.click()}
            className="bg-brand-gradient block h-auto w-full whitespace-normal rounded-3xl px-6 py-8 text-left text-primary-foreground shadow-lg transition active:scale-[0.98]"
          >
            <span className="text-4xl">📂</span>
            <span className="mt-3 block text-xl font-bold">저장 목록 파일 올리기</span>
            <span className="mt-1 block text-sm opacity-90">눌러서 JSON 파일을 선택하세요</span>
          </Button>
          <div className="rounded-3xl bg-card p-5 shadow-sm">
            <h2 className="font-bold">파일은 어디서 받나요?</h2>
            <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>1. 인스타그램 앱 → 설정 → 계정 센터</li>
              <li>2. 내 정보 및 권한 → 내 정보 다운로드</li>
              <li>3. 형식을 <b className="text-foreground">JSON</b>으로 선택해 요청</li>
              <li>4. 받은 파일 중 <b className="text-foreground">saved_collections.json</b> 또는 saved_posts.json을 올려 주세요</li>
            </ol>
          </div>
        </section>
      )}

      {busy && (
        <div className="mb-5 rounded-3xl bg-card p-5 shadow-sm" role="status">
          <p className="font-bold">AI가 게시물을 읽고 있어요… 🤖</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {progress.done} / {progress.total}개 정리 완료
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="bg-brand-gradient h-full animate-pulse transition-all"
              style={{ width: `${Math.max(8, (progress.done / progress.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          {error}
          {!busy && (
            <Button variant="link" onClick={() => fileRef.current?.click()} className="mt-2 block px-0 font-bold underline">
              다른 파일 올리기
            </Button>
          )}
        </div>
      )}

      {cards && cards.length > 0 && (
        <>
          <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 pb-1">
            {(["전체", ...CATEGORIES] as const)
              .filter((c) => c === "전체" || counts.get(c))
              .map((c) => (
                <Button
                  variant="ghost"
                  key={c}
                  onClick={() => setActive(c)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    active === c ? "bg-foreground text-background" : "bg-card text-foreground shadow-sm"
                  }`}
                >
                  {c === "전체" ? "전체" : `${CATEGORY_EMOJI[c]} ${c}`}{" "}
                  <span className="opacity-60">{c === "전체" ? cards.length : counts.get(c)}</span>
                </Button>
              ))}
          </div>

          <ul className="space-y-3">
            {shown.map((c) => (
              <li key={c.id} className="rounded-3xl bg-card p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                    {CATEGORY_EMOJI[c.category]} {c.category}
                  </span>
                  {c.author && <span className="min-w-0 truncate text-xs text-muted-foreground">@{c.author}</span>}
                </div>
                <p className="mt-3 font-bold leading-snug">{c.summary || c.title || "내용 없는 게시물"}</p>
                {c.caption && (
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{c.caption}</p>
                )}
                {c.url && (
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center text-sm font-bold text-primary"
                  >
                    인스타그램에서 보기 →
                  </a>
                )}
              </li>
            ))}
          </ul>

          {!busy && (
            <Button
              variant="secondary"
              onClick={() => fileRef.current?.click()}
              className="mt-6 h-auto w-full rounded-2xl bg-card py-4 font-bold shadow-sm"
            >
              다른 파일로 다시 정리하기
            </Button>
          )}
        </>
      )}
      </>}
    </main>
  );
}
