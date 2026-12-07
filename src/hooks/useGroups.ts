import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Group {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
  created_by: string;
  created_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: string;
  joined_at: string;
  profile?: { username: string; display_name: string | null; avatar_url: string | null };
}

export interface GroupMessage {
  id: string;
  group_id: string;
  sender_id: string;
  text: string;
  created_at: string;
  profile?: { username: string; display_name: string | null; avatar_url: string | null };
}

export function useGroups(currentUserId: string | undefined) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGroups = useCallback(async () => {
    if (!currentUserId) return;
    const { data } = await supabase
      .from("groups")
      .select("*")
      .order("updated_at", { ascending: false });
    if (data) setGroups(data as Group[]);
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const createGroup = useCallback(async (name: string, description: string, memberIds: string[]) => {
    if (!currentUserId || !name.trim()) return null;
    const id = crypto.randomUUID();
    const { error: gErr } = await supabase.from("groups").insert({
      id,
      name: name.trim(),
      description: description?.trim() || null,
      created_by: currentUserId,
    });
    if (gErr) {
      toast.error("Group banane me dikkat aayi: " + gErr.message);
      return null;
    }

    // Pehle creator ko admin role ke saath add karein
    const allMembers = [
      { group_id: id, user_id: currentUserId, role: "admin" },
      ...memberIds.filter((uid) => uid !== currentUserId).map((uid) => ({ group_id: id, user_id: uid, role: "member" })),
    ];
    const { error: mErr } = await supabase.from("group_members").insert(allMembers);
    if (mErr) {
      console.warn("Member insert warning:", mErr);
    }
    toast.success("Group ban gaya! 🎉");
    await fetchGroups();
    const now = new Date().toISOString();
    return { id, name, description, avatar_url: null, created_by: currentUserId, created_at: now } as Group;
  }, [currentUserId, fetchGroups]);

  const fetchGroupMessages = useCallback(async (groupId: string): Promise<GroupMessage[]> => {
    const { data: messages } = await supabase
      .from("group_messages")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: true });

    if (!messages) return [];
    const senderIds = [...new Set(messages.map((m: any) => m.sender_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, username, display_name, avatar_url")
      .in("user_id", senderIds);

    const profileMap = new Map(profiles?.map((p: any) => [p.user_id, p]) || []);
    return messages.map((m: any) => ({ ...m, profile: profileMap.get(m.sender_id) }));
  }, []);

  const sendGroupMessage = useCallback(async (groupId: string, text: string) => {
    if (!currentUserId || !text.trim()) return;
    await supabase.from("group_messages").insert({
      group_id: groupId,
      sender_id: currentUserId,
      text: text.trim(),
    });
  }, [currentUserId]);

  const deleteGroupMessage = useCallback(async (messageId: string) => {
    if (!currentUserId) return;
    const { error } = await supabase
      .from("group_messages")
      .delete()
      .eq("id", messageId)
      .eq("sender_id", currentUserId);
    if (error) toast.error("Couldn't delete this message");
  }, [currentUserId]);

  const fetchGroupMembers = useCallback(async (groupId: string): Promise<GroupMember[]> => {
    const { data: members } = await supabase
      .from("group_members")
      .select("*")
      .eq("group_id", groupId);
    if (!members) return [];
    const userIds = members.map((m: any) => m.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, username, display_name, avatar_url")
      .in("user_id", userIds);
    const profileMap = new Map(profiles?.map((p: any) => [p.user_id, p]) || []);
    return members.map((m: any) => ({ ...m, profile: profileMap.get(m.user_id) }));
  }, []);

  const addMember = useCallback(async (groupId: string, userId: string) => {
    const { error } = await supabase.from("group_members").insert({ group_id: groupId, user_id: userId, role: "member" });
    if (error) toast.error("Failed to add member: " + error.message);
    else toast.success("Member added to group! 🎉");
  }, []);

  const removeMember = useCallback(async (groupId: string, userId: string) => {
    const { error } = await supabase.from("group_members").delete().eq("group_id", groupId).eq("user_id", userId);
    if (error) toast.error("Failed to remove member");
    else toast.success("Member removed from group");
  }, []);

  const leaveGroup = useCallback(async (groupId: string) => {
    if (!currentUserId) return;
    const { error } = await supabase
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("user_id", currentUserId);
    if (error) {
      toast.error("Failed to leave group: " + error.message);
    } else {
      toast.success("You left the group");
      fetchGroups();
    }
  }, [currentUserId, fetchGroups]);

  const updateMemberRole = useCallback(async (groupId: string, userId: string, role: "admin" | "member") => {
    const { error } = await supabase
      .from("group_members")
      .update({ role })
      .eq("group_id", groupId)
      .eq("user_id", userId);
    if (error) {
      toast.error("Failed to update role: " + error.message);
    } else {
      toast.success(role === "admin" ? "Promoted to Group Admin! ★" : "Dismissed as Admin");
    }
  }, []);

  const updateGroupInfo = useCallback(async (groupId: string, name: string, description: string) => {
    if (!name.trim()) {
      toast.error("Group name cannot be empty");
      return;
    }
    const { error } = await supabase
      .from("groups")
      .update({ name: name.trim(), description: description.trim() || null })
      .eq("id", groupId);
    if (error) {
      toast.error("Failed to update group: " + error.message);
    } else {
      toast.success("Group info updated! ✅");
      fetchGroups();
    }
  }, [fetchGroups]);

  const updateGroupAvatar = useCallback(async (groupId: string, avatarUrl: string) => {
    const { error } = await supabase
      .from("groups")
      .update({ avatar_url: avatarUrl })
      .eq("id", groupId);
    if (error) {
      toast.error("Failed to update group icon: " + error.message);
    } else {
      toast.success("Group icon updated successfully! 📸");
      fetchGroups();
    }
  }, [fetchGroups]);

  const deleteGroup = useCallback(async (groupId: string) => {
    await supabase.from("groups").delete().eq("id", groupId);
    fetchGroups();
    toast.success("Group deleted");
  }, [fetchGroups]);

  return {
    groups,
    loading,
    createGroup,
    fetchGroupMessages,
    sendGroupMessage,
    deleteGroupMessage,
    fetchGroupMembers,
    addMember,
    removeMember,
    leaveGroup,
    updateMemberRole,
    updateGroupInfo,
    updateGroupAvatar,
    deleteGroup,
    refetch: fetchGroups,
  };
}
