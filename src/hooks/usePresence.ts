import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export function usePresence(currentUserId: string | undefined) {
  const isOnlineRef = useRef<boolean>(false);
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!currentUserId) return;

    // 1. Mark user as ONLINE in database
    const markOnline = async () => {
      isOnlineRef.current = true;
      try {
        await supabase
          .from("profiles")
          .update({ is_online: true, last_seen: new Date().toISOString() })
          .eq("user_id", currentUserId);
      } catch {}
    };

    // 2. Mark user as OFFLINE in database
    const markOffline = async () => {
      isOnlineRef.current = false;
      try {
        await supabase
          .from("profiles")
          .update({ is_online: false, last_seen: new Date().toISOString() })
          .eq("user_id", currentUserId);
      } catch {}
    };

    void markOnline();

    // 3. User Inactivity Detection (2 minutes idle -> OFFLINE)
    const resetIdleTimer = () => {
      if (!isOnlineRef.current && document.visibilityState === "visible") {
        void markOnline();
      }
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        void markOffline();
      }, 120000); // 2 minutes
    };

    // 4. Heartbeat every 30s while active & visible
    const heartbeat = setInterval(() => {
      if (document.visibilityState === "visible" && isOnlineRef.current) {
        void markOnline();
      }
    }, 30000);

    // 5. Tab Visibility Change (Minimized / Tab Switched)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void markOffline();
      } else {
        void markOnline();
        resetIdleTimer();
      }
    };

    // 6. Tab Close / Page Unload
    const handleUnload = () => {
      void markOffline();
    };

    const activityEvents = ["mousemove", "keydown", "touchstart", "scroll", "pointerdown"];
    activityEvents.forEach((evt) =>
      window.addEventListener(evt, resetIdleTimer, { passive: true })
    );

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleUnload);
    window.addEventListener("pagehide", handleUnload);

    resetIdleTimer();

    return () => {
      clearInterval(heartbeat);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleUnload);
      window.removeEventListener("pagehide", handleUnload);
      void markOffline();
    };
  }, [currentUserId]);
}
