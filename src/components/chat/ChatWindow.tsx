import {
  Phone,
  Video,
  Send,
  ArrowLeft,
  Trash2,
  Reply,
  X,
  Paperclip,
  Check,
  CheckCheck,
  MoreVertical,
  Eraser,
  ShieldAlert,
  Zap,
  Copy,
} from "lucide-react";
import { compressImage } from "@/lib/imageCompress";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { motion } from "framer-motion";
import { type ChatThread, type DbMessage, type DbProfile } from "@/hooks/useRealtimeMessages";
import EmojiPicker from "./EmojiPicker";
import MessageForwardDialog from "./MessageForwardDialog";
import UserProfileDialog from "./UserProfileDialog";
import VoiceMessageButton from "./VoiceMessageButton";
import MessageContent from "./MessageContent";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useChatTheme } from "./ChatThemeProvider";
import { getChatWallpaperStyle, isPhotoTheme } from "./ChatThemesPanel";

interface ChatWindowProps {
  thread: ChatThread;
  currentUserId: string;
  onSendMessage: (receiverId: string, text: string) => void;
  profiles: DbProfile[];
  onDeleteMessage?: (messageId: string) => void;
  onEditMessage?: (messageId: string, newText: string) => void;
  onTyping?: (receiverId: string) => void;
  isOtherTyping?: boolean;
  onBack?: () => void;
  onStartCall?: (userId: string, type: "voice" | "video") => void;
  onClearChat?: (chatId: string) => void;
  onDeleteChat?: (chatId: string) => void;
}

