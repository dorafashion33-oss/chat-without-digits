import { notifyPush } from "@/lib/push";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type DbMessage = Tables<"messages"> & { _pending?: boolean };
export type DbProfile = Tables<"profiles">;

export interface ChatThread {
  id: string;
  profile: DbProfile;
  messages: DbMessage[];
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

const cacheKey = (uid: string) => `buzz:chat-cache:${uid}`;
const outboxKey = (uid: string) => `buzz:outbox:${uid}`;

type OutboxItem = { id: string; receiver_id: string; text: string; created_at: string };

const readOutbox = (uid: string): OutboxItem[] => {
  try { return JSON.parse(localStorage.getItem(outboxKey(uid)) || "[]"); } catch { return []; }
};
const writeOutbox = (uid: string, items: OutboxItem[]) => {
  try { localStorage.setItem(outboxKey(uid), JSON.stringify(items)); } catch { /* quota */ }
};

// Typing indicator timeouts map (prevents flickering)
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function useRealtimeMessages(currentUserId: string | undefined) {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [profiles, setProfiles] = useState<DbProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());

  const buildThreads = useCallback(
    (messages: DbMessage[], allProfiles: DbProfile[]) => {
      if (!currentUserId) return [];
      const threadMap = new Map<string, DbMessage[]>();

      for (const msg of messages) {
        const otherId = msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id;
        
        // Agar user ne chat clear kar di hai, toh purane messages ko render na karein
        const clearedKey = `buzz:cleared-at:${currentUserId}:${otherId}`;
        const clearedAt = typeof localStorage !== "undefined" ? localStorage.getItem(clearedKey) : null;
        if (clearedAt && new Date(msg.created_at).getTime() <= new Date(clearedAt).getTime()) {
          continue;
        }

        // WhatsApp Rule: "Delete for me" wale messages ko is user ke liye hide karein
        try {
          const forMeKey = `buzz:deleted-for-me:${currentUserId}`;
          const deletedForMe = JSON.parse(localStorage.getItem(forMeKey) || "[]");
          if (Array.isArray(deletedForMe) && deletedForMe.includes(msg.id)) {
            continue;
          }
        } catch {}

        if (!threadMap.has(otherId)) threadMap.set(otherId, []);
        threadMap.get(otherId)!.push(msg);
      }
      
      const result: ChatThread[] = [];
      for (const [otherId, msgs] of threadMap) {
        const sorted = msgs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        const last = sorted[sorted.length - 1];
        const profile = allProfiles.find((p) => p.user_id === otherId);
        if (!profile) continue;
        const unread = sorted.filter((m) => m.sender_id !== currentUserId && !m.read_at).length;
        result.push({ id: otherId, profile, messages: sorted, lastMessage: last.text, lastMessageTime: formatTime(last.created_at), unreadCount: unread });
      }

      result.sort((a, b) => {
        const aTime = new Date(a.messages[a.messages.length - 1].created_at).getTime();
        const bTime = new Date(b.messages[b.messages.length - 1].created_at).getTime();
        return bTime - aTime;
      });

      return result;
    },
    [currentUserId]
  );

