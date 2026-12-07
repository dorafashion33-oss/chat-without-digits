import { useState, useCallback, useEffect } from "react";
import { Search, Plus, Users, ArrowLeft, Check, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { DbProfile } from "@/hooks/useRealtimeMessages";
import type { Group } from "@/hooks/useGroups";

interface GroupSidebarProps {
  groups: Group[];
  activeGroupId: string | null;
  onSelectGroup: (groupId: string) => void;
  onCreateGroup: (name: string, description: string, memberIds: string[]) => void;
  onBack: () => void;
}

const GroupSidebar = ({ groups, activeGroupId, onSelectGroup, onCreateGroup, onBack }: GroupSidebarProps) => {
  const [showCreate, setShowCreate] = useState(false);
  const [createStep, setCreateStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [allUsers, setAllUsers] = useState<DbProfile[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [lockedGroupIds, setLockedGroupIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("buzz_locked_groups");
      if (stored) setLockedGroupIds(JSON.parse(stored));
    } catch {
      setLockedGroupIds([]);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.from("profiles").select("*");
    if (data && user) setAllUsers(data.filter((p) => p.user_id !== user.id));
  }, []);

  const handleStartCreate = () => {
    loadUsers();
    setCreateStep(1);
    setSelectedMembers([]);
    setName("");
    setDescription("");
    setShowCreate(true);
  };

  const handleNextStep = () => {
    if (selectedMembers.length === 0) {
      toast.error("Kam se kam 1 member select karein group banane ke liye");
      return;
    }
    setCreateStep(2);
  };

  const handleCreate = () => {
    if (!name.trim()) {
      toast.error("Group ka naam daalein");
      return;
    }
    onCreateGroup(name.trim(), description.trim(), selectedMembers);
    setShowCreate(false);
    setCreateStep(1);
    setName("");
    setDescription("");
    setSelectedMembers([]);
  };

  const toggleMember = (userId: string) => {
    setSelectedMembers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  if (showCreate) {
    const filtered = searchQuery
      ? allUsers.filter(
          (u) =>
            u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (u.display_name || "").toLowerCase().includes(searchQuery.toLowerCase())
        )
      : allUsers;

    return (
      <div className="flex h-full w-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
        {/* WhatsApp-Style Header */}
        <div className="flex shrink-0 items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-3 shadow-sm">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (createStep === 2) setCreateStep(1);
                else setShowCreate(false);
              }}
              className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-white/80"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-sm font-black text-[#0a0a0a]">
                {createStep === 1 ? "New group • Add members" : "New group • Details"}
              </h1>
              <p className="text-[10px] font-mono text-[#5b5b55]">
                {createStep === 1
                  ? `${selectedMembers.length} of ${allUsers.length} selected`
                  : "Provide group subject and description"}
              </p>
            </div>
          </div>
          {createStep === 1 && selectedMembers.length > 0 && (
            <button
              onClick={handleNextStep}
              className="bz-btn bz-btn-ink px-3 py-1.5 text-xs font-black"
            >
              Next →
            </button>
          )}
        </div>

        {createStep === 1 ? (
          /* STEP 1: WhatsApp Contact Picker */
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Search Bar */}
            <div className="shrink-0 border-b-2 border-[#0a0a0a]/15 bg-white p-3">
              <div className="flex items-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] px-3 py-2 shadow-[0_2px_0_0_#0a0a0a]">
                <Search className="h-4 w-4 text-[#0a0a0a]/60" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search contacts (@username)..."
                  className="w-full bg-transparent text-xs font-semibold outline-none"
                  autoFocus
                />
              </div>
            </div>

            {/* Selected Member Chips */}
            {selectedMembers.length > 0 && (
              <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b-2 border-[#0a0a0a]/15 bg-[#FFF8C5] p-2.5 no-scrollbar">
                {selectedMembers.map((uid) => {
                  const u = allUsers.find((p) => p.user_id === uid);
                  return (
                    <span
                      key={uid}
                      onClick={() => toggleMember(uid)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#0a0a0a] bg-white px-2.5 py-1 text-[11px] font-black text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a] hover:bg-red-50"
                    >
                      @{u?.username || "user"} ✕
                    </span>
                  );
                })}
              </div>
            )}

            {/* Members List */}
            <div className="flex-1 space-y-2 overflow-y-auto p-3 bz-grid-paper">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs font-bold text-[#5b5b55]">No matching users</p>
              ) : (
                filtered.map((user) => {
                  const selected = selectedMembers.includes(user.user_id);
                  const initials = (user.display_name || user.username).slice(0, 2).toUpperCase();
                  return (
                    <div
                      key={user.user_id}
                      onClick={() => toggleMember(user.user_id)}
                      className={`bz-card flex cursor-pointer items-center justify-between p-2.5 transition-all ${
                        selected ? "border-2 border-[#0a0a0a] bg-[#FFF6B8]" : "hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {user.avatar_url ? (
                          <img
                            src={user.avatar_url}
                            alt=""
                            className="h-10 w-10 rounded-xl border-2 border-[#0a0a0a] object-cover shadow-[0_2px_0_0_#0a0a0a]"
                          />
                        ) : (
                          <div className="gradient-brand grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] text-xs font-black text-white shadow-[0_2px_0_0_#0a0a0a]">
                            {initials}
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-black text-[#0a0a0a]">{user.display_name || user.username}</p>
                          <p className="font-mono text-[10px] text-[#5b5b55]">@{user.username}</p>
                        </div>
                      </div>
                      <div
                        className={`grid h-6 w-6 place-items-center rounded-lg border-2 border-[#0a0a0a] ${
                          selected ? "bg-[#FCE314] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]" : "bg-white"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Next Button */}
            <div className="shrink-0 border-t-2 border-[#0a0a0a] bg-white p-3">
              <button
                onClick={handleNextStep}
                disabled={selectedMembers.length === 0}
                className="bz-btn bz-btn-yellow w-full py-3 text-xs font-black uppercase disabled:opacity-40"
              >
                Next → ({selectedMembers.length} selected)
              </button>
            </div>
          </div>
        ) : (
          /* STEP 2: WhatsApp Group Subject & Details */
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto bg-white p-4">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#E2ECFF] shadow-[0_2px_0_0_#0a0a0a]">
                  <Users className="h-7 w-7 text-[#0a0a0a]" />
                </div>
                <div className="flex-1">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Type group subject here..."
                    className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] px-3.5 py-2.5 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] outline-none"
                    autoFocus
                  />
                </div>
              </div>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Group description (optional)..."
                rows={3}
                className="w-full resize-none rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] p-3 text-xs font-semibold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] outline-none"
              />

              <div className="bz-card p-3">
                <p className="text-xs font-black text-[#0a0a0a]">Disappearing messages</p>
                <p className="mt-0.5 text-[11px] text-[#5b5b55]">Off (Can be changed anytime in settings)</p>
              </div>

              <div className="bz-card p-3">
                <p className="text-xs font-black text-[#0a0a0a]">Group permissions</p>
                <p className="mt-0.5 text-[11px] text-[#5b5b55]">
                  {selectedMembers.length + 1} participants can send messages and edit group info.
                </p>
              </div>
            </div>

            <div className="mt-4 shrink-0 border-t-2 border-[#0a0a0a] pt-3">
              <button
                onClick={handleCreate}
                disabled={!name.trim()}
                className="bz-btn bz-btn-ink w-full py-3 text-xs font-black uppercase disabled:opacity-40"
              >
                ✓ Create Group ({selectedMembers.length + 1} People)
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col border-r-2 border-[#0a0a0a] bg-[#fffbec] pb-16 lg:pb-0 animate-fade-in">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-3 text-[#0a0a0a] shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] lg:hidden hover:bg-[#FCE314]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-lg font-black text-[#0a0a0a]">Buzz Groups 👥</h1>
        </div>
        <button
          onClick={handleStartCreate}
          className="grid h-8 w-8 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] transition-transform hover:scale-105"
          title="Create New Group"
        >
          <Plus className="h-4 w-4 stroke-[3]" />
        </button>
      </div>

      {/* Groups List */}
      <div className="flex-1 space-y-2 overflow-y-auto p-3 bz-grid-paper">
        {groups.length === 0 ? (
          <div className="bz-card mx-auto my-10 max-w-xs p-6 text-center shadow-[0_4px_0_0_#0a0a0a]">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#E2ECFF] shadow-[0_2px_0_0_#0a0a0a]">
              <Users className="h-6 w-6 text-[#0a0a0a]" />
            </div>
            <p className="text-sm font-black text-[#0a0a0a]">No Groups Yet</p>
            <p className="mb-4 mt-1 text-xs text-[#5b5b55]">
              Create a group to chat, share files, and place group calls with friends.
            </p>
            <button
              onClick={handleStartCreate}
              className="bz-btn bz-btn-yellow w-full py-2 text-xs font-black"
            >
              + Create First Group
            </button>
          </div>
        ) : (
          groups.map((group) => {
            const isActive = group.id === activeGroupId;
            const isLocked = lockedGroupIds.includes(group.id);
            const initials = group.name.slice(0, 2).toUpperCase();

            return (
              <div
                key={group.id}
                onClick={() => onSelectGroup(group.id)}
                className={`bz-card flex cursor-pointer items-center gap-3 p-3 transition-all ${
                  isActive
                    ? "border-2 border-[#0a0a0a] bg-[#FFF6B8] shadow-[0_4px_0_0_#0a0a0a]"
                    : "hover:bg-white hover:shadow-[0_3px_0_0_#0a0a0a]"
                }`}
              >
                {group.avatar_url ? (
                  <img
                    src={group.avatar_url}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-xl border-2 border-[#0a0a0a] object-cover shadow-[0_2px_0_0_#0a0a0a]"
                  />
                ) : (
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#E2ECFF] text-xs font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
                    {initials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <p className="truncate text-xs font-black text-[#0a0a0a]">{group.name}</p>
                    <div className="flex items-center gap-1">
                      {isLocked && <Lock className="h-3 w-3 text-amber-600" />}
                      <span className="font-mono text-[9px] text-[#5b5b55]">
                        {new Date(group.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </div>
                  <p className="truncate text-[11px] text-[#5b5b55]">
                    {group.description || "Tap to chat..."}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default GroupSidebar;
