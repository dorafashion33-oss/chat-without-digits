import { Search, MessageSquarePlus, Users, Pin, PinOff, MoreVertical, X, Trash2, Eraser, VolumeX, Volume2, Lock, Unlock, Plus } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { useTheme } from "next-themes";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import NewChatDialog from "./NewChatDialog";
import type { ChatThread, DbProfile } from "@/hooks/useRealtimeMessages";
import type { NavSection } from "./NavIconBar";
import buzzLogo from "@/assets/buzz-logo.jpeg";

const DEFAULT_FOLDERS = ["Work", "Family", "Friends"] as const;
const PINS_KEY = "buzz:pinned-chats";
const FOLDERS_KEY = "buzz:custom-folders";
const FOLDER_ASSIGN_KEY = "buzz:folder-assignments";
const LOCKED_CHATS_KEY = "buzz:locked-chats";
const VAULT_PIN_KEY = "buzz:vault-pin";

interface ChatSidebarProps {
  threads: ChatThread[];
  profiles: DbProfile[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  onStartChat: (userId: string) => void;
  onToggleGroups?: () => void;
  username?: string;
  currentUserId?: string;
  onNavigate?: (section: NavSection) => void;
  onClearChat?: (chatId: string) => void;
  onDeleteChat?: (chatId: string) => void;
}

const readJSON = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};

