import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { BarChart2, Play, Pause, Volume2, Ghost, X, ZoomIn, ZoomOut, Download, Maximize2 } from "lucide-react";
import { parseVoice, GHOST_EFFECTS } from "@/lib/ghostVoice";

interface MessageContentProps {
  text: string;
  isOwn?: boolean;
}

const MessageContent = ({ text }: MessageContentProps) => {
  // ─── 1. Ghost / Modulated Voice Notes [voice:effect]dataurl ───
  const parsedVoice = parseVoice(text);
  if (parsedVoice) {
    return <VoiceBubblePlayer audioSrc={parsedVoice.src} effectId={parsedVoice.effect} />;
  }

  // ─── 2. Standard Voice Note [voice]url|duration[/voice] or [voice]url[/voice] ───
  const standardVoiceMatch = text.match(/^\[voice\](.*?)(?:\|(.*?))?\[\/voice\]$/);
  if (standardVoiceMatch) {
    const [, audioUrl, durationSec] = standardVoiceMatch;
    return <VoiceBubblePlayer audioSrc={audioUrl} durationHint={durationSec} effectId="normal" />;
  }

  // ─── 3. Real In-Chat Interactive Polls [poll:id]Question|Opt1,Opt2|VotesJson[/poll] ───
  const pollMatch = text.match(/^\[poll:(.*?)\](.*?)\|(.*?)\|(.*?)\[\/poll\]$/);
  if (pollMatch) {
    const [, , question, optionsRaw, votesRaw] = pollMatch;
    const options = optionsRaw.split(",");
    let votesMap: Record<number, number> = {};
    try {
      votesMap = JSON.parse(votesRaw || "{}");
    } catch {}

    const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
    const totalVotes = Object.values(votesMap).reduce((a, b) => a + b, 0) + (selectedOpt !== null ? 1 : 0);

    return (
      <div className="bz-card p-3.5 max-w-[280px] bg-white shadow-[0_2px_0_0_#0a0a0a]">
        <div className="flex items-center gap-1.5 mb-2 font-black text-xs text-[#0a0a0a]">
          <BarChart2 className="h-4 w-4 text-[#0a0a0a]" /> {question}
        </div>
        <div className="space-y-2">
          {options.map((opt, idx) => {
            const count = (votesMap[idx] || 0) + (selectedOpt === idx ? 1 : 0);
            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
            return (
              <button
                key={idx}
                onClick={() => setSelectedOpt(idx)}
                className={`relative w-full rounded-lg border-2 border-[#0a0a0a] p-2 text-left text-xs font-bold overflow-hidden transition-all ${
                  selectedOpt === idx ? "bg-[#FFF6B8]" : "bg-white hover:bg-[#fffbec]"
                }`}
              >
                <div
                  className="absolute left-0 top-0 bottom-0 bg-[#FCE314]/40 z-0 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
                <div className="relative z-10 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full border border-[#0a0a0a] bg-white" />
                    {opt}
                  </span>
                  <span className="text-[10px] font-black">{pct}%</span>
                </div>
              </button>
            );
          })}
        </div>
        <div className="mt-2 text-[10px] font-bold text-[#0a0a0a]/60 text-right">
          {totalVotes} total {totalVotes === 1 ? "vote" : "votes"}
        </div>
      </div>
    );
  }

  // ─── 4. Image with WhatsApp-Style Full-Screen HD Lightbox ───
  const imgMatch = text.match(/^\[img\](.*?)\[\/img\](?:\n([\s\S]*))?$/);
  if (imgMatch) {
    return <ChatImageWithLightbox src={imgMatch[1]} caption={imgMatch[2]} />;
  }

  // ─── Video message ───
  const vidMatch = text.match(/^\[video\](.*?)\[\/video\](?:\n([\s\S]*))?$/);
  if (vidMatch) {
    return (
      <div className="space-y-1.5">
        <video src={vidMatch[1]} controls className="max-h-64 rounded-xl border-2 border-[#0a0a0a]" />
        {vidMatch[2] && <p className="whitespace-pre-wrap break-words">{vidMatch[2]}</p>}
      </div>
    );
  }

  // ─── 5. WhatsApp-Style Animated GIF ───
  const gifMatch = text.match(/^\[gif\](.*?)\[\/gif\]$/);
  if (gifMatch) {
    return (
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#0a0a0a] shadow-[0_3px_0_0_#0a0a0a] max-w-xs bg-black/5">
        <img
          src={gifMatch[1]}
          alt="GIF"
          className="w-full h-auto max-h-64 object-cover rounded-2xl select-none"
          loading="lazy"
          decoding="async"
        />
        <span className="absolute bottom-1.5 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] font-black text-white uppercase tracking-wider backdrop-blur-xs">
          GIF
        </span>
      </div>
    );
  }

  // ─── 6. WhatsApp-Style Big Floating Sticker ───
  const stickerMatch = text.match(/^\[sticker\]([\s\S]*?)\[\/sticker\]$/);
  if (stickerMatch) {
    return (
      <div className="flex items-center justify-center p-1 select-none animate-in zoom-in-75 duration-200">
        <span className="text-6xl filter drop-shadow-md hover:scale-110 transition-transform">
          {stickerMatch[1]}
        </span>
      </div>
    );
  }

  // ─── Regular plain text message ───
  return <p className="whitespace-pre-wrap break-words">{text}</p>;
};

