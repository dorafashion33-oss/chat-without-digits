import { notifyPush } from "@/lib/push";
import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCallSounds } from "./useCallSounds";
import { recordCallLog } from "@/lib/callHistory";

export type CallState = "idle" | "calling" | "ringing" | "connected" | "ended";
export type CallType = "voice" | "video";

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:global.stun.twilio.com:3478" },
  {
    urls: [
      "turn:openrelay.metered.ca:80",
      "turn:openrelay.metered.ca:443",
      "turn:openrelay.metered.ca:443?transport=tcp",
    ],
    username: "openrelayproject",
    credential: "openrelayproject",
  },
];

export function useWebRTC(currentUserId: string | undefined) {
  const [callState, setCallState] = useState<CallState>("idle");
  const [callType, setCallType] = useState<CallType>("voice");
  const [remoteUserId, setRemoteUserId] = useState<string | null>(null);
  const [remoteProfile, setRemoteProfile] = useState<any>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [isRemoteOnline, setIsRemoteOnline] = useState<boolean | null>(null);

  // Persistent refs to avoid stale closures in timeouts and cleanup
  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;

  const remoteUserIdRef = useRef<string | null>(null);
  const remoteProfileRef = useRef<any>(null);
  const callTypeRef = useRef<CallType>("voice");
  const callDurationRef = useRef(0);
  const isInitiatorRef = useRef(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const durationIntervalRef = useRef<ReturnType<typeof setInterval>>();
  const callingTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const offlineWarningTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const pingIntervalRef = useRef<ReturnType<typeof setInterval>>();
  const screenStreamRef = useRef<MediaStream | null>(null);

  // Live Screen Share & Network Health States
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isRemoteScreenSharing, setIsRemoteScreenSharing] = useState(false);
  const [networkPing, setNetworkPing] = useState<number>(18);
  const [networkQuality, setNetworkQuality] = useState<"excellent" | "fair" | "poor">("excellent");

  const { playRingtone, playDialTone, stopSound } = useCallSounds();

  const saveCallRecord = useCallback(
    async (targetId: string, profile: any, type: CallType, status: string, duration: number, isCaller: boolean) => {
      const myId = currentUserIdRef.current;
      if (!myId || !targetId) return;

      const direction = isCaller
        ? (status === "answered" ? "outgoing" : "missed")
        : (status === "answered" ? "incoming" : "missed");
      const uname = profile?.username || "buzz_user";
      const dname = profile?.display_name || uname;

      // 1. Save in local device call log (Connect Tab)
      recordCallLog({
        userId: targetId,
        username: uname,
        displayName: dname,
        callType: type,
        direction,
        duration,
      });

      // 2. Cloud DB backup (allowed for caller via RLS)
      try {
        if (isCaller) {
          await supabase.from("call_history").insert({
            caller_id: myId,
            callee_id: targetId,
            call_type: type,
            status,
            duration,
            ended_at: new Date().toISOString(),
          });
        }
      } catch {}
    },
    []
  );

  const cleanup = useCallback(
    (saveHistory = true, status?: string) => {
      stopSound();

      const rId = remoteUserIdRef.current || (window as any).__pendingOffer?.from;
      const rProf = remoteProfileRef.current || (window as any).__pendingProfile;
      const cType = callTypeRef.current;
      const dur = callDurationRef.current;
      const isCaller = isInitiatorRef.current;

            pcRef.current?.close();
      pcRef.current = null;
      // ⚡ Camera/Mic hardware immediate release
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => {
          t.stop();
          t.enabled = false;
        });
        localStreamRef.current = null;
      }
      remoteStreamRef.current = null;
      clearInterval(statsIntervalRef.current);
      clearInterval(durationIntervalRef.current);
      clearTimeout(callingTimeoutRef.current);
      clearTimeout(offlineWarningTimeoutRef.current);

      if (saveHistory && rId) {
        const finalStatus = status || (dur > 0 ? "answered" : "missed");
        saveCallRecord(rId, rProf, cType, finalStatus, dur, isCaller);
      }

      callDurationRef.current = 0;
      remoteUserIdRef.current = null;
      remoteProfileRef.current = null;
      isInitiatorRef.current = false;
      delete (window as any).__pendingOffer;
      delete (window as any).__pendingProfile;

      setCallDuration(0);
      setCallState("idle");
      setRemoteUserId(null);
      setRemoteProfile(null);
      setIsRemoteOnline(null);
    },
    [stopSound, saveCallRecord]
  );

  // Studio-Quality 48kHz Full-Band Opus Constraints
  const HD_AUDIO_CONSTRAINTS = {
    channelCount: 2,
    sampleRate: 48000,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  };

  const requestPermission = useCallback(async (type: CallType): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: HD_AUDIO_CONSTRAINTS,
        video: type === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } : false,
      });
      stream.getTracks().forEach((t) => t.stop());
      return true;
    } catch {
      toast.error(
        type === "video"
          ? "Camera aur microphone ki permission allow karein"
          : "Microphone ki permission allow karein"
      );
      return false;
    }
  }, []);

  const getMedia = useCallback(async (type: CallType) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: HD_AUDIO_CONSTRAINTS,
        video: type === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } : false,
      });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      return stream;
    } catch {
      toast.error("Camera/microphone access denied");
      return null;
    }
  }, []);

 const activeSignalingChannelRef = useRef<any>(null);

  const sendDirectSignal = useCallback((targetUserId: string, event: string, payload: any) => {
    const topic = `buzz-call:${targetUserId}`;
    let ch = activeSignalingChannelRef.current;
    if (!ch || ch.topic !== `realtime:${topic}`) {
      ch = supabase.channel(topic);
      activeSignalingChannelRef.current = ch;
    }
    
    if (ch.state === "joined") {
      ch.send({ type: "broadcast", event, payload });
    } else {
      ch.subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          ch.send({ type: "broadcast", event, payload });
        }
      });
    }
  }, []);

  const createPC = useCallback(
    (remoteId: string) => {
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      pc.onicecandidate = (e) => {
        if (e.candidate && currentUserIdRef.current) {
          sendDirectSignal(remoteId, "ice-candidate", {
            from: currentUserIdRef.current,
            candidate: e.candidate,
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
          clearTimeout(offlineWarningTimeoutRef.current);
          setCallState("connected");
          setIsRemoteOnline(true);
          durationIntervalRef.current = setInterval(() => {
            callDurationRef.current += 1;
            setCallDuration(callDurationRef.current);
          }, 1000);

          // WebRTC getStats Ping & Health Monitor (Every 2s)
          pingIntervalRef.current = setInterval(async () => {
            if (!pcRef.current) return;
            try {
              const stats = await pcRef.current.getStats();
              stats.forEach((report) => {
                if (report.type === "candidate-pair" && report.state === "succeeded") {
                  const rtt = report.currentRoundTripTime ? Math.round(report.currentRoundTripTime * 1000) : 18;
                  setNetworkPing(rtt);
                  if (rtt < 70) setNetworkQuality("excellent");
                  else if (rtt < 220) setNetworkQuality("fair");
                  else setNetworkQuality("poor");
                }
              });
            } catch {}
          }, 2000);
        } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          cleanup();
        }
      };

      return pc;
    },
    [sendDirectSignal, stopSound, cleanup]
  );

  const startCall = useCallback(
    async (targetUserId: string, type: CallType) => {
      const myId = currentUserIdRef.current;
      if (!myId) return;

      const hasPermission = await requestPermission(type);
      if (!hasPermission) return;

      isInitiatorRef.current = true;
      callTypeRef.current = type;
      remoteUserIdRef.current = targetUserId;
      setCallType(type);
      setRemoteUserId(targetUserId);
      setCallState("calling");
      setIsRemoteOnline(null); // Shows "Calling…" first

      // Play soft marimba dial tone immediately
      void playDialTone();

      const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", targetUserId).single();
      if (profile) {
        remoteProfileRef.current = profile;
        setRemoteProfile(profile);
      }

      const stream = await getMedia(type);
      if (!stream) { cleanup(); return; }

      const pc = createPC(targetUserId);
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Send offer to callee's direct inbox channel
      sendDirectSignal(targetUserId, "call-offer", {
        from: myId,
        to: targetUserId,
        offer,
        callType: type,
      });

      // Background push notification
      notifyPush(targetUserId, "call", { callType: type });

      // After 15s if no ACK from receiver, show "phone may be offline"
      offlineWarningTimeoutRef.current = setTimeout(() => {
        if (callState === "calling") {
          setIsRemoteOnline(false);
        }
      }, 15000);

      // Auto-end after 45s if unanswered
      callingTimeoutRef.current = setTimeout(() => {
        if (pcRef.current?.connectionState !== "connected") {
          toast.info("No answer");
          cleanup(true, "missed");
        }
      }, 45000);
    },
    [requestPermission, playDialTone, getMedia, createPC, sendDirectSignal, cleanup, callState]
  );

  const answerCall = useCallback(
    async (fromUserId: string, offer: RTCSessionDescriptionInit, type: CallType) => {
      const myId = currentUserIdRef.current;
      if (!myId) return;

      stopSound();
      isInitiatorRef.current = false;
      callTypeRef.current = type;
      remoteUserIdRef.current = fromUserId;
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

      sendDirectSignal(fromUserId, "call-answer", {
        from: myId,
        answer,
      });
    },
    [stopSound, getMedia, createPC, sendDirectSignal, cleanup]
  );

  const endCall = useCallback(() => {
    const myId = currentUserIdRef.current;
    const rId = remoteUserIdRef.current;
    if (myId && rId) {
      sendDirectSignal(rId, "call-end", { from: myId });
    }
    cleanup(true, callDurationRef.current > 0 ? "answered" : "missed");
  }, [sendDirectSignal, cleanup]);

  const toggleMute = useCallback(() => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) audioTrack.enabled = !audioTrack.enabled;
  }, []);

  const toggleVideo = useCallback(() => {
    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) videoTrack.enabled = !videoTrack.enabled;
  }, []);

  // Real Hardware Camera Switch (Front <-> Rear) with WebRTC Live Track Replacement
  const flipCamera = useCallback(async (): Promise<boolean> => {
    if (!pcRef.current || !localStreamRef.current) return false;
    const currentVideoTrack = localStreamRef.current.getVideoTracks()[0];
    if (!currentVideoTrack) return false;

    const currentFacing = currentVideoTrack.getSettings()?.facingMode;
    const nextFacing = currentFacing === "environment" ? "user" : "environment";

    try {
      let newStream: MediaStream;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { exact: nextFacing } },
          audio: false,
        });
      } catch {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing },
          audio: false,
        });
      }

      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) return false;

      // 1. Live WebRTC Sender par track replace karein taaki remote peer ko live flipped feed mile
      const senders = pcRef.current.getSenders();
      const videoSender = senders.find((s) => s.track && s.track.kind === "video");
      if (videoSender) {
        await videoSender.replaceTrack(newTrack);
      }

      // 2. Stop purana track aur local stream me naya attach karein
      currentVideoTrack.stop();
      localStreamRef.current.removeTrack(currentVideoTrack);
      localStreamRef.current.addTrack(newTrack);

      // 3. Local preview video element update karein
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }

      return true;
    } catch (err) {
      console.warn("Camera flip failed:", err);
      toast.error("Camera flip is device par support nahi karta");
      return false;
    }
  }, []);
  
  // Live 1-Tap Screen Sharing with Zero Disconnection Track Swap
  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setIsScreenSharing(false);

    // Revert WebRTC sender track back to camera video track
    if (pcRef.current && localStreamRef.current) {
      const originalVideoTrack = localStreamRef.current.getVideoTracks()[0];
      const videoSender = pcRef.current.getSenders().find((s) => s.track && s.track.kind === "video");
      if (videoSender && originalVideoTrack) {
        await videoSender.replaceTrack(originalVideoTrack);
      }
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
    }

    const rId = remoteUserIdRef.current;
    if (rId && currentUserIdRef.current) {
      sendDirectSignal(rId, "screen-share-status", { from: currentUserIdRef.current, active: false });
    }
    toast.info("Screen sharing ended");
  }, [sendDirectSignal]);

  const startScreenShare = useCallback(async (): Promise<boolean> => {
    if (!pcRef.current) {
      toast.error("Active call me hi screen share ho sakta hai");
      return false;
    }

    if (isScreenSharing) {
      await stopScreenShare();
      return false;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: "always" } as any,
        audio: false,
      });

      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return false;

      screenStreamRef.current = displayStream;

      // Handle user stopping share via browser system bar
      screenTrack.onended = () => {
        void stopScreenShare();
      };

      // Live track swap in PeerConnection
      const videoSender = pcRef.current.getSenders().find((s) => s.track && s.track.kind === "video");
      if (videoSender) {
        await videoSender.replaceTrack(screenTrack);
      } else {
        pcRef.current.addTrack(screenTrack, displayStream);
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = displayStream;
      }

      setIsScreenSharing(true);
      const rId = remoteUserIdRef.current;
      if (rId && currentUserIdRef.current) {
        sendDirectSignal(rId, "screen-share-status", { from: currentUserIdRef.current, active: true });
      }
      toast.success("Screen sharing started 📺");
      return true;
    } catch (err) {
      console.warn("Screen share cancelled:", err);
      return false;
    }
  }, [isScreenSharing, stopScreenShare, sendDirectSignal]);

  // Persistent User Inbox Signaling Channel
  useEffect(() => {
    if (!currentUserId) return;

    const myChannel = supabase
      .channel(`buzz-call:${currentUserId}`)
      .on("broadcast", { event: "call-offer" }, async (payload) => {
        const data = payload.payload;
        if (pcRef.current === null) {
          const { data: profile } = await supabase.from("profiles").select("*").eq("user_id", data.from).single();
          remoteProfileRef.current = profile;
          remoteUserIdRef.current = data.from;
          callTypeRef.current = data.callType || "voice";

          setRemoteProfile(profile);
          setRemoteUserId(data.from);
          setCallType(data.callType || "voice");
          setCallState("ringing");
          void playRingtone();

          (window as any).__pendingOffer = { from: data.from, offer: data.offer, type: data.callType };
          (window as any).__pendingProfile = profile;

          // Send instant "call-ringing" ACK to caller so their screen says "Ringing…"
          sendDirectSignal(data.from, "call-ringing", { from: currentUserId });
        }
      })
      .on("broadcast", { event: "call-ringing" }, () => {
        // Callee phone received the call & is ringing
        clearTimeout(offlineWarningTimeoutRef.current);
        setIsRemoteOnline(true);
      })
      .on("broadcast", { event: "call-answer" }, async (payload) => {
        const data = payload.payload;
        if (pcRef.current) {
          stopSound();
          await pcRef.current.setRemoteDescription(data.answer);
        }
      })
      .on("broadcast", { event: "ice-candidate" }, async (payload) => {
        const data = payload.payload;
        if (pcRef.current) {
          try {
            await pcRef.current.addIceCandidate(data.candidate);
          } catch {}
        }
      })
      .on("broadcast", { event: "screen-share-status" }, (payload) => {
        const active = payload.payload?.active ?? false;
        setIsRemoteScreenSharing(active);
        if (active) toast.info("Opposite user started screen sharing 📺");
      })
      .on("broadcast", { event: "call-end" }, () => {
        cleanup();
        toast.info("Call ended");
      })
      .subscribe();

     return () => {
      supabase.removeChannel(myChannel);
    };
  }, [currentUserId]);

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
    const myId = currentUserIdRef.current;
    const rId = remoteUserIdRef.current || (window as any).__pendingOffer?.from;
    if (myId && rId) {
      sendDirectSignal(rId, "call-end", { from: myId });
    }
    cleanup(true, "rejected");
  }, [stopSound, sendDirectSignal, cleanup]);

  return {
    callState,
    callType,
    remoteUserId,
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
  };
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}