// Web Crypto SHA-256 for secure Vault PIN storage
const hashPin = async (pin: string): Promise<string> => {
  const enc = new TextEncoder().encode(`buzz:vault:${pin}`);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

const ChatSidebar = ({
  threads,
  profiles,
  activeChatId,
  onSelectChat,
  onStartChat,
  username,
  currentUserId,
  onNavigate,
  onToggleGroups,
  onClearChat,
  onDeleteChat,
}: ChatSidebarProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFolder, setActiveFolder] = useState<string>("All");
  const [showNewChat, setShowNewChat] = useState(false);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [pinned, setPinned] = useState<string[]>(() => readJSON<string[]>(PINS_KEY, []));
  const [mutedChats, setMutedChats] = useState<string[]>(() => readJSON<string[]>("buzz:muted-chats", []));
  const [longPressTimer, setLongPressTimer] = useState<NodeJS.Timeout | null>(null);
  const [customFolders] = useState<string[]>(() => readJSON<string[]>(FOLDERS_KEY, []));
  const [assignments] = useState<Record<string, string>>(() => readJSON<Record<string, string>>(FOLDER_ASSIGN_KEY, {}));
  const [lockedChatIds, setLockedChatIds] = useState<string[]>(() => readJSON<string[]>(LOCKED_CHATS_KEY, []));
  const [vaultUnlocked, setVaultUnlocked] = useState(false);
  const [pendingLockChatId, setPendingLockChatId] = useState<string | null>(null);
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const [enteredPin, setEnteredPin] = useState("");
  const [isSettingNewPin, setIsSettingNewPin] = useState(false);
  const [showHidePickerModal, setShowHidePickerModal] = useState(false);
  const [hidePickerSearch, setHidePickerSearch] = useState("");
  const { theme } = useTheme();

  // Realtime storage sync: ChatWindow ya kisi aur component me lock/unlock hone par turant sync karein
  useEffect(() => {
    const handleSync = () => {
      const fresh = readJSON<string[]>(LOCKED_CHATS_KEY, []);
      setLockedChatIds((prev) => (JSON.stringify(prev) === JSON.stringify(fresh) ? prev : fresh));
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener("buzz:locked-chats-updated", handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("buzz:locked-chats-updated", handleSync);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(LOCKED_CHATS_KEY, JSON.stringify(lockedChatIds));
    window.dispatchEvent(new CustomEvent("buzz:locked-chats-updated", { detail: lockedChatIds }));
  }, [lockedChatIds]);

  useEffect(() => {
    localStorage.setItem(PINS_KEY, JSON.stringify(pinned));
  }, [pinned]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const allFolders = useMemo(() => ["All", "Unread", ...DEFAULT_FOLDERS, ...customFolders], [customFolders]);

  // Clean search string (strips '@' prefix and extra spaces)
  const cleanSearch = searchQuery.trim().toLowerCase().replace(/^@/, "");

    // Vault Unlocked hone par Secret Chats sabse top par aayengi aur Saari Normal Chats bhi show hongi!
  const filtered = useMemo(() => {
    const cachedVaultProfiles = readJSON<Record<string, { username: string; display_name: string; avatar_url: string | null }>>(
      "buzz:vault-profile-cache",
      {}
    );

    if (vaultUnlocked) {
      // 1. Reconstruct all secret/locked chats
      const lockedThreads: ChatThread[] = lockedChatIds.map((id) => {
        const existing = threads.find((t) => t.id === id);
        if (existing) return existing;
        const p = profiles.find((prof) => prof.user_id === id);
        const cached = cachedVaultProfiles[id];
        return {
          id,
          profile: p || {
            id,
            user_id: id,
            username: cached?.username || "secret_user",
            display_name: cached?.display_name || cached?.username || "Secret Chat",
            avatar_url: cached?.avatar_url || null,
            bio: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            website: null,
          },
          messages: [],
          unreadCount: 0,
        } as ChatThread;
      });

      // 2. Regular chats (excluding locked ones to avoid duplicates)
      const regularThreads = threads.filter((t) => !lockedChatIds.includes(t.id));

      // 3. Locked chats on TOP, followed by all normal chats
      const allCombined = [...lockedThreads, ...regularThreads];

      return allCombined.filter((t) => {
        if (!cleanSearch) return true;
        const name = (t.profile?.display_name || "").toLowerCase();
        const uname = (t.profile?.username || "").toLowerCase();
        const matchesName = uname.includes(cleanSearch) || name.includes(cleanSearch);
        const matchesMsg = t.messages.some((m) => m.text?.toLowerCase().includes(cleanSearch));
        return matchesName || matchesMsg;
      });
    }

    // Normal view (Vault Locked): Locked chats 100% hidden
    return threads.filter((t) => {
      const isLocked = lockedChatIds.includes(t.id);
      if (isLocked) return false;

      if (cleanSearch) {
        const name = (t.profile?.display_name || "").toLowerCase();
        const uname = (t.profile?.username || "").toLowerCase();
        const matchesName = uname.includes(cleanSearch) || name.includes(cleanSearch);
        const matchesMsg = t.messages.some((m) => m.text?.toLowerCase().includes(cleanSearch));
        if (!matchesName && !matchesMsg) return false;
      }

      if (activeFolder === "All") return true;
      if (activeFolder === "Unread") return t.unreadCount > 0;
      return assignments[t.id] === activeFolder;
    });
  }, [threads, profiles, cleanSearch, activeFolder, assignments, lockedChatIds, vaultUnlocked]);

  // Global search for registered Buzz users who don't have an active conversation thread yet
  const [liveSearchedUsers, setLiveSearchedUsers] = useState<DbProfile[]>([]);

  useEffect(() => {
    if (!cleanSearch || cleanSearch.length < 1 || vaultUnlocked) {
      setLiveSearchedUsers([]);
      return;
    }

    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .neq("username", username)
          .or(`username.ilike.%${cleanSearch}%,display_name.ilike.%${cleanSearch}%`)
          .limit(10);

        if (isMounted && !error && data) {
          const existingThreadUserIds = new Set(threads.map((t) => t.id));
          setLiveSearchedUsers(
            data.filter(
              (u) => !existingThreadUserIds.has(u.user_id) && !lockedChatIds.includes(u.user_id)
            )
          );
        }
      } catch (err) {
        console.error("Live user search error:", err);
      }
    }, 200);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [cleanSearch, vaultUnlocked, username, threads, lockedChatIds]);

  const matchingGlobalUsers = liveSearchedUsers;

  // Universal search: Buzz ke sabhi registered users (profiles) + active threads jinhe hide kiya ja sake
  const availableToHide = useMemo(() => {
    const query = hidePickerSearch.trim().toLowerCase();
    const map = new Map<string, { id: string; profile?: DbProfile; lastMsg?: string }>();

    // 1. Existing active conversations
    for (const t of threads) {
      if (!lockedChatIds.includes(t.id)) {
        map.set(t.id, {
          id: t.id,
          profile: t.profile,
          lastMsg: t.messages[t.messages.length - 1]?.text || "Active chat",
        });
      }
    }

    // 2. All registered Buzz profiles (search any @username)
    for (const p of profiles) {
      if (p.username !== username && !lockedChatIds.includes(p.user_id)) {
        if (!map.has(p.user_id)) {
          map.set(p.user_id, {
            id: p.user_id,
            profile: p,
            lastMsg: p.bio || "Buzz user",
          });
        }
      }
    }

    const all = Array.from(map.values());
    if (!query) return all;

    return all.filter((item) => {
      const u = item.profile?.username?.toLowerCase() || "";
      const d = item.profile?.display_name?.toLowerCase() || "";
      return u.includes(query) || d.includes(query);
    });
  }, [threads, profiles, username, lockedChatIds, hidePickerSearch]);

  const { pinnedThreads, otherThreads } = useMemo(() => {
    const p: ChatThread[] = [];
    const o: ChatThread[] = [];
    for (const t of filtered) (pinned.includes(t.id) ? p : o).push(t);
    return { pinnedThreads: p, otherThreads: o };
  }, [filtered, pinned]);

    const handleToggleLock = (threadId: string) => {
    const savedPin = localStorage.getItem(VAULT_PIN_KEY);
    if (!savedPin) {
      setPendingLockChatId(threadId);
      setIsSettingNewPin(true);
      setPinDialogOpen(true);
      return;
    }
    setLockedChatIds((prev) => {
      const isNowLocked = prev.includes(threadId);
      const next = isNowLocked ? prev.filter((id) => id !== threadId) : [...prev, threadId];
      toast.success(isNowLocked ? "Chat unlocked & restored" : "Chat locked & hidden in Vault 🔒");
      return next;
    });
  };

  const handleHideChat = (threadId: string, name: string, profileObj?: DbProfile) => {
    try {
      const cache = readJSON<Record<string, any>>("buzz:vault-profile-cache", {});
      cache[threadId] = {
        username: name,
        display_name: profileObj?.display_name || name,
        avatar_url: profileObj?.avatar_url || null,
      };
      localStorage.setItem("buzz:vault-profile-cache", JSON.stringify(cache));
    } catch {}

    setLockedChatIds((prev) => (prev.includes(threadId) ? prev : [...prev, threadId]));
    toast.success(`@${name} hidden in Vault 🔒`);
    setShowHidePickerModal(false);
  };

  const handleUnhideChat = (threadId: string, name: string) => {
    setLockedChatIds((prev) => prev.filter((id) => id !== threadId));
    toast.success(`@${name} unhidden & restored 🔓`);
  };

  const handleVerifyOrSetPin = async () => {
    if (enteredPin.length < 4) {
      toast.error("Please enter a 4-digit PIN");
      return;
    }
    const hashed = await hashPin(enteredPin);
    const savedPin = localStorage.getItem(VAULT_PIN_KEY);

    if (!savedPin || isSettingNewPin) {
      localStorage.setItem(VAULT_PIN_KEY, hashed);
      toast.success("Secret PIN set successfully! 🔒");
      setIsSettingNewPin(false);
      setPinDialogOpen(false);
      setEnteredPin("");
      setVaultUnlocked(true);
      if (pendingLockChatId) {
        setLockedChatIds((prev) => [...prev.filter((id) => id !== pendingLockChatId), pendingLockChatId]);
        setPendingLockChatId(null);
        toast.success("Chat locked in Vault 🔒");
      } else {
        setShowHidePickerModal(true);
      }
      return;
    }

    if (savedPin === hashed || savedPin === enteredPin) {
      if (savedPin === enteredPin) {
        localStorage.setItem(VAULT_PIN_KEY, hashed);
      }
      const freshLocked = readJSON<string[]>(LOCKED_CHATS_KEY, []);
      setLockedChatIds(freshLocked);
      setVaultUnlocked(true);
      setPinDialogOpen(false);
      setEnteredPin("");
      toast.success(`Vault Unlocked! ${freshLocked.length} secret chat${freshLocked.length === 1 ? "" : "s"} visible 🔓`);
      if (freshLocked.length === 0) {
        setShowHidePickerModal(true);
      }
    } else {
      toast.error("Incorrect PIN. Try again.");
      setEnteredPin("");
    }
  };

  const togglePin = (id: string) => {
    setPinned((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    toast.success(pinned.includes(id) ? "Chat unpinned" : "Chat pinned");
  };

  return (
    <div className="flex h-full flex-col border-r-2 border-[#0B192C] bg-[#FAF9F6] pb-16 lg:pb-0">
      {/* Arattai x Buzz Header */}
      <div className="flex items-center justify-between border-b-2 border-[#0B192C] bg-[#FFF8C5] px-4 py-3.5 shadow-sm">
                <div className="flex items-center gap-2">
          <img src={buzzLogo} alt="Buzz" className="h-8 w-8 rounded-lg border-2 border-[#0B192C] object-cover lg:hidden" />
          <h1 className="text-lg font-black text-[#0B192C] tracking-tight">
            Buzz Streams
          </h1>
        </div>
        
        <div className="flex items-center gap-1.5">
          {onToggleGroups && (
            <button
              onClick={onToggleGroups}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FCE314]"
              title="Groups"
            >
              <Users className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => setShowNewChat(true)}
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:translate-y-[-1px]"
            title="New Chat"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Arattai Clean Search Bar with 1-Tap Clear */}
      <div className="p-3 border-b-2 border-[#0B192C]/10 bg-white">
        <div className="flex items-center gap-2 rounded-xl border-2 border-[#0B192C] bg-[#FAF9F6] px-3 py-2 shadow-[0_2px_0_0_#0B192C]">
          <Search className="h-4 w-4 text-[#0B192C]/60 flex-shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chats, messages, @username..."
            className="w-full bg-transparent text-xs font-semibold text-[#0B192C] outline-none placeholder:text-[#0B192C]/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="p-0.5 rounded-full hover:bg-black/10 text-[#0B192C]/60 hover:text-[#0B192C]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Folder Chips */}
      <div className="flex gap-1.5 overflow-x-auto p-2.5 border-b-2 border-[#0a0a0a]/15 no-scrollbar bg-[#fffbec]">
        {allFolders.map((f) => {
          const isActive = activeFolder === f;
          return (
            <button
              key={f}
              onClick={() => setActiveFolder(f)}
              className={`rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap transition-all border-2 border-[#0a0a0a] ${
                isActive
                  ? "bg-[#0a0a0a] text-white shadow-[0_2px_0_0_#0a0a0a]"
                  : "bg-white text-[#0a0a0a] hover:bg-[#FFF6B8]"
              }`}
            >
              {f}
            </button>
          );
        })}
      </div>

      {/* WhatsApp-Style Locked Chats Bar */}
      <div className="px-2 pt-2">
        {vaultUnlocked ? (
          <div className="p-2.5 rounded-2xl border-2 border-[#0a0a0a] bg-[#0a0a0a] text-white shadow-[0_3px_0_0_#0a0a0a] space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-black text-[#FFF6B8]">
                <span>🔓</span>
                <span>Secret Vault ({lockedChatIds.length} Hidden)</span>
              </span>
              <button
                onClick={() => {
                  setVaultUnlocked(false);
                  toast.info("Vault Locked 🔒");
                }}
                className="bz-btn bz-btn-yellow text-[10px] font-black px-2.5 py-1"
              >
                Lock 🔒
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowHidePickerModal(true)}
                className="flex-1 py-1.5 px-2 rounded-xl bg-white text-[#0a0a0a] text-[11px] font-black border border-white hover:bg-[#FFF6B8] transition-all flex items-center justify-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Hide a Chat (+ चैट छुपाएं)
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => {
              setEnteredPin("");
              setIsSettingNewPin(!localStorage.getItem(VAULT_PIN_KEY));
              setPinDialogOpen(true);
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-xl border-2 border-[#0a0a0a] text-xs font-black bg-[#FFF6B8] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#ffea79] transition-all active:translate-y-0.5"
          >
            <span className="flex items-center gap-2">
              <span>🔒</span>
              <span>Locked & Hidden Chats</span>
            </span>
            <span className="font-mono text-[10px] bg-white text-[#0a0a0a] px-2 py-0.5 rounded-md border border-[#0a0a0a]">
              {lockedChatIds.length} hidden
            </span>
          </button>
        )}
      </div>

      {/* Secret PIN Dialog */}
      <Dialog open={pinDialogOpen} onOpenChange={setPinDialogOpen}>
        <DialogContent className="max-w-xs rounded-2xl border-4 border-[#0a0a0a] bg-[#fffbec] p-5 shadow-[0_6px_0_0_#0a0a0a]">
          <DialogHeader>
            <DialogTitle className="text-sm font-black text-[#0a0a0a] text-center">
              {isSettingNewPin ? "Set 4-Digit Vault PIN 🔒" : "Enter PIN to Unlock Chats 🔒"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2 text-center">
            <input
              type="password"
              maxLength={4}
              value={enteredPin}
              onChange={(e) => setEnteredPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="w-32 mx-auto text-center text-xl font-mono tracking-widest py-2 rounded-xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a] outline-none"
              autoFocus
            />
            <button
              onClick={handleVerifyOrSetPin}
              className="bz-btn bz-btn-yellow w-full py-2 text-xs font-black"
            >
              {isSettingNewPin ? "Save Secret PIN" : "Unlock Vault"}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 🔒 Choose Chat to Hide Modal */}
      <Dialog open={showHidePickerModal} onOpenChange={setShowHidePickerModal}>
        <DialogContent className="max-w-sm rounded-3xl border-4 border-[#0a0a0a] bg-[#fffbec] p-5 shadow-[0_8px_0_0_#0a0a0a] max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base font-black text-[#0a0a0a] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-amber-600" />
                Hide a Chat (चैट छुपाएं)
              </span>
            </DialogTitle>
            <p className="text-xs font-semibold text-[#5b5b55] text-left pt-1">
              Select a username/chat to hide in your secret PIN-protected vault.
            </p>
          </DialogHeader>

          {/* Search box for selecting chat */}
          <div className="pt-2">
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-white px-3 py-1.5 shadow-[0_2px_0_0_#0a0a0a]">
              <Search className="h-3.5 w-3.5 text-[#0a0a0a]/50" />
              <input
                type="text"
                placeholder="Search @username to hide..."
                value={hidePickerSearch}
                onChange={(e) => setHidePickerSearch(e.target.value)}
                className="w-full bg-transparent text-xs font-bold outline-none"
              />
            </div>
          </div>

          {/* List of active unhidden chats */}
          <div className="flex-1 overflow-y-auto space-y-2 py-3 min-h-[160px] max-h-[260px] no-scrollbar">
            {availableToHide.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-[#5b5b55]">
                {threads.length === 0 ? "No active conversations found" : "No matching chats to hide"}
              </div>
            ) : (
              availableToHide.map((item) => {
                const name = item.profile?.display_name || item.profile?.username || "Unknown";
                const uname = item.profile?.username || name;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleHideChat(item.id, uname)}
                    className="flex items-center justify-between p-2.5 rounded-2xl border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8] cursor-pointer transition-all shadow-[0_2px_0_0_#0a0a0a] active:translate-y-0.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-full border-2 border-[#0a0a0a] overflow-hidden bg-white shrink-0 flex items-center justify-center font-black text-xs">
                        {item.profile?.avatar_url ? (
                          <img src={item.profile.avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-[#0a0a0a] truncate">@{uname}</p>
                        <p className="text-[10px] text-[#5b5b55] truncate">{item.lastMsg || "Buzz user"}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="bz-btn bz-btn-yellow text-[10px] px-2.5 py-1 font-black shrink-0"
                    >
                      Hide 🔒
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* "Not Now / Abhi Nahi" Option */}
          <div className="pt-2 border-t-2 border-[#0a0a0a]/15 flex gap-2">
            <button
              onClick={() => {
                setShowHidePickerModal(false);
                setHidePickerSearch("");
              }}
              className="bz-btn bz-btn-white w-full py-2 text-xs font-black shadow-[0_2px_0_0_#0a0a0a]"
            >
              Not Now (अभी नहीं करना है)
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Threads & Global Users List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filtered.length === 0 && matchingGlobalUsers.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-xs font-bold text-[#5b5b55]">
              {vaultUnlocked
                ? "No locked chats right now. Lock a chat to keep it secret."
                : cleanSearch
                ? `No user or chat found for "${searchQuery}"`
                : "No conversations found"}
            </p>
            {vaultUnlocked && (
              <button
                type="button"
                onClick={() => setShowHidePickerModal(true)}
                className="bz-btn bz-btn-yellow mt-4 px-4 py-2 text-xs font-black inline-flex items-center gap-1.5 shadow-[0_3px_0_0_#0a0a0a]"
              >
                <Plus className="h-4 w-4 stroke-[3]" />
                + Add more (चैट छुपाएं)
              </button>
            )}
            {!vaultUnlocked && !cleanSearch && (
              <button
                onClick={() => setShowNewChat(true)}
                className="bz-btn bz-btn-yellow mt-3 px-4 py-1.5 text-xs font-bold"
              >
                Start new chat
              </button>
            )}
          </div>
        ) : (
          <>
            {[...pinnedThreads, ...otherThreads].map((t) => {
              const isSelected = activeChatId === t.id;
              const name = t.profile?.display_name || t.profile?.username || "Unknown";
              const lastMsg = t.messages[t.messages.length - 1]?.text || "No messages yet";
              const isMuted = mutedChats.includes(t.id);

              return (
                <div
                  key={t.id}
                  onClick={() => onSelectChat(t.id)}
                  onTouchStart={() => {
                    const timer = setTimeout(() => {
                      const el = document.getElementById(`dots-btn-${t.id}`);
                      el?.click();
                    }, 500); // 500ms long-press
                    setLongPressTimer(timer);
                  }}
                  onTouchEnd={() => {
                    if (longPressTimer) clearTimeout(longPressTimer);
                  }}
                  onTouchMove={() => {
                    if (longPressTimer) clearTimeout(longPressTimer);
                  }}
                  className={`group flex items-center gap-3 rounded-2xl p-3 cursor-pointer transition-all border-2 relative ${
                    isSelected
                      ? "border-[#0a0a0a] bg-[#FFF6B8] shadow-[0_4px_0_0_#0a0a0a]"
                      : "border-transparent bg-white/70 hover:border-[#0a0a0a] hover:bg-white hover:shadow-[0_2px_0_0_#0a0a0a]"
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <div className="h-11 w-11 rounded-full border-2 border-[#0a0a0a] overflow-hidden bg-white shadow-[0_2px_0_0_#0a0a0a]">
                      {t.profile?.avatar_url ? (
                        <img
                          src={t.profile.avatar_url}
                          alt={name}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                      <div
                        className={`h-full w-full gradient-brand flex items-center justify-center text-white font-extrabold text-sm ${
                          t.profile?.avatar_url ? "hidden" : "flex"
                        }`}
                      >
                        {name.slice(0, 2).toUpperCase()}
                      </div>
                    </div>

                    {(() => {
                      const isFresh = t.profile?.last_seen
                        ? Date.now() - new Date(t.profile.last_seen).getTime() < 90000
                        : false;
                      return Boolean(t.profile?.is_online && isFresh) ? (
                        <span className="absolute bottom-0 right-0 flex h-3.5 w-3.5 items-center justify-center">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border border-[#0a0a0a]" />
                        </span>
                      ) : null;
                    })()}
                  </div>

                                    <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <p className="text-xs font-extrabold text-[#0a0a0a] truncate">@{name}</p>
                        {lockedChatIds.includes(t.id) && (
                          <span className="text-[9px] font-black bg-[#FFF6B8] text-[#0a0a0a] border border-[#0a0a0a] px-1.5 py-0.5 rounded shadow-[0_1px_0_0_#0a0a0a]">
                            🔒 Secret
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {lockedChatIds.includes(t.id) ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleUnhideChat(t.id, name);
                            }}
                            className="bz-btn bz-btn-white text-[9px] px-2 py-0.5 font-bold hover:bg-amber-100 shrink-0"
                            title="Unhide chat"
                          >
                            Unhide 🔓
                          </button>
                        ) : (
                          <>
                            {isMuted && <VolumeX className="h-3 w-3 text-[#5b5b55]" />}
                            {pinned.includes(t.id) && <Pin className="h-3 w-3 text-[#0a0a0a]" />}
                          </>
                        )}
                      </div>
                    </div>
                    <p className="text-[11px] font-medium text-[#5b5b55] truncate mt-0.5">{lastMsg}</p>
                  </div>

                  {!vaultUnlocked && t.unreadCount > 0 && (
                    <span className="grid h-5 w-5 place-items-center rounded-full border border-[#0a0a0a] bg-[#FCE314] text-[10px] font-black text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] animate-pulse">
                      {t.unreadCount}
                    </span>
                  )}

                  {/* 3-Dots Action Menu */}
                  <div onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          id={`dots-btn-${t.id}`}
                          className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-[#0a0a0a]/10 text-[#0a0a0a] transition-opacity"
                          title="Chat Options"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 rounded-xl border-2 border-[#0a0a0a] bg-white p-1 shadow-[0_4px_0_0_#0a0a0a]">
                        {vaultUnlocked ? (
                          <DropdownMenuItem
                            onClick={() => handleUnhideChat(t.id, name)}
                            className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
                          >
                            <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                            Unhide Chat (अनहाइड करें 🔓)
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() => handleToggleLock(t.id)}
                            className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
                          >
                            <Lock className="h-3.5 w-3.5 text-amber-600" />
                            Hide Chat (चैट छुपाएं 🔒)
                          </DropdownMenuItem>
                        )}

                        <DropdownMenuItem
                          onClick={() => togglePin(t.id)}
                          className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
                        >
                          {pinned.includes(t.id) ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                          {pinned.includes(t.id) ? "Unpin Chat" : "Pin Chat"}
                        </DropdownMenuItem>

                        <DropdownMenuItem
                          onClick={() => {
                            const updated = isMuted ? mutedChats.filter((x) => x !== t.id) : [...mutedChats, t.id];
                            setMutedChats(updated);
                            localStorage.setItem("buzz:muted-chats", JSON.stringify(updated));
                            toast.success(isMuted ? "Chat unmuted" : "Chat muted");
                          }}
                          className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-[#0a0a0a] hover:bg-[#FFF6B8]"
                        >
                          {isMuted ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                          {isMuted ? "Unmute Notifications" : "Mute Notifications"}
                        </DropdownMenuItem>

                        <DropdownMenuSeparator className="bg-[#0a0a0a]/10 my-1" />

                        <DropdownMenuItem
                          onClick={() => {
                            if (confirm(`Clear all messages in chat with @${name}?`)) {
                              onClearChat?.(t.id);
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
                            if (confirm(`Delete conversation with @${name}?`)) {
                              onDeleteChat?.(t.id);
                              toast.success("Chat deleted");
                            }
                          }}
                          className="cursor-pointer gap-2 rounded-lg text-xs font-bold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete Chat (हटाएं)
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })}

            {/* When Vault is unlocked: Show "+ Add more" button directly below all hidden chats */}
            {vaultUnlocked && (
              <div className="pt-2 pb-6 px-1">
                <button
                  type="button"
                  onClick={() => setShowHidePickerModal(true)}
                  className="w-full py-3 px-4 rounded-2xl border-2 border-dashed border-[#0a0a0a] bg-white hover:bg-[#FFF6B8] text-[#0a0a0a] text-xs font-black flex items-center justify-center gap-2 shadow-[0_2px_0_0_#0a0a0a] transition-all active:translate-y-0.5"
                >
                  <Plus className="h-4 w-4 stroke-[3]" />
                  <span>+ Add more (और चैट छुपाएं)</span>
                </button>
              </div>
            )}

            {/* Global Buzz Users Section (When searching) */}
            {matchingGlobalUsers.length > 0 && (
              <div className="pt-3 pb-1">
                <div className="px-2 py-1 text-[11px] font-black uppercase tracking-wider text-[#5b5b55] flex items-center justify-between">
                  <span>Buzz Users (@handle)</span>
                  <span className="text-[10px] font-mono bg-white border border-[#0a0a0a] px-1.5 py-0.2 rounded">
                    {matchingGlobalUsers.length} found
                  </span>
                </div>
                <div className="space-y-1.5 mt-1">
                  {matchingGlobalUsers.map((u) => {
                    const displayName = u.display_name || u.username;
                    return (
                      <div
                        key={u.user_id}
                        onClick={() => {
                          onStartChat(u.user_id);
                          setSearchQuery("");
                        }}
                        className="flex items-center justify-between p-2.5 rounded-2xl border-2 border-[#0a0a0a] bg-white hover:bg-[#FFF6B8] cursor-pointer transition-all shadow-[0_2px_0_0_#0a0a0a] active:translate-y-0.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-10 w-10 rounded-full border-2 border-[#0a0a0a] overflow-hidden bg-white shrink-0 flex items-center justify-center font-black text-xs shadow-[0_1px_0_0_#0a0a0a]">
                            {u.avatar_url ? (
                              <img src={u.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                              displayName.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-[#0a0a0a] truncate">@{u.username}</p>
                            <p className="text-[10px] text-[#5b5b55] truncate">{u.bio || displayName}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="bz-btn bz-btn-yellow text-[10px] px-2.5 py-1 font-black shrink-0"
                        >
                          Chat 💬
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <NewChatDialog
        open={showNewChat}
        onOpenChange={setShowNewChat}
        profiles={profiles}
        currentUserId={currentUserId}
        onSelectUser={onStartChat}
      />
    </div>
  );
};

export default ChatSidebar;
