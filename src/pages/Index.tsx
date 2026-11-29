import { syncPush, enablePush } from "@/lib/push";
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWebRTC } from "@/hooks/useWebRTC";
import { useGroupCall } from "@/hooks/useGroupCall";
import ChatSidebar from "@/components/chat/ChatSidebar";
import ChatWindow from "@/components/chat/ChatWindow";
import CallScreen from "@/components/chat/CallScreen";
import GroupCallScreen from "@/components/chat/GroupCallScreen";
import SectionPanel from "@/components/chat/SectionPanel";
import NavIconBar from "@/components/chat/NavIconBar";
import AuthPage from "./AuthPage";
import NewFeatureSpotlight from "@/components/chat/NewFeatureSpotlight";
import { runAutoCleanup } from "@/lib/autoCleanup";
import { listenForRemoteLogout } from "@/lib/buzzConnect";
import { toast } from "sonner";
import { Bell, X } from "lucide-react";

export default function Index() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("chats");
  const [activeChat, setActiveChat] = useState<{ id: string; name: string; avatar?: string } | null>(null);
  const [activeGroup, setActiveGroup] = useState<{ id: string; name: string; avatar_url?: string } | null>(null);
  const [username, setUsername] = useState("");
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const navigate = useNavigate();

  const currentUserId = session?.user?.id;

  const webrtc = useWebRTC(currentUserId);
  const groupCall = useGroupCall(currentUserId);

  const handleStartCall = useCallback(
    (targetUserId: string, type: "voice" | "video") => {
      webrtc.startCall(targetUserId, type);
    },
    [webrtc]
  );

  const fetchGroupMembers = useCallback(async (groupId: string): Promise<string[]> => {
    const { data } = await supabase
      .from("group_members")
      .select("user_id")
      .eq("group_id", groupId);
    return (data || []).map((m: any) => m.user_id);
  }, []);

  const handleStartGroupCall = useCallback(async (groupId: string, gName: string, type: "voice" | "video") => {
    const memberIds = await fetchGroupMembers(groupId);
    groupCall.startGroupCall(groupId, gName, memberIds, type);
  }, [groupCall, fetchGroupMembers]);

  // Sync Push & Auto Cleanup on user login
  useEffect(() => {
    if (currentUserId) {
      syncPush(currentUserId);
      runAutoCleanup(currentUserId);

      // Agar user ne notification permission abhi decide nahi ki hai
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        setShowPushPrompt(true);
      }
    }
  }, [currentUserId]);

  const handleEnablePushNotification = async () => {
    if (!currentUserId) return;
    
    // Agar Chrome me pehle se blocked hai toh helpful guide dikhayein
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied") {
      toast.error("Notifications Chrome me blocked hain. URL ke paas 🔒 lock icon par tap karke Permissions ➔ Allow karein, phir page reload karein.", {
        duration: 7000,
      });
      return;
    }

    const ok = await enablePush(currentUserId);
    if (ok) {
      setShowPushPrompt(false);
      toast.success("Notifications enabled! 🔔 Never miss messages or calls.");
    } else {
      toast.error("Notification permission nahi mili. URL ke paas 🔒 lock icon se allow karein.");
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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        const meta = session.user.user_metadata;
        setUsername(meta?.username || meta?.display_name || "User");
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        const meta = session.user.user_metadata;
        setUsername(meta?.username || meta?.display_name || "User");
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return <AuthPage onAuth={() => {}} />;
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background">
      {/* PUSH NOTIFICATION OPT-IN BANNER */}
      {showPushPrompt && (
        <div className="relative z-50 flex items-center justify-between border-b border-amber-500/20 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-500 animate-pulse" />
            <span className="font-medium text-foreground">
              Naye messages aur calls ke alerts pane ke liye notifications turn on karein.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleEnablePushNotification}
              className="rounded-full bg-amber-500 px-3 py-1 font-bold text-black transition-all hover:bg-amber-400 active:scale-95"
            >
              Turn On
            </button>
            <button
              onClick={() => setShowPushPrompt(false)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* NEW FEATURE SPOTLIGHT */}
      <NewFeatureSpotlight />

      {/* WEBRTC CALL SCREENS */}
      {webrtc.callState !== "idle" && (
        <CallScreen
          callState={webrtc.callState}
          callType={webrtc.callType}
          remoteProfile={webrtc.remoteProfile}
          callDuration={webrtc.callDuration}
          localVideoRef={webrtc.localVideoRef}
          remoteVideoRef={webrtc.remoteVideoRef}
          isRemoteOnline={webrtc.isRemoteOnline}
          onEndCall={webrtc.endCall}
          onAccept={webrtc.acceptCall}
          onReject={webrtc.rejectCall}
          onToggleMute={webrtc.toggleMute}
          onToggleVideo={webrtc.toggleVideo}
        />
      )}

      {groupCall.callState !== "idle" && (
        <GroupCallScreen
          callState={groupCall.callState}
          callType={groupCall.callType}
          groupName={groupCall.groupName}
          participants={groupCall.participants}
          callDuration={groupCall.callDuration}
          onEndCall={groupCall.endGroupCall}
          onToggleMute={groupCall.toggleMute}
          onToggleVideo={groupCall.toggleVideo}
        />
      )}

      {/* MAIN APP LAYOUT */}
      <div className="flex flex-1 overflow-hidden">
        {/* DESKTOP NAV ICON BAR */}
        <NavIconBar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            if (tab === "discover") navigate("/discover");
          }}
          unreadCount={0}
        />

        {/* SECTION PANELS (Moments, Connect, Settings, etc.) */}
        {activeTab !== "chats" ? (
          <SectionPanel
            activeTab={activeTab}
            currentUserId={currentUserId}
            username={username}
            onSelectChat={(chat) => {
              setActiveChat(chat);
              setActiveGroup(null);
              setActiveTab("chats");
            }}
            onStartCall={handleStartCall}
          />
        ) : (
          /* CHATS VIEW */
          <div className="flex flex-1 overflow-hidden">
            <div
              className={`w-full md:w-80 lg:w-96 border-r border-border ${
                activeChat || activeGroup ? "hidden md:block" : "block"
              }`}
            >
              <ChatSidebar
                currentUserId={currentUserId}
                activeChatId={activeChat?.id || activeGroup?.id}
                onSelectChat={(chat) => {
                  setActiveChat(chat);
                  setActiveGroup(null);
                }}
                onSelectGroup={(group) => {
                  setActiveGroup(group);
                  setActiveChat(null);
                }}
                onStartCall={handleStartCall}
              />
            </div>

            <div
              className={`flex-1 ${
                !activeChat && !activeGroup ? "hidden md:flex" : "flex"
              }`}
            >
              <ChatWindow
                currentUserId={currentUserId}
                activeChat={activeChat}
                activeGroup={activeGroup}
                onBack={() => {
                  setActiveChat(null);
                  setActiveGroup(null);
                }}
                onStartCall={(type) => {
                  if (activeChat) {
                    handleStartCall(activeChat.id, type);
                  } else if (activeGroup) {
                    handleStartGroupCall(activeGroup.id, activeGroup.name, type);
                  }
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
