import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

const AuthContext = createContext<{ user: User | null; loading: boolean; recovering: boolean }>({ user: null, loading: true, recovering: false });
export const useAccount = () => useContext(AuthContext);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  useEffect(() => {
    let alive = true;
    let identityEvent = false;
    if (window.location.hash.includes("type=recovery")) setRecovering(true);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED", "PASSWORD_RECOVERY"].includes(event)) return;
      identityEvent = true;
      setUser(session?.user ?? null);
      setLoading(false);
      void router.invalidate();
      if (event === "SIGNED_OUT") { setRecovering(false); queryClient.clear(); }
      else void queryClient.invalidateQueries();
    });
    void supabase.auth.getUser().then(({ data }) => {
      if (alive && !identityEvent) { setUser(data.user); setLoading(false); }
    }).catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [router, queryClient]);
  return <AuthContext.Provider value={{ user, loading, recovering }}>{children}</AuthContext.Provider>;
}
