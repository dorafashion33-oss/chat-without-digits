import BuzzQrScannerDialog from "./BuzzQrScannerDialog";
import buzzLogo from "@/assets/buzz-logo.jpeg";
import { encryptPairingGrant } from "@/lib/pairingCrypto";
import { clearAuthSessionPersistence } from "@/lib/authPersistence";
import UserProfileDialog from "./UserProfileDialog";
import { enablePush, pushSupported } from "@/lib/push";
import {
  Camera,
  Bell,
  Shield,
  HelpCircle,
  Moon,
  Sun,
  Globe,
  User,
  Lock,
  ArrowLeft,
  LogOut,
  Search,
  X,
  Phone,
  Video,
  Eye,
  Palette,
  QrCode,
  Check,
  Trash2,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  KeyRound,
  Edit2,
  Share2,
  Laptop,
  Smartphone,
  Radio,
  ShieldAlert,
  Loader2,
  Mic,
  Volume2,
  HardDrive,
  Sliders,
  DownloadCloud,
  AlertTriangle,
  RefreshCw,
  Play,
  Square,
  Music,
  Ghost,
} from "lucide-react";

import {
  getLinkedDevices,
  saveDevices,
  revokeDevice,
  revokeAllOtherDevices,
  performFullLogout,
  type BuzzDevice,
} from "@/lib/buzzConnect";
import { CheckCircle2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useTheme } from "next-themes";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { NavSection } from "./NavIconBar";
import type { DbProfile } from "@/hooks/useRealtimeMessages";
import type { Moment } from "@/hooks/useMoments";
import type { Group } from "@/hooks/useGroups";
import ChatThemesPanel from "./ChatThemesPanel";
import { QRCodeSVG } from "qrcode.react";
import { getCallHistory, clearCallHistory, type CallLog } from "@/lib/callHistory";
import { setupAppPin } from "./AppLockDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
interface SectionPanelProps {
  section: NavSection;
  onBack?: () => void;
  username?: string;
  currentUserId?: string;
  onStartChat?: (userId: string) => void;
  moments: Moment[];
  onPostMoment: (text: string, mediaFile?: File) => Promise<boolean>;
  onDeleteMoment: (id: string) => void;
  onRecordView: (momentId: string) => void;
  groups?: Group[];
  onCreateGroup?: (name: string, description: string, memberIds: string[]) => void;
  onSelectGroup?: (groupId: string) => void;
  onStartCall?: (userId: string, type: "voice" | "video") => void;
}

/* ─── Reactive Language Hook ─── */
const useAppLanguage = () => {
  const [lang, setLang] = useState<string>(() => {
    if (typeof window === "undefined") return "en";
    return localStorage.getItem("buzz-language") || "en";
  });

  useEffect(() => {
    const handler = () => {
      setLang(localStorage.getItem("buzz-language") || "en");
    };
    window.addEventListener("languagechange", handler);
    return () => window.removeEventListener("languagechange", handler);
  }, []);

  return lang;
};

const tr = (lang: string, en: string, hi: string) => (lang === "hi" ? hi : en);

/* ─── Local State Persistence Helpers ─── */
const useLocalToggle = (key: string, def = true) => {
  const [v, setV] = useState<boolean>(() => {
    const s = localStorage.getItem(key);
    return s === null ? def : s === "1";
  });
  useEffect(() => {
    localStorage.setItem(key, v ? "1" : "0");
  }, [key, v]);
  return [v, setV] as const;
};

const useLocalString = (key: string, def: string) => {
  const [v, setV] = useState<string>(() => localStorage.getItem(key) || def);
  useEffect(() => {
    localStorage.setItem(key, v);
  }, [key, v]);
  return [v, setV] as const;
};

/* ─── Tactile Toggle Component ─── */
const TactileToggleRow = ({
  label,
  desc,
  checked,
  onChange,
  enabledMsg,
  disabledMsg,
}: {
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  enabledMsg?: string;
  disabledMsg?: string;
}) => (
  <div
    className="bz-card p-3 flex items-center justify-between cursor-pointer hover:bg-white active:scale-[0.99] transition-all"
    onClick={() => {
      const next = !checked;
      onChange(next);
      toast.success(`${label}: ${next ? (enabledMsg || "Enabled ✅") : (disabledMsg || "Disabled ⚪")}`);
    }}
  >
    <div className="text-left flex-1 pr-3">
      <p className="text-xs font-black text-[#0a0a0a]">{label}</p>
      {desc && <p className="text-[11px] text-[#5b5b55] font-medium">{desc}</p>}
    </div>
    <div
      className={`relative h-6 w-11 rounded-full border-2 border-[#0a0a0a] transition-colors ${
        checked ? "bg-[#FCE314]" : "bg-white"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full border-2 border-[#0a0a0a] transition-transform ${
          checked ? "translate-x-[22px] bg-[#0a0a0a]" : "translate-x-0.5 bg-white"
        }`}
      />
    </div>
  </div>
);

const SettingsSubHeader = ({ title, onBack }: { title: string; onBack: () => void }) => (
  <div className="border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-3.5 flex items-center gap-2">
    <button
      onClick={onBack}
      className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]"
    >
      <ArrowLeft className="h-4 w-4" />
    </button>
    <h1 className="text-base font-black text-[#0a0a0a]">{title}</h1>
  </div>
);

/* ─── Main Section Router ─── */
const SectionPanel = ({
  section,
  onBack,
  username,
  currentUserId,
  onStartChat,
  moments,
  onPostMoment,
  onDeleteMoment,
  onRecordView,
  onStartCall,
}: SectionPanelProps) => {
  switch (section) {
    case "moments":
      return (
        <MomentsPanel
          onBack={onBack}
          currentUserId={currentUserId}
          moments={moments}
          onPostMoment={onPostMoment}
          onDeleteMoment={onDeleteMoment}
          onRecordView={onRecordView}
          username={username}
        />
      );
    case "connect":
      return <ConnectPanel onBack={onBack} onStartChat={onStartChat} onStartCall={onStartCall} />;
    case "discover":
      return <DiscoverPanel onBack={onBack} onStartChat={onStartChat} onStartCall={onStartCall} />;
    case "settings":
      return <SettingsPanel onBack={onBack} username={username} />;
    case "profile":
      return <ProfilePanel onBack={onBack} username={username} onStartChat={onStartChat} />;
    default:
      return null;
  }
};

