import { usePresence } from "@/hooks/usePresence";
import { canRestoreAuthSession, clearAuthSessionPersistence } from "@/lib/authPersistence";
import { syncPush, enablePush } from "@/lib/push";
import { runAutoCleanup } from "@/lib/autoCleanup";
import { listenForRemoteLogout } from "@/lib/buzzConnect";
import { toast } from "sonner";
import { useState, useCallback, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import NavIconBar, { type NavSection } from "@/components/chat/NavIconBar";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatWindow from "@/components/chat/ChatWindow";
import EmptyChat from "@/components/chat/EmptyChat";
import SectionPanel from "@/components/chat/SectionPanel";
import MobileBottomNav from "@/components/chat/MobileBottomNav";
import GroupSidebar from "@/components/chat/GroupSidebar";
import GroupChatWindow from "@/components/chat/GroupChatWindow";
import CallScreen from "@/components/chat/CallScreen";
import GroupCallScreen from "@/components/chat/GroupCallScreen";
import BuzzLanding from "@/pages/BuzzLanding";
import { useRealtimeMessages } from "@/hooks/useRealtimeMessages";
import { useMoments } from "@/hooks/useMoments";
import { useGroups } from "@/hooks/useGroups";
import { useWebRTC } from "@/hooks/useWebRTC";
import { useGroupCall } from "@/hooks/useGroupCall";
import type { Session } from "@supabase/supabase-js";
import { ChatThemeProvider } from "@/components/chat/ChatThemeProvider";
import BuzzLogoAnimation from "@/components/chat/BuzzLogoAnimation";
import NewFeatureSpotlight from "@/components/chat/NewFeatureSpotlight";
import { Bell, X } from "lucide-react";

const Index = () => {
  const location = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>("streams");
  const [showGroups, setShowGroups] = useState(false);
  const [username, setUsername] = useState<string>("");
  const [showPushPrompt, setShowPushPrompt] = useState(false);

  const currentUserId = session?.user?.id;
  const {
    threads,
    profiles,
    sendMessage,
    deleteMessage,
    editMessage,
    markAsRead,
    sendTyping,
    typingUsers,
    clearChat,
    deleteChat,
  } = useRealtimeMessages(currentUserId);
    usePresence(currentUserId);

  const { moments, postMoment, deleteMoment, recordView } = useMoments(currentUserId);

  const {
    groups,
    createGroup,
    fetchGroupMessages,
    sendGroupMessage,
    deleteGroupMessage,
    fetchGroupMembers,
    addMember,
    removeMember,
    updateMemberRole,
    updateGroupInfo,
    deleteGroup,
    refetch: refetchGroups,
  } = useGroups(currentUserId);

  const {
    callState,
    callType,
    remoteProfile,
    callDuration,
    localVideoRef,
    remoteVideoRef,
    isRemoteOnline,
    isScreenSharing,
    isRemoteScreenSharing,
    networkPing,
    networkQuality,
    startScreenShare,
    stopScreenShare,
    startCall,
    endCall,
    acceptCall,
    rejectCall,
    toggleMute,
    toggleVideo,
    flipCamera,
  } = useWebRTC(currentUserId);

  const groupCall = useGroupCall(currentUserId);

  const handleStartGroupCall = useCallback(
    async (groupId: string, gName: string, type: "voice" | "video") => {
      const members = await fetchGroupMembers(groupId);
      const memberIds = members.map((m) => m.user_id).filter((id) => id !== currentUserId);
      groupCall.startGroupCall(groupId, gName, memberIds, type);
    },
    [groupCall, fetchGroupMembers, currentUserId]
  );

  // Sync Push & Auto Cleanup on user login
  useEffect(() => {
    if (currentUserId) {
      syncPush(currentUserId);
      runAutoCleanup(currentUserId);

       // Har baar check karega: jab tak permission granted na ho, user ko prompt dikhega
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission !== "granted") {
        setShowPushPrompt(true);
      }
    }
  }, [currentUserId]);

  const handleEnablePushNotification = async () => {
    if (!currentUserId) return;

    // Agar Chrome Android me notifications pehle se blocked/dismissed hain
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied") {
      toast.error(
        "Chrome me Notifications Blocked hain! Unlock karne ke liye: 1) Address bar me 🔒 Lock icon tap karein 2) Permissions me jayein 3) Notifications ko Allow karke page refresh karein.",
        { duration: 9000 }
      );
      return;
    }

    const ok = await enablePush(currentUserId);
    if (ok) {
      setShowPushPrompt(false);
      toast.success("Notifications active! 🔔 Ab call aur messages background me aayenge.");
    } else {
      toast.error("Permission nahi mili. Browser ke lock icon se Notifications Allow karein.");
    }
  };

  // Remote Logout Listener
  useEffect(() => {
    if (!username) return;

    const unsubscribe = listenForRemoteLogout(username, async (reason) => {
      toast.error(reason, { duration: 5000 });
      await supabase.auth.signOut();
      localStorage.removeItem("buzz:current-device-id");
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    });

    return () => unsubscribe();
  }, [username]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session && !canRestoreAuthSession()) {
        await supabase.auth.signOut();
        clearAuthSessionPersistence();
        setSession(null);
        setUsername("");
        setLoading(false);
        return;
      }

      setSession(session);
      if (session?.user) {
        const meta = session.user.user_metadata;
        setUsername(meta?.username || meta?.display_name || "User");
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session && !canRestoreAuthSession()) {
        await supabase.auth.signOut();
        clearAuthSessionPersistence();
        setSession(null);
        setUsername("");
        setLoading(false);
        return;
      }

      setSession(session);
      if (session?.user) {
        const meta = session.user.user_metadata;
        setUsername(meta?.username || meta?.display_name || "User");
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Active chat me naya message aate hi ya window focus hote hi turant mark as read karein
  useEffect(() => {
    if (!activeChatId) return;
    const hasUnread = activeThread?.messages?.some(
      (m) => m.sender_id === activeChatId && !m.read_at
    );
    if (hasUnread) {
      markAsRead(activeChatId);
    }
  }, [activeChatId, activeThread?.messages, markAsRead]);

  // Window/Tab par wapas aane par bhi active chat ko read mark karein
  useEffect(() => {
    const handleFocus = () => {
      if (activeChatId) markAsRead(activeChatId);
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [activeChatId, markAsRead]);
  const isStreamsSection = activeSection === "streams";
  const [extraProfile, setExtraProfile] = useState<import("@/hooks/useRealtimeMessages").DbProfile | null>(null);

  useEffect(() => {
    if (!activeChatId || profiles.some((p) => p.user_id === activeChatId) || extraProfile?.user_id === activeChatId)
      return;
    supabase
      .from("profiles")
      .select("*")
      .eq("user_id", activeChatId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setExtraProfile(data);
      });
  }, [activeChatId, profiles, extraProfile?.user_id]);

  // Build virtual thread for new chats
  const activeThread = (() => {
    const existing = threads.find((t) => t.id === activeChatId);
    if (existing) return existing;
    if (!activeChatId || !isStreamsSection || showGroups) return null;
    const profile =
      profiles.find((p) => p.user_id === activeChatId) ||
      (extraProfile?.user_id === activeChatId ? extraProfile : undefined);

    // Instant fallback profile — chat window bina delay ke turant open hogi
    const resolvedProfile = profile || {
      id: activeChatId,
      user_id: activeChatId,
      username: "user",
      display_name: "Buzz User",
      avatar_url: null,
      bio: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      website: null,
    };

    return {
      id: activeChatId,
      profile: resolvedProfile,
      messages: [],
      lastMessage: "",
      lastMessageTime: "",
      unreadCount: 0,
    } as import("@/hooks/useRealtimeMessages").ChatThread;
  })();
  
  const activeGroup = groups.find((g) => g.id === activeGroupId) || null;
  const totalUnread = threads.reduce((sum, t) => sum + t.unreadCount, 0);
  const isOtherTyping = activeChatId ? typingUsers.has(activeChatId) : false;

  const handleSendMessage = useCallback(
    (receiverId: string, text: string) => {
      // WhatsApp Rule: Reply bhejte hi saamne wale ke unread messages ko turant read mark karein
      markAsRead(receiverId);
      sendMessage(receiverId, text);
    },
    [sendMessage, markAsRead]
  );

  const handleNavigate = useCallback((section: NavSection) => {
    setActiveSection(section);
    if (section !== "streams") {
      setActiveChatId(null);
      setShowGroups(false);
      setActiveGroupId(null);
    }
  }, []);

  const handleStartChat = useCallback((userId: string) => {
    setActiveChatId(userId);
    setActiveSection("streams");
    setShowGroups(false);
    setActiveGroupId(null);
  }, []);

  const handleToggleGroups = useCallback(() => {
    setShowGroups((prev) => !prev);
    setActiveChatId(null);
    setActiveGroupId(null);
    setActiveSection("streams");
  }, []);

  const handleSelectGroup = useCallback((groupId: string) => {
    setActiveGroupId(groupId);
    setActiveChatId(null);
  }, []);

  const handleStartCall = useCallback(
    (userId: string, type: "voice" | "video") => {
      startCall(userId, type);
    },
    [startCall]
  );

  const handleCreateGroup = useCallback(
    async (name: string, description: string, memberIds: string[]) => {
      await createGroup(name, description, memberIds);
      refetchGroups();
    },
    [createGroup, refetchGroups]
  );

  const handleDeleteGroup = useCallback(
    async (groupId: string) => {
      await deleteGroup(groupId);
      setActiveGroupId(null);
    },
    [deleteGroup]
  );

  // Snappy Logo Animation on App Loading
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <BuzzLogoAnimation size="lg" showAura={true} showTagline={true} />
      </div>
    );
  }

  if (!session) return <BuzzLanding page={location.pathname} />;

  const isMobileChatOpen = (!!activeChatId || !!activeGroupId) && isStreamsSection;

