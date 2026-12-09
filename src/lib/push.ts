import { supabase } from "@/integrations/supabase/client";

// Public VAPID key (safe to ship in client)
const VAPID_PUBLIC_KEY = "BM0aVsEeicrYtVz6iVmdPJQbzy325RVhP18N-W9_EK9kyNngl5Y9RAG9ur5ZI2EW3w4Gd4BUqrm3-lZizUIs5cY";

function urlB64ToUint8Array(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export const pushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/** Ask permission and save this device's push subscription to backend */
export async function enablePush(userId: string): Promise<boolean> {
  if (!pushSupported()) {
    console.warn("[Push] Web Push is not supported in this browser.");
    return false;
  }

  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      console.warn("[Push] Notification permission not granted:", perm);
      return false;
    }

        // 1. Ensure service worker is registered safely
    let reg: ServiceWorkerRegistration | undefined;
    try {
      reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      }
    } catch {
      try {
        reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
      } catch (err) {
        console.warn("[Push] Service worker registration skipped in current environment:", err);
        return false;
      }
    }

    // 2. Wait for active service worker with timeout protection
    const activeReg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    if (!activeReg) {
      console.warn("[Push] ServiceWorker ready timed out, continuing gracefully.");
      return false;
    }

    // 3. Get existing subscription or create a fresh one
    let sub = await activeReg.pushManager.getSubscription();
    if (!sub) {
      sub = await activeReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64ToUint8Array(VAPID_PUBLIC_KEY) as unknown as BufferSource,
      });
    }

    const j = sub.toJSON();
    const p256dh = j.keys?.p256dh;
    const auth = j.keys?.auth;

    if (!p256dh || !auth) {
      console.error("[Push] Missing p256dh or auth keys");
      return false;
    }

    // 4. Save device subscription in Lovable Cloud
    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh,
        auth,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      console.error("[Push] Database upsert failed:", error);
      return false;
    }

    console.info("[Push] Device successfully subscribed & saved to database! 🔔");
    return true;
  } catch (err) {
    console.error("[Push] Registration error:", err);
    return false;
  }
}

/** Silently refresh subscription if permission is already granted */
export function syncPush(userId: string) {
  if (pushSupported() && Notification.permission === "granted") {
    void enablePush(userId).catch(() => {});
  }
}

/** Fire-and-forget push trigger to callee / message recipient */
export function notifyPush(
  to: string,
  kind: "message" | "call",
  extra: { text?: string; callType?: "voice" | "video" } = {}
) {
  void supabase.functions
    .invoke("send-push", { body: { to, kind, ...extra } })
    .catch((err) => {
      console.warn("[Push] send-push invoke failed:", err);
    });
}