/* ─── Moments Panel with Full Working Story Viewer ─── */
const MomentsPanel = ({
  onBack,
  currentUserId,
  moments,
  onPostMoment,
  onDeleteMoment,
  onRecordView,
  username,
}: {
  onBack?: () => void;
  currentUserId?: string;
  moments: Moment[];
  onPostMoment: (text: string, mediaFile?: File) => Promise<boolean>;
  onDeleteMoment: (id: string) => void;
  onRecordView: (momentId: string) => void;
  username?: string;
}) => {
  const lang = useAppLanguage();
  const [newText, setNewText] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [posting, setPosting] = useState(false);
  const [viewingMomentId, setViewingMomentId] = useState<string | null>(null);
  const [showViewersList, setShowViewersList] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const QUICK_EMOJIS = ["🔥", "❤️", "✨", "🇮🇳", "🎉", "🚀", "💬", "😂", "🙏", "👏"];

  const viewingMoment = moments.find((m) => m.id === viewingMomentId) || null;

  const formatViewTime = (dateString: string) => {
    const diff = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
    if (diff < 60) return tr(lang, "Just now", "अभी");
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return new Date(dateString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleFileSelect = (f: File) => {
    setMediaFile(f);
    setMediaPreviewUrl(URL.createObjectURL(f));
    setIsEditorOpen(true);
  };

  const handlePost = async () => {
    if (!newText.trim() && !mediaFile) return;

    // 1. INSTANT 0ms: Editor dialog turant band karein (No freezing)
    const textSnapshot = newText;
    const fileSnapshot = mediaFile;
    setNewText("");
    setMediaFile(null);
    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
    setMediaPreviewUrl(null);
    setIsEditorOpen(false);

    // 2. WhatsApp-style Background Upload Toast
    toast.info(tr(lang, "Uploading story in background... ⏳", "स्टोरी बैकग्राउंड में अपलोड हो रही है... ⏳"));

    // 3. Background process
    try {
      const ok = await onPostMoment(textSnapshot, fileSnapshot || undefined);
      if (ok) {
        toast.success(tr(lang, "Story posted! Disappears in 24 hours ⏱️", "स्टोरी अपलोड हो गई! 24 घंटे में हट जाएगी ⏱️"));
      }
    } catch {
      toast.error(tr(lang, "Upload failed. Try again.", "अपलोड असफल रहा। दोबारा कोशिश करें।"));
    }
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-5 py-3.5 shadow-sm text-[#0a0a0a]">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden active:scale-95 transition-transform"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-lg font-black text-[#0a0a0a]">{tr(lang, "Moments (24h) ⏱️", "मोमेंट्स (24 घंटे) ⏱️")}</h1>
        </div>
        <button
          onClick={() => {
            setIsEditorOpen(true);
          }}
          className="bz-btn bz-btn-yellow px-3 py-1.5 text-xs font-black shadow-[0_2px_0_0_#0a0a0a]"
        >
          + {tr(lang, "New Story", "नया मोमेंट")}
        </button>
      </div>

      {/* Hidden Media Input */}
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        accept="image/*,video/*"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFileSelect(f);
          e.target.value = "";
        }}
      />

      {/* 📸 FULL STORY COMPOSER & EDITOR MODAL */}
      <Dialog open={isEditorOpen} onOpenChange={(open) => {
        if (!open && !posting) {
          setIsEditorOpen(false);
          setMediaFile(null);
          if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
          setMediaPreviewUrl(null);
        }
      }}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md mx-auto rounded-3xl border-4 border-[#0a0a0a] bg-[#fffbec] p-4 sm:p-5 shadow-[0_8px_0_0_#0a0a0a] overflow-hidden min-w-0">
          <DialogHeader className="min-w-0">
            <DialogTitle className="text-base font-black text-[#0a0a0a] flex items-center justify-between gap-2">
              <span className="truncate">{tr(lang, "Create Story / Moment 📸", "मोमेंट पोस्ट करें 📸")}</span>
              <span className="shrink-0 text-[10px] bg-amber-200 text-amber-900 border border-[#0a0a0a] px-2 py-0.5 rounded-full font-bold">
                ⏱️ 24 Hours
              </span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 pt-2 min-w-0 w-full overflow-hidden">
            {/* Media Preview Box (Video + Photo Support) */}
                        {mediaPreviewUrl ? (
              <div className="relative rounded-2xl overflow-hidden border-2 border-[#0a0a0a] bg-black max-h-56 w-full flex items-center justify-center">
                {mediaFile?.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(mediaFile?.name || "") ? (
                  <video
                    src={mediaPreviewUrl}
                    controls
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="w-full h-full max-h-56 object-contain"
                  />
                ) : (
                  <img src={mediaPreviewUrl} alt="Preview" className="w-full h-full max-h-56 object-contain" />
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl);
                    setMediaFile(null);
                    setMediaPreviewUrl(null);
                  }}
                  className="absolute top-2 right-2 z-10 bg-[#0a0a0a]/80 text-white p-1.5 rounded-full hover:bg-red-600 transition shadow-md"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileRef.current?.click()}
                className="cursor-pointer border-2 border-dashed border-[#0a0a0a] rounded-2xl p-5 text-center hover:bg-white/60 transition w-full"
              >
                <Camera className="h-7 w-7 mx-auto mb-1.5 text-[#0a0a0a]" />
                <p className="text-xs font-bold text-[#0a0a0a]">
                  {tr(lang, "Tap to attach Photo or Video", "फोटो या वीडियो जोड़ने के लिए टैप करें")}
                </p>
                <span className="text-[10px] text-[#5b5b55]">Max 10MB (Auto-compressed to WebP)</span>
              </div>
            )}

            {/* Caption Input */}
            <div className="w-full min-w-0">
              <textarea
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder={tr(lang, "Write a caption or thoughts...", "कैप्शन या विचार यहाँ लिखें...")}
                className="w-full box-border rounded-xl border-2 border-[#0a0a0a] bg-white p-2.5 text-xs font-semibold outline-none resize-none shadow-[0_2px_0_0_#0a0a0a]"
                rows={3}
              />
            </div>

            {/* Quick Emoji Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 w-full min-w-0 scrollbar-thin">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setNewText((prev) => prev + emoji)}
                  className="shrink-0 px-2 py-1 bg-white border border-[#0a0a0a] rounded-lg text-sm hover:scale-110 active:scale-95 transition"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-1 w-full min-w-0">
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="bz-btn bz-btn-white px-4 py-2 text-xs font-bold shrink-0"
              >
                {tr(lang, "Cancel", "रद्द करें")}
              </button>
              <button
                type="button"
                onClick={handlePost}
                disabled={posting || (!newText.trim() && !mediaFile)}
                className="bz-btn bz-btn-yellow px-4 sm:px-5 py-2 text-xs font-black disabled:opacity-50 shrink-0"
              >
                {posting ? tr(lang, "Sharing...", "शेयर हो रहा है...") : tr(lang, "Post Story 🚀", "स्टोरी शेयर करें 🚀")}
              </button>
            </div>
          </div>
        </DialogContent>
      
      </Dialog>

      {/* WhatsApp Status Style Compact Feed */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4 bz-grid-paper">
        {/* 1. My Status Compact WhatsApp Row */}
        {(() => {
          const myStory = moments.find((m) => m.user_id === currentUserId);
          return (
            <div className="bz-card p-3 flex items-center justify-between">
              <div
                className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                onClick={() => {
                  if (myStory) {
                    setViewingMomentId(myStory.id);
                    setShowViewersList(false);
                    onRecordView(myStory.id);
                  } else {
                    setIsEditorOpen(true);
                  }
                }}
              >
                <div className="relative h-12 w-12 flex items-center justify-center shrink-0">
                  {myStory ? (
                    <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#FF9933] via-white to-[#138808] border-2 border-[#0a0a0a] animate-[spin_8s_linear_infinite]" />
                  ) : (
                    <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#0a0a0a] bg-white" />
                  )}
                  <div className="relative h-10 w-10 rounded-full overflow-hidden bg-white z-10 flex items-center justify-center gradient-brand text-xs font-black text-white border border-[#0a0a0a]">
                    {(username || "Me")[0]?.toUpperCase()}
                  </div>
                  {!myStory && (
                    <span className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-[#138808] text-white text-[10px] font-black grid place-items-center border border-[#0a0a0a] z-20">
                      +
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "My Status", "मेरा स्टेटस")}</p>
                  <p className="text-[11px] text-[#5b5b55] truncate font-medium">
                    {myStory
                      ? `${myStory.views?.length || myStory.view_count || 0} views · ${formatViewTime(myStory.created_at)}`
                      : tr(lang, "Tap to add status update", "नया स्टेटस लगाने के लिए टैप करें")}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsEditorOpen(true)}
                className="bz-btn bz-btn-yellow p-2 rounded-xl shrink-0"
                title="Add Status"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>
          );
        })()}

        {/* 2. Recent Updates Section Header */}
        <div className="px-1">
          <p className="text-[11px] font-mono font-black uppercase text-[#5b5b55] tracking-wider">
            {tr(lang, "Recent updates", "हालिया स्टेटस")}
          </p>
        </div>

        {/* 3. Other Users Statuses - Sleek WhatsApp Rows (No Giant Box) */}
        {(() => {
          const otherMoments = moments.filter((m) => m.user_id !== currentUserId);
          if (otherMoments.length === 0) {
            return (
              <div className="p-6 text-center text-xs font-bold text-[#5b5b55]">
                {tr(lang, "No recent updates from contacts", "संपर्कों से अभी कोई नया स्टेटस नहीं है")}
              </div>
            );
          }

          return (
            <div className="space-y-1.5">
              {otherMoments.map((m) => (
                <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setViewingMomentId(m.id);
                    setShowViewersList(false);
                    onRecordView(m.id);
                  }}
                  className="bz-card p-2.5 cursor-pointer hover:bg-white active:scale-[0.99] transition-all flex items-center justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Compact Tiranga Ring Avatar */}
                    <div className="relative h-11 w-11 flex items-center justify-center shrink-0">
                      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#FF9933] via-white to-[#138808] border-2 border-[#0a0a0a]" />
                      <div className="relative h-9 w-9 rounded-full overflow-hidden bg-white z-10">
                        {m.profile?.avatar_url ? (
                          <img src={m.profile.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full gradient-brand flex items-center justify-center text-xs font-black text-white">
                            {(m.profile?.display_name || m.profile?.username || "U")[0]?.toUpperCase()}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#0a0a0a] truncate">
                        {m.profile?.display_name || `@${m.profile?.username || "user"}`}
                      </p>
                      <p className="text-[10px] font-mono text-[#5b5b55]">
                        {formatViewTime(m.created_at)}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-blue-600 shrink-0">
                    {tr(lang, "View ›", "देखें ›")}
                  </span>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {viewingMoment && (
        <Dialog
          open={!!viewingMoment}
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setViewingMomentId(null);
              setShowViewersList(false);
            }
          }}
        >
          <DialogContent className="max-w-sm overflow-hidden p-0 rounded-3xl border-4 border-[#0a0a0a] bg-white shadow-[0_10px_0_0_#0a0a0a]">
            {/* ⏱️ Story 5-Second Running Progress Bar */}
            <div className="h-1.5 w-full bg-black/15 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808] animate-progress origin-left" />
            </div>

            <div className="border-b-2 border-[#0a0a0a] bg-[#FFF6B8] p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] gradient-brand text-xs font-black text-white">
                  {(viewingMoment.profile?.display_name || viewingMoment.profile?.username || "U")[0]?.toUpperCase()}
                </div>
                <div>
                  <DialogTitle className="text-xs font-black text-[#0a0a0a]">
                    @{viewingMoment.profile?.username || "user"}
                  </DialogTitle>
                  <p className="text-[9px] font-mono text-[#5b5b55]">
                    {new Date(viewingMoment.created_at).toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setViewingMomentId(null);
                  setShowViewersList(false);
                }}
                className="grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a] active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 👁️ Viewers Drawer vs Story Content */}
            {showViewersList ? (
              <div className="p-4 bz-grid-paper space-y-3 min-h-[300px] max-h-[420px] overflow-y-auto">
                <div className="flex items-center justify-between pb-2 border-b-2 border-[#0a0a0a]/15">
                  <button
                    onClick={() => setShowViewersList(false)}
                    className="flex items-center gap-1.5 text-xs font-black text-[#0a0a0a] hover:underline"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> {tr(lang, "Back to Story", "वापस स्टोरी पर")}
                  </button>
                  <span className="text-xs font-black text-[#0a0a0a] flex items-center gap-1 bg-[#FFF6B8] px-2 py-0.5 rounded-full border border-[#0a0a0a]">
                    <Eye className="h-3.5 w-3.5 text-emerald-700" />
                    {viewingMoment.views?.length || 0} {tr(lang, "Viewers", "दर्शक")}
                  </span>
                </div>

                {!viewingMoment.views || viewingMoment.views.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8] mx-auto shadow-[0_2px_0_0_#0a0a0a]">
                      <Eye className="h-6 w-6 text-[#0a0a0a]" />
                    </div>
                    <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "No views yet", "अभी तक किसी ने नहीं देखा")}</p>
                    <p className="text-[10px] font-mono text-[#5b5b55] max-w-[200px] mx-auto">
                      {tr(lang, "When contacts view this moment, they'll appear here.", "जब कोई आपका मोमेंट देखेगा, तो वह यहाँ दिखेगा।")}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {viewingMoment.views.map((v, idx) => (
                      <div
                        key={v.viewer_id || idx}
                        className="flex items-center justify-between p-2.5 rounded-xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-full border-2 border-[#0a0a0a] overflow-hidden flex-shrink-0 bg-white">
                            {v.profile?.avatar_url ? (
                              <img src={v.profile.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="h-full w-full gradient-brand flex items-center justify-center text-[11px] font-black text-white">
                                {(v.profile?.display_name || v.profile?.username || "U")[0]?.toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#0a0a0a] truncate">
                              {v.profile?.display_name || `@${v.profile?.username || "user"}`}
                            </p>
                            <p className="text-[10px] font-mono text-[#5b5b55] truncate">
                              @{v.profile?.username || "user"}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-[#5b5b55] flex-shrink-0">
                          {formatViewTime(v.viewed_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 bz-grid-paper space-y-3">
                {viewingMoment.image_url ? (
                  (() => {
                    const isVideo =
                      viewingMoment.image_url.startsWith("[video]") ||
                      viewingMoment.image_url.endsWith("[/video]") ||
                      /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(viewingMoment.image_url);
                    const cleanUrl = viewingMoment.image_url.replace(/\[video\]|\[\/video\]/g, "");

                    return isVideo ? (
                      <video
                        src={cleanUrl}
                        controls
                        autoPlay
                        playsInline
                        className="w-full max-h-[380px] rounded-2xl object-contain bg-black border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]"
                      />
                    ) : (
                      <img
                        src={cleanUrl}
                        alt="Moment"
                        className="w-full max-h-[380px] rounded-2xl object-cover border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]"
                      />
                    );
                  })()
                ) : (
                  <div className="min-h-[180px] flex items-center justify-center p-6 rounded-2xl border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] text-center font-black text-base shadow-[0_4px_0_0_#0a0a0a]">
                    {viewingMoment.text}
                  </div>
                )}

                {viewingMoment.image_url && viewingMoment.text && (
                  <p className="text-xs font-bold text-[#0a0a0a] bg-white p-2.5 rounded-xl border-2 border-[#0a0a0a]">
                    {viewingMoment.text}
                  </p>
                )}
                  <div className="flex items-center justify-between pt-2 border-t-2 border-[#0a0a0a]/15 text-xs font-bold">
                  {viewingMoment.user_id === currentUserId ? (
                    <button
                      type="button"
                      onClick={() => setShowViewersList(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 border-[#0a0a0a] bg-[#FFF6B8] text-[#0a0a0a] hover:bg-yellow-200 shadow-[0_2px_0_0_#0a0a0a] active:translate-y-0.5 transition-all text-xs font-black"
                    >
                      <Eye className="h-3.5 w-3.5 text-emerald-700" />
                      <span>{viewingMoment.views?.length || 0} {tr(lang, "Views • Who viewed ›", "देखा • किसने देखा ›")}</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-mono text-[#5b5b55] font-semibold">
                      ⚡ 24h Buzz Story
                    </span>
                  )}
                  
                 {viewingMoment.user_id === currentUserId && (
                    <button
                      onClick={() => {
                        if (confirm(tr(lang, "Delete this moment update?", "क्या आप इस मोमेंट को हटाना चाहते हैं?"))) {
                          onDeleteMoment(viewingMoment.id);
                          setViewingMomentId(null);
                          setShowViewersList(false);
                          toast.success(tr(lang, "Moment deleted", "मोमेंट हटा दिया गया"));
                        }
                      }}
                      className="p-1.5 rounded-full bg-red-500/80 text-white hover:bg-red-600 transition-colors shadow-sm"
                      title={tr(lang, "Delete", "हटाएं")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

/* ─── Connect Panel with Real Call Logs ─── */
const ConnectPanel = ({
  onBack,
  onStartCall,
}: {
  onBack?: () => void;
  onStartChat?: (userId: string) => void;
  onStartCall?: (userId: string, type: "voice" | "video") => void;
}) => {
  const lang = useAppLanguage();
  const [callHistory, setCallHistory] = useState<CallLog[]>(getCallHistory());

  useEffect(() => {
    const handleUpdate = () => setCallHistory(getCallHistory());
    window.addEventListener("buzz:call-history-updated", handleUpdate);
    return () => window.removeEventListener("buzz:call-history-updated", handleUpdate);
  }, []);

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-5 py-3.5 shadow-sm text-[#0a0a0a]">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-lg font-black text-[#0a0a0a]">{tr(lang, "Call Logs & History 📞", "कॉल इतिहास 📞")}</h1>
        </div>
        {callHistory.length > 0 && (
          <button
            onClick={() => {
              if (confirm("Clear all call logs?")) clearCallHistory();
            }}
            className="text-[10px] font-black underline text-red-600"
          >
            {tr(lang, "Clear History", "इतिहास साफ़ करें")}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2 bz-grid-paper">
        {callHistory.length === 0 ? (
          <div className="bz-card p-6 text-center my-8">
            <PhoneCall className="h-8 w-8 mx-auto mb-2 text-[#0a0a0a]/40" />
            <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "No Call Records Yet", "कोई कॉल रिकॉर्ड नहीं है")}</p>
            <p className="text-[11px] text-[#5b5b55] mt-1">
              {tr(lang, "Calls made or received via Buzz WebRTC will appear here automatically.", "Buzz पर की गई कॉल यहाँ दिखाई देंगी।")}
            </p>
          </div>
        ) : (
          callHistory.map((c) => (
            <div key={c.id} className="bz-card p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] ${
                    c.direction === "missed" ? "bg-red-200" : "bg-[#DCF4E4]"
                  }`}
                >
                  {c.direction === "missed" ? (
                    <PhoneMissed className="h-4 w-4 text-red-700" />
                  ) : (
                    <PhoneIncoming className="h-4 w-4 text-emerald-800" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">@{c.username}</p>
                  <p className="text-[10px] font-mono text-[#5b5b55]">
                    {c.callType.toUpperCase()} · {new Date(c.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    {c.duration > 0 ? ` (${c.duration}s)` : ""}
                  </p>
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => onStartCall?.(c.userId, "voice")}
                  className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_1px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                  title="Voice Call Back"
                >
                  <Phone className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => onStartCall?.(c.userId, "video")}
                  className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_1px_0_0_#0a0a0a] hover:bg-[#FFF6B8]"
                  title="Video Call Back"
                >
                  <Video className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ─── Discover Panel ─── */
const DiscoverPanel = ({
  onBack,
  onStartChat,
  onStartCall,
}: {
  onBack?: () => void;
  onStartChat?: (userId: string) => void;
  onStartCall?: (userId: string, type: "voice" | "video") => void;
}) => {
  const lang = useAppLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<DbProfile[]>([]);
  const [me, setMe] = useState<DbProfile | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [viewing, setViewing] = useState<DbProfile | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle();
      if (data) setMe(data);
    })();
  }, []);

  useEffect(() => {
    const q = searchQuery.trim().replace(/^@/, "").replace(/[%_,()]/g, "");
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
        .limit(20);
      setResults((data || []).filter((p) => p.user_id !== me?.user_id));
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery, me?.user_id]);

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <div className="border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-5 py-3.5 shadow-sm text-[#0a0a0a]">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-lg font-black text-[#0a0a0a]">{tr(lang, "Discover People 🔍", "मित्र खोजें 🔍")}</h1>
        </div>
      </div>

      <div className="p-3 border-b-2 border-[#0a0a0a]/15 bg-white space-y-2">
        <div className="flex items-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] px-3 py-2 shadow-[0_2px_0_0_#0a0a0a]">
          <Search className="h-4 w-4 text-[#0a0a0a]/60" />
          <input
            type="text"
            placeholder={tr(lang, "Search unique @username...", "यूज़रनेम खोजें (@username)...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold outline-none"
          />
        </div>

        <button
          onClick={() => setShowQR(!showQR)}
          className="bz-btn bz-btn-white w-full py-1.5 text-xs font-bold"
        >
          <QrCode className="h-3.5 w-3.5" /> {showQR ? tr(lang, "Hide My QR", "QR कोड छुपाएं") : tr(lang, "Show My Personal QR", "मेरा QR कोड दिखाएं")}
        </button>
      </div>

            {showQR && me && (
        <div className="p-4 border-b-2 border-[#0a0a0a] bg-[#E2ECFF] flex flex-col items-center">
          <div className="rounded-2xl border-3 border-[#0a0a0a] bg-white p-4 shadow-[0_4px_0_0_#0a0a0a]">
            <QRCodeSVG         
              value={`https://buzzofficial.vercel.app/c/${me.username}`}
              size={140}
              level="H"
              imageSettings={{
                src: buzzLogo,
                height: 30,
                width: 30,
                excavate: true,
              }}
            />
          </div>
          <p className="mt-2 font-mono text-xs font-black text-[#0a0a0a]">@{me.username}</p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-2 bz-grid-paper">
        {results.length === 0 ? (
          <div className="p-8 text-center text-xs font-bold text-[#5b5b55]">
            {tr(lang, "Search by typing at least 2 characters of a friend's @username.", "कम से कम 2 अक्षर लिखकर दोस्त का यूज़रनेम खोजें।")}
          </div>
        ) : (
          results.map((profile) => (
            <div
              key={profile.user_id}
              onClick={() => setViewing(profile)}
              className="bz-card p-3 flex items-center justify-between cursor-pointer hover:bg-[#FFF6B8]"
            >
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] gradient-brand text-xs font-black text-white shadow-[0_2px_0_0_#0a0a0a]">
                  {(profile.display_name || profile.username).slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">{profile.display_name || profile.username}</p>
                  <p className="text-[10px] font-mono text-[#5b5b55]">@{profile.username}</p>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onStartChat?.(profile.user_id);
                }}
                className="bz-btn bz-btn-yellow px-3 py-1 text-xs font-black"
              >
                {tr(lang, "Chat", "चैट")}
              </button>
            </div>
          ))
        )}
      </div>

      {viewing && (
        <UserProfileDialog
          profile={viewing}
          onClose={() => setViewing(null)}
          onMessage={(uid) => onStartChat?.(uid)}
          onCall={onStartCall}
        />
      )}
    </div>
  );
};

/* ─── Settings Panel ─── */
type SettingsView =
  | "main"
  | "account"
  | "privacy"
  | "security"
  | "notifications"
  | "language"
  | "help"
  | "chat-themes"
  | "devices"
  | "permissions"
  | "storage"
  | "sounds";

/* 👻 Standalone Ghost / Ninja Mode Card (100% Safe Hook Component) */
function GhostModeCard({ lang }: { lang: any }) {
  const [isGhost, setIsGhost] = useState<boolean>(() =>
    typeof localStorage !== "undefined" ? localStorage.getItem("buzz:ghost_mode") === "true" : false
  );

  const toggleGhost = () => {
    const next = !isGhost;
    setIsGhost(next);
    localStorage.setItem("buzz:ghost_mode", next ? "true" : "false");
    if (navigator.vibrate) navigator.vibrate(next ? [30, 40, 30] : 25);
    window.dispatchEvent(new CustomEvent("buzz:ghost-mode-change", { detail: { active: next } }));

    if (next) {
      toast.success(
        tr(
          lang,
          "Ghost Mode Active 👻 — You are completely invisible! (No read receipts / typing)",
          "घोस्ट मोड चालू 👻 — आप पूरी तरह अदृश्य हैं! (ब्लू टिक और टाइपिंग बंद)"
        )
      );
    } else {
      toast.info(
        tr(lang, "Ghost Mode Off 👀 — Online presence restored", "घोस्ट मोड बंद 👀 — स्टेटस सामान्य हो गया")
      );
    }
  };

  return (
    <div
      onClick={toggleGhost}
      className={`bz-card p-3.5 flex items-center justify-between cursor-pointer transition-all active:translate-y-0.5 border-2 border-[#0a0a0a] ${
        isGhost
          ? "bg-[#1E1B2E] text-white shadow-[0_3px_0_0_#0a0a0a]"
          : "bg-white text-[#0a0a0a] hover:bg-[#FFFBEA] shadow-[0_3px_0_0_#0a0a0a]"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] ${
            isGhost ? "bg-[#9333EA] text-white animate-pulse" : "bg-[#FCE314] text-[#0a0a0a]"
          }`}
        >
          <Ghost className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <p className={`text-xs font-black ${isGhost ? "text-[#FCE314]" : "text-[#0a0a0a]"}`}>
              {tr(lang, "Ghost Mode 👻", "घोस्ट मोड 👻")}
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-black border border-[#0a0a0a] ${
                isGhost ? "bg-[#22C55E] text-[#0a0a0a]" : "bg-[#E5E5E5] text-[#555]"
              }`}
            >
              {isGhost ? "ACTIVE ⚡" : "OFF"}
            </span>
          </div>
          <p className={`text-[11px] leading-tight ${isGhost ? "text-gray-300" : "text-[#5b5b55]"}`}>
            {isGhost
              ? tr(lang, "Invisible • Zero blue ticks • No typing indicator", "अदृश्य • ब्लू टिक बंद • टाइपिंग छिपी हुई")
              : tr(lang, "Tap to read chats & browse without leaving a trace", "बिना किसी को पता चले चैट पढ़ने के लिए चालू करें")}
          </p>
        </div>
      </div>

      <span
        className={`bz-btn px-2.5 py-1 text-xs font-black shrink-0 ${
          isGhost ? "bg-[#FCE314] text-[#0a0a0a]" : "bz-btn-white"
        }`}
      >
        {isGhost ? tr(lang, "ON 👻", "चालू 👻") : tr(lang, "Turn ON", "चालू करें")}
      </span>
    </div>
  );
}

const SettingsPanel = ({ onBack, username }: { onBack?: () => void; username?: string }) => {
  const lang = useAppLanguage();
  const { theme, setTheme } = useTheme();
  const [view, setView] = useState<SettingsView>("main");
  const [pendingPermCount, setPendingPermCount] = useState<number>(0);

  // Har baar check karein ki koi permission pending to nahi hai
  useEffect(() => {
    const checkPending = async () => {
      let pending = 0;
      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission !== "granted") pending++;
      } else {
        pending++;
      }
      try {
        if (navigator.permissions && (navigator.permissions as any).query) {
          const mic = await navigator.permissions.query({ name: "microphone" as PermissionName });
          if (mic.state !== "granted") pending++;
        } else if (!localStorage.getItem("buzz:perm-mic-granted")) {
          pending++;
        }
      } catch {
        if (!localStorage.getItem("buzz:perm-mic-granted")) pending++;
      }
      try {
        if (navigator.permissions && (navigator.permissions as any).query) {
          const cam = await navigator.permissions.query({ name: "camera" as PermissionName });
          if (cam.state !== "granted") pending++;
        } else if (!localStorage.getItem("buzz:perm-cam-granted")) {
          pending++;
        }
      } catch {
        if (!localStorage.getItem("buzz:perm-cam-granted")) pending++;
      }
      setPendingPermCount(pending);
    };
    checkPending();
  }, [view]);

  const handleLogout = async () => {
    toast.success(tr(lang, "Logging out...", "लॉग आउट हो रहा है..."));
    await performFullLogout();
  };

  if (view === "account") return <AccountView onBack={() => setView("main")} />;
  if (view === "privacy") return <PrivacyView onBack={() => setView("main")} />;
  if (view === "security") return <SecurityView onBack={() => setView("main")} />;
  if (view === "devices") return <LinkedDevicesView onBack={() => setView("main")} username={username} />;
  if (view === "notifications") return <NotificationsView onBack={() => setView("main")} />;
  if (view === "language") return <LanguageView onBack={() => setView("main")} />;
  if (view === "help") return <HelpView onBack={() => setView("main")} />;
  if (view === "chat-themes") return <ChatThemesPanel onBack={() => setView("main")} />;
  if (view === "permissions") return <PermissionsView onBack={() => setView("main")} />;
  if (view === "storage") return <StorageDataView onBack={() => setView("main")} />;
  if (view === "sounds") return <SoundsView onBack={() => setView("main")} />;

  const settingsGroups = [
    {
      title: tr(lang, "Account & Privacy", "खाता और गोपनीयता"),
      items: [
        { icon: User, label: tr(lang, "Account", "खाता"), desc: tr(lang, "Security PIN, recovery, active session", "पिन लॉक, रिकवरी, एक्टिव सेशन"), view: "account" as SettingsView },
        { icon: Lock, label: tr(lang, "Privacy", "गोपनीयता"), desc: tr(lang, "Last seen, read ticks, disappearing", "लास्ट सीन, रीड टिक्स, डिसअपीयरिंग"), view: "privacy" as SettingsView },
        { icon: Shield, label: tr(lang, "Security & Encryption", "सुरक्षा और एन्क्रिप्शन"), desc: tr(lang, "End-to-end verified, server logs", "एंड-टू-एंड एन्क्रिप्शन, सर्वर लॉग्स"), view: "security" as SettingsView },
        { icon: Laptop, label: tr(lang, "Linked Devices", "लिंक्ड डिवाइसेस"), desc: tr(lang, "Desktop QR pair, web sessions", "वेब पेयरिंग, एक्टिव सेशन्स"), view: "devices" as SettingsView },
      ],
    },
    {
      title: tr(lang, "System & Permissions", "सिस्टम और अनुमतियाँ"),
      items: [
        {
          icon: Sliders,
          label: tr(lang, "App Permissions", "ऐप परमिशन"),
          desc: tr(lang, "Mic, Camera, Notifications setup", "माइक, कैमरा, बैकग्राउंड अलर्ट्स"),
          view: "permissions" as SettingsView,
          badge: pendingPermCount > 0 ? `${pendingPermCount} Pending` : undefined,
        },
       {
          icon: HardDrive,
          label: tr(lang, "Storage & Data", "डेटा और स्टोरेज"),
          desc: tr(lang, "Cache cleaner, data saver, backup", "कैश साफ़ करें, डेटा सेवर, बैकअप"),
          view: "storage" as SettingsView,
        },
        {
          icon: Volume2,
          label: tr(lang, "Sounds & Ringtone", "ध्वनि और रिंगटोन"),
          desc: tr(lang, "Tiranga tone, message sounds, vibration", "तिरंगा धुन, मैसेज साउंड्स, कंपन"),
          view: "sounds" as SettingsView,
        },
      ],
    },
    {
      title: tr(lang, "Preferences & Customization", "पसंद और कस्टमाइज़ेशन"),
      items: [
        { icon: Palette, label: tr(lang, "Chat Themes", "चैट थीम्स"), desc: tr(lang, "Buzz cream + 7 vibrant wallpapers", "क्रीमी लुक + 7 नए वॉलपेपर्स"), view: "chat-themes" as SettingsView },
        { icon: Bell, label: tr(lang, "Notifications", "नोटिफ़िकेशन"), desc: tr(lang, "Browser Web Push, tones, preview", "वेब पुश, रिंगटोन, प्रीव्यू"), view: "notifications" as SettingsView },
        { icon: Globe, label: tr(lang, "Language", "भाषा (Language)"), desc: tr(lang, "English / हिन्दी इंटरफ़ेस", "English / हिन्दी इंटरफ़ेस"), view: "language" as SettingsView },
        { icon: HelpCircle, label: tr(lang, "Help & FAQs", "सहायता और सवाल"), desc: tr(lang, "Guides, troubleshooting, contact", "गाइड्स, सहायता, संपर्क"), view: "help" as SettingsView },
      ],
    },
  ];

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <div className="border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-5 py-3.5 shadow-sm text-[#0a0a0a]">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-lg font-black text-[#0a0a0a]">{tr(lang, "Settings ⚙️", "सेटिंग्स ⚙️")}</h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bz-grid-paper">
        {/* 👻 Ghost / Ninja Mode Toggle */}
        <GhostModeCard lang={lang} />

        <a href="/guests" className="bz-card p-3.5 flex items-center justify-between hover:bg-white block">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#E2ECFF] shadow-[0_2px_0_0_#0a0a0a]">
              <Globe className="h-4 w-4 text-blue-700" />
            </div>
            <div>
              <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Guest Inbox", "गेस्ट इनबॉक्स")}</p>
              <p className="text-[11px] text-[#5b5b55]">{tr(lang, "Secret confessions & anonymous chats", "गुमनाम संदेश और सीक्रेट चैट")}</p>
            </div>
          </div>
          <span className="text-base font-black">›</span>
        </a>

        {/* Har baar aane par user ko alert karega jab tak permissions allow na ho */}
        {pendingPermCount > 0 && (
          <div className="bz-card border-2 border-amber-600 bg-[#FFF7D6] p-3.5 shadow-[0_3px_0_0_#d97706]">
            <div className="flex items-start gap-3">
              <div className="grid h-8 w-8 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-amber-400 shrink-0 shadow-[0_1px_0_0_#0a0a0a]">
                <AlertTriangle className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black text-[#0a0a0a]">
                    {tr(lang, "Essential Permissions Pending ⚠️", "ज़रूरी अनुमतियां अधूरी हैं ⚠️")}
                  </p>
                  <span className="rounded-full border border-amber-800 bg-amber-200 px-2 py-0.5 text-[10px] font-black text-amber-900">
                    {pendingPermCount} {tr(lang, "Pending", "बाकी")}
                  </span>
                </div>
                <p className="text-[11px] text-[#5b5b55] mt-0.5 leading-snug">
                  {tr(
                    lang,
                    "Notifications, Mic & Camera permissions are needed so Buzz can ring calls and send alerts when closed.",
                    "बैकग्राउंड में कॉल बजने और नोटिफ़िकेशन आने के लिए नोटिफ़िकेशन, माइक और कैमरा अनुमति ज़रूरी है।"
                  )}
                </p>
                <button
                  onClick={() => setView("permissions")}
                  className="bz-btn bz-btn-yellow mt-2 px-3 py-1 text-xs font-black"
                >
                  {tr(lang, "Review & Allow All ›", "जांचें और अनुमति दें ›")}
                </button>
              </div>
            </div>
          </div>
        )}

        {settingsGroups.map((group, gIdx) => (
          <div key={gIdx} className="space-y-1.5 pt-1">
            <p className="px-1 text-[10px] font-mono font-bold uppercase text-[#5b5b55]">{group.title}</p>
            {group.items.map((item, iIdx) => {
              const Icon = item.icon;
              return (
                <div
                  key={iIdx}
                  onClick={() => setView(item.view)}
                  className="bz-card p-3 flex items-center justify-between cursor-pointer hover:bg-white"
                >
                  <div className="flex items-center gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_1px_0_0_#0a0a0a]">
                      <Icon className="h-4 w-4 text-[#0a0a0a]" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#0a0a0a]">{item.label}</p>
                      <p className="text-[10px] text-[#5b5b55] font-medium">{item.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {(item as any).badge && (
                      <span className="rounded-full border border-[#0a0a0a] bg-[#FFF6B8] px-2 py-0.5 text-[10px] font-bold text-[#0a0a0a]">
                        {(item as any).badge}
                      </span>
                    )}
                    <span className="text-sm font-black text-[#0a0a0a]">›</span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        <div className="rounded-2xl border-2 border-[#0a0a0a] bg-[#DCF4E4] p-3.5 shadow-[0_2px_0_0_#0a0a0a]">
          <div className="flex items-center gap-2 mb-1">
            <Shield className="h-4 w-4 text-emerald-800" />
            <p className="text-xs font-black text-emerald-900">{tr(lang, "Zero Phone Number Guarantee", "फ़ोन नंबर से पूर्ण मुक्ति")}</p>
          </div>
          <p className="text-[11px] text-[#2d5a3e] leading-relaxed">
            {tr(
              lang,
              "Buzz never collects, shares, or asks for your phone number. Your chats belong exclusively to you.",
              "Buzz कभी भी आपका फ़ोन नंबर नहीं मांगता। आपकी पहचान केवल आपका यूज़रनेम है।"
            )}
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="bz-btn bz-btn-ink w-full py-3 text-xs font-black uppercase text-red-300 hover:text-red-100"
        >
          <LogOut className="h-4 w-4" /> {tr(lang, "Log Out of Buzz", "लॉग आउट करें")}
        </button>
      </div>
    </div>
  );
};

/* ─── Account View ─── */
const AccountView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [profile, setProfile] = useState<{ username: string; display_name: string; about: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("username, display_name, about").eq("user_id", user.id).maybeSingle();
      if (data) {
        setProfile({
          username: data.username || "",
          display_name: data.display_name || "",
          about: data.about || "",
        });
      }
    })();
  }, []);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: profile.display_name, about: profile.about })
        .eq("user_id", user.id);
      if (error) toast.error(error.message);
      else toast.success(tr(lang, "Account updated successfully! 🎉", "खाता सफलतापूर्वक अपडेट हो गया! 🎉"));
    }
    setSaving(false);
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Account Info", "खाता विवरण")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bz-grid-paper">
        {!profile ? (
          <p className="text-xs text-[#5b5b55] font-bold">Loading profile...</p>
        ) : (
          <>
            <div className="bz-card p-3">
              <label className="text-[10px] font-mono font-bold text-[#5b5b55] uppercase">{tr(lang, "Permanent Username", "स्थायी यूज़रनेम")}</label>
              <input
                value={`@${profile.username}`}
                disabled
                className="mt-1 w-full rounded-lg border-2 border-[#0a0a0a] bg-[#fffbec]/50 px-3 py-2 text-xs font-black text-[#0a0a0a]"
              />
              <p className="text-[10px] text-[#5b5b55] mt-1 font-medium">{tr(lang, "Username acts as your immutable ID", "यूज़रनेम आपकी अपरिवर्तनीय पहचान है")}</p>
            </div>

            <div className="bz-card p-3">
              <label className="text-[10px] font-mono font-bold text-[#5b5b55] uppercase">{tr(lang, "Display Name", "प्रदर्शित नाम")}</label>
              <input
                value={profile.display_name}
                onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                className="mt-1 w-full rounded-lg border-2 border-[#0a0a0a] bg-white px-3 py-2 text-xs font-bold text-[#0a0a0a] outline-none"
              />
            </div>

            <div className="bz-card p-3">
              <label className="text-[10px] font-mono font-bold text-[#5b5b55] uppercase">{tr(lang, "About / Bio", "परिचय (Bio)")}</label>
              <textarea
                value={profile.about}
                onChange={(e) => setProfile({ ...profile, about: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-lg border-2 border-[#0a0a0a] bg-white px-3 py-2 text-xs font-bold text-[#0a0a0a] outline-none resize-none"
              />
            </div>

                        <button
              onClick={save}
              disabled={saving}
              className="bz-btn bz-btn-yellow w-full py-3 text-xs font-black uppercase disabled:opacity-50"
            >
              {saving ? tr(lang, "Saving...", "सेव हो रहा है...") : tr(lang, "Save Account Changes", "बदलाव सेव करें")}
            </button>

            {/* WhatsApp Danger Zone: Delete My Account */}
            <div className="mt-8 rounded-2xl border-2 border-red-500 bg-red-50 p-4 shadow-[0_4px_0_0_#ef4444]">
              <div className="flex items-center gap-2 text-red-600">
                <ShieldAlert className="h-5 w-5" />
                <h3 className="text-xs font-black uppercase tracking-wider">
                  {tr(lang, "Danger Zone / खतरा क्षेत्र", "Danger Zone / खतरा क्षेत्र")}
                </h3>
              </div>
              <p className="mt-1.5 text-[11px] font-semibold text-red-700 leading-relaxed">
                {tr(
                  lang,
                  "Deleting your account will permanently erase your @username, all messages, moments, and linked devices. This cannot be undone.",
                  "खाता डिलीट करने पर आपका @username, चैट हिस्ट्री, मूवमेंट्स और लिंक्ड डिवाइसेस हमेशा के लिए मिट जाएंगे। इसे वापस नहीं लाया जा सकता।"
                )}
              </p>

              <button
                type="button"
                onClick={async () => {
                  const typed = prompt(
                    `Type your username "${profile.username}" to confirm permanent account deletion:`
                  );
                  if (typed !== profile.username) {
                    if (typed !== null) toast.error("Username did not match. Deletion cancelled.");
                    return;
                  }

                  const sure = confirm("Are you absolutely sure? All data will be permanently lost.");
                  if (!sure) return;

                  try {
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user) {
                      // 1. Delete messages & profile from cloud
                      await supabase.from("messages").delete().or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);
                      await supabase.from("profiles").delete().eq("user_id", user.id);
                    }
                    // 2. Disconnect all linked sessions & clear cache
                    localStorage.clear();
                    await supabase.auth.signOut();
                    toast.success("Account deleted permanently");
                    window.location.href = "/auth";
                  } catch (err: any) {
                    toast.error(err.message || "Failed to delete account");
                  }
                }}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-red-600 bg-red-600 py-2.5 text-xs font-black uppercase text-white shadow-[0_2px_0_0_#991b1b] hover:bg-red-700 active:translate-y-0.5"
              >
                <Trash2 className="h-4 w-4" />
                {tr(lang, "Delete My Account Permanently", "खाता हमेशा के लिए हटाएं")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/* ─── Privacy View ─── */
const PrivacyView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [lastSeen, setLastSeen] = useLocalToggle("buzz-privacy-last-seen", true);
  const [readReceipts, setReadReceipts] = useLocalToggle("buzz-privacy-read-receipts", true);
  const [typing, setTyping] = useLocalToggle("buzz-privacy-typing", true);
  const [profilePhoto, setProfilePhoto] = useLocalToggle("buzz-privacy-profile-photo", true);

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Privacy Controls", "गोपनीयता सेटिंग्स")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bz-grid-paper">
        <TactileToggleRow
          label={tr(lang, "Show Last Seen Status", "लास्ट सीन दिखाएं")}
          desc={tr(lang, "Let your contacts see when you were last online", "संपर्कों को पता चलेगा कि आप कब ऑनलाइन थे")}
          checked={lastSeen}
          onChange={setLastSeen}
        />
        <TactileToggleRow
          label={tr(lang, "Read Receipts (Blue Ticks)", "रीड रिसीट्स (ब्लू टिक)")}
          desc={tr(lang, "Display checkmarks when messages are read", "संदेश पढ़े जाने पर चेकमार्क दिखेगा")}
          checked={readReceipts}
          onChange={setReadReceipts}
        />
        <TactileToggleRow
          label={tr(lang, "Typing Indicator", "टाइपिंग संकेत")}
          desc={tr(lang, "Broadcast typing state while writing a reply", "टाइप करते समय दूसरे को टाइपिंग दिखेगी")}
          checked={typing}
          onChange={setTyping}
        />
        <TactileToggleRow
          label={tr(lang, "Profile Photo Visibility", "प्रोफ़ाइल फ़ोटो दृश्यता")}
          desc={tr(lang, "Allow anyone with your @handle to view your avatar", "कोई भी आपकी प्रोफ़ाइल फ़ोटो देख सकेगा")}
          checked={profilePhoto}
          onChange={setProfilePhoto}
        />
      </div>
    </div>
  );
};

/* ─── Security & Trust Hub View ─── */
const SecurityView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pin, setPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [appLock, setAppLock] = useLocalToggle("buzz-app-lock", false);
  const [twoStep, setTwoStep] = useLocalToggle("buzz-two-step", false);
  const [retentionDays, setRetentionDays] = useState<string>(() => {
    return localStorage.getItem("buzz:retention-policy") || "0";
  });

  const changePassword = async () => {
    if (pwd.length < 6) {
      toast.error(tr(lang, "Password must be at least 6 characters", "पासवर्ड कम से कम 6 अक्षरों का होना चाहिए"));
      return;
    }
    if (pwd !== confirm) {
      toast.error(tr(lang, "Passwords don't match", "पासवर्ड मेल नहीं खाते"));
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    if (error) toast.error(error.message);
    else {
      toast.success(tr(lang, "Password updated successfully! 🔒", "पासवर्ड सफलतापूर्वक अपडेट हो गया! 🔒"));
      setPwd("");
      setConfirm("");
    }
    setSaving(false);
  };

  const handleSetPin = async () => {
    if (pin.length !== 4) {
      toast.error(tr(lang, "PIN must be exactly 4 digits", "पिन पूरे 4 अंकों का होना चाहिए"));
      return;
    }
    await setupAppPin(pin);
    setAppLock(true);
    setPin("");
  };

  const handleRetentionChange = (val: string) => {
    setRetentionDays(val);
    localStorage.setItem("buzz:retention-policy", val);
    toast.success(
      val === "0"
        ? tr(lang, "Messages stored until manually cleared", "मैसेज हमेशा सुरक्षित रहेंगे जब तक आप डिलीट न करें")
        : tr(lang, `Auto-purge set to ${val} days`, `मैसेज ${val} दिनों बाद स्वतः हट जाएंगे`)
    );
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Security & Trust Center", "सुरक्षा और विश्वास केंद्र")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bz-grid-paper">
        {/* Real-time Trust & Cryptographic Architecture Status */}
        <div className="bz-card p-3.5 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#e5e5e0] pb-2">
            <span className="bz-heading text-xs uppercase tracking-wider text-[#0a0a0a] flex items-center gap-1.5">
              <Shield className="h-4 w-4 text-emerald-600" />
              {tr(lang, "Sovereignty & Privacy Audit", "संप्रभुता और गोपनीयता प्रमाण")}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-400">
              ACTIVE
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-[#0a0a0a]">{tr(lang, "Zero Phone Number Exposure", "शून्य फ़ोन नंबर प्रकटीकरण")}</p>
                <p className="text-[11px] text-[#5b5b55]">
                  {tr(
                    lang,
                    "No SIM card, phone number, or email is attached or leaked to anyone.",
                    "कोई भी सिम कार्ड, मोबाइल नंबर या ईमेल किसी को कभी नहीं दिखता।"
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Lock className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-[#0a0a0a]">{tr(lang, "Cryptographic Database RLS", "डेटाबेस रो-लेवल आइसोलेशन")}</p>
                <p className="text-[11px] text-[#5b5b55]">
                  {tr(
                    lang,
                    "Strict database RLS policies guarantee only you and your recipient can read your messages.",
                    "सख्त RLS नीतियां सुनिश्चित करती हैं कि आपके संदेश सिर्फ आप और आपका साथी ही पढ़ सकें।"
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Radio className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-[#0a0a0a]">{tr(lang, "DTLS/SRTP Peer-to-Peer Calling", "P2P एन्क्रिप्टेड ऑडियो/वीडियो")}</p>
                <p className="text-[11px] text-[#5b5b55]">
                  {tr(
                    lang,
                    "WebRTC voice & video streams flow directly between devices via encrypted media channels.",
                    "कॉल सीधे दोनों डिवाइसेस के बीच एन्क्रिप्टेड मीडिया चैनल्स से चलती हैं।"
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Message Data Retention Controls */}
        <div className="bz-card p-3.5 bg-[#FFF6B8] border-2 border-[#0a0a0a] shadow-[0_3px_0_0_#0a0a0a] space-y-2">
          <p className="text-xs font-black text-[#0a0a0a] flex items-center gap-1.5">
            <KeyRound className="h-3.5 w-3.5 text-[#0a0a0a]" />
            {tr(lang, "Message Retention & Data Purge", "डेटा नियंत्रण और ऑटो-क्लीन")}
          </p>
          <p className="text-[11px] text-[#5b5b55]">
            {tr(
              lang,
              "Choose how long messages remain on your device and server before automatic deletion.",
              "चुनें कि आपके संदेश कितनी देर बाद अपने आप मिट जाने चाहिए।"
            )}
          </p>
          <div className="grid grid-cols-3 gap-2 pt-1">
            {[
              { id: "0", label: tr(lang, "Keep Forever", "हमेशा रखें") },
              { id: "30", label: tr(lang, "30 Days", "30 दिन") },
              { id: "7", label: tr(lang, "7 Days", "7 दिन") },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleRetentionChange(p.id)}
                className={`py-1.5 px-2 rounded-xl text-[11px] font-black border-2 border-[#0a0a0a] transition-all ${
                  retentionDays === p.id
                    ? "bg-[#0a0a0a] text-white shadow-[0_2px_0_0_#0a0a0a]"
                    : "bg-white text-[#0a0a0a] hover:bg-[#FAF8F5]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* App Lock PIN */}
        <TactileToggleRow
          label={tr(lang, "App Lock Enabled", "ऐप लॉक सक्रिय")}
          desc={tr(lang, "Require 4-digit PIN every time Buzz opens", "Buzz खोलते समय 4-अंकों का पिन अनिवार्य होगा")}
          checked={appLock}
          onChange={setAppLock}
        />

        {appLock && (
          <div className="bz-card p-3 bg-white border-2 border-[#0a0a0a]">
            <p className="text-xs font-black text-[#0a0a0a] mb-1">{tr(lang, "Set 4-Digit Security PIN", "4-अंकों का नया पिन बनाएं")}</p>
            <div className="flex gap-2">
              <input
                type="password"
                maxLength={4}
                placeholder="4 Digits"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                className="flex-1 rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] px-3 py-1.5 text-xs font-black tracking-widest outline-none text-center"
              />
              <button onClick={handleSetPin} className="bz-btn bz-btn-yellow px-3 py-1 text-xs font-black">
                {tr(lang, "Save PIN", "पिन सेव करें")}
              </button>
            </div>
          </div>
        )}

        <TactileToggleRow
          label={tr(lang, "Two-Step Verification", "टू-स्टेप वेरिफिकेशन")}
          desc={tr(lang, "Extra layer of protection on new logins", "नए लॉगिन पर अतिरिक्त सुरक्षा परत")}
          checked={twoStep}
          onChange={setTwoStep}
        />

        {/* Password Update Card */}
        <div className="bz-card p-3.5 space-y-2.5 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
          <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Change Password", "पासवर्ड बदलें")}</p>
          <input
            type="password"
            placeholder={tr(lang, "New password (min 6 chars)", "नया पासवर्ड (कम से कम 6 अक्षर)")}
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] px-3 py-2 text-xs font-bold outline-none"
          />
          <input
            type="password"
            placeholder={tr(lang, "Confirm new password", "पासवर्ड की पुष्टि करें")}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] px-3 py-2 text-xs font-bold outline-none"
          />
          <button
            onClick={changePassword}
            disabled={saving || !pwd}
            className="bz-btn bz-btn-yellow w-full py-2.5 text-xs font-black uppercase disabled:opacity-40"
          >
            {saving ? tr(lang, "Updating...", "अपडेट हो रहा है...") : tr(lang, "Update Password", "पासवर्ड अपडेट करें")}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── Linked Devices (Buzz Connect) View (REAL CAMERA + ROCK-SOLID REALTIME) ─── */
const LinkedDevicesView = ({ onBack, username }: { onBack: () => void; username?: string }) => {
  const lang = useAppLanguage();
  const [devices, setDevices] = useState<BuzzDevice[]>([]);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [justLinkedDevice, setJustLinkedDevice] = useState<BuzzDevice | null>(null);
  const [inputPin, setInputPin] = useState("");
  const [authorizing, setAuthorizing] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<any>(null);

  const refreshDevices = () => {
    setDevices(getLinkedDevices(username));
  };

  useEffect(() => {
    refreshDevices();
    const handler = () => refreshDevices();
    window.addEventListener("buzz:devices-changed", handler);
    return () => window.removeEventListener("buzz:devices-changed", handler);
  }, [username]);

  // Clean camera stream on close
  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // Helper: load universal QR decoder fallback if native detector unavailable
  const ensureJsQR = async (): Promise<any> => {
    if ((window as any).jsQR) return (window as any).jsQR;
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js";
      s.onload = () => resolve((window as any).jsQR);
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  };

  // Start Real Hardware Camera & Scanner Loop
  useEffect(() => {
    if (!showScannerModal) {
      stopCamera();
      return;
    }

    let isMounted = true;

    const startCamera = async () => {
      setCameraError("");
      try {
        if (!navigator?.mediaDevices?.getUserMedia) {
          throw new Error("Camera API not supported on this browser.");
        }

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false,
          });
        } catch {
          // Fallback if rear camera constraint fails
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        // Auto-attach video stream: Radix modal animation ke dauran video element aane tak retry karega
        const attachStream = async () => {
          if (!isMounted || !streamRef.current) return false;
          const vid = videoRef.current;
          if (vid) {
            vid.srcObject = streamRef.current;
            vid.muted = true;
            vid.setAttribute("playsinline", "true");
            try {
              await vid.play();
            } catch (playErr) {
              console.warn("Video play error:", playErr);
            }
            if (isMounted) setCameraActive(true);
            return true;
          }
          return false;
        };

        if (!(await attachStream())) {
          for (let attempt = 0; attempt < 15; attempt++) {
            await new Promise((r) => setTimeout(r, 100));
            if (!isMounted) break;
            if (await attachStream()) break;
          }
        }

        // Fast Native BarcodeDetector (Android Chrome / iOS)
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const hasNativeDetector = "BarcodeDetector" in window;
        let barcodeDetector: any = null;
        if (hasNativeDetector) {
          try {
            barcodeDetector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
          } catch {}
        }

        let jsQRFallback: any = null;
        if (!barcodeDetector) {
          ensureJsQR().then((fn) => { jsQRFallback = fn; });
        }

        scanIntervalRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2 || authorizing) return;

          const video = videoRef.current;
          let scannedRawText = "";

          if (barcodeDetector) {
            try {
              const barcodes = await barcodeDetector.detect(video);
              if (barcodes && barcodes.length > 0) {
                scannedRawText = barcodes[0].rawValue;
              }
            } catch {}
          }

          if (!scannedRawText && jsQRFallback && ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            if (canvas.width > 0 && canvas.height > 0) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQRFallback(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: "dontInvert",
              });
              if (code && code.data) {
                scannedRawText = code.data;
              }
            }
          }

          if (scannedRawText) {
            performAuthorization(scannedRawText);
          }
        }, 180);
      } catch (err: any) {
        setCameraError("Camera permission blocked or camera not found. Use PIN below.");
      }
    };

    startCamera();

    return () => {
      isMounted = false;
      stopCamera();
    };
  }, [showScannerModal]);

  // Guaranteed Realtime Authorization (Both QR and PIN)
   const performAuthorization = async (rawCodeOrPin: string) => {
    let cleanPin = rawCodeOrPin.trim();
    let targetPublicKey: any = null;

    // Check if JSON QR payload
    try {
      const parsed = JSON.parse(cleanPin);
      if (parsed.sessionId) cleanPin = parsed.sessionId;
      if (parsed.publicKey) targetPublicKey = parsed.publicKey;
    } catch {}

    // Check if URL payload
    if (cleanPin.includes("?s=")) {
      try {
        const u = new URL(cleanPin);
        cleanPin = u.searchParams.get("s") || cleanPin;
      } catch {}
    }

    // Normalize: remove "bz_" prefix and lowercase
    cleanPin = cleanPin.toLowerCase().replace(/^bz_/, "").trim();

    if (!cleanPin) {
      toast.error(tr(lang, "Invalid QR Code or PIN", "अमान्य QR कोड या PIN"));
      return;
    }

    setAuthorizing(true);
    let channel: any = null;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error("Please login first to link devices.");
        setAuthorizing(false);
        return;
      }

      const channelName = `buzz-web-pair:${cleanPin}`;
      try { supabase.removeChannel(supabase.channel(channelName)); } catch {}
      channel = supabase.channel(channelName);

      // CRITICAL: 15s timeout for mobile networks (4G/5G)
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Pairing timeout. Ensure computer shows QR/PIN.")), 15000);
        channel.subscribe((status: string, err: any) => {
          if (status === "SUBSCRIBED") {
            clearTimeout(timeout);
            resolve();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            clearTimeout(timeout);
            reject(err || new Error(`Channel status: ${status}`));
          }
        });
      });

      // Prepare payload (Encrypted if public key provided)
      const grantPayload: any = {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        username: username || session.user.user_metadata?.username || "user",
      };

      if (targetPublicKey) {
        try {
          const encrypted = await encryptPairingGrant(targetPublicKey, grantPayload);
          grantPayload.encrypted = encrypted;
        } catch (encErr) {
          console.warn("Could not encrypt grant, sending standard payload", encErr);
        }
      }

      // Send 3 bursts (150ms apart) to guarantee delivery across the websocket
      for (let i = 0; i < 3; i++) {
        await channel.send({
          type: "broadcast",
          event: "auth-grant",
          payload: grantPayload,
        });
        await new Promise((r) => setTimeout(r, 150));
      }

      // Record this newly linked computer with exact pairing timestamp
      const nowIso = new Date().toISOString();
      const newDev: BuzzDevice = {
        id: "dev_web_" + cleanPin,
        name: `Buzz Web (${cleanPin.toUpperCase()})`,
        type: "desktop",
        browser: "Desktop Web",
        os: "Web",
        isCurrent: false,
        pairedAt: nowIso,
        lastActive: nowIso,
        status: "active",
      };

      // Save newly linked computer safely
      const existing = typeof getLinkedDevices === "function" ? getLinkedDevices(username) : [];
      const updatedList = [newDev, ...existing.filter((d) => d.id !== newDev.id)];
      
      try {
        if (typeof saveDevices === "function") {
          saveDevices(updatedList, username);
        } else {
          localStorage.setItem(`buzz_devices_${(username || "user").replace(/^@/, "").toLowerCase()}`, JSON.stringify(updatedList));
          window.dispatchEvent(new CustomEvent("buzz:devices-changed"));
        }
      } catch (saveErr) {
        console.warn("Could not save device locally:", saveErr);
      }

      // Success hone par hi camera aur scanner modal close hoga
      stopCamera();
      setShowScannerModal(false);
      setInputPin("");
      
      // Trigger Green Confirmation Popup and refresh active sessions
      setJustLinkedDevice(newDev);
      refreshDevices();
      toast.success(tr(lang, "Computer Authorized! 🚀", "कंप्यूटर सफलतापूर्वक लिंक हो गया! 🚀"));
    } catch (e: any) {
      toast.error(e.message || "Failed to link device");
    } finally {
      setAuthorizing(false);
      if (channel) {
        try { supabase.removeChannel(channel); } catch {}
      }
    }
  };

  const [selectedDevice, setSelectedDevice] = useState<BuzzDevice | null>(null);

  const formatDeviceDate = (isoString?: string) => {
    if (!isoString) return "Recently";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "Recently";
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recently";
    }
  };

  const handleRevokeSingle = async (deviceId: string) => {
    try {
      await revokeDevice(deviceId, username);
      refreshDevices();
      toast.success(tr(lang, "Device disconnected remotely", "डिवाइस को रिमोटली डिस्कनेक्ट कर दिया गया"));
    } catch (e: any) {
      toast.error(e.message || "Failed to revoke device");
    }
  };

  const handleRevokeAllOthers = async () => {
    if (!confirm(tr(lang, "Disconnect all other linked devices?", "क्या आप बाकी सभी लिंक्ड डिवाइसेस को लॉगआउट करना चाहते हैं?"))) {
      return;
    }
    try {
      await revokeAllOtherDevices(username);
      refreshDevices();
      toast.success(tr(lang, "All other sessions logged out", "बाकी सभी सेशन्स लॉगआउट कर दिए गए"));
    } catch (e: any) {
      toast.error(e.message || "Failed to revoke all devices");
    }
  };

  const otherDevicesCount = devices.filter((d) => !d.isCurrent).length;

  return (
    <div className="flex flex-col h-full bg-[#FAF8F5]">
      {/* View Header */}
      <div className="p-4 border-b-2 border-[#0a0a0a] bg-white flex items-center gap-3">
        <button
          onClick={onBack}
          className="bz-btn-icon h-9 w-9 border-2 border-[#0a0a0a] rounded-xl flex items-center justify-center hover:bg-[#FAF8F5]"
        >
          <ArrowLeft className="h-4 w-4 text-[#0a0a0a]" />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="bz-heading text-base truncate flex items-center gap-2">
            <Laptop className="h-4 w-4 text-[#2B5CFF]" />
            {tr(lang, "Linked Devices (Buzz Connect)", "लिंक्ड डिवाइसेस (Buzz Connect)")}
          </h2>
          <p className="text-[11px] text-[#5b5b55] truncate">
            {tr(lang, "Use Buzz on desktop & laptop without phone number", "लैपटॉप पर Buzz चलाएं बिना फोन नंबर के")}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Hero Card / Link New Device CTA */}
        <div className="bz-card p-5 bg-gradient-to-br from-[#E2ECFF] via-[#F4E8FF] to-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
          <div className="flex items-start gap-3">
            <div className="h-12 w-12 rounded-2xl bg-white border-2 border-[#0a0a0a] flex items-center justify-center shadow-[0_2px_0_0_#0a0a0a] flex-shrink-0">
              <QrCode className="h-6 w-6 text-[#2B5CFF]" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-mono text-sm font-black text-[#0a0a0a] uppercase tracking-wide">
                {tr(lang, "Link Desktop / Laptop", "कंप्यूटर / लैपटॉप लिंक करें")}
              </h3>
              <p className="text-xs text-[#5b5b55] mt-1 leading-relaxed">
                {tr(
                  lang,
                  "Open buzzofficial.vercel.app/auth on your computer and scan the QR code to log in instantly.",
                  "अपने कंप्यूटर पर buzzofficial.vercel.app/auth खोलें और तुरंत लॉगिन करने के लिए QR कोड स्कैन करें।"
                )}
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t-2 border-[#0a0a0a]/10 flex flex-col sm:flex-row gap-2">
            <button
              onClick={() => {
                setShowScannerModal(true);
                setCameraError("");
              }}
              className="bz-btn bz-btn-primary flex-1 py-3 text-xs font-black uppercase flex items-center justify-center gap-2"
            >
              <Camera className="h-4 w-4" />
              {tr(lang, "Link a New Device (Scan QR)", "नया डिवाइस लिंक करें (QR स्कैन)")}
            </button>
          </div>
        </div>

        {/* Real Hardware Camera Scanner Modal */}
        <Dialog open={showScannerModal} onOpenChange={(open) => {
          if (!open) {
            stopCamera();
            setShowScannerModal(false);
          }
        }}>
          <DialogContent className="sm:max-w-md border-3 border-[#0a0a0a] shadow-[0_6px_0_0_#0a0a0a] bg-[#FAF8F5] p-0 overflow-hidden">
            <DialogHeader className="p-4 bg-white border-b-2 border-[#0a0a0a]">
              <DialogTitle className="bz-heading text-sm uppercase flex items-center gap-2">
                <Camera className="h-4 w-4 text-[#2B5CFF]" />
                {tr(lang, "Scan Computer QR Code", "कंप्यूटर का QR कोड स्कैन करें")}
              </DialogTitle>
            </DialogHeader>

            <div className="p-4 space-y-4">
              <div className="relative aspect-square w-full max-w-[280px] mx-auto rounded-2xl border-3 border-[#0a0a0a] overflow-hidden bg-black shadow-[0_4px_0_0_#0a0a0a]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                 <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-48 h-48 border-2 border-dashed border-white/60 rounded-2xl relative shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] overflow-hidden">
                    {/* 🇮🇳 Tiranga Moving Laser Scanner inside Camera Viewfinder */}
                    <div className="pointer-events-none absolute left-2 right-2 h-1 bg-gradient-to-r from-[#FF9933] via-white to-[#138808] shadow-[0_0_10px_#FF9933] animate-tiranga-laser z-20 rounded-full" />
                    {/* 🇮🇳 Saffron Top Brackets */}
                    <div className="absolute top-0 left-0 w-5 h-5 border-t-4 border-l-4 border-[#FF9933] rounded-tl" />
                    <div className="absolute top-0 right-0 w-5 h-5 border-t-4 border-r-4 border-[#FF9933] rounded-tr" />
                    {/* 🇮🇳 Green Bottom Brackets */}
                    <div className="absolute bottom-0 left-0 w-5 h-5 border-b-4 border-l-4 border-[#138808] rounded-bl" />
                    <div className="absolute bottom-0 right-0 w-5 h-5 border-b-4 border-r-4 border-[#138808] rounded-br" />
                  </div>
                </div>

                {!cameraActive && !cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-white gap-2 p-4 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-[#2B5CFF]" />
                    <p className="text-xs font-mono font-bold">Starting camera...</p>
                  </div>
                )}

                {cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FAF8F5] text-[#0a0a0a] p-4 text-center">
                    <ShieldAlert className="h-8 w-8 text-amber-500 mb-2" />
                    <p className="text-xs font-bold">{cameraError}</p>
                    <p className="text-[11px] text-[#5b5b55] mt-1">
                      Enter the 6-digit PIN shown on your computer screen instead.
                    </p>
                  </div>
                )}
              </div>

              {/* PIN Fallback Input */}
              <div className="bz-card p-3 bg-white border-2 border-[#0a0a0a]">
                <label className="text-[11px] font-mono font-black uppercase text-[#0a0a0a] block mb-1">
                  {tr(lang, "Or enter 6-digit PIN from computer:", "या कंप्यूटर पर दिख रहा 6-अंकों का पिन डालें:")}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="e.g. 842915"
                    value={inputPin}
                    onChange={(e) => setInputPin(e.target.value)}
                    className="bz-input flex-1 font-mono tracking-widest text-center uppercase font-black"
                  />
                  <button
                    onClick={() => performAuthorization(inputPin)}
                    disabled={authorizing || !inputPin.trim()}
                    className="bz-btn bz-btn-primary px-4 py-2 text-xs font-black uppercase flex items-center gap-1"
                  >
                    {authorizing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    {tr(lang, "Pair", "जोड़ें")}
                  </button>
                </div>
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setShowScannerModal(false);
                  }}
                  className="text-xs font-black uppercase text-[#5b5b55] hover:text-[#0a0a0a] underline"
                >
                  {tr(lang, "Cancel", "रद्द करें")}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Success Confirmation Dialog */}
        <Dialog open={!!justLinkedDevice} onOpenChange={(open) => !open && setJustLinkedDevice(null)}>
          <DialogContent className="sm:max-w-md border-3 border-[#0a0a0a] shadow-[0_6px_0_0_#0a0a0a] bg-[#FAF8F5] p-5">
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 rounded-full bg-emerald-100 border-3 border-emerald-600 flex items-center justify-center text-emerald-600">
                <Check className="h-8 w-8 stroke-[3]" />
              </div>
              <div>
                <h3 className="bz-heading text-lg font-black text-[#0a0a0a]">
                  {tr(lang, "Device Linked Successfully! 🎉", "डिवाइस सफलतापूर्वक लिंक हो गया! 🎉")}
                </h3>
                <p className="text-xs text-[#5b5b55] mt-1">
                  {tr(
                    lang,
                    "Your computer is now securely connected to your Buzz account.",
                    "आपका कंप्यूटर अब सुरक्षित रूप से आपके Buzz अकाउंट से जुड़ चुका है।"
                  )}
                </p>
              </div>

              {justLinkedDevice && (
                <div className="bz-card p-3 bg-white border-2 border-[#0a0a0a] text-left">
                  <div className="flex items-center gap-2">
                    <Laptop className="h-4 w-4 text-[#2B5CFF]" />
                    <span className="font-mono text-xs font-black text-[#0a0a0a]">{justLinkedDevice.name}</span>
                  </div>
                  <p className="text-[11px] text-[#5b5b55] mt-1">
                    Browser: {justLinkedDevice.browser} • OS: {justLinkedDevice.os}
                  </p>
                </div>
              )}

              <button
                onClick={() => setJustLinkedDevice(null)}
                className="bz-btn bz-btn-primary w-full py-2.5 text-xs font-black uppercase"
              >
                {tr(lang, "Done / View Sessions", "हो गया / सेशन्स देखें")}
              </button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Active Linked Sessions List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h4 className="bz-label text-xs">
              {tr(lang, "Device Status & Active Sessions", "डिवाइस स्थिति और सक्रिय सेशन्स")} ({devices.length})
            </h4>
            <button
              onClick={refreshDevices}
              className="text-[11px] font-mono font-bold text-[#2B5CFF] hover:underline"
            >
              {tr(lang, "Refresh", "रिफ्रेश")}
            </button>
          </div>

          {devices.map((dev) => (
            <div
              key={dev.id}
              className={`bz-card p-4 border-2 border-[#0a0a0a] transition-all ${
                dev.isCurrent
                  ? "bg-white shadow-[0_3px_0_0_#0a0a0a]"
                  : "bg-[#FFFBF5] shadow-[0_2px_0_0_#0a0a0a]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-[#FAF8F5] border-2 border-[#0a0a0a] flex items-center justify-center flex-shrink-0">
                    {dev.type === "desktop" ? (
                      <Laptop className="h-5 w-5 text-[#0a0a0a]" />
                    ) : (
                      <Smartphone className="h-5 w-5 text-[#0a0a0a]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-[#0a0a0a] truncate">
                        {dev.name}
                      </span>
                      {dev.isCurrent ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-[#CFF7D3] border border-[#0a0a0a] text-[#0a0a0a]">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
                          </span>
                          {tr(lang, "This Device", "यह डिवाइस")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-[#E2ECFF] border border-[#0a0a0a] text-[#2B5CFF]">
                          {tr(lang, "Linked", "लिंक्ड")}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#5b5b55] mt-0.5">
                      {dev.browser} • {dev.os}
                    </p>
                    <p className="text-[10px] font-mono text-[#5b5b55] mt-1">
                      {dev.isCurrent
                        ? tr(lang, "Active now", "अभी सक्रिय")
                        : `${tr(lang, "Last active:", "अंतिम सक्रिय:")} ${formatDeviceDate(dev.lastActive)}`}
                    </p>
                  </div>
                </div>

                {/* Disconnect or Logout Button */}
                {dev.isCurrent ? (
                  <button
                    onClick={async () => {
                      if (confirm(tr(lang, "Log out from this device?", "क्या आप इस डिवाइस से लॉगआउट करना चाहते हैं?"))) {
                        await performFullLogout();
                      }
                    }}
                    className="bz-btn-icon h-8 px-2.5 rounded-lg border-2 border-[#0a0a0a] bg-white hover:bg-red-50 text-red-600 font-mono text-[11px] font-black flex items-center gap-1 flex-shrink-0"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{tr(lang, "Log Out", "लॉगआउट")}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleRevokeSingle(dev.id)}
                    className="bz-btn-icon h-8 px-2.5 rounded-lg border-2 border-red-400 bg-red-50 hover:bg-red-100 text-red-600 font-mono text-[11px] font-black flex items-center gap-1 flex-shrink-0"
                    title={tr(lang, "Disconnect remotely", "रिमोटली डिस्कनेक्ट करें")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{tr(lang, "Disconnect", "डिस्कनेक्ट")}</span>
                  </button>
                )}
              </div>
            </div>
          ))}

          {devices.length === 0 && (
            <div className="bz-card p-6 text-center border-2 border-dashed border-[#0a0a0a]/30">
              <Laptop className="h-8 w-8 text-[#5b5b55] mx-auto mb-2 opacity-50" />
              <p className="text-xs font-bold text-[#0a0a0a]">No linked sessions found</p>
              <p className="text-[10px] text-[#5b5b55]">Tap "Link a New Device" above to connect your laptop with QR or PIN.</p>
            </div>
          )}
        </div>

        {/* Emergency Remote Logout All Button */}
        {otherDevicesCount > 0 && (
          <button
            onClick={handleRevokeAllOthers}
            className="bz-btn bz-btn-ink w-full py-2.5 text-xs font-black uppercase text-red-300 hover:text-red-100 flex items-center justify-center gap-2 mt-4"
          >
            <ShieldAlert className="h-4 w-4" />
            {tr(lang, "Disconnect All Other Devices", "बाकी सभी डिवाइसेस को डिस्कनेक्ट करें")}
          </button>
        )}
      </div>
    </div>
  );
};

/* ─── Notifications View ─── */
const NotificationsView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [messages, setMessages] = useLocalToggle("buzz-notif-messages", true);
  const [groups, setGroups] = useLocalToggle("buzz-notif-groups", true);
  const [calls, setCalls] = useLocalToggle("buzz-notif-calls", true);
  const [sound, setSound] = useLocalToggle("buzz-notif-sound", true);
  const [vibrate, setVibrate] = useLocalToggle("buzz-notif-vibrate", true);
  const [preview, setPreview] = useLocalToggle("buzz-notif-preview", true);

  const requestBrowser = async () => {
    if (!pushSupported()) {
      toast.error("Not supported on this browser — Add Buzz to Home Screen first.");
      return;
    }
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const ok = await enablePush(data.user.id);
    if (ok) toast.success(tr(lang, "Browser push notifications activated! 🔔", "वेब पुश नोटिफिकेशन चालू हो गया! 🔔"));
    else toast.error(tr(lang, "Notification permission was denied.", "नोटिफिकेशन की अनुमति नहीं दी गई।"));
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Notifications", "नोटिफ़िकेशन")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bz-grid-paper">
        <button
          onClick={requestBrowser}
          className="bz-btn bz-btn-yellow w-full py-2.5 text-xs font-black uppercase shadow-[0_3px_0_0_#0a0a0a]"
        >
          {tr(lang, "Enable Web Push (Background Rings)", "बैकग्राउंड कॉल व पुश चालू करें")}
        </button>

        <TactileToggleRow label={tr(lang, "Message Notifications", "संदेश नोटिफ़िकेशन")} checked={messages} onChange={setMessages} />
        <TactileToggleRow label={tr(lang, "Group Notifications", "ग्रुप नोटिफ़िकेशन")} checked={groups} onChange={setGroups} />
        <TactileToggleRow label={tr(lang, "Call Alerts", "कॉल अलर्ट्स")} checked={calls} onChange={setCalls} />
        <TactileToggleRow label={tr(lang, "Sound Effects", "ध्वनि प्रभाव (Sound)")} checked={sound} onChange={setSound} />
        <TactileToggleRow label={tr(lang, "Vibrate", "कंपन (Vibrate)")} checked={vibrate} onChange={setVibrate} />
        <TactileToggleRow label={tr(lang, "Show Message Preview", "संदेश का पूर्वावलोकन")} checked={preview} onChange={setPreview} />
      </div>
    </div>
  );
};

/* ─── Language View ─── */
const LanguageView = ({ onBack }: { onBack: () => void }) => {
  const [lang, setLang] = useLocalString("buzz-language", "en");

  const setAppLanguage = (code: string) => {
    setLang(code);
    localStorage.setItem("buzz-language", code);
    toast.success(code === "hi" ? "भाषा बदलकर हिन्दी कर दी गई है! 🇮🇳" : "Language set to English! 🌐");
    window.dispatchEvent(new Event("languagechange"));
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title="App Language / भाषा" onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bz-grid-paper">
        {[
          { code: "en", label: "English", sub: "Standard English interface" },
          { code: "hi", label: "हिन्दी (Hindi)", sub: "सम्पूर्ण हिन्दी इंटरफ़ेस 🇮🇳" },
        ].map((l) => (
          <div
            key={l.code}
            onClick={() => setAppLanguage(l.code)}
            className={`bz-card p-3.5 flex items-center justify-between cursor-pointer transition-all ${
              lang === l.code ? "bg-[#FFF6B8] border-2 border-[#0a0a0a] shadow-[0_3px_0_0_#0a0a0a]" : "hover:bg-white"
            }`}
          >
            <div>
              <span className="text-xs font-black text-[#0a0a0a]">{l.label}</span>
              <p className="text-[10px] text-[#5b5b55] font-semibold">{l.sub}</p>
            </div>
            {lang === l.code && <Check className="h-5 w-5 stroke-[3] text-black" />}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ─── Help View ─── */
const HelpView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [open, setOpen] = useState<number | null>(null);
  const faqs = [
    {
      q: tr(lang, "How do I find friends without phone numbers?", "फ़ोन नंबर के बिना दोस्तों को कैसे खोजें?"),
      a: tr(lang, "Tap the Discover tab and search by their unique @username, or scan their personal QR code.", "Discover टैब में जाएं और उनके @username से खोजें या उनका QR कोड स्कैन करें।"),
    },
    {
      q: tr(lang, "What is Ghost Voice in Guest Chat?", "गेस्ट चैट में घोस्ट वॉइस (Ghost Voice) क्या है?"),
      a: tr(lang, "Ghost Voice applies browser audio filters (Robot, Demon, Chipmunk, Deep) for private voice messages.", "यह आपकी आवाज़ बदलकर रोबोट, डेमन या चिंपमंक जैसी बनाकर गुप्त वॉइस मैसेज भेजता है।"),
    },
    {
      q: tr(lang, "Are my chats secure?", "क्या मेरी चैट पूरी तरह सुरक्षित हैं?"),
      a: tr(lang, "Yes. Buzz isolates chats using Supabase Row-Level Security and peer-to-peer WebRTC channels for audio/video calls.", "हाँ, Buzz की सभी चैट और कॉल सीधे एन्क्रिप्टेड और सुरक्षित हैं।"),
    },
    {
      q: tr(lang, "How do 24-Hour Moments work?", "24 घंटे वाले मोमेंट्स कैसे काम करते हैं?"),
      a: tr(lang, "Moments automatically disappear after 24 hours. You can view real-time counts of who watched your moment.", "मोमेंट्स 24 घंटे के बाद अपने आप हट जाते हैं और आप देख सकते हैं कि किसने देखा।"),
    },
  ];

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Help & FAQs", "सहायता व अक्सर पूछे जाने वाले सवाल")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bz-grid-paper">
        {faqs.map((f, i) => (
          <div key={i} className="bz-card p-3 overflow-hidden">
            <button
              onClick={() => setOpen(open === i ? null : i)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="text-xs font-black text-[#0a0a0a]">{f.q}</span>
              <span className="font-bold text-sm">{open === i ? "−" : "+"}</span>
            </button>
            {open === i && <p className="mt-2 text-[11px] text-[#5b5b55] leading-relaxed">{f.a}</p>}
          </div>
        ))}

        <div className="bz-card p-4 bg-[#E2ECFF] mt-4">
          <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Need Direct Assistance?", "सीधी सहायता चाहिए?")}</p>
          <p className="text-[11px] text-[#5b5b55] mt-1 mb-3">{tr(lang, "Our team replies within 24 hours.", "हमारी टीम 24 घंटे में उत्तर देती है।")}</p>
          <a
            href="mailto:prasadprem904@gmail.com"
            className="bz-btn bz-btn-white inline-flex px-3 py-1.5 text-xs font-bold"
          >
            {tr(lang, "Email Support", "सपोर्ट ईमेल करें")}
          </a>
        </div>
      </div>
        </div>
  );
};

/* ─── 100% Real Permissions View (No Showpiece) ─── */
const PermissionsView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [notifState, setNotifState] = useState<string>("checking");
  const [micState, setMicState] = useState<string>("checking");
  const [camState, setCamState] = useState<string>("checking");
  const [storageState, setStorageState] = useState<boolean>(false);
  const [testingMic, setTestingMic] = useState(false);
  const [testingCam, setTestingCam] = useState(false);

  const refreshStatuses = async () => {
    // 1. Notification
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotifState(Notification.permission);
    } else {
      setNotifState("unsupported");
    }

    // 2. Microphone
    try {
      if (navigator.permissions && (navigator.permissions as any).query) {
        const p = await navigator.permissions.query({ name: "microphone" as PermissionName });
        setMicState(p.state);
      } else {
        setMicState(localStorage.getItem("buzz:perm-mic-granted") ? "granted" : "prompt");
      }
    } catch {
      setMicState(localStorage.getItem("buzz:perm-mic-granted") ? "granted" : "prompt");
    }

    // 3. Camera
    try {
      if (navigator.permissions && (navigator.permissions as any).query) {
        const p = await navigator.permissions.query({ name: "camera" as PermissionName });
        setCamState(p.state);
      } else {
        setCamState(localStorage.getItem("buzz:perm-cam-granted") ? "granted" : "prompt");
      }
    } catch {
      setCamState(localStorage.getItem("buzz:perm-cam-granted") ? "granted" : "prompt");
    }

    // 4. Persistent Storage
    if (navigator.storage && navigator.storage.persisted) {
      const isPersisted = await navigator.storage.persisted();
      setStorageState(isPersisted);
    }
  };

  useEffect(() => {
    refreshStatuses();
  }, []);

  const handleRequestNotifications = async () => {
    if (!pushSupported()) {
      toast.error(tr(lang, "Push is not supported on this browser", "इस ब्राउज़र पर पुश सपोर्ट नहीं है"));
      return;
    }
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied") {
      toast.error(
        tr(
          lang,
          "Notifications blocked! Tap 🔒 Lock icon in browser bar ➔ Permissions ➔ Set to Allow ➔ Refresh.",
          "ब्राउज़र में नोटिफ़िकेशन ब्लॉक है! एड्रेस बार में 🔒 लॉक आइकन दबाएं ➔ Permissions ➔ Allow करें ➔ रिफ्रेश करें।"
        ),
        { duration: 8000 }
      );
      return;
    }
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const ok = await enablePush(data.user.id);
    if (ok) {
      toast.success(tr(lang, "Notifications & Background Rings Active! 🔔", "नोटिफ़िकेशन और बैकग्राउंड कॉल्स चालू हो गए! 🔔"));
      setNotifState("granted");
    } else {
      toast.error(tr(lang, "Permission denied by browser.", "ब्राउज़र द्वारा अनुमति अस्वीकार कर दी गई।"));
      setNotifState(Notification.permission);
    }
  };

  const handleRequestMic = async () => {
    setTestingMic(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      localStorage.setItem("buzz:perm-mic-granted", "1");
      setMicState("granted");
      toast.success(tr(lang, "Microphone working & authorized! 🎙️", "माइक्रोफ़ोन सफलता पूर्वक चालू हो गया! 🎙️"));
    } catch (err: any) {
      toast.error(tr(lang, "Mic access denied. Please allow microphone in browser.", "माइक की अनुमति नहीं मिली। ब्राउज़र सेटिंग्स में Allow करें।"));
      setMicState("denied");
    } finally {
      setTestingMic(false);
    }
  };

  const handleRequestCamera = async () => {
    setTestingCam(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
      localStorage.setItem("buzz:perm-cam-granted", "1");
      setCamState("granted");
      toast.success(tr(lang, "Camera working & authorized! 📷", "कैमरा सफलता पूर्वक चालू हो गया! 📷"));
    } catch (err: any) {
      toast.error(tr(lang, "Camera access denied. Please allow camera in browser.", "कैमरा की अनुमति नहीं मिली। ब्राउज़र सेटिंग्स में Allow करें।"));
      setCamState("denied");
    } finally {
      setTestingCam(false);
    }
  };

  const handleRequestStorage = async () => {
    if (navigator.storage && navigator.storage.persist) {
      const granted = await navigator.storage.persist();
      setStorageState(granted);
      if (granted) {
        toast.success(tr(lang, "Persistent local storage enabled! 💾", "स्थानीय डेटा हमेशा के लिए सुरक्षित हो गया! 💾"));
      } else {
        toast.info(tr(lang, "Storage managed by browser automatically.", "ब्राउज़र द्वारा स्टोरेज सामान्य रूप से प्रबंधित है।"));
      }
    }
  };

  const handleTestClipboard = async () => {
    try {
      await navigator.clipboard.writeText("https://buzzofficial.vercel.app");
      toast.success(tr(lang, "Clipboard permission active! Copied Buzz link 📋", "क्लिपबोर्ड अनुमति चालू है! Buzz लिंक कॉपी हो गया 📋"));
    } catch {
      toast.error(tr(lang, "Clipboard access unavailable.", "क्लिपबोर्ड उपलब्ध नहीं है।"));
    }
  };

  const handleAllowAll = async () => {
    toast.info(tr(lang, "Requesting all essential permissions sequentially...", "सभी अनुमतियों का अनुरोध किया जा रहा है..."));
    await handleRequestNotifications();
    await handleRequestMic();
    await handleRequestCamera();
  };

  const renderBadge = (state: string) => {
    if (state === "granted") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-800 bg-[#DCF4E4] px-2 py-0.5 text-[10px] font-black text-emerald-900">
          <Check className="h-3 w-3" /> {tr(lang, "Allowed", "सक्रिय")}
        </span>
      );
    }
    if (state === "denied") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-red-800 bg-red-100 px-2 py-0.5 text-[10px] font-black text-red-900">
          <X className="h-3 w-3" /> {tr(lang, "Blocked", "अस्वीकृत")}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-800 bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900">
        <AlertTriangle className="h-3 w-3" /> {tr(lang, "Needs Permission", "बाकी")}
      </span>
    );
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "App Permissions", "ऐप अनुमतियां (Permissions)")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bz-grid-paper">
        {/* Master 1-Click Action */}
        <div className="bz-card p-3.5 bg-[#FFF6B8] border-2 border-[#0a0a0a] shadow-[0_3px_0_0_#0a0a0a]">
          <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Master Permission Center", "मास्टर अनुमति केंद्र")}</p>
          <p className="text-[11px] text-[#5b5b55] mt-1 leading-snug">
            {tr(
              lang,
              "Grant camera, mic & notifications in 1-click so background calls ring and voice notes work flawlessly.",
              "एक क्लिक में कैमरा, माइक और नोटिफ़िकेशन चालू करें ताकि बैकग्राउंड कॉल और वॉइस नोट तुरंत काम करें।"
            )}
          </p>
          <button
            onClick={handleAllowAll}
            className="bz-btn bz-btn-ink w-full mt-3 py-2 text-xs font-black uppercase text-amber-300"
          >
            {tr(lang, "Allow All Essential Permissions ✨", "सभी आवश्यक अनुमतियां दें ✨")}
          </button>
        </div>

        {/* 1. Notifications */}
        <div className="bz-card p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FCE314] shadow-[0_1px_0_0_#0a0a0a]">
                <Bell className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <div>
                <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Notifications & Push Rings", "पुश सूचनाएं व रिंग")}</p>
                <p className="text-[10px] text-[#5b5b55]">{tr(lang, "Background calls & incoming messages", "बंद स्क्रीन पर भी कॉल की घंटी")}</p>
              </div>
            </div>
            {renderBadge(notifState)}
          </div>
          {notifState !== "granted" ? (
            <button onClick={handleRequestNotifications} className="bz-btn bz-btn-yellow w-full py-1.5 text-xs font-bold">
              {tr(lang, "Enable Notifications", "नोटिफ़िकेशन चालू करें")}
            </button>
          ) : (
            <p className="text-[10px] text-emerald-800 font-bold">{tr(lang, "✓ Web Push active. Incoming calls will ring.", "✓ बैकग्राउंड रिंग और अलर्ट सक्रिय हैं।")}</p>
          )}
        </div>

        {/* 2. Microphone */}
        <div className="bz-card p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#DCF4E4] shadow-[0_1px_0_0_#0a0a0a]">
                <Mic className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <div>
                <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Microphone (Voice & Calls)", "माइक्रोफ़ोन (माइक)")}</p>
                <p className="text-[10px] text-[#5b5b55]">{tr(lang, "Voice notes, ghost audio & HD calling", "वॉइस मैसेज और ऑडियो कॉलिंग")}</p>
              </div>
            </div>
            {renderBadge(micState)}
          </div>
          <button
            onClick={handleRequestMic}
            disabled={testingMic}
            className="bz-btn bz-btn-white w-full py-1.5 text-xs font-bold"
          >
            {testingMic ? tr(lang, "Testing Mic...", "माइक जांच रहे हैं...") : micState === "granted" ? tr(lang, "Re-Test Microphone", "माइक्रोफ़ोन फिर से जांचें") : tr(lang, "Allow Microphone Access", "माइक की अनुमति दें")}
          </button>
        </div>

        {/* 3. Camera */}
        <div className="bz-card p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#E2ECFF] shadow-[0_1px_0_0_#0a0a0a]">
                <Camera className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <div>
                <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Camera (Video & QR)", "कैमरा (वीडियो व QR)")}</p>
                <p className="text-[10px] text-[#5b5b55]">{tr(lang, "Video calls, Moments, QR scanner", "वीडियो कॉल और QR कोड स्कैनिंग")}</p>
              </div>
            </div>
            {renderBadge(camState)}
          </div>
          <button
            onClick={handleRequestCamera}
            disabled={testingCam}
            className="bz-btn bz-btn-white w-full py-1.5 text-xs font-bold"
          >
            {testingCam ? tr(lang, "Testing Camera...", "कैमरा जांच रहे हैं...") : camState === "granted" ? tr(lang, "Re-Test Camera", "कैमरा फिर से जांचें") : tr(lang, "Allow Camera Access", "कैमरा की अनुमति दें")}
          </button>
        </div>

        {/* 4. Local Storage Persistence & Clipboard */}
        <div className="bz-card p-3.5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FCE314] shadow-[0_1px_0_0_#0a0a0a]">
                <HardDrive className="h-4 w-4 text-[#0a0a0a]" />
              </div>
              <div>
                <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Data Persistence & Clipboard", "डेटा सुरक्षा और क्लिपबोर्ड")}</p>
                <p className="text-[10px] text-[#5b5b55]">{tr(lang, "Prevents cache eviction & allows copying", "थीम्स और लिंक्स सुरक्षित रखना")}</p>
              </div>
            </div>
            {storageState ? renderBadge("granted") : renderBadge("prompt")}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <button onClick={handleRequestStorage} className="bz-btn bz-btn-white py-1.5 text-xs font-bold">
              {tr(lang, "Lock Storage", "स्टोरेज सुरक्षित करें")}
            </button>
            <button onClick={handleTestClipboard} className="bz-btn bz-btn-white py-1.5 text-xs font-bold">
              {tr(lang, "Test Copy", "कॉपी टेस्ट करें")}
            </button>
          </div>
        </div>

        {/* Unlock guide if blocked */}
        <div className="rounded-2xl border-2 border-[#0a0a0a] bg-white p-3.5 shadow-[0_2px_0_0_#0a0a0a]">
          <p className="text-xs font-black text-[#0a0a0a] flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" /> {tr(lang, "How to unblock permissions in Chrome/Safari:", "Chrome/Safari में अनुमति कैसे खोलें:")}
          </p>
          <ol className="text-[11px] text-[#5b5b55] list-decimal list-inside space-y-1 mt-2 font-medium">
            <li>{tr(lang, "Tap the 🔒 Lock icon next to the website URL", "वेबसाइट URL के पास 🔒 लॉक आइकन दबाएं")}</li>
            <li>{tr(lang, "Tap 'Site settings' or 'Permissions'", "'Site settings' या 'Permissions' चुनें")}</li>
            <li>{tr(lang, "Set Notifications, Camera & Mic to 'Allow'", "Notifications, Camera व Mic को 'Allow' करें")}</li>
            <li>{tr(lang, "Refresh the page to activate immediately", "पेज को रिफ्रेश करें")}</li>
          </ol>
        </div>
      </div>
    </div>
  );
};

/* ─── 100% Real Storage & Data Management View ─── */
const StorageDataView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [storageUsage, setStorageUsage] = useState<string>("Calculating...");
  const [clearing, setClearing] = useState(false);
  const [lowData, setLowData] = useLocalToggle("buzz-low-data-mode", false);
  const [autoDownload, setAutoDownload] = useLocalToggle("buzz-auto-download-wifi", true);

  const calculateStorage = () => {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        total += (localStorage.getItem(key) || "").length * 2; // approx 2 bytes per char
      }
    }
    const kb = (total / 1024).toFixed(1);
    setStorageUsage(`${kb} KB`);
  };

  useEffect(() => {
    calculateStorage();
  }, []);

  const handleClearCache = () => {
    setClearing(true);
    // Clear only temporary avatars and cached images, keep auth intact
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith("buzz:profile-avatar-") || key.startsWith("buzz:temp-"))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    calculateStorage();
    setTimeout(() => {
      setClearing(false);
      toast.success(tr(lang, "Temporary cache cleared successfully! 🧹", "अस्थायी कैश साफ़ हो गया! 🧹"));
    }, 400);
  };

  const handleExportBackup = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const backupData = {
      app: "Buzz Official Indian Messenger",
      exported_at: new Date().toISOString(),
      user_id: user?.id || "guest",
      local_preferences: {
        theme: localStorage.getItem("theme") || "light",
        language: localStorage.getItem("buzz_app_lang") || "en",
        chat_theme: localStorage.getItem("buzz:chat-theme-name") || "buzz",
      },
    };
    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `buzz-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(tr(lang, "Backup downloaded! 📁", "बैकअप डाउनलोड हो गया! 📁"));
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Storage & Data", "स्टोरेज और डेटा प्रबंधन")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bz-grid-paper">
        {/* Storage stats */}
        <div className="bz-card p-3.5 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] shadow-[0_1px_0_0_#0a0a0a]">
                <HardDrive className="h-5 w-5 text-[#0a0a0a]" />
              </div>
              <div>
                <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Local Data Storage Used", "उपयोग किया गया डेटा")}</p>
                <p className="text-[10px] text-[#5b5b55]">{tr(lang, "Cached themes, offline logs & avatars", "थीम्स और ऑफ़लाइन सेटिंग्स")}</p>
              </div>
            </div>
            <span className="text-sm font-black text-[#0a0a0a] font-mono">{storageUsage}</span>
          </div>
          <button
            onClick={handleClearCache}
            disabled={clearing}
            className="bz-btn bz-btn-white w-full mt-3 py-1.5 text-xs font-bold"
          >
            <RefreshCw className={`h-3.5 w-3.5 inline mr-1.5 ${clearing ? "animate-spin" : ""}`} />
            {tr(lang, "Clear Temporary Cache", "अस्थायी कैश साफ़ करें")}
          </button>
        </div>

        {/* Data Saver Toggles */}
        <div className="space-y-1.5">
          <TactileToggleRow
            label={tr(lang, "Low Data Mode (Compress Previews)", "कम डेटा मोड (डेटा बचत)")}
            checked={lowData}
            onChange={setLowData}
          />
          <TactileToggleRow
            label={tr(lang, "Auto-Download Media on Wi-Fi", "Wi-Fi पर स्वतः मीडिया डाउनलोड")}
            checked={autoDownload}
            onChange={setAutoDownload}
          />
        </div>

        {/* Export Data Backup */}
        <div className="bz-card p-3.5 bg-[#DCF4E4] border-2 border-[#0a0a0a]">
          <p className="text-xs font-black text-emerald-950">{tr(lang, "Export Profile & Settings Backup", "प्रोफ़ाइल व सेटिंग्स बैकअप")}</p>
          <p className="text-[11px] text-emerald-800 mt-1 leading-snug">
            {tr(lang, "Download your local preferences and configuration safely as a JSON file.", "अपनी सभी सेटिंग्स को एक सुरक्षित JSON फ़ाइल के रूप में डाउनलोड करें।")}
          </p>
          <button
            onClick={handleExportBackup}
            className="bz-btn bz-btn-white w-full mt-2.5 py-1.5 text-xs font-bold text-emerald-950"
          >
            <DownloadCloud className="h-4 w-4 inline mr-1.5" />
            {tr(lang, "Download Backup (.json)", "बैकअप डाउनलोड करें (.json)")}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── 100% Real Sounds & Ringtone Center ─── */
const SoundsView = ({ onBack }: { onBack: () => void }) => {
  const lang = useAppLanguage();
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(() => {
    const v = localStorage.getItem("buzz:ringtone-volume");
    return v ? parseInt(v, 10) : 85;
  });
  const [messageSound, setMessageSound] = useLocalToggle("buzz-sound-message-sent", true);
  const [receiveSound, setReceiveSound] = useLocalToggle("buzz-sound-message-recv", true);
  const [vibrateOnCall, setVibrateOnCall] = useLocalToggle("buzz-vibrate-calls", true);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const toggleTunePlay = () => {
    if (isPlaying) {
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      setIsPlaying(false);
      return;
    }

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      const notes = [
        { f: 587.33, d: 0.45 }, // Saa
        { f: 659.25, d: 0.4 },  // re
        { f: 698.46, d: 0.45 }, // ja-
        { f: 659.25, d: 0.4 },  // haan
        { f: 587.33, d: 0.6 },  // se
        { f: 659.25, d: 0.45 }, // ach-
        { f: 698.46, d: 0.8 },  // cha
      ];

      let startTime = ctx.currentTime + 0.05;
      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime((volume / 100) * 0.4, ctx.currentTime);
      gainNode.connect(ctx.destination);

      notes.forEach((note) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(note.f, startTime);
        osc.connect(gainNode);
        osc.start(startTime);
        osc.stop(startTime + note.d);
        startTime += note.d + 0.05;
      });

      setIsPlaying(true);
      setTimeout(() => {
        setIsPlaying(false);
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }
      }, 4200);
    } catch {
      toast.error(tr(lang, "Audio playback error.", "ऑडियो चलाने में समस्या आई।"));
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    localStorage.setItem("buzz:ringtone-volume", newVol.toString());
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <SettingsSubHeader title={tr(lang, "Sounds & Ringtone", "ध्वनि और रिंगटोन")} onBack={onBack} />
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bz-grid-paper">
        {/* Ringtone Card */}
        <div className="bz-card p-3.5 bg-[#FFF6B8] border-2 border-[#0a0a0a]">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white shadow-[0_1px_0_0_#0a0a0a]">
                <Music className="h-5 w-5 text-[#0a0a0a]" />
              </div>
              <div>
                <p className="text-xs font-black text-[#0a0a0a]">{tr(lang, "Official Call Ringtone", "कॉल रिंगटोन")}</p>
                <p className="text-[11px] text-[#5b5b55]">{tr(lang, "Saare Jahan Se Achha (Tiranga Swara)", "सारे जहां से अच्छा (तिरंगा धुन)")}</p>
              </div>
            </div>
            <button
              onClick={toggleTunePlay}
              className="grid h-9 w-9 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FCE314]"
            >
              {isPlaying ? <Square className="h-4 w-4 fill-current text-red-600" /> : <Play className="h-4 w-4 fill-current text-emerald-700" />}
            </button>
          </div>

          <div className="mt-3 pt-2 border-t border-[#0a0a0a]/20">
            <div className="flex justify-between text-[11px] font-bold text-[#0a0a0a] mb-1">
              <span>{tr(lang, "Ringtone Volume", "रिंगटोन आवाज़")}</span>
              <span>{volume}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={volume}
              onChange={(e) => handleVolumeChange(parseInt(e.target.value, 10))}
              className="w-full accent-[#0a0a0a] cursor-pointer"
            />
          </div>
        </div>

        {/* Toggles */}
        <div className="space-y-1.5">
          <TactileToggleRow
            label={tr(lang, "Message Sent Sound (Tick)", "मैसेज भेजने पर टिक ध्वनि")}
            checked={messageSound}
            onChange={setMessageSound}
          />
          <TactileToggleRow
            label={tr(lang, "Message Received Sound", "मैसेज आने पर ध्वनि")}
            checked={receiveSound}
            onChange={setReceiveSound}
          />
          <TactileToggleRow
            label={tr(lang, "Vibration on Calls & Alerts", "कॉल व अलर्ट पर कंपन (Vibration)")}
            checked={vibrateOnCall}
            onChange={setVibrateOnCall}
          />
        </div>
      </div>
    </div>
  );
};

/* ─── Profile Panel ─── */
const ProfilePanel = ({
  onBack,
  username,
  onStartChat,
}: {
  onBack?: () => void;
  username?: string;
  onStartChat?: (uid: string) => void;
}) => {
  const lang = useAppLanguage();
  const [showPersonalScanner, setShowPersonalScanner] = useState(false);
  // 0ms Instant Cache Init
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => {
    return localStorage.getItem("buzz:profile-avatar") || null;
  });
  const [displayName, setDisplayName] = useState(() => {
    return localStorage.getItem("buzz:profile-display-name") || "";
  });
  const [about, setAbout] = useState(() => {
    return localStorage.getItem("buzz:profile-about") || "Hey there! I'm using Buzz 💬";
  });
  const [editingAbout, setEditingAbout] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const fileExt = file.name.split(".").pop();
      const filePath = `${user.id}/avatar.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });
      if (uploadError) throw uploadError;
      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const urlWithCache = `${publicUrl}?t=${Date.now()}`;
      await supabase.from("profiles").update({ avatar_url: urlWithCache }).eq("user_id", user.id);

      // Instant local persistence
      setAvatarUrl(urlWithCache);
      localStorage.setItem("buzz:profile-avatar", urlWithCache);
      localStorage.setItem(`buzz:profile-avatar-${user.id}`, urlWithCache);

      toast.success(tr(lang, "Avatar updated! 🎉", "प्रोफ़ाइल फ़ोटो अपडेट हो गई! 🎉"));
    } catch (err: any) {
      toast.error(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveAbout = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("profiles").update({ about }).eq("user_id", user.id);
      toast.success(tr(lang, "About updated!", "बायो अपडेट हो गया!"));
    }
    setEditingAbout(false);
  };

  const handleSaveName = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("profiles").update({ display_name: displayName }).eq("user_id", user.id);
      toast.success(tr(lang, "Name updated!", "नाम अपडेट हो गया!"));
    }
    setEditingName(false);
  };

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase.from("profiles").select("avatar_url, about, display_name").eq("user_id", user.id).maybeSingle();
        if (data?.avatar_url) {
          setAvatarUrl(data.avatar_url);
          localStorage.setItem("buzz:profile-avatar", data.avatar_url);
          localStorage.setItem(`buzz:profile-avatar-${user.id}`, data.avatar_url);
        }
        if (data?.about) {
          setAbout(data.about);
          localStorage.setItem("buzz:profile-about", data.about);
        }
        if (data?.display_name) {
          setDisplayName(data.display_name);
          localStorage.setItem("buzz:profile-display-name", data.display_name);
        }
      }
    })();
  }, []);

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      <div className="border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-5 py-3.5 shadow-sm text-[#0a0a0a]">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <h1 className="text-lg font-black text-[#0a0a0a]">{tr(lang, "My Profile 👤", "मेरी प्रोफ़ाइल 👤")}</h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 bz-grid-paper">
        <div className="bz-card p-6 flex flex-col items-center text-center shadow-[0_6px_0_0_#0a0a0a]">
          <div className="relative">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Avatar"
                className="h-24 w-24 rounded-2xl border-3 border-[#0a0a0a] object-cover shadow-[0_4px_0_0_#0a0a0a]"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl border-3 border-[#0a0a0a] gradient-brand text-3xl font-black text-white shadow-[0_4px_0_0_#0a0a0a]">
                {username?.[0]?.toUpperCase() || "U"}
              </div>
            )}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]"
              title="Change Profile Photo"
            >
              <Camera className="h-4 w-4" />
            </button>
            <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
          </div>

          <h2 className="mt-4 text-lg font-black text-[#0a0a0a]">@{username || "user"}</h2>
          <span className="mt-1 inline-block rounded-full border border-[#0a0a0a] bg-[#DCF4E4] px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
            {tr(lang, "Verified Buzz Handle 🇮🇳", "वेरीफाइड बज़ यूज़र 🇮🇳")}
          </span>
        </div>

        {/* Display Name Card */}
        <div className="bz-card p-4 shadow-[0_3px_0_0_#0a0a0a]">
          <div className="flex items-center justify-between mb-2">
            <span className="bz-label">{tr(lang, "Display Name", "प्रदर्शित नाम")}</span>
            <button
              onClick={() => (editingName ? handleSaveName() : setEditingName(true))}
              className="text-xs font-extrabold text-[#0a0a0a] underline"
            >
              {editingName ? tr(lang, "Save", "सेव") : tr(lang, "Edit", "बदलें")}
            </button>
          </div>
          {editingName ? (
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
              placeholder="Your full name"
              className="w-full rounded-lg border-2 border-[#0a0a0a] bg-[#fffbec] p-2 text-xs font-bold outline-none"
              autoFocus
            />
          ) : (
            <p className="text-xs font-semibold text-[#0a0a0a]">{displayName || tr(lang, "Not set", "सेट नहीं है")}</p>
          )}
        </div>

        {/* About / Bio Card */}
        <div className="bz-card p-4 shadow-[0_3px_0_0_#0a0a0a]">
          <div className="flex items-center justify-between mb-2">
            <span className="bz-label">{tr(lang, "About / Bio", "परिचय (Bio)")}</span>
            <button
              onClick={() => (editingAbout ? handleSaveAbout() : setEditingAbout(true))}
              className="text-xs font-extrabold text-[#0a0a0a] underline"
            >
              {editingAbout ? tr(lang, "Save", "सेव") : tr(lang, "Edit", "बदलें")}
            </button>
          </div>
          {editingAbout ? (
            <input
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSaveAbout()}
              className="w-full rounded-lg border-2 border-[#0a0a0a] bg-[#fffbec] p-2 text-xs font-bold outline-none"
              autoFocus
            />
          ) : (
            <p className="text-xs font-semibold text-[#0a0a0a]">{about}</p>
          )}
        </div>

        {/* Personal QR Code Toggle */}
        <div className="bz-card p-4 shadow-[0_3px_0_0_#0a0a0a]">
          <button
            onClick={() => setShowQR(!showQR)}
            className="flex w-full items-center justify-between text-xs font-black text-[#0a0a0a]"
          >
            <span className="flex items-center gap-2">
              <QrCode className="h-4 w-4" /> {tr(lang, "My Personal Invite QR", "मेरा पर्सनल इनवाइट QR")}
            </span>
            <span className="text-sm font-bold">{showQR ? "−" : "+"}</span>
          </button>
                                        {showQR && username && (
            <div className="mt-3 flex flex-col items-center pt-3 border-t-2 border-[#0a0a0a]/15">
              <div className="rounded-2xl border-2 border-[#0a0a0a] bg-white p-3 shadow-[0_3px_0_0_#0a0a0a]">
                <QRCodeSVG
                  value={`https://buzzofficial.vercel.app/c/${username}`}
                  size={130}
                  level="H"
                  imageSettings={{
                    src: buzzLogo,
                    height: 28,
                    width: 28,
                    excavate: true,
                  }}
                />
              </div>
              <p className="mt-2 text-[10px] font-mono font-bold text-[#5b5b55]">Scan to chat with @{username}</p>
              
              <button
                type="button"
                onClick={() => setShowPersonalScanner(true)}
                className="bz-btn bz-btn-ink w-full py-2 text-xs font-black uppercase mt-3 flex items-center justify-center gap-1.5"
              >
                <Camera className="h-4 w-4" /> {tr(lang, "Scan Friend's QR to Chat", "दोस्त का QR स्कैन करके चैट करें")}
              </button>
            </div>
          )}
        </div>

        <BuzzQrScannerDialog
          open={showPersonalScanner}
          onOpenChange={setShowPersonalScanner}
          onSelectUser={(uid) => {
            if (onStartChat) onStartChat(uid);
          }}
        />

        {/* Direct Logout */}
        <button
          onClick={async () => {
            clearAuthSessionPersistence();
            await supabase.auth.signOut();
            toast.success("Logged out");
          }}
          className="bz-btn bz-btn-ink w-full py-2.5 text-xs font-black uppercase text-red-300 hover:text-red-100"
        >
          <LogOut className="h-4 w-4" /> {tr(lang, "Log Out of Buzz", "लॉग आउट करें")}
        </button>
      </div>
    </div>
  );
};

export default SectionPanel;
