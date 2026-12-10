import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthPanel } from "@/components/auth-panel";
import { useAccount } from "@/components/auth-context";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "로그인 — 저장정리" }, { name: "description", content: "구글 또는 이메일로 로그인하고 내 인스타 저장 목록을 이어서 확인하세요." }, { property: "og:title", content: "로그인 — 저장정리" }, { property: "og:description", content: "나만의 인스타 저장 목록에 로그인하세요." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AuthPage,
});
function AuthPage() {
  const { user, loading } = useAccount();
  return <main className="mx-auto min-h-screen max-w-md px-5 py-8"><h1 className="mb-6 text-2xl font-extrabold">저장정리</h1>{loading ? <p role="status">로그인 확인 중…</p> : user ? <Button asChild><Link to="/">내 저장 목록 보기</Link></Button> : <AuthPanel/>}</main>;
}