  const fetchMessages = useCallback(async () => {
    if (!currentUserId) return;

    // 1. WhatsApp Instant Cache Paint (0ms): App open hote hi chats turant dikhao
    let localMessages: DbMessage[] = [];
    let localProfiles: DbProfile[] = [];
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey(currentUserId)) || "null");
      if (cached?.messages) localMessages = cached.messages;
      if (cached?.profiles) localProfiles = cached.profiles;
    } catch { /* ignore corrupt cache */ }

    // Instant Render: Bina kisi network delay ke turant chat list paint karein
    if (localMessages.length && localProfiles.length) {
      setProfiles(localProfiles);
      setThreads(buildThreads(localMessages, localProfiles));
      setLoading(false);
    }

    // Offline: agar internet nahi hai toh yahi stop karein
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }

    // 2. Background Server Sync (Purani chats screen par dikhte hue background me fresh messages fetch karein)
    const { data: serverMessages } = await supabase
      .from("messages")
      .select("*")
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order("created_at", { ascending: true });

    // Scalability Fix: Sirf un users ke profiles maango jinse conversation hui hai ya limit 50
    const contactIds = new Set<string>();
    for (const msg of localMessages) {
      contactIds.add(msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id);
    }
    if (serverMessages) {
      for (const msg of serverMessages) {
        contactIds.add(msg.sender_id === currentUserId ? msg.receiver_id : msg.sender_id);
      }
    }
    contactIds.delete(currentUserId);
    const neededIds = Array.from(contactIds);

    let profsData: DbProfile[] = [];
    if (neededIds.length > 0) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .in("user_id", neededIds);
      if (data) profsData = data;
    } else {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .neq("user_id", currentUserId)
        .limit(50);
      if (data) profsData = data;
    }

    const pMap = new Map<string, DbProfile>();
    for (const p of localProfiles) pMap.set(p.user_id, p);
    for (const p of profsData) pMap.set(p.user_id, p);
    const mergedProfiles = Array.from(pMap.values());
    if (mergedProfiles.length) setProfiles(mergedProfiles);

    // 3. WhatsApp Store-and-Relay: Merge local cached messages with server messages (dedup by message id)
    const messageMap = new Map<string, DbMessage>();
    for (const msg of localMessages) {
      messageMap.set(msg.id, msg);
    }
    if (serverMessages) {
      for (const msg of serverMessages) {
        messageMap.set(msg.id, msg);
      }
    }

    const mergedMessages = Array.from(messageMap.values());

    if (mergedMessages.length && mergedProfiles.length) {
      setThreads(buildThreads(mergedMessages, mergedProfiles));
      try {
        localStorage.setItem(
          cacheKey(currentUserId),
          JSON.stringify({ messages: mergedMessages.slice(-1000), profiles: mergedProfiles })
        );
      } catch { /* quota */ }
    }
    setLoading(false);
  }, [currentUserId, buildThreads]);

  // Subscribe to realtime messages + typing broadcast
  useEffect(() => {
    if (!currentUserId) return;

    fetchMessages();

    // Scalability Fix: Channel ko user-scoped banaya aur filter lagaya taaki dusro ke message par fetch na ho
    const channel = supabase
      .channel(`messages-${currentUserId}`)
            .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `receiver_id=eq.${currentUserId}`,
        },
        (payload) => {
          const newMsg = payload.new as DbMessage;
          if (!newMsg || !newMsg.id) {
            fetchMessages();
            return;
          }

          // ⚡ High-Scale Optimization: DB re-query kiye bina seedha thread me append karein
          setThreads((prev) => {
            const senderId = newMsg.sender_id;
            const existing = prev.find((t) => t.id === senderId);
            if (existing) {
              // Deduplication: agar message pehle se hai toh dobara add na karein
              if (existing.messages.some((m) => m.id === newMsg.id)) return prev;
              return prev.map((t) =>
                t.id === senderId
                  ? {
                      ...t,
                      messages: [...t.messages, newMsg],
                      lastMessage: newMsg.text,
                      lastMessageTime: "Now",
                      unreadCount: (t.unreadCount || 0) + 1,
                    }
                  : t
              );
            }
            // Agar naya user hai jo list me nahi tha, safe fallback fetch karein
            fetchMessages();
            return prev;
          });
        }
      )

      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `sender_id=eq.${currentUserId}`,
        },
        () => {
          fetchMessages();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
        },
        (payload) => {
          const updated = payload.new as DbProfile;
          if (!updated?.user_id) return;
          setProfiles((prev) =>
            prev.map((p) => (p.user_id === updated.user_id ? { ...p, ...updated } : p))
          );
          setThreads((prev) =>
            prev.map((t) =>
              t.id === updated.user_id
                ? { ...t, profile: { ...t.profile, ...updated } }
                : t
            )
          );
        }
      )
      .subscribe();

    const typingChannel = supabase
      .channel("typing-indicators")
      .on("broadcast", { event: "typing" }, (payload) => {
        const { senderId, receiverId } = payload.payload || {};
        if (receiverId === currentUserId && senderId) {
          setTypingUsers((prev) => new Set(prev).add(senderId));

          // Purana timer cancel karein taaki active typing ke beech gayab na ho
          const existing = typingTimers.get(senderId);
          if (existing) clearTimeout(existing);

          const timeout = setTimeout(() => {
            setTypingUsers((prev) => {
              const next = new Set(prev);
              next.delete(senderId);
              return next;
            });
            typingTimers.delete(senderId);
          }, 2500);

          typingTimers.set(senderId, timeout);
        }
      })
      // ⚡ WhatsApp 0ms Read Receipt: Jaise hi saamne wale ne padha, turant Double Blue Tick (✓✓) paint karein
      .on("broadcast", { event: "messages-read" }, (payload) => {
        const { readerId, senderId } = payload.payload || {};
        if (senderId === currentUserId && readerId) {
          const nowStr = new Date().toISOString();
          setThreads((prev) =>
            prev.map((t) => {
              if (t.id !== readerId) return t;
              return {
                ...t,
                messages: t.messages.map((m) =>
                  m.sender_id === currentUserId && !m.read_at
                    ? { ...m, read_at: nowStr }
                    : m
                ),
              };
            })
          );
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(typingChannel);
    };
  }, [currentUserId, fetchMessages]);

    const sendMessage = useCallback(
    async (receiverId: string, text: string) => {
      if (!currentUserId || !text.trim()) return;
      const tempId = crypto.randomUUID();
      const optimisticMsg: DbMessage = {
        id: tempId,
        sender_id: currentUserId,
        receiver_id: receiverId,
        group_id: null,
        text: text.trim(),
        created_at: new Date().toISOString(),
        read_at: null,
        encrypted: false,
        reply_to_id: null,
        edited_at: null,
        _pending: true,
      };
      
      // Optimistic update (create thread if missing)
      setThreads((prev) => {
        const existing = prev.find((t) => t.id === receiverId);
        if (existing) {
          return prev.map((t) =>
            t.id === receiverId
              ? { ...t, messages: [...t.messages, optimisticMsg], lastMessage: optimisticMsg.text, lastMessageTime: "Now" }
              : t
          );
        }
        const profile = profiles.find((p) => p.user_id === receiverId);
        if (!profile) return prev;
        return [
          { id: receiverId, profile, messages: [optimisticMsg], lastMessage: optimisticMsg.text, lastMessageTime: "Now", unreadCount: 0 },
          ...prev,
        ];
      });
      const queue = () => {
        writeOutbox(currentUserId, [
          ...readOutbox(currentUserId),
          { id: optimisticMsg.id, receiver_id: receiverId, text: optimisticMsg.text, created_at: optimisticMsg.created_at },
        ]);
      };

      // Offline: keep the message locally and send it automatically on reconnect
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        queue();
        return;
      }

            const { data, error } = await supabase
        .from("messages")
        .insert({
          sender_id: currentUserId,
          receiver_id: receiverId,
          text: text.trim(),
        })
        .select()
        .single();

      if (error) {
        console.error("[sendMessage] insert failed:", error);
        queue();
        const { toast } = await import("sonner");
        toast.message("Offline — message queued, reconnect hote hi chala jayega");
      } else {
        // ⚡ 0ms Clock ➔ Single Tick local transition bina delay ke
        setThreads((prev) =>
          prev.map((t) =>
            t.id === receiverId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === optimisticMsg.id
                      ? { ...m, id: data?.id || m.id, _pending: false, created_at: data?.created_at || m.created_at }
                      : m
                  ),
                }
              : t
          )
        );
        notifyPush(receiverId, "message", { text: text.trim().slice(0, 140) });
        fetchMessages();
      }
    },
    [currentUserId, profiles, fetchMessages]
  );

  // Flush queued offline messages when connectivity returns
  useEffect(() => {
    if (!currentUserId) return;
    const flush = async () => {
      const items = readOutbox(currentUserId);
      if (!items.length || !navigator.onLine) return;
      const remaining: OutboxItem[] = [];
      for (const item of items) {
        const { error } = await supabase
          .from("messages")
          .insert({ sender_id: currentUserId, receiver_id: item.receiver_id, text: item.text });
        if (error) remaining.push(item);
      }
      writeOutbox(currentUserId, remaining);
      if (remaining.length < items.length) fetchMessages();
    };
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [currentUserId, fetchMessages]);

  const deleteMessage = useCallback(
    (messageId: string, mode: "for_me" | "for_everyone" = "for_everyone") => {
      if (!currentUserId) return;

      // 1. INSTANT 0ms OPTIMISTIC UI: Current user ki screen se turant hatayein
      setThreads((prev) =>
        prev.map((t) => ({
          ...t,
          messages: t.messages.filter((m) => m.id !== messageId),
        }))
      );

      // 2. Local storage cache se hatayein
      try {
        const k = cacheKey(currentUserId);
        const cached = JSON.parse(localStorage.getItem(k) || "null");
        if (cached?.messages) {
          cached.messages = cached.messages.filter((m: DbMessage) => m.id !== messageId);
          localStorage.setItem(k, JSON.stringify(cached));
        }
      } catch {}

      if (mode === "for_me") {
        // "Delete for Me": Message ID ko local hidden register me save karein (saamne wale ko dikhta rahega)
        try {
          const forMeKey = `buzz:deleted-for-me:${currentUserId}`;
          const currentList = JSON.parse(localStorage.getItem(forMeKey) || "[]");
          if (!currentList.includes(messageId)) {
            currentList.push(messageId);
            localStorage.setItem(forMeKey, JSON.stringify(currentList));
          }
        } catch {}
        return;
      }

      // "Delete for Everyone": Database se delete karein aur Realtime broadcast bhein
      supabase
        .from("messages")
        .delete()
        .eq("id", messageId)
        .then(({ error }) => {
          if (error) console.error("Background delete message error:", error);
        });

      // Broadcast event taaki saamne wale ka window bhi bina refresh ke turant message hata de
      supabase.channel("typing-indicators").send({
        type: "broadcast",
        event: "message-deleted",
        payload: { messageId },
      });
    },
    [currentUserId]
  );

  const editMessage = useCallback(
    async (messageId: string, newText: string) => {
      if (!currentUserId || !newText.trim()) return;
      await supabase.from("messages").update({ text: newText.trim() }).eq("id", messageId).eq("sender_id", currentUserId);
    },
    [currentUserId]
  );

  const markAsRead = useCallback(
    async (senderId: string) => {
      if (!currentUserId) return;
      const readTimestamp = new Date().toISOString();

      // 1. Optimistic Local State Update (0ms)
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== senderId) return t;
          return {
            ...t,
            unreadCount: 0,
            messages: t.messages.map((m) =>
              m.sender_id === senderId && !m.read_at
                ? { ...m, read_at: readTimestamp }
                : m
            ),
          };
        })
      );

      // 2. Cloud Database Update
      try {
        await supabase
          .from("messages")
          .update({ read_at: readTimestamp })
          .eq("sender_id", senderId)
          .eq("receiver_id", currentUserId)
          .is("read_at", null);
      } catch {}

      // 👻 Ghost Mode Check: agar Ghost Mode on hai toh saamne wale ko read receipt (Blue Tick) broadcast mat bhejo!
      if (typeof localStorage !== "undefined" && localStorage.getItem("buzz:ghost_mode") === "true") return;

      // 3. Sender ko 0ms instant broadcast bhejein taaki uski screen par turant Blue Double Tick dikhe
      try {
        await supabase.channel("typing-indicators").send({
          type: "broadcast",
          event: "messages-read",
          payload: { readerId: currentUserId, senderId },
        });
      } catch {}
    },
    [currentUserId]
  );

  const sendTyping = useCallback(
    async (receiverId: string) => {
      if (!currentUserId) return;

      // 👻 Ghost Mode Check: agar Ghost Mode on hai toh typing broadcast mat bhejo!
      if (typeof localStorage !== "undefined" && localStorage.getItem("buzz:ghost_mode") === "true") return;

      await supabase.channel("typing-indicators").send({
        type: "broadcast",
        event: "typing",
        payload: { senderId: currentUserId, receiverId },
      });
    },
    [currentUserId]
  );

  // WhatsApp-Style Clear Chat (0ms Instant Local-First)
  const clearChat = useCallback(
    (otherUserId: string) => {
      if (!currentUserId) return;

      // 1. Permanent WhatsApp Clear Timestamp store karein
      const clearTimestamp = new Date().toISOString();
      try {
        localStorage.setItem(`buzz:cleared-at:${currentUserId}:${otherUserId}`, clearTimestamp);
      } catch {}

      // 2. INSTANT: Memory threads me se messages saaf karein
      setThreads((prev) =>
        prev.map((t) =>
          t.id === otherUserId
            ? { ...t, messages: [], lastMessage: "", unreadCount: 0 }
            : t
        )
      );

      // 3. LocalStorage cache ko update karein
      try {
        const k = cacheKey(currentUserId);
        const cached = JSON.parse(localStorage.getItem(k) || "null");
        if (cached?.messages) {
          cached.messages = cached.messages.filter(
            (m: DbMessage) => !(m.sender_id === otherUserId || m.receiver_id === otherUserId)
          );
          localStorage.setItem(k, JSON.stringify(cached));
        }
      } catch {}

      // 4. Background server delete apne bheje messages ke liye
      supabase
        .from("messages")
        .delete()
        .eq("sender_id", currentUserId)
        .eq("receiver_id", otherUserId)
        .then(({ error }) => {
          if (error) console.error("Background clear chat error:", error);
        });
    },
    [currentUserId]
  );

  // WhatsApp-Style Delete Chat (0ms Instant Local-First)
  const deleteChat = useCallback(
    (otherUserId: string) => {
      if (!currentUserId) return;

      // 1. INSTANT 0ms: Thread ko screen se turant gayab karein
      setThreads((prev) => prev.filter((t) => t.id !== otherUserId));

      // 2. INSTANT 0ms: Deleted chats list me turant save karein
      const delKey = `buzz:deleted-chats-${currentUserId}`;
      try {
        const deleted = JSON.parse(localStorage.getItem(delKey) || "[]");
        if (!deleted.includes(otherUserId)) {
          localStorage.setItem(delKey, JSON.stringify([...deleted, otherUserId]));
        }
      } catch {}

      // 3. Clear chat background me chalaein
      clearChat(otherUserId);
    },
    [currentUserId, clearChat]
  );

  return {
    threads,
    profiles,
    loading,
    sendMessage,
    deleteMessage,
    editMessage,
    markAsRead,
    sendTyping,
    typingUsers,
    clearChat,
    deleteChat,
    refetch: fetchMessages,
  };
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } else if (diffDays === 1) {
    return "Yesterday";
  } else if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: "short" });
  } else {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }
}
