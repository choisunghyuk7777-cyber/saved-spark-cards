import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { LogOut, UserRound, Camera, X } from "lucide-react";
import { useAccount } from "./auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AccountMenu({ disabled = false }: { disabled?: boolean }) {
  const { user } = useAccount(); const queryClient = useQueryClient(); const navigate = useNavigate();
  const [open, setOpen] = useState(false); const [nickname, setNickname] = useState("");
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const profile = useQuery({ queryKey: ["profile", user?.id], enabled: Boolean(user), queryFn: async () => {
    if (!user) return null;
    const { data, error } = await supabase.from("profiles").select("nickname,avatar_path").eq("id", user.id).single();
    if (error) throw error;
    const { data: photo } = data.avatar_path ? await supabase.storage.from("avatars").createSignedUrl(data.avatar_path, 3600) : { data: null };
    return { ...data, avatarUrl: photo?.signedUrl ?? "" };
  }, staleTime: 600000 });
  if (!user) return null;
  async function logout() {
    setBusy(true);
    try { await queryClient.cancelQueries(); queryClient.clear(); const { error } = await supabase.auth.signOut(); if (error) throw error; await navigate({ to: "/auth", replace: true }); }
    catch { setMessage("로그아웃하지 못했어요. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  async function saveNickname() {
    if (!user) return; setBusy(true); setMessage("");
    const { error } = await supabase.from("profiles").update({ nickname: nickname.trim() }).eq("id", user.id);
    if (error) setMessage("닉네임을 저장하지 못했어요."); else { await queryClient.invalidateQueries({ queryKey: ["profile", user.id] }); setMessage("닉네임을 저장했어요."); }
    setBusy(false);
  }
  async function upload(file: File) {
    if (!user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { setMessage("5MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요."); return; }
    setBusy(true); setMessage(""); const path = `${user.id}/${crypto.randomUUID()}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
    if (error) { setMessage("사진을 올리지 못했어요."); setBusy(false); return; }
    const { error: updateError } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
    if (updateError) { await supabase.storage.from("avatars").remove([path]); setMessage("사진을 저장하지 못했어요."); }
    else { if (profile.data?.avatar_path) await supabase.storage.from("avatars").remove([profile.data.avatar_path]); await queryClient.invalidateQueries({ queryKey: ["profile", user.id] }); setMessage("프로필 사진을 저장했어요."); }
    setBusy(false);
  }
  return <div className="mb-5 border-b border-border pb-4">
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" className="min-w-0 max-w-[70%] px-0 hover:bg-transparent" disabled={disabled || busy} onClick={() => { setOpen(!open); setNickname(profile.data?.nickname ?? ""); setMessage(""); }}>
        {profile.data?.avatarUrl ? <img className="size-8 shrink-0 rounded-full object-cover" src={profile.data.avatarUrl} alt="내 프로필 사진"/> : <UserRound className="size-6"/>}<span className="truncate">{profile.data?.nickname || "내 계정"}</span>
      </Button>
      <Button variant="ghost" size="icon" title="로그아웃" aria-label="로그아웃" disabled={disabled || busy} onClick={() => void logout()}><LogOut/></Button>
    </div>
    {open && <section className="mt-4 space-y-4">
      <div className="flex items-center justify-between"><h2 className="font-bold">내 프로필</h2><Button variant="ghost" size="icon" aria-label="프로필 닫기" onClick={() => setOpen(false)}><X/></Button></div>
      <p className="break-all text-sm text-muted-foreground">{user.email}</p>
      <label className="block text-sm">닉네임<Input className="mt-2" value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={50}/></label>
      <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void saveNickname()}>닉네임 저장</Button><Button variant="outline" disabled={busy} onClick={() => photoRef.current?.click()}><Camera/>사진 변경</Button></div>
      <input ref={photoRef} className="hidden" aria-label="프로필 사진 선택" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }}/>
      {(message || profile.isError) && <p role="status" className="text-sm text-accent-foreground">{message || "프로필을 불러오지 못했어요."}</p>}
    </section>}
  </div>;
}
