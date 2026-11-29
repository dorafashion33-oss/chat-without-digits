import { notifyPush } from "@/lib/push";
import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCallSounds } from "./useCallSounds";
import { recordCallLog } from "@/lib/callHistory";

export type CallState = "idle" | "calling" | "ringing" | "connected" | "ended";
export type CallType = "voice" | "video";

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export function useWebRTC(currentUserId: string | undefined) {
  const [callState, setCallState] = useState<CallState>("idle");
  const [callType, setCallType] = useState<CallType>("voice");
  const [remoteUserId, setRemoteUserId] = useState<string | null>(null);
  const [remoteProfile, setRemoteProfile] = useState<any>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [isRemoteOnline, setIsRemoteOnline] = useState<boolean | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const durationIntervalRef = useRef<ReturnType<typeof setInterval>>();
  const callingTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const isInitiatorRef = useRef(false);

  const { playRingtone, playDialTone, stopSound } = useCallSounds();

  const saveCallHistory = useCallback(
    async (targetId: string, profile: any, type: CallType, status: string, duration: number, isCaller: boolean) => {
      if (!currentUserId || !targetId) return;

      const direction = isCaller ? (status === "answered" ? "outgoing" : "missed") : (status === "answered" ? "incoming" : "missed");
      const uname = profile?.username || "buzz_user";
      const dname = profile?.display_name || uname;

      // 1. Save in local device call log (powers the Connect tab)
      recordCallLog({
        userId: targetId,
        username: uname,
        displayName: dname,
        callType: type,
        direction,
        duration,
      });

      // 2. Sync to cloud database
      try {
        await supabase.from("call_history").insert({
          caller_id: isCaller ? currentUserId : targetId,
          callee_id: isCaller ? targetId : currentUserId,
          call_type: type,
          status,
          duration,
          ended_at: new Date().toISOString(),
        });
      } catch {}
    },
    [currentUserId]
  );

  const cleanup = useCallback(
    (saveHistory = true, status?: string) => {
      stopSound();
      const rId = remoteUserId || (window as any).__pendingOffer?.from;
      const rProf = remoteProfile || (window as any).__pendingProfile;
      const cType = callType;
      const dur = callDuration;
      const isCaller = isInitiatorRef.current;

      pcRef.current?.close();
      pcRef.current = null;
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      remoteStreamRef.current = null;
      clearInterval(durationIntervalRef.current);
      clearTimeout(callingTimeoutRef.current);

      if (saveHistory && rId && currentUserId) {
        const finalStatus = status || (dur > 0 ? "answered" : "missed");
        saveCallHistory(rId, rProf, cType, finalStatus, dur, isCaller);
      }

      setCallDuration(0);
      setCallState("idle");
      setRemoteUserId(null);
      setRemoteProfile(null);
      setIsRemoteOnline(null);
      isInitiatorRef.current = false;
      delete (window as any).__pendingOffer;
      delete (window as any).__pendingProfile;
    },
    [stopSound, remoteUserId, remoteProfile, callType, callDuration, currentUserId, saveCallHistory]
  );

  const requestPermission = useCallback(async (type: CallType): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });
      stream.getTracks().forEach((t) => t.stop());
      return true;
    } catch {
      toast.error(
        type === "video"
          ? "Camera aur microphone ki permission deni hogi"
          : "Microphone ki permission deni hogi"
      );
      return false;
    }
  }, []);

  const getMedia = useCallback(async (type: CallType) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch {
      toast.error("Camera/microphone access denied");
      return null;
    }
  }, []);

  const createPC = useCallback(
    (remoteId: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      pc.onicecandidate = async (e) => {
        if (e.candidate && currentUserId) {
          await supabase.channel("call-signaling").send({
            type: "broadcast",
            event: "ice-candidate",
            payload: { from: currentUserId, to: remoteId, candidate: e.candidate },
          });
        }
      };

      pc.ontrack = (e) => {
        remoteStreamRef.current = e.streams[0];
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = e.streams[0];
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          stopSound();
          setCallState("connected");
          durationIntervalRef.current = setInterval(() => setCallDuration((d) => d + 1), 1000);
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          cleanup();
        }
      };

      return pc;
    },
    [currentUserId, cleanup, stopSound]
  );

  const startCall = useCallback(
    async (targetUserId: string, type: CallType) => {
      if (!currentUserId) return;

      const hasPermission = await requestPermission(type);
      if (!hasPermission) return;

      isInitiatorRef.current = true;
      setCallType(type);
      setRemoteUserId(targetUserId);
      setCallState("calling");
      setIsRemoteOnline(false);

      // Play soft marimba dial tone immediately while ringing
      void playDialTone();

      const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", targetUserId).single();
      if (profile) setRemoteProfile(profile);

      const stream = await getMedia(type);
      if (!stream) { cleanup(); return; }

      const pc = createPC(targetUserId);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const channel = supabase.channel("call-signaling");
      await channel.send({
        type: "broadcast",
        event: "call-offer",
        payload: { from: currentUserId, to: targetUserId, offer, callType: type },
      });

      notifyPush(targetUserId, "call", { callType: type });

      // Auto-end after 45s if no answer
      callingTimeoutRef.current = setTimeout(() => {
        if (pcRef.current?.connectionState !== "connected") {
          toast.info("No answer");
          cleanup(true, "missed");
        }
      }, 45000);
    },
    [currentUserId, getMedia, createPC, cleanup, requestPermission, playDialTone]
  );

  const answerCall = useCallback(
    async (fromUserId: string, offer: RTCSessionDescriptionInit, type: CallType) => {
      if (!currentUserId) return;
      stopSound();
      isInitiatorRef.current = false;
      setCallType(type);
      setRemoteUserId(fromUserId);
      setCallState("connected");

      const stream = await getMedia(type);
      if (!stream) { cleanup(); return; }

      const pc = createPC(fromUserId);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const channel = supabase.channel("call-signaling");
      await channel.send({
        type: "broadcast",
        event: "call-answer",
        payload: { from: currentUserId, to: fromUserId, answer },
      });
    },
    [currentUserId, getMedia, createPC, cleanup, stopSound]
  );

  const endCall = useCallback(() => {
    if (remoteUserId && currentUserId) {
      supabase.channel("call-signaling").send({
        type: "broadcast",
        event: "call-end",
        payload: { from: currentUserId, to: remoteUserId },
      });
    }
    cleanup(true, callDuration > 0 ? "answered" : "missed");
  }, [remoteUserId, currentUserId, cleanup, callDuration]);

  const toggleMute = useCallback(() => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) audioTrack.enabled = !audioTrack.enabled;
  }, []);

  const toggleVideo = useCallback(() => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) videoTrack.enabled = !videoTrack.enabled;
  }, []);

  // Persistent Signaling Channel (doesn't disconnect on callState change)
  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel("call-signaling")
      .on("broadcast", { event: "call-offer" }, async (payload) => {
        const data = payload.payload;
        if (data?.to === currentUserId && pcRef.current === null) {
          const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", data.from).single();
          setRemoteProfile(profile);
          setRemoteUserId(data.from);
          setCallType(data.callType || "voice");
          setCallState("ringing");
          void playRingtone();
          (window as any).__pendingOffer = { from: data.from, offer: data.offer, type: data.callType };
          (window as any).__pendingProfile = profile;
          
          channel.send({ type: "broadcast", event: "call-ringing", payload: { from: currentUserId, to: data.from } });
        }
      })
      .on("broadcast", { event: "call-ringing" }, (payload) => {
        const data = payload.payload;
        if (data?.to === currentUserId && pcRef.current && pcRef.current.connectionState !== "connected") {
          setIsRemoteOnline(true);
        }
      })
      .on("broadcast", { event: "call-answer" }, async (payload) => {
        const data = payload.payload;
        if (data?.to === currentUserId && pcRef.current) {
          stopSound();
          await pcRef.current.setRemoteDescription(data.answer);
        }
      })
      .on("broadcast", { event: "ice-candidate" }, async (payload) => {
        const data = payload.payload;
        if (data?.to === currentUserId && pcRef.current) {
          try {
            await pcRef.current.addIceCandidate(data.candidate);
          } catch {}
        }
      })
      .on("broadcast", { event: "call-end" }, (payload) => {
        const data = payload.payload;
        if (data?.to === currentUserId) {
          cleanup();
          toast.info("Call ended");
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, cleanup, playRingtone, stopSound]);

  const acceptCall = useCallback(async () => {
    stopSound();
    const pending = (window as any).__pendingOffer;
    if (pending) {
      await answerCall(pending.from, pending.offer, pending.type);
      delete (window as any).__pendingOffer;
    }
  }, [answerCall, stopSound]);

  const rejectCall = useCallback(() => {
    stopSound();
    if (remoteUserId && currentUserId) {
      supabase.channel("call-signaling").send({
        type: "broadcast",
        event: "call-end",
        payload: { from: currentUserId, to: remoteUserId },
      });
    }
    cleanup(true, "rejected");
  }, [remoteUserId, currentUserId, cleanup, stopSound]);

  return {
    callState,
    callType,
    remoteUserId,
    remoteProfile,
    callDuration,
    localVideoRef,
    remoteVideoRef,
    isRemoteOnline,
    startCall,
    endCall,
    acceptCall,
    rejectCall,
    toggleMute,
    toggleVideo,
  };
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
