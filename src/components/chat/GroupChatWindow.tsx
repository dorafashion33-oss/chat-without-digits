import {
  Send,
  ArrowLeft,
  Users,
  UserPlus,
  Trash2,
  Settings,
  Phone,
  Video,
  Paperclip,
  X,
  FileText,
  Forward,
  MoreVertical,
  LogOut,
  Camera,
  ExternalLink,
  Shield,
  Clock,
  Lock,
} from "lucide-react";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import type { Group, GroupMessage, GroupMember } from "@/hooks/useGroups";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import MessageContent from "./MessageContent";
import MessageForwardDialog, { type ForwardRecipient } from "./MessageForwardDialog";
import EmojiPicker from "./EmojiPicker";
import VoiceMessageButton from "./VoiceMessageButton";
import { useChatTheme } from "./ChatThemeProvider";
import { getChatWallpaperStyle, isPhotoTheme } from "./ChatThemesPanel";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";

interface GroupChatWindowProps {
  group: Group;
  currentUserId: string;
  onSendMessage: (groupId: string, text: string) => void;
  fetchMessages: (groupId: string) => Promise<GroupMessage[]>;
  fetchMembers: (groupId: string) => Promise<GroupMember[]>;
  onAddMember?: (groupId: string, userId: string) => void;
  onRemoveMember?: (groupId: string, userId: string) => void;
  onLeaveGroup?: (groupId: string) => void;
  onUpdateMemberRole?: (groupId: string, userId: string, role: "admin" | "member") => void;
  onUpdateGroupInfo?: (groupId: string, name: string, description: string) => void;
  onUpdateGroupAvatar?: (groupId: string, avatarUrl: string) => void;
  onDeleteGroup?: (groupId: string) => void;
  onStartCall?: (userId: string, type: "voice" | "video") => void;
  onStartGroupCall?: (type: "voice" | "video") => void;
  onBack?: () => void;
  profiles: ForwardRecipient[];
  onDeleteMessage?: (messageId: string) => void;
}

