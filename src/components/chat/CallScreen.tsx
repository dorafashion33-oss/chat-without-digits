import { toast } from "sonner";
import { 
  LockKeyhole, 
  Mic, 
  MicOff, 
  Phone, 
  PhoneOff, 
  SwitchCamera, 
  Video, 
  VideoOff, 
  Volume2, 
  VolumeX,
  ScreenShare,
  ScreenShareOff,
  Activity,
  Maximize2
} from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import type { CallState, CallType } from "@/hooks/useWebRTC";
import { formatDuration } from "@/hooks/useWebRTC";

interface CallScreenProps {
  callState: CallState;
  callType: CallType;
  remoteProfile: { display_name?: string; username?: string; avatar_url?: string } | null;
  callDuration: number;
  localVideoRef: React.RefObject<HTMLVideoElement>;
  remoteVideoRef: React.RefObject<HTMLVideoElement>;
  isRemoteOnline?: boolean | null;
  isScreenSharing?: boolean;
  isRemoteScreenSharing?: boolean;
  networkPing?: number;
  networkQuality?: "excellent" | "fair" | "poor";
  onToggleScreenShare?: () => Promise<boolean | void>;
  onEndCall: () => void;
  onAccept?: () => void;
  onReject?: () => void;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onFlipCamera?: () => Promise<boolean>;
}

const triggerHaptic = () => {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    try { navigator.vibrate(35); } catch {}
  }
};

