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
} from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import type { Group, GroupMessage, GroupMember } from "@/hooks/useGroups";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import MessageContent from "./MessageContent";
import MessageForwardDialog, { type ForwardRecipient } from "./MessageForwardDialog";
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
  const [showAddParticipant, setShowAddParticipant] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<GroupMessage | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const prevGroupIdRef = useRef<string>(group.id);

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

  const handleSend = async () => {
    let textToSend = input.trim();

    if (attachedFile) {
      setUploading(true);
      try {
        const ext = attachedFile.name.split(".").pop();
        const path = `groups/${group.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from("chat-media").upload(path, attachedFile);
        if (uploadError) throw uploadError;
        const { data: { publicUrl } } = supabase.storage.from("chat-media").getPublicUrl(path);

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

  const myMemberRecord = members.find((m) => m.user_id === currentUserId);
  const isCurrentUserAdmin = myMemberRecord?.role === "admin" || group.created_by === currentUserId;
  const existingUserIds = new Set(members.map((m) => m.user_id));
  const eligibleToAdd = profiles.filter((p) => !existingUserIds.has(p.user_id));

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
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#E2ECFF] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] transition-transform group-hover:scale-105">
              <Users className="h-5 w-5" />
            </div>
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
            const senderProfile = (msg as any).profiles;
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
            className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
            title="Attach file"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message in ${group.name}...`}
            className="flex-1 rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] outline-none placeholder:text-[#0a0a0a]/40"
          />

          <button
            onClick={handleSend}
            disabled={uploading || (!input.trim() && !attachedFile)}
            className="bz-btn bz-btn-yellow grid h-10 w-10 place-items-center rounded-xl p-0 disabled:opacity-40"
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
            {/* Top Header */}
            <div className="relative border-b-2 border-[#0a0a0a] bg-[#FFF8C5] p-4 text-center">
              <button
                onClick={() => setShowInfo(false)}
                className="absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="mx-auto mb-2 grid h-20 w-20 place-items-center rounded-full border-3 border-[#0a0a0a] bg-[#E2ECFF] shadow-[0_3px_0_0_#0a0a0a]">
                <Users className="h-10 w-10 text-[#0a0a0a]" />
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
                  {tab}
                </button>
              ))}
            </div>

            <div className="max-h-[60vh] space-y-4 overflow-y-auto p-4 bz-grid-paper">
              {/* TAB 1: MEMBERS */}
              {activeInfoTab === "members" && (
                <div className="space-y-3">
                  {/* Add Participants button */}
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
                            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] text-xs font-black text-[#0a0a0a]">
                              {uName.slice(0, 2).toUpperCase()}
                            </div>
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

              {/* TAB 2: MEDIA */}
              {activeInfoTab === "media" && (
                <div className="space-y-3">
                  <div className="bz-card flex items-center justify-between p-3">
                    <div>
                      <p className="text-xs font-black text-[#0a0a0a]">Media, links and docs</p>
                      <p className="font-mono text-[10px] text-[#5b5b55]">Shared in this group</p>
                    </div>
                    <span className="text-xs font-black text-[#0a0a0a]">→</span>
                  </div>
                  <div className="bz-card flex items-center justify-between p-3">
                    <div>
                      <p className="text-xs font-black text-[#0a0a0a]">End-to-End Encryption</p>
                      <p className="font-mono text-[10px] text-[#5b5b55]">Zero phone number trace</p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: SETTINGS */}
              {activeInfoTab === "settings" && (
                <div className="space-y-2">
                  <div className="bz-card flex items-center justify-between p-3">
                    <div>
                      <p className="text-xs font-black text-[#0a0a0a]">Notifications</p>
                      <p className="text-[10px] text-[#5b5b55]">All messages</p>
                    </div>
                  </div>
                  <div className="bz-card flex items-center justify-between p-3">
                    <div>
                      <p className="text-xs font-black text-[#0a0a0a]">Chat lock</p>
                      <p className="text-[10px] text-[#5b5b55]">Lock and hide this group on this device</p>
                    </div>
                    <input type="checkbox" className="h-4 w-4 rounded accent-[#0a0a0a]" />
                  </div>

                  <div className="space-y-2 pt-2">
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
    </div>
  );
};

export default GroupChatWindow;
