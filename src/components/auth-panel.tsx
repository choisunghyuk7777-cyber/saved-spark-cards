import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function GoogleLogo() {
  return <svg aria-hidden="true" className="!size-[18px]" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}
export function AuthPanel() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage("비밀번호 변경 링크를 이메일로 보냈어요.");
      } else if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { nickname: nickname.trim() } } });
        if (error) throw error;
        setMessage("가입 확인 이메일을 보냈어요. 이메일의 링크를 눌러 가입을 완료해 주세요.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/" });
      }
    } catch { setMessage(mode === "login" ? "로그인하지 못했어요. 이메일, 비밀번호와 이메일 인증 여부를 확인해 주세요." : "요청을 완료하지 못했어요. 입력 내용을 확인한 뒤 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setMessage("");
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      if (!result.redirected) await navigate({ to: "/" });
    } catch { setMessage("구글 로그인에 실패했어요. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-5 border-t border-border pt-6">
    <h2 className="text-xl font-bold">{mode === "signup" ? "회원가입" : mode === "forgot" ? "비밀번호 찾기" : "내 저장 목록에 로그인"}</h2>
    {mode !== "forgot" && <Button variant="outline" className="google-signin h-12 w-full gap-2.5" disabled={busy} onClick={() => void google()}><GoogleLogo/>구글로 계속하기</Button>}
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      {mode === "signup" && <label className="block text-sm font-medium">닉네임<Input className="mt-2 h-11" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={50} required autoComplete="nickname" /></label>}
      <label className="block text-sm font-medium">이메일<Input className="mt-2 h-11" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255}/></label>
      {mode !== "forgot" && <label className="block text-sm font-medium">비밀번호<Input className="mt-2 h-11" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={128} required/></label>}
      <Button type="submit" className="h-12 w-full" disabled={busy}>{busy ? "잠시만 기다려 주세요…" : mode === "login" ? "이메일로 로그인" : mode === "signup" ? "가입하기" : "변경 링크 받기"}</Button>
    </form>
    {message && <p role="status" className="text-sm leading-relaxed text-accent-foreground">{message}</p>}
    <div className="flex flex-wrap justify-between gap-2">
      <Button variant="link" className="px-0" disabled={busy} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMessage(""); }}>{mode === "login" ? "회원가입" : "로그인으로 돌아가기"}</Button>
      {mode === "login" && <Button variant="link" className="px-0 text-muted-foreground" disabled={busy} onClick={() => { setMode("forgot"); setMessage(""); }}>비밀번호를 잊으셨나요?</Button>}
    </div>
  </section>;
}