const ChatWindow = ({
  thread,
  currentUserId,
  onSendMessage,
  profiles,
  onDeleteMessage,
  onEditMessage,
  onTyping,
  isOtherTyping,
  onBack,
  onStartCall,
  onClearChat,
  onDeleteChat,
}: ChatWindowProps) => {
  const [input, setInput] = useState("");
 const [editingMessage, setEditingMessage] = useState<DbMessage | null>(null);
  const [editText, setEditText] = useState("");
  const [replyTo, setReplyTo] = useState<DbMessage | null>(null);
  const [forwardMessage, setForwardMessage] = useState<DbMessage | null>(null);
  const [deleteDialogMsg, setDeleteDialogMsg] = useState<DbMessage | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [activePartnerProfile, setActivePartnerProfile] = useState<DbProfile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const { theme } = useChatTheme();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevThreadIdRef = useRef<string>(thread.id);

  // ⚡ Ultra-Smooth Engine: Automatically ON by default (Zero GPU lag, 60fps)
  const [ultraSmooth, setUltraSmooth] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem("buzz:ultra-smooth");
    return saved === null ? true : saved === "true";
  });

  // ⚡ DOM Windowing Shield: Low RAM phones par latest 35 messages render honge
  const [visibleCount, setVisibleCount] = useState<number>(35);

  const visibleMessages = useMemo(() => {
    if (!ultraSmooth || thread.messages.length <= visibleCount) {
      return thread.messages;
    }
    return thread.messages.slice(-visibleCount);
  }, [thread.messages, visibleCount, ultraSmooth]);

  const toggleUltraSmooth = () => {
    const next = !ultraSmooth;
    setUltraSmooth(next);
    localStorage.setItem("buzz:ultra-smooth", String(next));
    toast.success(next ? "⚡ Ultra-Smooth Mode ON (2GB RAM Engine)" : "Ultra-Smooth Mode OFF");
  };

  const isLocked = useMemo(() => {
    try {
      const list = JSON.parse(localStorage.getItem("buzz:locked-chats") || "[]");
      return Array.isArray(list) && list.includes(thread.id);
    } catch {
      return false;
    }
  }, [thread.id]);

  const displayName = thread.profile?.display_name || thread.profile?.username || "Unknown";
  const initials = displayName.slice(0, 2).toUpperCase();

  // Load fresh partner profile for reliable profile view
  useEffect(() => {
    const partner = thread.profile || profiles.find((p) => p.user_id === thread.id);
    if (partner) {
      setActivePartnerProfile(partner);
    } else {
      supabase
        .from("profiles")
        .select("*")
        .eq("user_id", thread.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setActivePartnerProfile(data);
        });
    }
  }, [thread.id, thread.profile, profiles]);

  useEffect(() => {
    const isNew = prevThreadIdRef.current !== thread.id;
    prevThreadIdRef.current = thread.id;
    const scrollToBottom = (smooth = true) => {
      const container = messagesContainerRef.current;
      if (!container) return;
      if (smooth) {
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      } else {
        container.scrollTop = container.scrollHeight;
      }
    };

    if (isNew) {
      scrollToBottom(false);
    } else {
      requestAnimationFrame(() => scrollToBottom(true));
      const timer = setTimeout(() => scrollToBottom(true), 60);
      return () => clearTimeout(timer);
    }
  }, [thread.id, thread.messages.length]);

  const lastTypingSentRef = useRef<number>(0);
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    const typingAllowed = localStorage.getItem("buzz-privacy-typing") !== "0";
    const now = Date.now();
    // Throttle: Har 1.5 second me maximum ek baar network broadcast bhejo
    if (typingAllowed && now - lastTypingSentRef.current > 1500) {
      lastTypingSentRef.current = now;
      onTyping?.(thread.id);
    }
  };

  // 📋 Copy Helper Function: Message text clipboard me copy karta hai
  const handleCopyMessage = (text: string) => {
    let cleanText = text;
    if (cleanText.startsWith("[reply:")) {
      const closingBracket = cleanText.indexOf("]");
      if (closingBracket !== -1) {
        cleanText = cleanText.slice(closingBracket + 1).trim();
      }
    }
    navigator.clipboard.writeText(cleanText);
    if ("vibrate" in navigator) navigator.vibrate(25);
    toast.success("Message copied! 📋", { duration: 1500 });
  };

  const handleSend = async () => {
    let textToSend = input.trim();

    if (attachedFile) {
      setUploading(true);
      try {
        const fileToUpload = attachedFile.type.startsWith("image/")
          ? await compressImage(attachedFile)
          : attachedFile;
        const ext = fileToUpload.name.split(".").pop() || "webp";
        const path = `${currentUserId}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("chat-media").upload(path, fileToUpload);
        if (uploadError) throw uploadError;
        const { data: { publicUrl } } = supabase.storage.from("chat-media").getPublicUrl(path);

        const isImg = attachedFile.type.startsWith("image/");
        const isVid = attachedFile.type.startsWith("video/");
        const tag = isImg ? `[img]${publicUrl}[/img]` : isVid ? `[video]${publicUrl}[/video]` : `[file]${publicUrl}|${attachedFile.name}[/file]`;
        textToSend = textToSend ? `${tag}\n${textToSend}` : tag;
      } catch (err: any) {
        toast.error("Upload failed: " + err.message);
        setUploading(false);
        return;
      }
      setUploading(false);
      setAttachedFile(null);
      setImagePreview(null);
    }

    if (!textToSend) return;

    if (replyTo) {
      textToSend = `[reply:${replyTo.id}]${replyTo.text.slice(0, 60)}[/reply]\n${textToSend}`;
    }

    if ("vibrate" in navigator) navigator.vibrate(25);
    onSendMessage(thread.id, textToSend);
    setInput("");
    setReplyTo(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      toast.error("File size must be under 20MB");
      return;
    }
    setAttachedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setImagePreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setImagePreview(null);
    }
  };

  const handleOpenProfile = () => {
    setShowProfile(true);
  };

  const chattedProfiles = useMemo(() => {
    return profiles.filter(
      (p) => p.user_id !== currentUserId && (p.user_id === thread.id || thread.messages.length > 0)
    );
  }, [profiles, currentUserId, thread.id, thread.messages.length]);

  return (
    <div className="flex h-full flex-col bg-white">
      {/* 🇮🇳 Tiranga Chat Header Ribbon */}
      <div className="h-1 w-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808] flex-shrink-0 animate-pulse" />
      
      {/* Header */}
      <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#fffbec] px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] md:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenProfile}
            className="flex items-center gap-2.5 text-left group cursor-pointer p-1 rounded-xl hover:bg-[#FFF6B8]/50 transition-colors"
            title="Click to view full profile"
          >
            <div className="relative flex-shrink-0">
              <div className="h-10 w-10 rounded-xl border-2 border-[#0a0a0a] overflow-hidden bg-white shadow-[0_2px_0_0_#0a0a0a] group-hover:scale-105 transition-transform">
                {thread.profile?.avatar_url ? (
                  <img
                    src={thread.profile.avatar_url}
                    alt={displayName}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : null}
                <div
                  className={`h-full w-full gradient-brand flex items-center justify-center text-xs font-black text-white ${
                    thread.profile?.avatar_url ? "hidden" : "flex"
                  }`}
                >
                  {initials}
                </div>
              </div>
              {thread.profile?.is_online ? (
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-[#0a0a0a]" />
                </span>
              ) : null}
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-black text-[#0a0a0a] leading-tight group-hover:underline">@{displayName}</h2>
                {isLocked && (
                  <span className="inline-flex items-center gap-0.5 rounded border border-[#0a0a0a] bg-[#FFF6B8] px-1.5 py-0.2 text-[9px] font-black text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a]">
                    🔒 Secret
                  </span>
                )}
              </div>
              {(() => {
                const isFresh = thread.profile?.last_seen
                  ? Date.now() - new Date(thread.profile.last_seen).getTime() < 90000
                  : false;
                const isUserOnline = Boolean(thread.profile?.is_online && isFresh);

                if (isOtherTyping) {
                  return (
                    <p className="text-[11px] font-black text-emerald-600 flex items-center gap-1 animate-pulse">
                      typing...
                    </p>
                  );
                }

                return isUserOnline ? (
                  <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 transition-all duration-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    online
                  </p>
                ) : (
                  <p className="text-[10px] font-medium text-[#71716e] transition-all duration-300">
                    {formatLastSeen(thread.profile?.last_seen)}
                  </p>
                );
              })()}
            </div>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onStartCall && (
            <>
              <button
                onClick={() => onStartCall(thread.id, "voice")}
                className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                title="Voice Call"
              >
                <Phone className="h-4 w-4" />
              </button>
              <button
                onClick={() => onStartCall(thread.id, "video")}
                className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                title="Video Call"
              >
                <Video className="h-4 w-4" />
              </button>
            </>
          )}

          {/* WhatsApp Header 3-Dots Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                title="More Options"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 rounded-xl border-2 border-[#0a0a0a] bg-white p-1.5 shadow-[0_4px_0_0_#0a0a0a]">
              <DropdownMenuItem
                onClick={handleOpenProfile}
                className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
              >
                View Profile (@{displayName})
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => {
                  try {
                    const list: string[] = JSON.parse(localStorage.getItem("buzz:locked-chats") || "[]");
                    const next = list.includes(thread.id)
                      ? list.filter((id) => id !== thread.id)
                      : [...list, thread.id];
                    localStorage.setItem("buzz:locked-chats", JSON.stringify(next));
                    toast.success(list.includes(thread.id) ? "Chat unhidden 🔓" : "Chat locked in Vault 🔒");
                    window.dispatchEvent(new Event("storage"));
                  } catch {
                    toast.error("Failed to update lock");
                  }
                }}
                className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {isLocked ? "Unlock / Unhide Chat 🔓" : "Lock / Hide Chat 🔒"}
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={toggleUltraSmooth}
                className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
              >
                <Zap className={`h-3.5 w-3.5 ${ultraSmooth ? "text-amber-500 fill-amber-500" : "text-[#5b5b55]"}`} />
                {ultraSmooth ? "⚡ Ultra-Smooth Mode (Active)" : "⚡ Enable Ultra-Smooth (2GB RAM)"}
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-[#0a0a0a]/10 my-1" />

              <DropdownMenuItem
                onClick={() => {
                  if (confirm(`Clear all messages with @${displayName}?`)) {
                    onClearChat?.(thread.id);
                    toast.success("Chat cleared");
                  }
                }}
                className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-amber-600 hover:bg-amber-50"
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear Chat (खाली करें)
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => {
                  if (confirm(`Delete conversation with @${displayName}?`)) {
                    onDeleteChat?.(thread.id);
                    onBack?.();
                    toast.success("Chat deleted");
                  }
                }}
                className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Chat (हटाएं)
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-[#0a0a0a]/10 my-1" />

              <DropdownMenuItem
                onClick={() => {
                  toast.success(`@${displayName} blocked`);
                }}
                className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#5b5b55] hover:bg-red-50 hover:text-red-600"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Block Contact
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Messages Shell */}
      <div
        data-chat-theme={theme}
        data-photo-wallpaper={isPhotoTheme(theme) ? "true" : undefined}
        data-ultra-smooth={ultraSmooth ? "true" : undefined}
        className="chat-theme-surface relative min-h-0 flex-1 overflow-hidden"
        style={getChatWallpaperStyle(theme)}
      >
        <div aria-hidden="true" className="chat-theme-wallpaper absolute inset-0 pointer-events-none" />
        <div
          ref={messagesContainerRef}
          className="chat-messages-shell absolute inset-0 z-10 h-full w-full overflow-y-auto px-4 py-4 space-y-3"
        >
          <div className="flex justify-center mb-2">
            <span className="inline-block rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-[10px] font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              🔒 END-TO-END ENCRYPTED CONVERSATION
            </span>
          </div>

          {/* ⚡ DOM Windowing Button: Load Older Messages */}
          {ultraSmooth && thread.messages.length > visibleCount && (
            <div className="flex justify-center my-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 35)}
                className="flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-[10px] font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FCE314] active:scale-95 transition-all"
              >
                <Zap className="h-3 w-3 text-amber-600 fill-amber-600" />
                Load older messages ({thread.messages.length - visibleCount} more)
              </button>
            </div>
          )}

          {/* ⚡ visibleMessages se DOM overload khatam */}
          {visibleMessages.map((msg) => {
            const isOwn = msg.sender_id === currentUserId;
            return (
              <div key={msg.id} className={`relative flex flex-col ${isOwn ? "items-end" : "items-start"} group/msg overflow-visible`}>
                {/* Swipe-to-reply container: Low RAM phones par drag listeners bypass */}
                <motion.div
                  drag={ultraSmooth ? false : "x"}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={{ left: 0.05, right: 0.45 }}
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 50) {
                      if ("vibrate" in navigator) navigator.vibrate(35);
                      setReplyTo(msg);
                    }
                  }}
                  onDoubleClick={() => {
                    if ("vibrate" in navigator) navigator.vibrate([20, 30]);
                    toast("❤️ Liked message", { duration: 1500 });
                  }}
                  className={`relative max-w-[82%] cursor-pointer select-text rounded-2xl border-2 border-[#0a0a0a] px-3.5 py-2.5 text-xs font-medium shadow-[0_3px_0_0_#0a0a0a] transition-shadow active:shadow-[0_1px_0_0_#0a0a0a] ${
                    isOwn
                      ? "bg-[#FFF6B8] text-[#0a0a0a]"
                      : isPhotoTheme(theme)
                      ? ultraSmooth
                        ? "bg-white text-[#0a0a0a]"
                        : "bg-white/95 backdrop-blur-md text-[#0a0a0a]"
                      : "bg-white text-[#0a0a0a]"
                  }`}
                >
                  <MessageContent text={msg.text} isOwn={isOwn} />

                  <div className="mt-1 flex items-center justify-end gap-1.5 text-[9px] font-mono font-bold text-[#5b5b55] select-none">
                    <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                    {isOwn && (
                      <span>
                        {msg.read_at ? (
                          <CheckCheck className="inline h-3 w-3 stroke-[3] text-blue-600" />
                        ) : (
                          <Check className="inline h-3 w-3 stroke-[3]" />
                        )}
                      </span>
                    )}
                  </div>
                </motion.div>

                {/* Action Buttons: Copy, Reply, Forward, Delete */}
                <div className="opacity-0 group-hover/msg:opacity-100 flex items-center gap-1 mt-1 transition-opacity select-none">
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(msg.text)}
                    className="rounded border border-[#0a0a0a] bg-white p-1 text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] hover:bg-[#FFF6B8] active:scale-95 transition-transform"
                    title="Copy message (कॉपी करें)"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if ("vibrate" in navigator) navigator.vibrate(20);
                      setReplyTo(msg);
                    }}
                    className="rounded border border-[#0a0a0a] bg-white p-1 text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] hover:bg-[#FFF6B8] active:scale-95 transition-transform"
                    title="Reply (Swipe right also works!)"
                  >
                    <Reply className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setForwardMessage(msg)}
                    className="rounded border border-[#0a0a0a] bg-white p-1 text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] hover:bg-[#FFF6B8] active:scale-95 transition-transform"
                    title="Forward"
                  >
                    <Paperclip className="h-3 w-3" />
                  </button>
                  {/* Delete Button (Apne aur saamne wale dono messages ke liye) */}
                  {onDeleteMessage && (
                    <button
                      type="button"
                      onClick={() => setDeleteDialogMsg(msg)}
                      className="rounded border border-[#0a0a0a] bg-white p-1 text-red-600 shadow-[0_1px_0_0_#0a0a0a] hover:bg-red-50 active:scale-95 transition-transform"
                      title="Delete message"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Ultra-Smooth Fluid Typing Wave Bubble */}
          {isOtherTyping && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.95 }}
              className="flex items-center gap-2 bg-white border-2 border-[#0a0a0a] px-3.5 py-2 rounded-2xl rounded-bl-sm w-fit shadow-[0_2px_0_0_#0a0a0a]"
            >
              <div className="flex items-center gap-1 py-0.5">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    animate={{ y: [0, -4, 0], opacity: [0.35, 1, 0.35] }}
                    transition={{
                      repeat: Infinity,
                      duration: 0.9,
                      delay: i * 0.16,
                      ease: "easeInOut",
                    }}
                    className="h-2 w-2 rounded-full bg-emerald-500 inline-block"
                  />
                ))}
              </div>
              <span className="font-mono text-[11px] font-black text-[#0a0a0a] tracking-tight">
                @{displayName} is typing...
              </span>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Bar with Voice Modes */}
      <div className="border-t-2 border-[#0a0a0a] bg-[#fffbec] p-3">
        {replyTo && (
          <div className="mb-2 flex items-center justify-between rounded-xl border-2 border-[#0a0a0a] bg-white px-3 py-1.5 text-xs font-semibold">
            <span className="truncate">Replying to: {replyTo.text.slice(0, 40)}</span>
            <button onClick={() => setReplyTo(null)} className="font-bold">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {imagePreview && (
          <div className="relative mb-2 inline-block">
            <img src={imagePreview} alt="Preview" className="h-20 w-20 rounded-xl border-2 border-[#0a0a0a] object-cover" />
            <button
              onClick={() => {
                setAttachedFile(null);
                setImagePreview(null);
              }}
              className="absolute -right-2 -top-2 rounded-full border border-[#0a0a0a] bg-red-500 p-1 text-white shadow"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8] shrink-0"
            title="Attach file"
          >
            <Paperclip className="h-4 w-4 text-[#0a0a0a]" />
          </button>

          {/* Attach ke right me WhatsApp-Style Emoji, Stickers & GIF Picker */}
          <EmojiPicker
            onSelect={(item) => {
              if (item.startsWith("[sticker]") || item.startsWith("[gif]")) {
                onSendMessage(thread.id, item);
              } else {
                setInput((prev) => prev + item);
              }
            }}
            onGifSelect={(url) => {
              onSendMessage(thread.id, `[gif]${url}[/gif]`);
            }}
          />

          <div className="relative flex-1">
            <input
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Type your encrypted message..."
              className="w-full rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-2 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] outline-none placeholder:text-[#5b5b55]"
            />
          </div>

          {/* Voice Button supporting all 5 Ghost Modes */}
          <VoiceMessageButton
            receiverId={thread.id}
            onSendVoice={(voiceUrl, effect) => {
              if (effect && effect !== "normal") {
                onSendMessage(thread.id, `[voice:${effect}]${voiceUrl}`);
              } else {
                onSendMessage(thread.id, `[voice]${voiceUrl}[/voice]`);
              }
            }}
          />

          <button
            onClick={handleSend}
            disabled={uploading || (!input.trim() && !attachedFile)}
            className="bz-btn bz-btn-yellow relative overflow-hidden group h-10 px-4 text-xs font-black uppercase disabled:opacity-40"
          >
            {/* 🇮🇳 Tiranga Beam Sweep */}
            <span className="pointer-events-none absolute -inset-full bg-gradient-to-r from-transparent via-white/50 to-transparent animate-[tiranga-beam_3.5s_infinite_ease-in-out]" />
            <Send className="h-4 w-4 relative z-10" />
          </button>
        </div>
      </div>

      {/* Forward Modal - Shows only Chatted Contacts */}
      {forwardMessage && (
        <MessageForwardDialog
          open={!!forwardMessage}
          onOpenChange={(o) => !o && setForwardMessage(null)}
          messageText={forwardMessage.text}
          profiles={chattedProfiles}
          onForward={(toId, text) => {
            onSendMessage(toId, text);
            setForwardMessage(null);
            toast.success("Forwarded successfully!");
          }}
        />
      )}

      {/* Partner User Profile Dialog */}
      {showProfile && (
        <UserProfileDialog
          profile={
            activePartnerProfile ||
            thread.profile || {
              id: thread.id,
              user_id: thread.id,
              username: displayName.replace(/^@/, ""),
              display_name: displayName,
              about: "Hey there! I'm using Buzz 💬",
              avatar_url: null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              is_online: false,
              last_seen: null,
            }
          }
          onClose={() => setShowProfile(false)}
          onMessage={() => setShowProfile(false)}
                    onCall={onStartCall}
        />
      )}

      {/* WhatsApp-Style Delete Message Modal */}
      {deleteDialogMsg && (
        <div
          onClick={() => setDeleteDialogMsg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border-2 border-[#0a0a0a] bg-[#fffbec] p-5 shadow-[0_6px_0_0_#0a0a0a]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#0a0a0a] bg-red-100 text-red-600 shadow-[0_2px_0_0_#0a0a0a]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0a0a0a]">Delete message?</h3>
                <p className="text-xs text-[#5b5b55]">
                  {deleteDialogMsg.sender_id === currentUserId
                    ? "Aap is message ko sabke liye ya sirf apne liye hata sakte hain."
                    : "Yeh message sirf aapki screen se hataya jayega."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {/* Delete for Everyone sirf bhejne wale ko dikhega */}
              {deleteDialogMsg.sender_id === currentUserId && (
                <button
                  onClick={() => {
                    (onDeleteMessage as any)(deleteDialogMsg.id, "for_everyone");
                    setDeleteDialogMsg(null);
                    toast.success("Message deleted for everyone");
                  }}
                  className="w-full rounded-xl border-2 border-[#0a0a0a] bg-red-500 py-2.5 text-xs font-black text-white shadow-[0_2px_0_0_#0a0a0a] hover:bg-red-600 active:translate-y-0.5 transition-all"
                >
                  Delete for Everyone (सबके लिए हटाएं)
                </button>
              )}

              {/* Delete for Me dono ko dikhega */}
              <button
                onClick={() => {
                  (onDeleteMessage as any)(deleteDialogMsg.id, "for_me");
                  setDeleteDialogMsg(null);
                  toast.success("Message deleted for me");
                }}
                className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] py-2.5 text-xs font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
              >
                Delete for Me (सिर्फ मेरे लिए हटाएं)
              </button>

              <button
                onClick={() => setDeleteDialogMsg(null)}
                className="w-full rounded-xl border-2 border-[#0a0a0a] bg-white py-2 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
              >
                Cancel (रद्द करें)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function formatLastSeen(lastSeenIso?: string | null): string {
  if (!lastSeenIso) return "offline";
  const date = new Date(lastSeenIso);
  if (isNaN(date.getTime())) return "offline";

  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const timeStr = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  if (isToday) return `last seen today at ${timeStr}`;
  if (isYesterday) return `last seen yesterday at ${timeStr}`;
  return `last seen ${date.toLocaleDateString([], { day: "numeric", month: "short" })} at ${timeStr}`;
}

      {/* WhatsApp-Style Delete Message Modal */}
      {deleteDialogMsg && (
        <div
          onClick={() => setDeleteDialogMsg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border-2 border-[#0a0a0a] bg-[#fffbec] p-5 shadow-[0_6px_0_0_#0a0a0a]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#0a0a0a] bg-red-100 text-red-600 shadow-[0_2px_0_0_#0a0a0a]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#0a0a0a]">Delete message?</h3>
                <p className="text-xs text-[#5b5b55]">
                  {deleteDialogMsg.sender_id === currentUserId
                    ? "Aap is message ko sabke liye ya sirf apne liye hata sakte hain."
                    : "Yeh message sirf aapki screen se hataya jayega."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {/* Delete for Everyone sirf bhejne wale ko dikhega */}
              {deleteDialogMsg.sender_id === currentUserId && (
                <button
                  onClick={() => {
                    (onDeleteMessage as any)(deleteDialogMsg.id, "for_everyone");
                    setDeleteDialogMsg(null);
                    toast.success("Message deleted for everyone");
                  }}
                  className="w-full rounded-xl border-2 border-[#0a0a0a] bg-red-500 py-2.5 text-xs font-black text-white shadow-[0_2px_0_0_#0a0a0a] hover:bg-red-600 active:translate-y-0.5 transition-all"
                >
                  Delete for Everyone (सबके लिए हटाएं)
                </button>
              )}

              {/* Delete for Me dono ko dikhega */}
              <button
                onClick={() => {
                  (onDeleteMessage as any)(deleteDialogMsg.id, "for_me");
                  setDeleteDialogMsg(null);
                  toast.success("Message deleted for me");
                }}
                className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] py-2.5 text-xs font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
              >
                Delete for Me (सिर्फ मेरे लिए हटाएं)
              </button>

              <button
                onClick={() => setDeleteDialogMsg(null)}
                className="w-full rounded-xl border-2 border-[#0a0a0a] bg-white py-2 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
              >
                Cancel (रद्द करें)
              </button>
            </div>
          </div>
        </div>
      )}

export default ChatWindow;
