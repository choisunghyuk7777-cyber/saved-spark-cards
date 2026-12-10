import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useAccount } from "@/components/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export const Route = createFileRoute("/reset-password")({
 head: () => ({ meta: [{ title: "비밀번호 재설정 — 저장정리" }, { name: "description", content: "저장정리 계정의 새 비밀번호를 설정하세요." }, { property: "og:title", content: "비밀번호 재설정 — 저장정리" }, { property: "og:description", content: "이메일로 받은 링크에서 비밀번호를 변경하세요." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }), component: ResetPassword,
});
function ResetPassword() {
 const { user, loading, recovering } = useAccount(); const navigate = useNavigate();
 const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
 async function submit(e: FormEvent) {
  e.preventDefault(); if (password !== confirm) { setMessage("비밀번호가 서로 달라요."); return; }
  setBusy(true); const { error } = await supabase.auth.updateUser({ password }); setBusy(false);
  if (error) setMessage("변경하지 못했어요. 새 링크를 받아 다시 시도해 주세요."); else await navigate({ to: "/" });
 }
 return <main className="mx-auto max-w-md space-y-6 px-5 py-8"><h1 className="text-2xl font-bold">새 비밀번호 설정</h1>{loading ? <p>링크 확인 중…</p> : !user || !recovering ? <><p>비밀번호 변경 링크가 없거나 만료되었어요.</p><Button asChild><Link to="/auth">새 링크 받기</Link></Button></> : <form className="space-y-4" onSubmit={(e) => void submit(e)}><label className="block">새 비밀번호<Input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)}/></label><label className="block">새 비밀번호 확인<Input type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={confirm} onChange={(e) => setConfirm(e.target.value)}/></label><Button disabled={busy}>비밀번호 변경</Button>{message && <p role="alert">{message}</p>}</form>}</main>;
}