return (
    <ChatThemeProvider key={session.user.id} userId={session.user.id}>
      <NewFeatureSpotlight userId={session.user.id} />
      <div className="flex h-dvh min-h-0 w-full min-w-0 overflow-hidden bg-background">
        {/* Call screen overlay */}
        {callState !== "idle" && (
          <CallScreen
            callState={callState}
            callType={callType}
            remoteProfile={remoteProfile}
            callDuration={callDuration}
            localVideoRef={localVideoRef as React.RefObject<HTMLVideoElement>}
            remoteVideoRef={remoteVideoRef as React.RefObject<HTMLVideoElement>}
            isRemoteOnline={isRemoteOnline}
            isScreenSharing={isScreenSharing}
            isRemoteScreenSharing={isRemoteScreenSharing}
            networkPing={networkPing}
            networkQuality={networkQuality}
            onToggleScreenShare={isScreenSharing ? stopScreenShare : startScreenShare}
            onEndCall={endCall}
            onAccept={acceptCall}
            onReject={rejectCall}
            onToggleMute={toggleMute}
            onToggleVideo={toggleVideo}
            onFlipCamera={flipCamera}
          />
        )}

        {/* Group call overlay */}
        {groupCall.state === "connected" && (
          <GroupCallScreen
            groupName={groupCall.groupName}
            callType={groupCall.callType}
            duration={groupCall.duration}
            participants={groupCall.participants}
            localVideoRef={groupCall.localVideoRef as React.RefObject<HTMLVideoElement>}
            onEnd={groupCall.endGroupCall}
            onToggleMute={groupCall.toggleMute}
            onToggleVideo={groupCall.toggleVideo}
          />
        )}

        {/* Incoming group call invite */}
        {groupCall.incomingInvite && groupCall.state === "idle" && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-card rounded-3xl p-8 max-w-sm w-full mx-4 text-center shadow-2xl">
              <div className="flex h-20 w-20 mx-auto items-center justify-center rounded-full gradient-brand text-white text-3xl mb-4 animate-pulse">
                📞
              </div>
              <h3 className="text-xl font-bold text-foreground mb-1">
                Group {groupCall.incomingInvite.type} call
              </h3>
              <p className="text-sm text-muted-foreground mb-6">{groupCall.incomingInvite.groupName}</p>
              <div className="flex gap-4 justify-center">
                <button
                  onClick={groupCall.rejectInvite}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg"
                >
                  ✕
                </button>
                <button
                  onClick={groupCall.acceptInvite}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-white shadow-lg animate-pulse"
                >
                  ✓
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Desktop sidebar nav */}
        <div className="hidden lg:flex">
          <NavIconBar active={activeSection} onNavigate={handleNavigate} />
        </div>

        {/* Left panel */}
        <div
          className={`h-full w-full min-w-0 flex-shrink-0 border-r border-border lg:w-[380px] ${
            isMobileChatOpen ? "hidden lg:block" : "block"
          }`}
        >
         {/* Persistent Permissions Opt-in Banner - Reminds user on every visit until granted */}
          {showPushPrompt && (
            <div className="relative z-50 flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-2.5 text-xs text-[#0a0a0a] shadow-sm">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#0a0a0a] animate-bounce shrink-0" />
                <span className="font-bold text-[11px] leading-tight text-[#0a0a0a]">
                  Allow Notifications & Calls: Get background rings when closed.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleEnablePushNotification}
                  className="bz-btn bz-btn-ink px-2.5 py-1 text-[11px] font-black uppercase text-amber-300 shadow-[0_2px_0_0_#0a0a0a]"
                >
                  Allow Now
                </button>
                <button
                  onClick={() => setShowPushPrompt(false)}
                  className="p-1 hover:bg-black/10 rounded-lg text-[#0a0a0a]"
                  aria-label="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {isStreamsSection ? (
            showGroups ? (
              <GroupSidebar
                groups={groups}
                activeGroupId={activeGroupId}
                onSelectGroup={handleSelectGroup}
                onCreateGroup={handleCreateGroup}
                onBack={() => setShowGroups(false)}
              />
            ) : (
              <ChatSidebar
                threads={threads}
                profiles={profiles}
                activeChatId={activeChatId}
                onSelectChat={setActiveChatId}
                onStartChat={handleStartChat}
                username={username}
                onNavigate={handleNavigate}
                onToggleGroups={handleToggleGroups}
                onClearChat={clearChat}
                onDeleteChat={deleteChat}
              />
            )
          ) : (
            <SectionPanel
              section={activeSection}
              onBack={() => setActiveSection("streams")}
              username={username}
              currentUserId={currentUserId}
              onStartChat={handleStartChat}
              moments={moments}
              onPostMoment={postMoment}
              onDeleteMoment={deleteMoment}
              onRecordView={recordView}
              groups={groups}
              onCreateGroup={handleCreateGroup}
              onSelectGroup={handleSelectGroup}
              onStartCall={handleStartCall}
            />
          )}
        </div>

        {/* Right panel */}
        <div className={`h-full min-w-0 flex-1 ${isMobileChatOpen ? "block" : "hidden lg:block"}`}>
           {isStreamsSection && activeGroupId && activeGroup ? (
            <GroupChatWindow
              group={activeGroup}
              currentUserId={session.user.id}
              profiles={profiles}
              onSendMessage={sendGroupMessage}
              fetchMessages={fetchGroupMessages}
              fetchMembers={fetchGroupMembers}
              onAddMember={addMember}
              onRemoveMember={removeMember}
              onUpdateMemberRole={updateMemberRole}
              onUpdateGroupInfo={updateGroupInfo}
              onDeleteGroup={handleDeleteGroup}
              onStartCall={handleStartCall}
              onStartGroupCall={(type) => handleStartGroupCall(activeGroup.id, activeGroup.name, type)}
              onBack={() => setActiveGroupId(null)}
              onDeleteMessage={deleteGroupMessage}
            />
          ) : isStreamsSection && activeThread ? (

            <ChatWindow
              thread={activeThread}
              currentUserId={session.user.id}
              onSendMessage={handleSendMessage}
              profiles={profiles}
              onDeleteMessage={deleteMessage}
              onEditMessage={editMessage}
              onTyping={sendTyping}
              isOtherTyping={isOtherTyping}
              onBack={() => setActiveChatId(null)}
              onStartCall={handleStartCall}
              onClearChat={clearChat}
              onDeleteChat={deleteChat}
            />
          ) : (
            <EmptyChat />
          )}
        </div>

        {/* Mobile bottom nav */}
        {!isMobileChatOpen && (
          <MobileBottomNav active={activeSection} onNavigate={handleNavigate} unreadCount={totalUnread} />
        )}
      </div>
    </ChatThemeProvider>
  );
};

export default Index;