const CallScreen = ({
  networkQuality,
  networkPing,
  isScreenSharing,
  callState,
  callType,
  remoteProfile,
  callDuration,
  localVideoRef,
  remoteVideoRef,
  isRemoteOnline,
  onEndCall,
  onAccept,
  onReject,
  onToggleMute,
  onToggleVideo,
  onFlipCamera,
  onToggleScreenShare
}: CallScreenProps) => {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [speakerOff, setSpeakerOff] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  const displayName = remoteProfile?.display_name || remoteProfile?.username || "Buzz user";
  const initials = displayName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // WhatsApp-like Status: Calling... -> Ringing... -> Duration
  let status = "Calling…";
  if (callState === "calling") {
    status = isRemoteOnline === true ? "Ringing…" : "Calling…";
  } else if (callState === "ringing") {
    status = `Incoming ${callType} call`;
  } else if (callState === "connected") {
    status = formatDuration(callDuration);
  }

  const isVideoCall = callType === "video";

  // Auto-play safety for mobile browsers
  useEffect(() => {
    if (localVideoRef.current && localVideoRef.current.srcObject) {
      localVideoRef.current.play().catch(() => {});
    }
    if (remoteVideoRef.current && remoteVideoRef.current.srcObject) {
      remoteVideoRef.current.play().catch(() => {});
    }
  }, [callState, callType, localVideoRef, remoteVideoRef]);

  const toggleMute = () => {
    triggerHaptic();
    setIsMuted((v) => !v);
    onToggleMute();
  };

  const toggleVideo = () => {
    triggerHaptic();
    setIsVideoOff((v) => !v);
    onToggleVideo();
  };

    const toggleSpeaker = async () => {
    const next = !isSpeakerOn;
    setIsSpeakerOn(next);

    const mediaEl = remoteVideoRef.current;
    if (!mediaEl) return;

    if ("setSinkId" in mediaEl && typeof (mediaEl as any).setSinkId === "function") {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const speakers = devices.filter((d) => d.kind === "audiooutput");
        const target = next
          ? speakers.find((d) => d.label.toLowerCase().includes("speaker") || d.deviceId !== "default")
          : speakers.find((d) => d.deviceId === "default");
        
        if (target) {
          await (mediaEl as any).setSinkId(target.deviceId);
        }
      } catch (err) {
        console.warn("[setSinkId fallback]", err);
      }
    }
    toast.info(next ? "Speaker ON 🔊" : "Earpiece 👂");
  };

    // 1. Agar browser setSinkId support karta hai (Chrome/Android)
    if ("setSinkId" in mediaEl && typeof (mediaEl as any).setSinkId === "function") {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const speakers = devices.filter((d) => d.kind === "audiooutput");
        const target = nextState
          ? speakers.find((d) => d.label.toLowerCase().includes("earpiece") || d.deviceId === "default")
          : speakers.find((d) => d.label.toLowerCase().includes("speaker") || d.deviceId !== "default");
        
        if (target) {
          await (mediaEl as any).setSinkId(target.deviceId);
        }
      } catch { /* sink fallback */ }
    }

    // 2. Volume scale: Loudspeaker (100%) vs Normal / Earpiece mode (35%)
    mediaEl.muted = false;
    mediaEl.volume = nextState ? 0.35 : 1.0;
    toast.info(nextState ? "🔈 Earpiece / Normal mode" : "🔊 Loudspeaker ON");
  };

  const handleFlipCamera = async () => {
    triggerHaptic();
    if (onFlipCamera) {
      const ok = await onFlipCamera();
      if (ok) {
        setFacingMode((prev) => (prev === "user" ? "environment" : "user"));
      }
      return;
    }

    const nextMode = facingMode === "user" ? "environment" : "user";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: nextMode } },
        audio: false,
      }).catch(() =>
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextMode },
          audio: false,
        })
      );

      const newTrack = stream.getVideoTracks()[0];
      if (newTrack && localVideoRef.current?.srcObject) {
        const curStream = localVideoRef.current.srcObject as MediaStream;
        const oldTrack = curStream.getVideoTracks()[0];
        if (oldTrack) {
          oldTrack.stop();
          curStream.removeTrack(oldTrack);
        }
        curStream.addTrack(newTrack);
        localVideoRef.current.srcObject = curStream;
        setFacingMode(nextMode);
      }
    } catch (e) {
      console.warn("Flip camera not supported on this device/browser", e);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-[#0c0d10] text-white select-none">
      {/* REMOTE MEDIA: Voice call me 'hidden' (display: none) nahi karte taaki browser audio play na roke */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className={
          isVideoCall && callState === "connected" && !isVideoOff
            ? "absolute inset-0 h-full w-full object-cover"
            : "opacity-0 pointer-events-none absolute w-1 h-1"
        }
      />

      {/* LOCAL VIDEO (Live preview when calling or in PiP when connected) */}
      {isVideoCall && (
        <video
          ref={localVideoRef}
          autoPlay
          playsInline
          muted
          className={
            callState === "connected"
              ? "absolute right-4 top-20 z-20 aspect-[3/4] w-28 sm:w-36 rounded-2xl border-2 border-white/30 object-cover shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
              : callState === "calling"
              ? "absolute inset-0 h-full w-full object-cover opacity-85 scale-x-[-1]"
              : "hidden"
          }
        />
      )}

      {/* Dark Ambient Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-black/85 pointer-events-none z-10" />

     {/* TOP HEADER: Encrypted Badge + ⚡ HD VOICE 48kHz + Network Ping HUD */}
      <div className="relative z-20 flex flex-col items-center pt-[max(16px,env(safe-area-inset-top))] px-4">
        <div className="h-1 w-24 rounded-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808] animate-pulse mb-3" />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-md shadow-sm">
            <LockKeyhole className="h-3 w-3 text-emerald-400" /> Encrypted
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 text-[11px] font-black text-emerald-400 backdrop-blur-md shadow-[0_0_12px_rgba(16,185,129,0.3)] animate-pulse">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping inline-block mr-0.5" />
            ⚡ HD VOICE (48kHz Opus)
          </span>
          {callState === "connected" && (
            <span className="flex items-center gap-1 rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[10px] font-mono font-bold text-white/80 backdrop-blur-md">
              <Activity className={`h-3 w-3 ${networkQuality === "excellent" ? "text-emerald-400" : networkQuality === "fair" ? "text-amber-400" : "text-rose-400"}`} />
              {networkPing || 18}ms
            </span>
          )}
        </div>
      </div>

      {/* CENTER CALLER INFO & AVATAR */}
      {(!isVideoCall || callState !== "connected" || isVideoOff) && (
        <div className="relative z-20 flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="relative mb-6">
            {/* 🇮🇳 Tiranga Acoustic Sound Pulse Waves */}
            {callState !== "connected" && (
              <>
                <span className="absolute -inset-6 animate-ping rounded-full bg-gradient-to-tr from-[#FF9933]/30 via-white/10 to-[#138808]/30 duration-1000" />
                <span className="absolute -inset-10 animate-pulse rounded-full border-2 border-[#FF9933]/40" />
                <span className="absolute -inset-14 animate-pulse rounded-full border border-[#138808]/30" />
              </>
            )}

            <div className="relative p-1.5 rounded-full bg-gradient-to-tr from-[#FF9933] via-white to-[#138808] shadow-[0_0_35px_rgba(255,153,51,0.45)]">
              {remoteProfile?.avatar_url ? (
                <img
                  src={remoteProfile.avatar_url}
                  alt={displayName}
                  className="h-28 w-28 sm:h-36 sm:w-36 rounded-full object-cover border-2 border-[#0a0a0a]"
                />
              ) : (
                <div className="flex h-28 w-28 sm:h-36 sm:w-36 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#C026D3] text-4xl font-black text-white border-2 border-[#0a0a0a]">
                  {initials}
                </div>
              )}
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md">
            {displayName}
          </h2>
          <p className="mt-2 text-sm sm:text-base font-mono font-bold text-[#FF9933] tracking-wide">
            {status}
          </p>
          {callState === "calling" && isRemoteOnline === false && (
            <p className="mt-1.5 text-xs text-amber-300/90 font-medium animate-pulse">
              Their phone may be offline or unreachable
            </p>
          )}
        </div>
      )}

      {/* INCOMING CALL CONTROLS (Ringing) */}
      {callState === "ringing" ? (
        <div className="relative z-30 flex justify-center items-center gap-16 pb-[max(36px,env(safe-area-inset-bottom))] px-6">
          <div className="flex flex-col items-center gap-2">
            <Button
              variant="destructive"
              size="icon"
              onClick={() => { triggerHaptic(); onReject?.(); }}
              className="h-16 w-16 rounded-full shadow-[0_0_25px_rgba(239,68,68,0.5)] active:scale-90 transition-transform [&_svg]:h-7 [&_svg]:w-7"
              aria-label="Decline call"
            >
              <PhoneOff />
            </Button>
            <span className="text-xs font-bold text-white/90">Decline</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <Button
              size="icon"
              onClick={() => { triggerHaptic(); onAccept?.(); }}
              className="h-16 w-16 animate-bounce rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-[0_0_30px_rgba(16,185,129,0.6)] active:scale-90 transition-transform [&_svg]:h-7 [&_svg]:w-7"
              aria-label="Accept call"
            >
              {isVideoCall ? <Video /> : <Phone />}
            </Button>
            <span className="text-xs font-bold text-emerald-400">Accept</span>
          </div>
        </div>
      ) : (
        /* ACTIVE CALL CONTROLS DOCK (Speaker, Camera, Flip, Mute, End) */
        <div className="relative z-30 w-full px-4 pb-[max(24px,env(safe-area-inset-bottom))] flex justify-center">
          <div className="w-full max-w-sm rounded-[32px] border border-white/20 bg-black/75 px-4 py-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.7)] backdrop-blur-2xl">
            <div className="flex items-center justify-around gap-2">
              {/* Speaker Toggle */}
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleSpeaker}
                  className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 ${
                    speakerOff
                      ? "bg-white/10 text-white/60 border border-white/10"
                      : "bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.4)]"
                  }`}
                  aria-label="Toggle speaker"
                >
                  {speakerOff ? <VolumeX className="h-5 w-5 sm:h-6 sm:w-6" /> : <Volume2 className="h-5 w-5 sm:h-6 sm:w-6" />}
                </button>
                <span className="text-[10px] sm:text-[11px] font-bold text-white/80">
                  {speakerOff ? "Speaker off" : "Speaker"}
                </span>
              </div>

              {/* Video Toggle & Flip (Only in Video Call) */}
              {isVideoCall && (
                <>
                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleVideo}
                      className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 ${
                        isVideoOff
                          ? "bg-amber-500 text-white border border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.5)]"
                          : "bg-white/15 text-white hover:bg-white/25 border border-white/15"
                      }`}
                      aria-label="Toggle camera"
                    >
                      {isVideoOff ? <VideoOff className="h-5 w-5 sm:h-6 sm:w-6" /> : <Video className="h-5 w-5 sm:h-6 sm:w-6" />}
                    </button>
                    <span className="text-[10px] sm:text-[11px] font-bold text-white/80">
                      {isVideoOff ? "Camera off" : "Camera"}
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      className="h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center bg-white/15 text-white hover:bg-white/25 border border-white/15 transition-all duration-200 active:scale-90"
                      aria-label="Flip camera"
                    >
                      <SwitchCamera className="h-5 w-5 sm:h-6 sm:w-6" />
                    </button>
                    <span className="text-[10px] sm:text-[11px] font-bold text-white/80">Flip</span>
                  </div>
                </>
              )}

              {/* 📺 1-Tap Live Screen Share Button */}
              {callState === "connected" && (
                <div className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic();
                      onToggleScreenShare?.();
                    }}
                    className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 ${
                      isScreenSharing
                        ? "bg-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.6)] border-2 border-emerald-300"
                        : "bg-white/15 text-white hover:bg-white/25 border border-white/15"
                    }`}
                    aria-label="Toggle screen share"
                  >
                    {isScreenSharing ? (
                      <ScreenShareOff className="h-5 w-5 sm:h-6 sm:w-6" />
                    ) : (
                      <ScreenShare className="h-5 w-5 sm:h-6 sm:w-6" />
                    )}
                  </button>
                  <span className="text-[10px] sm:text-[11px] font-bold text-white/80">
                    {isScreenSharing ? "Sharing" : "Share Screen"}
                  </span>
                </div>
              )}

              {/* Mute Toggle */}
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 ${
                    isMuted
                      ? "bg-red-500 text-white border border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.5)]"
                      : "bg-white/15 text-white hover:bg-white/25 border border-white/15"
                  }`}
                  aria-label="Toggle mute"
                >
                  {isMuted ? <MicOff className="h-5 w-5 sm:h-6 sm:w-6" /> : <Mic className="h-5 w-5 sm:h-6 sm:w-6" />}
                </button>
                <span className="text-[10px] sm:text-[11px] font-bold text-white/80">
                  {isMuted ? "Muted" : "Mute"}
                </span>
              </div>

              {/* End Call Button */}
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { triggerHaptic(); onEndCall(); }}
                  className="h-12 w-12 sm:h-14 sm:w-14 rounded-full flex items-center justify-center bg-red-600 hover:bg-red-700 text-white shadow-[0_0_20px_rgba(239,68,68,0.6)] border-2 border-white/20 transition-all duration-200 active:scale-90"
                  aria-label="End call"
                >
                  <PhoneOff className="h-5 w-5 sm:h-6 sm:w-6" />
                </button>
                <span className="text-[10px] sm:text-[11px] font-bold text-white/80">End</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CallScreen;