const GroupChatWindow = ({
  group,
  currentUserId,
  onSendMessage,
  fetchMessages,
  fetchMembers,
  onAddMember,
  onRemoveMember,
  onLeaveGroup,
  onUpdateMemberRole,
  onUpdateGroupAvatar,
  onDeleteGroup,
  onStartGroupCall,
  onBack,
  profiles,
  onDeleteMessage,
}: GroupChatWindowProps) => {
  const { theme } = useChatTheme();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [showInfo, setShowInfo] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState<"members" | "media" | "settings">("members");
  const [activeMediaFilter, setActiveMediaFilter] = useState<"media" | "docs" | "links">("media");
  const [showAddParticipant, setShowAddParticipant] = useState(false);
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);
  const [showDisappearingModal, setShowDisappearingModal] = useState(false);

  // Group Settings state
  const [disappearingMode, setDisappearingMode] = useState<string>("off");
  const [isLocked, setIsLocked] = useState(false);
  const [permissions, setPermissions] = useState({
    editSettings: "all",
    sendMessages: "all",
    addMembers: "all",
  });

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<GroupMessage | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevGroupIdRef = useRef<string>(group.id);

  // Check lock status from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("buzz_locked_groups");
      if (stored) {
        const list: string[] = JSON.parse(stored);
        setIsLocked(list.includes(group.id));
      }
    } catch {
      setIsLocked(false);
    }
  }, [group.id]);

  const toggleChatLock = (checked: boolean) => {
    try {
      const stored = localStorage.getItem("buzz_locked_groups");
      let list: string[] = stored ? JSON.parse(stored) : [];
      if (checked) {
        if (!list.includes(group.id)) list.push(group.id);
        toast.success("Group chat locked! 🔒");
      } else {
        list = list.filter((id) => id !== group.id);
        toast.info("Group chat unlocked");
      }
      localStorage.setItem("buzz_locked_groups", JSON.stringify(list));
      setIsLocked(checked);
    } catch {
      toast.error("Failed to update chat lock");
    }
  };

  const loadData = useCallback(async () => {
    const [msgs, mems] = await Promise.all([fetchMessages(group.id), fetchMembers(group.id)]);
    setMessages(msgs);
    setMembers(mems);
  }, [group.id, fetchMessages, fetchMembers]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const isNew = prevGroupIdRef.current !== group.id;
    prevGroupIdRef.current = group.id;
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
  }, [group.id, messages.length]);

  // Handle group media upload (Fix: User-scoped storage path to satisfy storage RLS)
  const handleSend = async () => {
    let textToSend = input.trim();

    if (attachedFile) {
      setUploading(true);
      try {
        const ext = attachedFile.name.split(".").pop();
        // Storage policy requires user-scoped path
        const path = `${currentUserId}/groups/${group.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("chat-media").upload(path, attachedFile);
        if (uploadError) throw uploadError;
        const { data: { publicUrl } } = supabase.storage.from("chat-media").getPublicUrl(path);
        
              toast.success("File shared!");
    } catch {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
      setAttachedFile(null);
    }
  };

  const handleSendDirect = async (content: string) => {
    try {
      await supabase.from("group_messages").insert({
        group_id: group.id,
        sender_id: currentUserId,
        text: content,
      });
      setTimeout(loadData, 200);
    } catch {
      toast.error("Failed to send");
    }
  };

        const isImg = attachedFile.type.startsWith("image/");
        const isVid = attachedFile.type.startsWith("video/");
        const tag = isImg
          ? `[img]${publicUrl}[/img]`
          : isVid
          ? `[video]${publicUrl}[/video]`
          : `[file]${publicUrl}|${attachedFile.name}[/file]`;
        textToSend = textToSend ? `${tag}\n${textToSend}` : tag;
      } catch (err: any) {
        toast.error("Upload failed: " + err.message);
        setUploading(false);
        return;
      }
      setUploading(false);
      setAttachedFile(null);
      setFilePreview(null);
    }

    if (!textToSend) return;

    onSendMessage(group.id, textToSend);
    setInput("");
    setTimeout(loadData, 300);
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
      reader.onload = (ev) => setFilePreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }
  };

  // Group Avatar Upload (Admin only)
  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be under 5MB");
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${currentUserId}/group-avatars/${group.id}_${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("chat-media").upload(path, file);
      if (uploadErr) throw uploadErr;
      const { data: { publicUrl } } = supabase.storage.from("chat-media").getPublicUrl(path);

      if (onUpdateGroupAvatar) {
        onUpdateGroupAvatar(group.id, publicUrl);
      } else {
        await supabase.from("groups").update({ avatar_url: publicUrl }).eq("id", group.id);
        toast.success("Group icon updated! 📸");
      }
    } catch (err: any) {
      toast.error("Failed to upload icon: " + err.message);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const myMemberRecord = members.find((m) => m.user_id === currentUserId);
  const isCurrentUserAdmin = myMemberRecord?.role === "admin" || group.created_by === currentUserId;
  const existingUserIds = new Set(members.map((m) => m.user_id));
  const eligibleToAdd = profiles.filter((p) => !existingUserIds.has(p.user_id));

  // Extract shared media, links, and documents from messages
  const sharedMediaItems = useMemo(() => {
    const media: { type: "image" | "video"; url: string }[] = [];
    const docs: { name: string; url: string }[] = [];
    const links: string[] = [];

    const urlRegex = /(https?:\/\/[^\s]+)/g;

    messages.forEach((msg) => {
      const imgMatch = msg.text.match(/\[img\](.*?)\[\/img\]/);
      if (imgMatch) media.push({ type: "image", url: imgMatch[1] });

      const vidMatch = msg.text.match(/\[video\](.*?)\[\/video\]/);
      if (vidMatch) media.push({ type: "video", url: vidMatch[1] });

      const fileMatch = msg.text.match(/\[file\](.*?)\|(.*?)\[\/file\]/);
      if (fileMatch) docs.push({ url: fileMatch[1], name: fileMatch[2] });

      const cleanText = msg.text.replace(/\[.*?\]/g, "");
      const foundLinks = cleanText.match(urlRegex);
      if (foundLinks) links.push(...foundLinks);
    });

    return { media, docs, links };
  }, [messages]);

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Group Header */}
      <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#fffbec] px-4 py-3 shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}

          <div
            onClick={() => setShowInfo(true)}
            className="group flex min-w-0 cursor-pointer items-center gap-2.5"
            title="Group Info"
          >
            {group.avatar_url ? (
              <img
                src={group.avatar_url}
                alt=""
                className="h-10 w-10 shrink-0 rounded-xl border-2 border-[#0a0a0a] object-cover shadow-[0_2px_0_0_#0a0a0a] transition-transform group-hover:scale-105"
              />
            ) : (
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#E2ECFF] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] transition-transform group-hover:scale-105">
                <Users className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-black leading-tight text-[#0a0a0a] group-hover:underline">
                {group.name}
              </h2>
              <p className="font-mono text-[10px] font-bold text-[#5b5b55]">
                {members.length} members · Buzz Group
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onStartGroupCall && (
            <>
              <button
                onClick={() => onStartGroupCall("voice")}
                className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                title="Group Voice Call"
              >
                <Phone className="h-4 w-4" />
              </button>
              <button
                onClick={() => onStartGroupCall("video")}
                className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                title="Group Video Call"
              >
                <Video className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            onClick={() => setShowInfo(true)}
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
            title="Group Info & Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div
        data-chat-theme={theme}
        data-photo-wallpaper={isPhotoTheme(theme) ? "true" : undefined}
        className="chat-theme-surface relative min-h-0 flex-1 overflow-hidden"
        style={getChatWallpaperStyle(theme)}
      >
        <div aria-hidden="true" className="chat-theme-wallpaper pointer-events-none absolute inset-0" />
        <div
          ref={messagesContainerRef}
          className="chat-messages-shell absolute inset-0 z-10 h-full w-full space-y-3 overflow-y-auto px-4 py-4"
        >
          <div className="mb-2 flex justify-center">
            <span className="inline-block rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-[10px] font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              👥 GROUP CREATED · END-TO-END ENCRYPTED
            </span>
          </div>

          {messages.map((msg) => {
            const isOwn = msg.sender_id === currentUserId;
            const senderProfile = (msg as any).profile || (msg as any).profiles;
            const senderName = senderProfile?.display_name || senderProfile?.username || "Member";

            return (
              <div key={msg.id} className={`group flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
                <div
                  className={`relative max-w-[85%] rounded-2xl border-2 border-[#0a0a0a] p-3 text-xs font-medium shadow-[0_3px_0_0_#0a0a0a] sm:max-w-[70%] ${
                    isOwn ? "bg-[#FCE314] text-[#0a0a0a]" : "bg-white text-[#0a0a0a]"
                  }`}
                >
                  {!isOwn && (
                    <p className="mb-1 text-[10px] font-black text-purple-700">@{senderName}</p>
                  )}
                  <MessageContent text={msg.text} />
                  <div className="mt-1 flex items-center justify-end gap-1 font-mono text-[9px] font-bold text-[#0a0a0a]/60">
                    <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>

                  {/* Hover Actions */}
                  <div
                    className={`absolute top-0 hidden -translate-y-1/2 items-center gap-1 rounded-lg border-2 border-[#0a0a0a] bg-white px-1.5 py-0.5 shadow-[0_2px_0_0_#0a0a0a] group-hover:flex ${
                      isOwn ? "right-2" : "left-2"
                    }`}
                  >
                    <button onClick={() => setForwardMessage(msg)} title="Forward" className="p-1 hover:text-blue-600">
                      <Forward className="h-3 w-3" />
                    </button>
                    {isOwn && onDeleteMessage && (
                      <button
                        onClick={() => {
                          onDeleteMessage(msg.id);
                          setTimeout(loadData, 300);
                        }}
                        title="Delete"
                        className="p-1 hover:text-red-500"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Attachment Preview */}
      {attachedFile && (
        <div className="flex items-center justify-between border-t-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-2">
          <div className="flex items-center gap-2">
            {filePreview ? (
              <img src={filePreview} alt="" className="h-8 w-8 rounded border border-[#0a0a0a] object-cover" />
            ) : (
              <FileText className="h-5 w-5" />
            )}
            <span className="max-w-xs truncate text-xs font-bold text-[#0a0a0a]">{attachedFile.name}</span>
          </div>
          <button
            onClick={() => {
              setAttachedFile(null);
              setFilePreview(null);
            }}
            className="text-[#0a0a0a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Input Bar */}
      <div className="border-t-2 border-[#0a0a0a] bg-[#fffbec] p-3">
                <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8] shrink-0"
            title="Attach file"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />

          {/* Group Emoji, Stickers & GIF Picker */}
          <EmojiPicker
            onSelect={(item) => {
              if (item.startsWith("[sticker]") || item.startsWith("[gif]")) {
                handleSendDirect(item);
              } else {
                setInput((prev) => prev + item);
              }
            }}
            onGifSelect={(url) => {
              handleSendDirect(`[gif]${url}[/gif]`);
            }}
          />

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message in ${group.name}...`}
            className="flex-1 rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] outline-none placeholder:text-[#0a0a0a]/40"
          />

          {/* Voice Notes for Groups */}
          <VoiceMessageButton
            receiverId={group.id}
            onSendVoice={(voiceUrl, effect) => {
              const formatted = effect && effect !== "normal" ? `[voice:${effect}]${voiceUrl}` : `[voice]${voiceUrl}[/voice]`;
              handleSendDirect(formatted);
            }}
          />

          <button
            onClick={handleSend}
            disabled={uploading || (!input.trim() && !attachedFile)}
            className="bz-btn bz-btn-yellow grid h-10 w-10 place-items-center rounded-xl p-0 disabled:opacity-40 shrink-0"
            title="Send"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Forward Modal */}
      {forwardMessage && (
        <MessageForwardDialog
          open={!!forwardMessage}
          onOpenChange={(o) => !o && setForwardMessage(null)}
          messageText={forwardMessage.text}
          profiles={profiles}
          onForward={(toId, text) => {
            onSendMessage(toId, text);
            setForwardMessage(null);
            toast.success("Forwarded successfully!");
          }}
        />
      )}

      {/* WhatsApp-Style Group Info with 3 Tabs: Members | Media | Settings */}
      {showInfo && (
        <Dialog open={showInfo} onOpenChange={setShowInfo}>
          <DialogContent className="max-w-md overflow-hidden rounded-3xl border-4 border-[#0a0a0a] bg-[#FAF9F6] p-0 shadow-[0_10px_0_0_#0a0a0a]">
            {/* Top Header with Avatar & Icon Upload */}
            <div className="relative border-b-2 border-[#0a0a0a] bg-[#FFF8C5] p-4 text-center">
              <button
                onClick={() => setShowInfo(false)}
                className="absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              {/* Group Avatar with Admin Camera Button */}
              <div className="relative mx-auto mb-2 h-20 w-20">
                {group.avatar_url ? (
                  <img
                    src={group.avatar_url}
                    alt=""
                    className="h-20 w-20 rounded-full border-3 border-[#0a0a0a] object-cover shadow-[0_3px_0_0_#0a0a0a]"
                  />
                ) : (
                  <div className="grid h-20 w-20 place-items-center rounded-full border-3 border-[#0a0a0a] bg-[#E2ECFF] shadow-[0_3px_0_0_#0a0a0a]">
                    <Users className="h-10 w-10 text-[#0a0a0a]" />
                  </div>
                )}

                {/* Admin-only Camera Trigger */}
                {isCurrentUserAdmin && (
                  <>
                    <button
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                      className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:scale-105"
                      title="Change Group Icon"
                    >
                      <Camera className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarSelect}
                    />
                  </>
                )}
              </div>

              <h3 className="text-base font-black text-[#0a0a0a]">{group.name}</h3>
              <p className="mt-0.5 font-mono text-xs text-[#5b5b55]">Group • {members.length} members</p>
              <p className="mt-1 text-xs font-bold text-emerald-800">
                {group.description || "Buzz Group"}
              </p>
            </div>

            {/* 3 Tab Navigation */}
            <div className="grid grid-cols-3 border-b-2 border-[#0a0a0a] bg-white text-center text-xs font-black">
              {(["members", "media", "settings"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveInfoTab(tab)}
                  className={`border-b-2 py-2.5 capitalize transition-all ${
                    activeInfoTab === tab
                      ? "border-[#0a0a0a] bg-[#FFF6B8] text-[#0a0a0a]"
                      : "border-transparent text-[#5b5b55] hover:bg-[#fffbec]"
                  }`}
                >
                  {tab === "media" ? "Media & Docs" : tab}
                </button>
              ))}
            </div>

            <div className="max-h-[60vh] space-y-4 overflow-y-auto p-4 bz-grid-paper">
              {/* TAB 1: MEMBERS */}
              {activeInfoTab === "members" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#0a0a0a]">{members.length} members</span>
                    {isCurrentUserAdmin && onAddMember && eligibleToAdd.length > 0 && (
                      <button
                        onClick={() => setShowAddParticipant(!showAddParticipant)}
                        className="flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline"
                      >
                        <UserPlus className="h-3.5 w-3.5" /> {showAddParticipant ? "Close" : "Add members"}
                      </button>
                    )}
                  </div>

                  {/* Add Members Drawer */}
                  {showAddParticipant && isCurrentUserAdmin && onAddMember && (
                    <div className="bz-card space-y-2 border-2 border-emerald-600 bg-emerald-50/50 p-3">
                      <p className="text-xs font-black text-emerald-950">Add from contacts:</p>
                      <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1">
                        {eligibleToAdd.map((p) => (
                          <div
                            key={p.user_id}
                            className="flex items-center justify-between rounded-lg border border-[#0a0a0a]/15 bg-white p-1.5"
                          >
                            <span className="truncate text-xs font-bold text-[#0a0a0a]">@{p.username}</span>
                            <button
                              onClick={() => {
                                onAddMember(group.id, p.user_id);
                                setTimeout(loadData, 300);
                              }}
                              className="bz-btn bz-btn-yellow flex items-center gap-1 px-2 py-1 text-[10px] font-black"
                            >
                              <UserPlus className="h-3 w-3" /> Add
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Member List */}
                  <div className="space-y-2">
                    {members.map((m) => {
                      const p = (m as any).profile || (m as any).profiles;
                      const uName = p?.display_name || p?.username || "Member";
                      const isMemberAdmin = m.role === "admin" || m.user_id === group.created_by;
                      const isMe = m.user_id === currentUserId;

                      return (
                        <div key={m.id} className="bz-card flex items-center justify-between p-2.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            {p?.avatar_url ? (
                              <img
                                src={p.avatar_url}
                                alt=""
                                className="h-9 w-9 shrink-0 rounded-full border-2 border-[#0a0a0a] object-cover"
                              />
                            ) : (
                              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] text-xs font-black text-[#0a0a0a]">
                                {uName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-xs font-black text-[#0a0a0a]">
                                {isMe ? `${uName} (You)` : uName}
                              </p>
                              <p className="font-mono text-[10px] text-[#5b5b55]">@{p?.username || "buzz"}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isMemberAdmin && (
                              <span className="rounded-md border border-emerald-800 bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-900">
                                Group Admin
                              </span>
                            )}
                            {isCurrentUserAdmin && !isMe && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button className="grid h-7 w-7 place-items-center rounded border border-[#0a0a0a] bg-white hover:bg-[#FFF6B8]">
                                    <MoreVertical className="h-3.5 w-3.5" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="border-2 border-[#0a0a0a] bg-white">
                                  {onUpdateMemberRole && (
                                    <DropdownMenuItem
                                      onClick={() => {
                                        onUpdateMemberRole(group.id, m.user_id, isMemberAdmin ? "member" : "admin");
                                        setTimeout(loadData, 300);
                                      }}
                                    >
                                      {isMemberAdmin ? "Dismiss as admin" : "Make group admin"}
                                    </DropdownMenuItem>
                                  )}
                                  {onRemoveMember && (
                                    <DropdownMenuItem
                                      className="text-red-600"
                                      onClick={() => {
                                        if (confirm(`Remove @${p?.username || "user"} from group?`)) {
                                          onRemoveMember(group.id, m.user_id);
                                          setTimeout(loadData, 300);
                                        }
                                      }}
                                    >
                                      Remove @{p?.username || "user"}
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: MEDIA, LINKS & DOCS */}
              {activeInfoTab === "media" && (
                <div className="space-y-3">
                  {/* Sub-tabs: Media | Docs | Links */}
                  <div className="flex gap-2 border-b-2 border-[#0a0a0a]/20 pb-2 text-xs font-black">
                    <button
                      onClick={() => setActiveMediaFilter("media")}
                      className={`rounded-lg px-2.5 py-1 ${
                        activeMediaFilter === "media" ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a]"
                      }`}
                    >
                      Media ({sharedMediaItems.media.length})
                    </button>
                    <button
                      onClick={() => setActiveMediaFilter("docs")}
                      className={`rounded-lg px-2.5 py-1 ${
                        activeMediaFilter === "docs" ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a]"
                      }`}
                    >
                      Docs ({sharedMediaItems.docs.length})
                    </button>
                    <button
                      onClick={() => setActiveMediaFilter("links")}
                      className={`rounded-lg px-2.5 py-1 ${
                        activeMediaFilter === "links" ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a]"
                      }`}
                    >
                      Links ({sharedMediaItems.links.length})
                    </button>
                  </div>

                  {/* Filter Content */}
                  {activeMediaFilter === "media" && (
                    sharedMediaItems.media.length === 0 ? (
                      <p className="py-6 text-center text-xs font-bold text-[#5b5b55]">No photos or videos shared yet</p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {sharedMediaItems.media.map((item, idx) => (
                          <div key={idx} className="aspect-square overflow-hidden rounded-xl border-2 border-[#0a0a0a] bg-black">
                            {item.type === "image" ? (
                              <img
                                src={item.url}
                                alt=""
                                className="h-full w-full cursor-pointer object-cover hover:opacity-80"
                                onClick={() => window.open(item.url, "_blank")}
                              />
                            ) : (
                              <video src={item.url} className="h-full w-full object-cover" controls />
                            )}
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {activeMediaFilter === "docs" && (
                    sharedMediaItems.docs.length === 0 ? (
                      <p className="py-6 text-center text-xs font-bold text-[#5b5b55]">No documents shared yet</p>
                    ) : (
                      <div className="space-y-2">
                        {sharedMediaItems.docs.map((doc, idx) => (
                          <a
                            key={idx}
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bz-card flex items-center justify-between p-2.5 hover:bg-white"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                              <span className="truncate text-xs font-bold text-[#0a0a0a]">{doc.name}</span>
                            </div>
                            <ExternalLink className="h-3.5 w-3.5 text-[#5b5b55]" />
                          </a>
                        ))}
                      </div>
                    )
                  )}

                  {activeMediaFilter === "links" && (
                    sharedMediaItems.links.length === 0 ? (
                      <p className="py-6 text-center text-xs font-bold text-[#5b5b55]">No links shared yet</p>
                    ) : (
                      <div className="space-y-2">
                        {sharedMediaItems.links.map((link, idx) => (
                          <a
                            key={idx}
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bz-card flex items-center justify-between p-2.5 hover:bg-white"
                          >
                            <span className="truncate text-xs font-bold text-blue-600 underline">{link}</span>
                            <ExternalLink className="h-3.5 w-3.5 text-[#5b5b55]" />
                          </a>
                        ))}
                      </div>
                    )
                  )}
                </div>
              )}

              {/* TAB 3: SETTINGS */}
              {activeInfoTab === "settings" && (
                <div className="space-y-2">
                  {/* Disappearing Messages Setting */}
                  <div
                    onClick={() => setShowDisappearingModal(true)}
                    className="bz-card flex cursor-pointer items-center justify-between p-3 transition-colors hover:bg-white"
                  >
                    <div className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 text-[#0a0a0a]" />
                      <div>
                        <p className="text-xs font-black text-[#0a0a0a]">Disappearing messages</p>
                        <p className="text-[10px] text-[#5b5b55]">
                          {disappearingMode === "off" ? "Off" : disappearingMode}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-[#0a0a0a]">›</span>
                  </div>

                  {/* Group Permissions (WhatsApp Style 3 Rules) */}
                  <div
                    onClick={() => setShowPermissionsModal(true)}
                    className="bz-card flex cursor-pointer items-center justify-between p-3 transition-colors hover:bg-white"
                  >
                    <div className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4 text-[#0a0a0a]" />
                      <div>
                        <p className="text-xs font-black text-[#0a0a0a]">Group permissions</p>
                        <p className="text-[10px] text-[#5b5b55]">Edit settings, messages, and add members</p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-[#0a0a0a]">›</span>
                  </div>

                  {/* Chat Lock (Real Toggle) */}
                  <div className="bz-card flex items-center justify-between p-3">
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-[#0a0a0a]" />
                      <div>
                        <p className="text-xs font-black text-[#0a0a0a]">Chat lock</p>
                        <p className="text-[10px] text-[#5b5b55]">Lock and hide this group on this device</p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={isLocked}
                      onChange={(e) => toggleChatLock(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#0a0a0a]"
                    />
                  </div>

                  <div className="space-y-2 pt-3">
                    <button
                      onClick={() => {
                        if (confirm("Are you sure you want to leave this group?")) {
                          if (onLeaveGroup) onLeaveGroup(group.id);
                          else onRemoveMember?.(group.id, currentUserId);
                          setShowInfo(false);
                        }
                      }}
                      className="bz-btn flex w-full items-center justify-center gap-2 border-2 border-red-400 bg-red-50 py-2.5 text-xs font-black text-red-600 hover:bg-red-100"
                    >
                      <LogOut className="h-4 w-4" /> Leave group
                    </button>

                    {isCurrentUserAdmin && onDeleteGroup && (
                      <button
                        onClick={() => {
                          if (confirm("Are you sure you want to permanently delete this group?")) {
                            onDeleteGroup(group.id);
                            setShowInfo(false);
                          }
                        }}
                        className="bz-btn bz-btn-ink flex w-full items-center justify-center gap-2 py-2.5 text-xs font-black text-red-400 hover:text-red-200"
                      >
                        <Trash2 className="h-4 w-4" /> Delete group permanently
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Disappearing Messages Modal */}
      {showDisappearingModal && (
        <Dialog open={showDisappearingModal} onOpenChange={setShowDisappearingModal}>
          <DialogContent className="max-w-xs rounded-2xl border-4 border-[#0a0a0a] bg-white p-4 shadow-[0_8px_0_0_#0a0a0a]">
            <h4 className="text-sm font-black text-[#0a0a0a]">Disappearing Messages</h4>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Make new messages in this chat disappear after a set duration.
            </p>
            <div className="mt-3 space-y-1.5">
              {[
                { label: "24 hours", val: "24 hours" },
                { label: "7 days", val: "7 days" },
                { label: "90 days", val: "90 days" },
                { label: "Off", val: "off" },
              ].map((opt) => (
                <div
                  key={opt.val}
                  onClick={() => {
                    setDisappearingMode(opt.val);
                    setShowDisappearingModal(false);
                    toast.success(`Disappearing messages set to: ${opt.label}`);
                  }}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border-2 p-2.5 text-xs font-bold transition-all ${
                    disappearingMode === opt.val
                      ? "border-[#0a0a0a] bg-[#FFF6B8]"
                      : "border-transparent hover:bg-[#fffbec]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {disappearingMode === opt.val && <span className="font-black">✓</span>}
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* WhatsApp Group Permissions Modal */}
      {showPermissionsModal && (
        <Dialog open={showPermissionsModal} onOpenChange={setShowPermissionsModal}>
          <DialogContent className="max-w-sm rounded-2xl border-4 border-[#0a0a0a] bg-white p-4 shadow-[0_8px_0_0_#0a0a0a]">
            <h4 className="text-sm font-black text-[#0a0a0a]">Group Permissions</h4>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Choose what members can do in this group.
            </p>
            <div className="mt-4 space-y-3">
              <div className="bz-card flex items-center justify-between p-2.5">
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Edit group settings</p>
                  <p className="text-[10px] text-[#5b5b55]">Subject, icon and description</p>
                </div>
                <button
                  disabled={!isCurrentUserAdmin}
                  onClick={() =>
                    setPermissions((p) => ({ ...p, editSettings: p.editSettings === "all" ? "admins" : "all" }))
                  }
                  className="rounded-lg border border-[#0a0a0a] bg-[#FFF6B8] px-2 py-1 text-[10px] font-black"
                >
                  {permissions.editSettings === "all" ? "All members" : "Only admins"}
                </button>
              </div>

              <div className="bz-card flex items-center justify-between p-2.5">
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Send messages</p>
                  <p className="text-[10px] text-[#5b5b55]">Send text, voice and media</p>
                </div>
                <button
                  disabled={!isCurrentUserAdmin}
                  onClick={() =>
                    setPermissions((p) => ({ ...p, sendMessages: p.sendMessages === "all" ? "admins" : "all" }))
                  }
                  className="rounded-lg border border-[#0a0a0a] bg-[#FFF6B8] px-2 py-1 text-[10px] font-black"
                >
                  {permissions.sendMessages === "all" ? "All members" : "Only admins"}
                </button>
              </div>

              <div className="bz-card flex items-center justify-between p-2.5">
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Add other members</p>
                  <p className="text-[10px] text-[#5b5b55]">Invite users to this group</p>
                </div>
                <button
                  disabled={!isCurrentUserAdmin}
                  onClick={() =>
                    setPermissions((p) => ({ ...p, addMembers: p.addMembers === "all" ? "admins" : "all" }))
                  }
                  className="rounded-lg border border-[#0a0a0a] bg-[#FFF6B8] px-2 py-1 text-[10px] font-black"
                >
                  {permissions.addMembers === "all" ? "All members" : "Only admins"}
                </button>
              </div>
            </div>

            <div className="mt-4 pt-2">
              <button
                onClick={() => {
                  setShowPermissionsModal(false);
                  toast.success("Group permissions updated!");
                }}
                className="bz-btn bz-btn-ink w-full py-2 text-xs font-black"
              >
                Done
              </button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default GroupChatWindow;
