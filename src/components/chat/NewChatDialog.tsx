import { useEffect, useState } from "react";
import { Search, X, MessageSquarePlus, QrCode, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { DbProfile } from "@/hooks/useRealtimeMessages";
import BuzzQrScannerDialog from "./BuzzQrScannerDialog";

interface NewChatDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
  profiles: DbProfile[];
  currentUserId?: string;
  onSelect?: (userId: string) => void;
  onSelectUser?: (userId: string) => void;
}

type PublicProfileResult = Pick<
  DbProfile,
  "user_id" | "username" | "display_name" | "avatar_url" | "is_online"
>;

const NewChatDialog = ({
  open,
  onOpenChange,
  onClose,
  profiles,
  currentUserId,
  onSelect,
  onSelectUser,
}: NewChatDialogProps) => {
    const [search, setSearch] = useState("");
  const [results, setResults] = useState<PublicProfileResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [showScanner, setShowScanner] = useState(false);

  const cleanQuery = search.trim().replace(/^@+/, "");

  useEffect(() => {
    if (open === false) {
      setSearch("");
      setResults([]);
      setSearching(false);
      setSearchError("");
      return;
    }

    if (cleanQuery.length < 2) {
      setResults([]);
      setSearching(false);
      setSearchError("");
      return;
    }

    let active = true;
    setSearching(true);
    setSearchError("");

    const timer = setTimeout(async () => {
      try {
        let query = supabase
          .from("profiles")
          .select("user_id, username, display_name, avatar_url, is_online")
          .or(`username.ilike.%${cleanQuery}%,display_name.ilike.%${cleanQuery}%`)
          .limit(10);

        if (currentUserId) {
          query = query.neq("user_id", currentUserId);
        }

        const { data, error } = await query;
        if (!active) return;

        if (error) {
          setResults([]);
          setSearchError("Server se connect nahi ho paya. Internet check karke dobara try karein.");
        } else {
          setResults((data as PublicProfileResult[]) || []);
          setSearchError("");
        }
      } catch {
        if (active) {
          setResults([]);
          setSearchError("Network error aa gayi. Thodi der baad dobara search karein.");
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cleanQuery, currentUserId, open]);

  if (open === false) return null;

  const handleClose = () => {
    setSearch("");
    setResults([]);
    setSearchError("");
    if (onOpenChange) onOpenChange(false);
    if (onClose) onClose();
  };

  const handleSelect = (userId: string) => {
    if (onSelectUser) onSelectUser(userId);
    if (onSelect) onSelect(userId);
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-fade-in"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border-4 border-[#0a0a0a] bg-white shadow-[0_10px_0_0_#0a0a0a] overflow-hidden animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-3">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-[#0a0a0a]" />
            <h2 className="text-sm font-black text-[#0a0a0a] uppercase tracking-wide">
              Start New Chat
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-red-100 transition-colors"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search Bar + QR Scan Button */}
        <div className="p-3 border-b-2 border-[#0a0a0a]/15 bg-[#fffbec] flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-white px-3 py-2 shadow-[0_2px_0_0_#0a0a0a]">
            {searching ? (
              <Loader2 className="h-4 w-4 text-[#0a0a0a]/60 animate-spin flex-shrink-0" />
            ) : (
              <Search className="h-4 w-4 text-[#0a0a0a]/60 flex-shrink-0" />
            )}
            <input
              type="text"
              placeholder="Type exact @username to search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-xs font-semibold text-[#0a0a0a] outline-none placeholder:text-[#0a0a0a]/40"
              autoFocus
            />
          </div>
          <button
            type="button"
            onClick={() => setShowScanner(true)}
            title="Scan QR Code"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border-2 border-[#0a0a0a] bg-[#FFF6B8] text-[#0a0a0a] hover:bg-yellow-200 shadow-[0_2px_0_0_#0a0a0a] active:translate-y-0.5 text-xs font-black transition-all flex-shrink-0"
          >
            <QrCode className="h-4 w-4" />
            <span className="hidden sm:inline">Scan QR</span>
          </button>
        </div>

        <BuzzQrScannerDialog
          open={showScanner}
          onOpenChange={setShowScanner}
          profiles={profiles}
          onSelectUser={handleSelect}
        />

        {/* Search Results Only */}
        <div className="max-h-[320px] overflow-y-auto p-2 space-y-1.5 bz-grid-paper">
          {cleanQuery.length < 2 ? (
            <div className="py-10 px-4 text-center">
              <Search className="mx-auto mb-2 h-6 w-6 text-[#5b5b55]/60" />
              <p className="text-xs font-bold text-[#0a0a0a]">Search by @username</p>
              <p className="text-[11px] text-[#5b5b55] mt-1">
                Privacy ke liye pehle se koi user list show nahi hoti. Kam se kam 2 letters type karein ya QR scan karein.
              </p>
            </div>
                    ) : searching ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#0a0a0a]" />
              <p className="text-xs font-bold text-[#5b5b55]">Searching @{cleanQuery}...</p>
            </div>
          ) : searchError ? (
            <div className="m-2 rounded-xl border-2 border-red-600 bg-red-50 p-4 text-center">
              <p className="text-xs font-black text-red-700">Search Failed</p>
              <p className="mt-1 text-[11px] font-medium text-red-600">{searchError}</p>
            </div>
          ) : results.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-xs font-bold text-[#5b5b55]">No matching username found</p>
              <p className="text-[11px] text-[#5b5b55]/80 mt-1">
                Apne dost se unka exact Buzz @handle check karein
              </p>
            </div>
          ) : (
            results.map((profile) => {
              const displayName = profile.display_name || profile.username;
              const initials = displayName.slice(0, 2).toUpperCase();

              return (
                <button
                  key={profile.user_id}
                  onClick={() => handleSelect(profile.user_id)}
                  className="flex w-full items-center gap-3 rounded-xl border-2 border-[#0a0a0a] bg-white p-2.5 text-left transition-all hover:-translate-y-0.5 hover:bg-[#FFF6B8] hover:shadow-[0_4px_0_0_#0a0a0a]"
                >
                  <div className="relative flex-shrink-0">
                    <div className="h-10 w-10 rounded-xl border-2 border-[#0a0a0a] overflow-hidden bg-white shadow-[0_2px_0_0_#0a0a0a]">
                      {profile.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          alt={displayName}
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                      <div
                        className={`h-full w-full gradient-brand flex items-center justify-center text-xs font-black text-white ${
                          profile.avatar_url ? "hidden" : "flex"
                        }`}
                      >
                        {initials}
                      </div>
                    </div>
                    {profile.is_online && (
                      <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border border-[#0a0a0a] bg-emerald-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-[#0a0a0a] truncate">{displayName}</p>
                    <p className="text-[11px] font-mono text-[#5b5b55] truncate">@{profile.username}</p>
                  </div>
                  {profile.is_online && (
                    <span className="rounded-md border border-[#0a0a0a] bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      online
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default NewChatDialog;
