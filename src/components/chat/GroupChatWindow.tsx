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
  Copy,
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

  // Group Settings state with permanent LocalStorage persistence
  const [disappearingMode, setDisappearingMode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`buzz:group-settings:${group.id}`);
      if (saved) return JSON.parse(saved).disappearingMode || "off";
    } catch {}
    return "off";
  });
  const [isLocked, setIsLocked] = useState(false);
  const [permissions, setPermissions] = useState<{ editSettings: string; sendMessages: string; addMembers: string }>(() => {
    try {
      const saved = localStorage.getItem(`buzz:group-settings:${group.id}`);
      if (saved) return JSON.parse(saved).permissions || { editSettings: "all", sendMessages: "all", addMembers: "all" };
    } catch {}
    return { editSettings: "all", sendMessages: "all", addMembers: "all" };
  });

  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<{ id: string; text: string } | null>(null);
  const [selectedUserToAdd, setSelectedUserToAdd] = useState("");
  const [uploadingIcon, setUploadingIcon] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const groupIconInputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevGroupIdRef = useRef<string>(group.id);

  // Save settings permanently
    const updateGroupSettings = (newDisappearing?: string, newPerms?: typeof permissions) => {
    try {
      const mode = newDisappearing ?? disappearingMode;
      const perms = newPerms ?? permissions;
      const payload = JSON.stringify({ disappearingMode: mode, permissions: perms });
      localStorage.setItem(`buzz:group-settings:${group.id}`, payload);
      window.dispatchEvent(
        new CustomEvent("buzz:group-settings-changed", {
          detail: { groupId: group.id, disappearingMode: mode, permissions: perms },
        })
      );
    } catch {}
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem("buzz_locked_groups");
      if (stored) {
        const list = JSON.parse(stored);
        setIsLocked(Array.isArray(list) && list.includes(group.id));
      }
    } catch {}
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

  const myMemberRecord = members.find((m) => m.user_id === currentUserId);
  const isCurrentUserAdmin = myMemberRecord?.role === "admin" || group.created_by === currentUserId;
  const canSendMessages = permissions.sendMessages === "all" || isCurrentUserAdmin;

  // Real Disappearing Messages Filter (24h / 7d / 90d)
  const visibleMessages = useMemo(() => {
    if (disappearingMode === "off") return messages;
    const hours = disappearingMode === "24h" ? 24 : disappearingMode === "7d" ? 168 : disappearingMode === "90d" ? 2160 : 0;
    if (!hours) return messages;
    const cutoff = Date.now() - hours * 60 * 60 * 1000;
    return messages.filter((m) => new Date(m.created_at).getTime() > cutoff);
  }, [messages, disappearingMode]);

  const handleSendDirect = async (content: string) => {
    if (!canSendMessages) {
      toast.error("Only group admins can send messages to this group");
      return;
    }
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

  const handleSend = async () => {
    if (!canSendMessages) {
      toast.error("Only group admins can send messages to this group");
      return;
    }
    let textToSend = input.trim();

    if (attachedFile) {
      setUploading(true);
      try {
        const ext = attachedFile.name.split(".").pop();
        const path = `${currentUserId}/groups/${group.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("chat-media").upload(path, attachedFile);
        if (uploadError) throw uploadError;
        const {
          data: { publicUrl },
        } = supabase.storage.from("chat-media").getPublicUrl(path);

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
    setAttachedFile(file);
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setFilePreview(url);
    } else {
      setFilePreview(null);
    }
  };

  const clearAttachedFile = () => {
    setAttachedFile(null);
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleGroupIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isCurrentUserAdmin) return;
    setUploadingIcon(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `${currentUserId}/groups/${group.id}/icon_${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("chat-media").upload(path, file);
      if (uploadErr) throw uploadErr;
      const {
        data: { publicUrl },
      } = supabase.storage.from("chat-media").getPublicUrl(path);

      await supabase.from("groups").update({ avatar_url: publicUrl }).eq("id", group.id);
      if (onUpdateGroupAvatar) onUpdateGroupAvatar(group.id, publicUrl);
      group.avatar_url = publicUrl;
      toast.success("Group icon updated!");
    } catch (err: any) {
      toast.error("Failed to update group icon: " + err.message);
    } finally {
      setUploadingIcon(false);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const wallpaperStyle = getChatWallpaperStyle(theme);
  const isCustomBg = isPhotoTheme(theme);

  const groupMediaItems = useMemo(() => {
    const media: { id: string; url: string; type: "img" | "video" }[] = [];
    const docs: { id: string; url: string; name: string }[] = [];
    const links: { id: string; url: string }[] = [];

    messages.forEach((m) => {
      const text = m.text || "";
      const imgMatch = text.match(/\[img\](.*?)\[\/img\]/);
      if (imgMatch) media.push({ id: m.id, url: imgMatch[1], type: "img" });
      const vidMatch = text.match(/\[video\](.*?)\[\/video\]/);
      if (vidMatch) media.push({ id: m.id, url: vidMatch[1], type: "video" });
      const fileMatch = text.match(/\[file\](.*?)\|(.*?)\[\/file\]/);
      if (fileMatch) docs.push({ id: m.id, url: fileMatch[1], name: fileMatch[2] });
      const urlMatches = text.match(/https?:\/\/[^\s]+/g);
      if (urlMatches) {
        urlMatches.forEach((u) => {
          if (!u.includes("chat-media")) links.push({ id: m.id, url: u });
        });
      }
    });

    return { media, docs, links };
  }, [messages]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#fffbec]">
      {/* Top Header */}
      <div className="flex h-14 items-center justify-between border-b-2 border-[#0a0a0a] bg-white px-3 sm:px-4 shrink-0 shadow-[0_2px_0_0_#0a0a0a] z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#ffe566] sm:hidden shrink-0"
              title="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}

          <div
            onClick={() => setShowInfo(!showInfo)}
            className="flex items-center gap-2 sm:gap-3 cursor-pointer hover:opacity-85 transition-opacity min-w-0"
            title="View Group Info"
          >
            <div className="relative grid h-9 w-9 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#FFF6B8] font-black text-sm text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] shrink-0 overflow-hidden">
              {group.avatar_url ? (
                <img src={group.avatar_url} alt={group.name} className="h-full w-full object-cover" />
              ) : (
                <Users className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-black text-xs sm:text-sm text-[#0a0a0a] truncate">{group.name}</span>
                {isLocked && <Lock className="h-3 w-3 text-[#0a0a0a]" />}
              </div>
              <p className="text-[10px] font-semibold text-[#5b5b55] truncate">
                {members.length} members · {members.filter((m) => m.profile?.is_online).length} online
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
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
            onClick={() => setShowInfo(!showInfo)}
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
            title="Group Info"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* 3-Dots Group Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                title="More Options"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-xl border-2 border-[#0a0a0a] bg-white p-1 shadow-[0_4px_0_0_#0a0a0a]">
              <DropdownMenuItem
                onClick={() => setShowInfo(true)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8] cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" /> Group info
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setShowInfo(true);
                  setActiveInfoTab("media");
                }}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8] cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" /> Group media & links
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => toggleChatLock(!isLocked)}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8] cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" /> {isLocked ? "Unlock chat" : "Lock chat"}
              </DropdownMenuItem>
              {isCurrentUserAdmin && (
                <DropdownMenuItem
                  onClick={() => setShowPermissionsModal(true)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8] cursor-pointer"
                >
                  <Shield className="h-3.5 w-3.5" /> Group permissions
                </DropdownMenuItem>
              )}
              {onLeaveGroup && (
                <DropdownMenuItem
                  onClick={() => onLeaveGroup(group.id)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" /> Exit group
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Chat Message List Area */}
      <div className="relative flex-1 overflow-hidden">
        {/* Stable wallpaper layer */}
        <div
          className={`pointer-events-none absolute inset-0 z-0 h-full w-full ${isCustomBg ? "" : wallpaperStyle.className || ""}`}
          style={isCustomBg ? wallpaperStyle.style : undefined}
          aria-hidden="true"
        />

        <div
          ref={messagesContainerRef}
          className="chat-messages-shell absolute inset-0 z-10 h-full w-full space-y-3 overflow-y-auto px-4 py-4"
        >
          <div className="mb-2 flex justify-center">
            <span className="inline-block rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-[10px] font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              👥 GROUP CREATED · END-TO-END ENCRYPTED
            </span>
          </div>

          {visibleMessages.map((msg, index) => {
            const isMe = msg.sender_id === currentUserId;
            const senderMember = members.find((m) => m.user_id === msg.sender_id);
            const senderName = senderMember?.profile?.display_name || senderMember?.profile?.username || "Member";

            return (
              <div
                key={msg.id}
                data-message-index={index}
                className={`group flex items-end gap-1.5 sm:gap-2 ${isMe ? "justify-end" : "justify-start"}`}
              >
                {!isMe && (
                  <div
                    className="grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] text-[10px] font-black text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] shrink-0"
                    title={`@${senderMember?.profile?.username || "user"}`}
                  >
                    {senderName[0]?.toUpperCase() || "U"}
                  </div>
                )}

                <div
                  className={`relative max-w-[80%] sm:max-w-[70%] rounded-2xl border-2 border-[#0a0a0a] p-2.5 sm:p-3 text-xs shadow-[0_2px_0_0_#0a0a0a] ${
                    isMe ? "rounded-br-sm bg-[#FFF6B8] text-[#0a0a0a]" : "rounded-bl-sm bg-white text-[#0a0a0a]"
                  }`}
                >
                  {!isMe && (
                    <p className="mb-1 font-mono text-[10px] font-black text-[#854d0e] truncate">
                      {senderName}
                      {senderMember?.role === "admin" && (
                        <span className="ml-1 rounded bg-[#0a0a0a] px-1 py-0.2 text-[8px] font-black text-white">
                          ADMIN
                        </span>
                      )}
                    </p>
                  )}

                  <div className="break-words font-medium leading-relaxed">
                    <MessageContent text={msg.text} />
                  </div>

                  <div className="mt-1 flex items-center justify-end gap-1 text-[9px] font-mono text-[#0a0a0a]/50">
                    <span>{formatTime(msg.created_at)}</span>
                  </div>

                  {/* Actions Dropdown */}
                  <div className="absolute -top-2 right-1 hidden group-hover:flex items-center gap-0.5 rounded-md border border-[#0a0a0a] bg-white p-0.5 shadow-[0_1px_0_0_#0a0a0a]">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(msg.text);
                        if ("vibrate" in navigator) navigator.vibrate(25);
                        toast.success("Group message copied! 📋", { duration: 1500 });
                      }}
                      className="p-1 hover:bg-[#FFF6B8] rounded text-[#0a0a0a]"
                      title="Copy message"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForwardMessage({ id: msg.id, text: msg.text })}
                      className="p-1 hover:bg-[#FFF6B8] rounded text-[#0a0a0a]"
                      title="Forward"
                    >
                      <Forward className="h-3 w-3" />
                    </button>
                    {(isMe || isCurrentUserAdmin) && onDeleteMessage && (
                      <button
                        onClick={() => onDeleteMessage(msg.id)}
                        className="p-1 hover:bg-red-50 text-red-600 rounded"
                        title="Delete"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* File Attachment Preview */}
      {attachedFile && (
        <div className="flex items-center justify-between border-t-2 border-[#0a0a0a] bg-white px-4 py-2 shrink-0">
          <div className="flex items-center gap-2">
            {filePreview ? (
              <img src={filePreview} alt="Preview" className="h-10 w-10 rounded border border-[#0a0a0a] object-cover" />
            ) : (
              <div className="grid h-10 w-10 place-items-center rounded border border-[#0a0a0a] bg-[#FFF6B8]">
                <FileText className="h-5 w-5" />
              </div>
            )}
            <span className="text-xs font-bold text-[#0a0a0a] truncate max-w-[200px]">{attachedFile.name}</span>
          </div>
          <button onClick={clearAttachedFile} className="p-1 rounded hover:bg-red-50 text-red-500">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Input Bar / Locked Bar */}
      <div className="border-t-2 border-[#0a0a0a] bg-[#fffbec] p-3">
        {!canSendMessages ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#FFF6B8] py-2.5 px-4 text-xs font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
            <Lock className="h-4 w-4" />
            <span>Only admins can send messages to this group</span>
          </div>
        ) : (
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
        )}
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

      {/* WhatsApp-Style 3-Tab Group Info Panel */}
      {showInfo && (
        <div className="absolute inset-y-0 right-0 z-30 w-full sm:w-80 md:w-96 flex flex-col border-l-2 border-[#0a0a0a] bg-white shadow-[-4px_0_0_0_#0a0a0a] overflow-hidden">
          {/* Info Header */}
          <div className="flex h-14 items-center justify-between border-b-2 border-[#0a0a0a] px-4 shrink-0 bg-[#fffbec]">
            <h3 className="font-black text-sm text-[#0a0a0a]">Group Info</h3>
            <button
              onClick={() => setShowInfo(false)}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Group Profile Card with Icon Upload for Admins */}
          <div className="p-4 border-b-2 border-[#0a0a0a] flex flex-col items-center text-center bg-white shrink-0">
            <div className="relative group/avatar mb-2">
              <div className="h-20 w-20 rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8] overflow-hidden shadow-[0_3px_0_0_#0a0a0a] grid place-items-center">
                {group.avatar_url ? (
                  <img src={group.avatar_url} alt={group.name} className="h-full w-full object-cover" />
                ) : (
                  <Users className="h-8 w-8 text-[#0a0a0a]" />
                )}
              </div>
              {isCurrentUserAdmin && (
                <>
                  <button
                    onClick={() => groupIconInputRef.current?.click()}
                    disabled={uploadingIcon}
                    className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                    title="Change Group Icon"
                  >
                    <Camera className="h-3.5 w-3.5 text-[#0a0a0a]" />
                  </button>
                  <input
                    ref={groupIconInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleGroupIconUpload}
                  />
                </>
              )}
            </div>

            <h4 className="font-black text-base text-[#0a0a0a]">{group.name}</h4>
            <p className="text-xs text-[#5b5b55] mt-0.5">{group.description || "Buzz Encrypted Group"}</p>
            <p className="text-[10px] font-mono text-[#5b5b55] mt-1">Group · {members.length} participants</p>
          </div>

          {/* 3 WhatsApp Tabs */}
          <div className="grid grid-cols-3 border-b-2 border-[#0a0a0a] bg-[#fffbec] text-xs font-black text-[#0a0a0a] shrink-0">
            <button
              onClick={() => setActiveInfoTab("members")}
              className={`py-2.5 text-center border-r-2 border-[#0a0a0a] transition-colors ${
                activeInfoTab === "members" ? "bg-[#FFF6B8] text-[#0a0a0a]" : "bg-white hover:bg-[#fffbec]"
              }`}
            >
              Members
            </button>
            <button
              onClick={() => setActiveInfoTab("media")}
              className={`py-2.5 text-center border-r-2 border-[#0a0a0a] transition-colors ${
                activeInfoTab === "media" ? "bg-[#FFF6B8] text-[#0a0a0a]" : "bg-white hover:bg-[#fffbec]"
              }`}
            >
              Media
            </button>
            <button
              onClick={() => setActiveInfoTab("settings")}
              className={`py-2.5 text-center transition-colors ${
                activeInfoTab === "settings" ? "bg-[#FFF6B8] text-[#0a0a0a]" : "bg-white hover:bg-[#fffbec]"
              }`}
            >
              Settings
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-4">
            {/* TAB 1: MEMBERS */}
            {activeInfoTab === "members" && (
              <div className="space-y-4">
                {isCurrentUserAdmin && (
                  <button
                    onClick={() => setShowAddParticipant(!showAddParticipant)}
                    className="bz-btn bz-btn-yellow w-full py-2.5 text-xs font-black flex items-center justify-center gap-2"
                  >
                    <UserPlus className="h-4 w-4" /> Add Participants
                  </button>
                )}

                {showAddParticipant && (
                  <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] p-3 space-y-2">
                    <p className="text-xs font-bold text-[#0a0a0a]">Select user to add:</p>
                    <select
                      value={selectedUserToAdd}
                      onChange={(e) => setSelectedUserToAdd(e.target.value)}
                      className="w-full rounded-lg border-2 border-[#0a0a0a] bg-white p-2 text-xs font-semibold"
                    >
                      <option value="">-- Choose User --</option>
                      {profiles
                        .filter((p) => !members.some((m) => m.user_id === p.id))
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            @{p.username} ({p.display_name})
                          </option>
                        ))}
                    </select>
                    <button
                      onClick={() => {
                        if (!selectedUserToAdd || !onAddMember) return;
                        onAddMember(group.id, selectedUserToAdd);
                        setSelectedUserToAdd("");
                        setShowAddParticipant(false);
                        toast.success("Member added to group!");
                        setTimeout(loadData, 200);
                      }}
                      disabled={!selectedUserToAdd}
                      className="bz-btn bz-btn-ink w-full py-2 text-xs font-black"
                    >
                      Confirm Add
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-[11px] font-black uppercase text-[#5b5b55]">
                    {members.length} PARTICIPANTS
                  </p>
                  {members.map((m) => {
                    const isMemberAdmin = m.role === "admin" || m.user_id === group.created_by;
                    const isSelf = m.user_id === currentUserId;

                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border-2 border-[#0a0a0a] bg-white p-2.5 shadow-[0_2px_0_0_#0a0a0a]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] font-black text-xs shrink-0">
                            {m.profile?.username?.[0]?.toUpperCase() || "U"}
                            {m.profile?.is_online && (
                              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black bg-emerald-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#0a0a0a] truncate">
                              {m.profile?.display_name || m.profile?.username || "User"}
                              {isSelf && " (You)"}
                            </p>
                            <p className="text-[10px] text-[#5b5b55] truncate">@{m.profile?.username}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isMemberAdmin && (
                            <span className="rounded border border-[#0a0a0a] bg-[#FFF6B8] px-1.5 py-0.5 text-[9px] font-black text-[#0a0a0a]">
                              Admin
                            </span>
                          )}

                          {isCurrentUserAdmin && !isSelf && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button className="grid h-6 w-6 place-items-center rounded hover:bg-[#FFF6B8]">
                                  <MoreVertical className="h-3.5 w-3.5 text-[#0a0a0a]" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-40 border-2 border-[#0a0a0a] bg-white p-1">
                                {onUpdateMemberRole && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      onUpdateMemberRole(group.id, m.user_id, isMemberAdmin ? "member" : "admin");
                                      toast.success(isMemberAdmin ? "Dismissed as admin" : "Made group admin");
                                      setTimeout(loadData, 200);
                                    }}
                                    className="text-xs font-bold"
                                  >
                                    {isMemberAdmin ? "Dismiss as admin" : "Make group admin"}
                                  </DropdownMenuItem>
                                )}
                                {onRemoveMember && (
                                  <DropdownMenuItem
                                    onClick={() => {
                                      onRemoveMember(group.id, m.user_id);
                                      toast.info("Member removed");
                                      setTimeout(loadData, 200);
                                    }}
                                    className="text-xs font-bold text-red-600 hover:bg-red-50"
                                  >
                                    Remove @{m.profile?.username}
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
                <div className="flex gap-1 border-b-2 border-[#0a0a0a] pb-2">
                  <button
                    onClick={() => setActiveMediaFilter("media")}
                    className={`px-3 py-1 rounded-lg text-xs font-black ${
                      activeMediaFilter === "media" ? "bg-[#0a0a0a] text-white" : "bg-[#fffbec] text-[#0a0a0a]"
                    }`}
                  >
                    Photos ({groupMediaItems.media.length})
                  </button>
                  <button
                    onClick={() => setActiveMediaFilter("docs")}
                    className={`px-3 py-1 rounded-lg text-xs font-black ${
                      activeMediaFilter === "docs" ? "bg-[#0a0a0a] text-white" : "bg-[#fffbec] text-[#0a0a0a]"
                    }`}
                  >
                    Docs ({groupMediaItems.docs.length})
                  </button>
                  <button
                    onClick={() => setActiveMediaFilter("links")}
                    className={`px-3 py-1 rounded-lg text-xs font-black ${
                      activeMediaFilter === "links" ? "bg-[#0a0a0a] text-white" : "bg-[#fffbec] text-[#0a0a0a]"
                    }`}
                  >
                    Links ({groupMediaItems.links.length})
                  </button>
                </div>

                {activeMediaFilter === "media" && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {groupMediaItems.media.length === 0 ? (
                      <p className="col-span-3 text-center py-8 text-xs font-bold text-[#5b5b55]">No media shared yet</p>
                    ) : (
                      groupMediaItems.media.map((item) => (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="aspect-square rounded-lg border-2 border-[#0a0a0a] overflow-hidden bg-[#fffbec] block hover:opacity-80"
                        >
                          {item.type === "img" ? (
                            <img src={item.url} alt="Group media" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full grid place-items-center bg-[#0a0a0a] text-white text-[10px] font-black">
                              VIDEO
                            </div>
                          )}
                        </a>
                      ))
                    )}
                  </div>
                )}

                {activeMediaFilter === "docs" && (
                  <div className="space-y-1.5">
                    {groupMediaItems.docs.length === 0 ? (
                      <p className="text-center py-8 text-xs font-bold text-[#5b5b55]">No docs shared yet</p>
                    ) : (
                      groupMediaItems.docs.map((doc) => (
                        <a
                          key={doc.id}
                          href={doc.url}
                          download
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2 rounded-lg border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8]"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <FileText className="h-4 w-4 shrink-0 text-[#0a0a0a]" />
                            <span className="text-xs font-bold text-[#0a0a0a] truncate">{doc.name}</span>
                          </div>
                          <span className="text-[10px] font-black underline shrink-0">Open</span>
                        </a>
                      ))
                    )}
                  </div>
                )}

                {activeMediaFilter === "links" && (
                  <div className="space-y-1.5">
                    {groupMediaItems.links.length === 0 ? (
                      <p className="text-center py-8 text-xs font-bold text-[#5b5b55]">No links shared yet</p>
                    ) : (
                      groupMediaItems.links.map((link) => (
                        <a
                          key={link.id}
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2 rounded-lg border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8]"
                        >
                          <span className="text-xs font-bold text-blue-600 truncate">{link.url}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#0a0a0a]" />
                        </a>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SETTINGS */}
            {activeInfoTab === "settings" && (
              <div className="space-y-2.5">
                <div
                  onClick={() => setShowDisappearingModal(true)}
                  className="flex items-center justify-between p-3 rounded-xl border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8] cursor-pointer"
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
                  <span className="text-xs font-bold text-[#0a0a0a]">›</span>
                </div>

                <div
                  onClick={() => toggleChatLock(!isLocked)}
                  className="flex items-center justify-between p-3 rounded-xl border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Lock className="h-4 w-4 text-[#0a0a0a]" />
                    <div>
                      <p className="text-xs font-black text-[#0a0a0a]">Chat lock</p>
                      <p className="text-[10px] text-[#5b5b55]">
                        {isLocked ? "Lock and hide this group on this device" : "Off"}
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isLocked}
                    onChange={(e) => toggleChatLock(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0a0a0a]"
                  />
                </div>

                {isCurrentUserAdmin && (
                  <div
                    onClick={() => setShowPermissionsModal(true)}
                    className="flex items-center justify-between p-3 rounded-xl border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Shield className="h-4 w-4 text-[#0a0a0a]" />
                      <div>
                        <p className="text-xs font-black text-[#0a0a0a]">Group permissions</p>
                        <p className="text-[10px] text-[#5b5b55]">Admins only controls</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#0a0a0a]">›</span>
                  </div>
                )}

                {/* Exit Group */}
                {onLeaveGroup && (
                  <button
                    onClick={() => onLeaveGroup(group.id)}
                    className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-red-600 bg-red-50 text-red-600 text-xs font-black hover:bg-red-100"
                  >
                    <LogOut className="h-4 w-4" /> Exit group
                  </button>
                )}

                {/* Delete Group */}
                {isCurrentUserAdmin && onDeleteGroup && (
                  <button
                    onClick={() => {
                      if (confirm("Are you sure you want to permanently delete this group?")) {
                        onDeleteGroup(group.id);
                      }
                    }}
                    className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-red-600 bg-red-600 text-white text-xs font-black hover:bg-red-700"
                  >
                    <Trash2 className="h-4 w-4" /> Delete group
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Disappearing Messages Modal */}
      {showDisappearingModal && (
        <Dialog open={showDisappearingModal} onOpenChange={setShowDisappearingModal}>
          <DialogContent className="max-w-xs rounded-2xl border-2 border-[#0a0a0a] bg-white p-4 shadow-[0_4px_0_0_#0a0a0a]">
            <h3 className="font-black text-sm text-[#0a0a0a] mb-2">Disappearing Messages</h3>
            <p className="text-xs text-[#5b5b55] mb-3">
              For more privacy, new messages will disappear from this group for everyone after the chosen duration.
            </p>
            <div className="space-y-1.5">
              {[
                { label: "24 hours", val: "24h" },
                { label: "7 days", val: "7d" },
                { label: "90 days", val: "90d" },
                { label: "Off", val: "off" },
              ].map((opt) => (
                <button
                  key={opt.val}
                  onClick={() => {
                    setDisappearingMode(opt.val);
                    updateGroupSettings(opt.val, undefined);
                    setShowDisappearingModal(false);
                    toast.success(`Disappearing messages set to: ${opt.label}`);
                  }}
                  className={`w-full text-left p-2.5 rounded-xl border-2 border-[#0a0a0a] text-xs font-black flex justify-between ${
                    disappearingMode === opt.val ? "bg-[#FFF6B8]" : "bg-white hover:bg-[#fffbec]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {disappearingMode === opt.val && <span>✓</span>}
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Group Permissions Modal */}
      {showPermissionsModal && (
        <Dialog open={showPermissionsModal} onOpenChange={setShowPermissionsModal}>
          <DialogContent className="max-w-xs rounded-2xl border-2 border-[#0a0a0a] bg-white p-4 shadow-[0_4px_0_0_#0a0a0a]">
            <h3 className="font-black text-sm text-[#0a0a0a] mb-1">Group Permissions</h3>
            <p className="text-[11px] text-[#5b5b55] mb-3">Control what members can do in this group.</p>

            <div className="space-y-3">
              {/* Edit settings */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Edit group settings</p>
                  <p className="text-[10px] text-[#5b5b55]">Name, icon & description</p>
                </div>
                <button
                  onClick={() =>
                    setPermissions((p) => ({
                      ...p,
                      editSettings: p.editSettings === "all" ? "admins" : "all",
                    }))
                  }
                  className="rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-2 py-1 text-[10px] font-black shadow-[0_1px_0_0_#0a0a0a]"
                >
                  {permissions.editSettings === "all" ? "All members" : "Only admins"}
                </button>
              </div>

              {/* Send messages */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Send messages</p>
                  <p className="text-[10px] text-[#5b5b55]">Who can send messages</p>
                </div>
                <button
                  onClick={() =>
                    setPermissions((p) => ({
                      ...p,
                      sendMessages: p.sendMessages === "all" ? "admins" : "all",
                    }))
                  }
                  className="rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-2 py-1 text-[10px] font-black shadow-[0_1px_0_0_#0a0a0a]"
                >
                  {permissions.sendMessages === "all" ? "All members" : "Only admins"}
                </button>
              </div>

              {/* Add other members */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Add other members</p>
                  <p className="text-[10px] text-[#5b5b55]">Invite new members</p>
                </div>
                <button
                  onClick={() =>
                    setPermissions((p) => ({
                      ...p,
                      addMembers: p.addMembers === "all" ? "admins" : "all",
                    }))
                  }
                  className="rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-2 py-1 text-[10px] font-black shadow-[0_1px_0_0_#0a0a0a]"
                >
                  {permissions.addMembers === "all" ? "All members" : "Only admins"}
                </button>
              </div>
            </div>

            <div className="mt-4 pt-2">
              <button
                onClick={() => {
                  updateGroupSettings(undefined, permissions);
                  setShowPermissionsModal(false);
                  toast.success("Group permissions updated & saved!");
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