// ─── Audio Bubble Player Component ───
function VoiceBubblePlayer({
  audioSrc,
  effectId = "normal",
  durationHint,
}: {
  audioSrc: string;
  effectId?: string;
  durationHint?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5 | 2>(1);
  const [duration, setDuration] = useState(durationHint ? Number(durationHint) : 0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const effectLabel =
    effectId === "normal"
      ? "Voice Note"
      : GHOST_EFFECTS.find((e) => e.id === effectId)?.label || "Ghost Voice";

  const togglePlay = () => {
    if (!audioRef.current) return;
    if ("vibrate" in navigator) navigator.vibrate(20);
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play();
      setPlaying(true);
    }
  };

  const cycleSpeed = () => {
    if (!audioRef.current) return;
    const nextSpeed = playbackSpeed === 1 ? 1.5 : playbackSpeed === 1.5 ? 2 : 1;
    audioRef.current.playbackRate = nextSpeed;
    setPlaybackSpeed(nextSpeed);
    if ("vibrate" in navigator) navigator.vibrate(15);
  };

  const handleSeek = (barIndex: number, totalBars: number) => {
    if (!audioRef.current || !duration) return;
    const target = (barIndex / totalBars) * duration;
    audioRef.current.currentTime = target;
    setCurrentTime(target);
    if ("vibrate" in navigator) navigator.vibrate(15);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if (!duration && audioRef.current.duration) {
        setDuration(audioRef.current.duration);
      }
    }
  };

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const waveformHeights = [30, 65, 45, 85, 55, 100, 40, 75, 60, 95, 45, 70, 90, 50, 80, 35];

  return (
    <div className="flex flex-col gap-1.5 max-w-[280px] rounded-2xl border-2 border-[#0a0a0a] bg-white p-2.5 shadow-[2px_2px_0_0_#0a0a0a] select-none">
      <audio
        ref={audioRef}
        src={audioSrc}
        onTimeUpdate={handleTimeUpdate}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const d = (e.target as HTMLAudioElement).duration;
          if (d && !isNaN(d)) setDuration(d);
        }}
      />

      <div className="flex items-center justify-between border-b border-[#0a0a0a]/10 pb-1">
        <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#0a0a0a]">
          {effectId === "normal" ? <Volume2 className="h-3.5 w-3.5 text-purple-600" /> : <Ghost className="h-3.5 w-3.5 text-amber-500" />}
          {effectLabel}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono font-bold text-[#0a0a0a]/70">
            {formatSec(currentTime)} / {formatSec(duration || 0)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded-md border border-[#0a0a0a] bg-[#FFF6B8] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#0a0a0a] transition-all hover:bg-[#FCE314] active:scale-95"
            title="Playback Speed"
          >
            {playbackSpeed}x
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={togglePlay}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[1px_1px_0_0_#0a0a0a] transition-all hover:bg-[#FFF6B8] active:scale-90"
        >
          {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
        </button>

        <div className="flex flex-1 items-center justify-between gap-[3px] h-7 px-1 cursor-pointer">
          {waveformHeights.map((h, i) => {
            const progress = duration > 0 ? (currentTime / duration) * waveformHeights.length : 0;
            const isFilled = i <= progress;
            return (
              <div
                key={i}
                onClick={() => handleSeek(i, waveformHeights.length)}
                className="group/bar relative flex h-full flex-1 items-center justify-center py-1"
                title={`Seek to ${formatSec((i / waveformHeights.length) * duration)}`}
              >
                <span
                  className={`w-full rounded-full transition-all duration-150 ${
                    isFilled ? "bg-gradient-to-t from-purple-700 to-indigo-600" : "bg-[#0a0a0a]/20 group-hover/bar:bg-[#0a0a0a]/40"
                  }`}
                  style={{ height: `${h}%` }}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── WhatsApp-Style Full-Screen HD Lightbox via React Portal ───
function ChatImageWithLightbox({ src, caption }: { src: string; caption?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
      setScale(1);
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `buzz-photo-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch {
      window.open(src, "_blank");
    }
  };

  return (
    <>
      <div className="space-y-1.5 select-none">
        <div
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(true);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="group relative cursor-pointer overflow-hidden rounded-xl border-2 border-[#0a0a0a] bg-black/5 transition-all hover:shadow-[0_4px_0_0_#0a0a0a]"
        >
          <img
            src={src}
            alt="Attached media"
            loading="lazy"
            decoding="async"
            className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100">
            <span className="flex items-center gap-1.5 rounded-full border border-white/40 bg-black/70 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
              <Maximize2 className="h-3.5 w-3.5" /> View HD
            </span>
          </div>
        </div>
        {caption && <p className="whitespace-pre-wrap break-words text-xs">{caption}</p>}
      </div>

      {isOpen &&
        createPortal(
          <div
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 z-[99999] flex flex-col items-center justify-between bg-black/95 p-4 backdrop-blur-md animate-in fade-in duration-200 select-none"
          >
            {/* Top Bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-4xl items-center justify-between py-2 text-white"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-mono font-bold tracking-wider">
                  BUZZ HD MEDIA
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setScale((s) => Math.min(s + 0.3, 3))}
                  className="rounded-xl border border-white/20 bg-white/10 p-2.5 text-white hover:bg-white/20 transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setScale((s) => Math.max(s - 0.3, 0.7))}
                  className="rounded-xl border border-white/20 bg-white/10 p-2.5 text-white hover:bg-white/20 transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  onClick={handleDownload}
                  className="rounded-xl border border-white/20 bg-white/10 p-2.5 text-white hover:bg-white/20 transition-colors"
                  title="Download Image"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="rounded-xl border border-white/20 bg-red-600/80 p-2.5 text-white hover:bg-red-600 transition-colors"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Centered Image with Zoom & Double-Tap Reset */}
            <div
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={() => setScale((s) => (s > 1 ? 1 : 2))}
              className="relative flex flex-1 items-center justify-center overflow-hidden p-2 w-full max-w-5xl"
            >
              <img
                src={src}
                alt="Full view"
                style={{ transform: `scale(${scale})` }}
                className="max-h-[82vh] max-w-[92vw] select-none rounded-xl object-contain shadow-2xl transition-transform duration-200 cursor-zoom-in"
              />
            </div>

            {/* Caption bar */}
            {caption && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-w-2xl rounded-xl border border-white/10 bg-black/70 px-4 py-2 text-center text-xs text-white backdrop-blur-md"
              >
                {caption}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

export default MessageContent;
