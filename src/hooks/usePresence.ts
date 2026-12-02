import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export function usePresence(currentUserId: string | undefined) {
  useEffect(() => {
    if (!currentUserId) return;

    // 1. Mark user as ONLINE now
    const markOnline = async () => {
      try {
        await supabase
          .from("profiles")
          .update({ is_online: true, last_seen: new Date().toISOString() })
          .eq("user_id", currentUserId);
      } catch {}
    };

    // 2. Mark user as OFFLINE
    const markOffline = async () => {
      try {
        await supabase
          .from("profiles")
          .update({ is_online: false, last_seen: new Date().toISOString() })
          .eq("user_id", currentUserId);
      } catch {}
    };

    void markOnline();

    // 3. Keep heartbeat alive every 45s
    const heartbeat = setInterval(() => {
      void markOnline();
    }, 45000);

    // 4. Tab close / unload hone par offline mark karein
    const handleBeforeUnload = () => {
      void markOffline();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      clearInterval(heartbeat);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      void markOffline();
    };
  }, [currentUserId]);
}
