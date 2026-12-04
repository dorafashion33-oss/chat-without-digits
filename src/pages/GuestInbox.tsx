import buzzLogo from "@/assets/buzz-logo.jpeg";
import { useEffect, useRef, useState } from "react";
import { 
  ArrowLeft, Copy, Send, Ghost, QrCode, Search, Check, 
  X, Share2, Shuffle, ShieldCheck, Download 
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { MessageText } from "@/components/chat/GhostVoiceBubble";
import { Button } from "@/components/ui/button";

type Thread = { id: string; nickname: string; last_at: string };
type Msg = { id: string; thread_id: string; from_guest: boolean; text: string; created_at: string };

type StoryTemplateId = "midnight" | "vibe" | "roast" | "ama";
type StoryTemplate = {
  id: StoryTemplateId;
  name: string;
  emoji: string;
  kicker: string;
  headline: string;
  prompt: string;
  options?: string[];
  footer: string;
};

const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: "midnight",
    name: "Midnight Secret",
    emoji: "🌙",
    kicker: "THE CONFESSION BOX",
    headline: "Tell me a secret you have never said out loud.",
    prompt: "A thought, a confession, or a secret crush? Leave me a note.",
    footer: "DROP A NOTE IN MY GUEST CHAT",
  },
  {
    id: "vibe",
    name: "Vibe Check",
    emoji: "🎯",
    kicker: "FIRST IMPRESSION?",
    headline: "Rate my energy.",
    prompt: "Pick a prompt and tell me what you really think.",
    options: ["FIRST IMPRESSION", "GREEN FLAG", "CRUSH?", "UNSAID THOUGHT"],
    footer: "YOUR VIBE CHECK STARTS HERE",
  },
  {
    id: "roast",
    name: "Roast Me",
    emoji: "🌶️",
    kicker: "FRIENDLY FIRE ONLY",
    headline: "Roast me or name one harmless red flag.",
    prompt: "Keep it playful. I promise to take the joke in good spirit.",
    footer: "SPILL A PLAYFUL HOT TAKE",
  },
  {
    id: "ama",
    name: "Desi AMA",
    emoji: "💬",
    kicker: "ASK ME ANYTHING",
    headline: "Dil mein sawaal hai? Poochh lo.",
    prompt: "Ask me something honestly. No username needed to send a note.",
    footer: "OPEN MY BUZZ GUEST CHAT",
  },
];

const STORY_THEME_TOKENS: Record<StoryTemplateId, { start: string; end: string; accent: string; foreground: string; panel: string }> = {
  midnight: { start: "--guest-story-midnight-start", end: "--guest-story-midnight-end", accent: "--guest-story-midnight-accent", foreground: "--guest-story-midnight-foreground", panel: "--guest-story-midnight-panel" },
  vibe: { start: "--guest-story-vibe-start", end: "--guest-story-vibe-end", accent: "--guest-story-vibe-accent", foreground: "--guest-story-vibe-foreground", panel: "--guest-story-vibe-panel" },
  roast: { start: "--guest-story-roast-start", end: "--guest-story-roast-end", accent: "--guest-story-roast-accent", foreground: "--guest-story-roast-foreground", panel: "--guest-story-roast-panel" },
  ama: { start: "--guest-story-ama-start", end: "--guest-story-ama-end", accent: "--guest-story-ama-accent", foreground: "--guest-story-ama-foreground", panel: "--guest-story-ama-panel" },
};

function storyColor(token: string, alpha?: number) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  if (!value) throw new Error(`Missing story color token: ${token}`);
  return alpha === undefined ? `hsl(${value})` : `hsl(${value} / ${alpha})`;
}

function drawRoundedBox(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawWrappedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((entry, index) => ctx.fillText(entry, x, y + index * lineHeight));
}

function createStoryImage(template: StoryTemplate, username: string, guestLink: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas is unavailable"));

  const tokens = STORY_THEME_TOKENS[template.id];
  const gradient = ctx.createLinearGradient(80, 80, 1000, 1840);
  gradient.addColorStop(0, storyColor(tokens.start));
  gradient.addColorStop(1, storyColor(tokens.end));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (template.id === "vibe") {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = storyColor(tokens.accent);
    ctx.lineWidth = 12;
    for (let offset = -canvas.height; offset < canvas.width; offset += 120) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + canvas.height, canvas.height);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRoundedBox(ctx, 58, 58, 964, 1804, 44);
  ctx.fillStyle = storyColor(tokens.panel, 0.12);
  ctx.fill();
  ctx.strokeStyle = storyColor(tokens.foreground, 0.34);
  ctx.lineWidth = 3;
  ctx.stroke();

  const left = 128;
  const foreground = storyColor(tokens.foreground);
  ctx.fillStyle = storyColor(tokens.accent);
  ctx.font = "700 28px Arial, sans-serif";
  ctx.fillText("BUZZ  /  GUEST CHAT", left, 180);
  ctx.fillStyle = foreground;
  ctx.font = "600 28px Arial, sans-serif";
  ctx.fillText(`@${username || "yourname"}`, left, 236);

  ctx.fillStyle = storyColor(tokens.accent);
  ctx.font = "800 30px Arial, sans-serif";
  ctx.fillText(template.kicker, left, 430);
  ctx.fillStyle = foreground;
  ctx.font = "900 78px Arial, sans-serif";
  drawWrappedText(ctx, template.headline, left, 560, 820, 98, 3);

  ctx.globalAlpha = 0.88;
  ctx.fillStyle = foreground;
  ctx.font = "500 40px Arial, sans-serif";
  drawWrappedText(ctx, template.prompt, left, 900, 820, 58, 4);
  ctx.globalAlpha = 1;

  if (template.options) {
    template.options.forEach((option, index) => {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = left + column * 420;
      const y = 1240 + row * 104;
      drawRoundedBox(ctx, x, y, 390, 70, 18);
      ctx.fillStyle = storyColor(tokens.panel, 0.18);
      ctx.fill();
      ctx.strokeStyle = storyColor(tokens.foreground, 0.28);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = foreground;
      ctx.font = "700 22px Arial, sans-serif";
      ctx.fillText(option, x + 20, y + 44, 350);
    });
  }

  ctx.strokeStyle = storyColor(tokens.foreground, 0.3);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, 1580);
  ctx.lineTo(952, 1580);
  ctx.stroke();
  ctx.fillStyle = storyColor(tokens.accent);
  ctx.font = "800 28px Arial, sans-serif";
  ctx.fillText(template.footer, left, 1650, 820);
  ctx.fillStyle = foreground;
  ctx.font = "600 24px Arial, sans-serif";
  ctx.fillText(guestLink.replace(/^https:\/\//, ""), left, 1720, 820);
  ctx.globalAlpha = 0.72;
  ctx.font = "500 22px Arial, sans-serif";
  ctx.fillText("Leave a note. Start a conversation.", left, 1780);
  ctx.globalAlpha = 1;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not create the story image")), "image/png");
  });
}

const MYSTERY_BADGES: Record<string, { label: string; bg: string; text: string }> = {
  "Secret Admirer": { label: "❤️ Admirer", bg: "bg-rose-100", text: "text-rose-700" },
  "Late Night Thinker": { label: "🌙 Midnight", bg: "bg-indigo-100", text: "text-indigo-700" },
  "Silent Watcher": { label: "👀 Watcher", bg: "bg-amber-100", text: "text-amber-700" },
  "Anonymous Bestie": { label: "✨ Bestie", bg: "bg-purple-100", text: "text-purple-700" },
};

export default function GuestInbox() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [username, setUsername] = useState("");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<StoryTemplateId>("midnight");

  const activeRef = useRef<string | null>(null);
  activeRef.current = active;

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const id = data.session?.user.id ?? null;
      setUserId(id);
      if (!id) return;
      const { data: p } = await supabase.from("profiles").select("username").eq("user_id", id).maybeSingle();
      setUsername(p?.username ?? "");
    });
  }, []);

  const loadThreads = async () => {
    const { data } = await supabase.from("guest_threads").select("id,nickname,last_at").order("last_at", { ascending: false });
    setThreads(data ?? []);
  };

  useEffect(() => {
    if (!userId) return;
    loadThreads();
    const ch = supabase
      .channel(`guest-inbox-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "guest_messages" }, (payload) => {
        const m = payload.new as Msg;
        setMsgs((prev) => (m.thread_id !== activeRef.current || prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        loadThreads();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId]);

  useEffect(() => {
    if (!active) return;
    supabase.from("guest_messages").select("*").eq("thread_id", active).order("created_at").then(({ data }) => setMsgs(data ?? []));
  }, [active]);

  const guestLink = `https://buzzofficial.vercel.app/c/${username}`;
  const activeTemplate = STORY_TEMPLATES.find((template) => template.id === selectedTemplateId) ?? STORY_TEMPLATES[0];

  const shufflePrompt = () => {
    setSelectedTemplateId((current) => {
      const currentIndex = STORY_TEMPLATES.findIndex((template) => template.id === current);
      return STORY_TEMPLATES[(currentIndex + 1) % STORY_TEMPLATES.length].id;
    });
  };

  const copyGuestLink = async () => {
    try {
      await navigator.clipboard.writeText(guestLink);
      setCopied(true);
      toast.success("Guest Chat link copied.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Link copy nahi ho saka. Dobara try karein.");
    }
  };

  const shareToWhatsApp = () => {
    const shareText = `${activeTemplate.headline}\n${activeTemplate.prompt}\n\nMera Buzz Guest Chat:\n${guestLink}\n\nLink kholkar apna message bhejein.`;
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, "_blank");
  };

  const downloadStoryImage = async () => {
    try {
      const blob = await createStoryImage(activeTemplate, username, guestLink);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeUsername = username.toLowerCase().replace(/[^a-z0-9_-]/g, "") || "buzz";
      link.href = url;
      link.download = `buzz-${safeUsername}-${activeTemplate.id}-story.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Story image save ho gayi.");
    } catch {
      toast.error("Story image ban nahi paayi. Dobara try karein.");
    }
  };

  const reply = async () => {
    const value = text.trim();
    if (!value || !active) return;
    setText("");
    setMsgs((m) => [...m, { id: `tmp-${Date.now()}`, thread_id: active, from_guest: false, text: value, created_at: new Date().toISOString() }]);
    await supabase.from("guest_messages").insert({ thread_id: active, from_guest: false, text: value });
  };

  if (userId === null) {
    return (
      <main className="flex h-screen items-center justify-center bg-[#FAF9F6] p-4">
        <div className="w-full max-w-sm rounded-3xl border-3 border-[#0a0a0a] bg-white p-7 text-center shadow-[0_8px_0_0_#0a0a0a]">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-tr from-purple-600 via-pink-500 to-amber-400 text-white shadow-md">
            <Ghost className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-black text-[#0a0a0a]">Log in to read Confessions</h2>
          <p className="mt-1.5 text-xs font-medium text-[#5b5b55] leading-relaxed">
            See anonymous confessions, thoughts & secret ghost voice notes sent to your profile.
          </p>
          <a 
            href="/auth" 
            className="mt-5 block w-full rounded-2xl border-2 border-[#0a0a0a] bg-[#FCE314] py-3 text-xs font-black uppercase tracking-wider text-[#0a0a0a] shadow-[0_3px_0_0_#0a0a0a] hover:translate-y-0.5"
          >
            Log In to Buzz
          </a>
        </div>
      </main>
    );
  }

  const filteredThreads = threads.filter((t) =>
    t.nickname.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeThread = threads.find((t) => t.id === active);

  return (
    <main className="flex h-dvh flex-col bg-[#FAF9F6]">
      {/* 🇮🇳 Tiranga Top Accent Ribbon */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808] flex-shrink-0 animate-pulse" />
      {/* Top Header */}
      <header className="border-b-2 border-[#0a0a0a] bg-white px-4 py-2.5 flex items-center justify-between shadow-sm flex-shrink-0">

        <div className="flex items-center gap-3">
          <a
            href="/"
            className="grid h-8 w-8 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </a>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-black text-[#0a0a0a] tracking-tight">Confessions Inbox</h1>
              <span className="rounded-full bg-gradient-to-r from-purple-600 to-pink-500 px-2 py-0.5 text-[9px] font-black text-white shadow-xs">
                NGL STYLE
              </span>
            </div>
            <p className="text-[10px] font-medium text-[#5b5b55]">Anonymous replies & Ghost Voice notes</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowQRModal(true)}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] px-3 py-1.5 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] hover:bg-white"
          >
            <QrCode className="h-3.5 w-3.5 text-purple-600" /> Card QR
          </button>
          <button
            onClick={shareToWhatsApp}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0a0a0a] bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white shadow-[0_2px_0_0_#0a0a0a] hover:brightness-105"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share to Status</span>
            <span className="sm:hidden">Share</span>
          </button>
        </div>
      </header>

      {/* Main Workspace (Mobile Master-Detail + Desktop Split) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Side: Story Sticker Card + Confession Threads */}
        <aside
          className={`${
            active ? "hidden md:flex" : "flex"
          } w-full md:w-80 lg:w-96 flex-col border-r-2 border-[#0a0a0a] bg-[#FAF9F6]`}
        >
          {/* Viral Guest Chat story templates */}
          <div className="border-b border-border bg-background p-3">
            <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-card-foreground">Guest Story Studio</p>
                  <p className="truncate text-[10px] text-muted-foreground">@{username || "you"}</p>
                </div>
                <Button type="button" variant="ghost" size="sm" className="h-8 shrink-0 px-2" onClick={shufflePrompt} title="Next story style">
                  <Shuffle className="h-3.5 w-3.5" />
                  <span className="text-[10px]">Next</span>
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Choose a story template">
                {STORY_TEMPLATES.map((template) => (
                  <Button
                    key={template.id}
                    type="button"
                    size="sm"
                    variant={selectedTemplateId === template.id ? "default" : "outline"}
                    aria-pressed={selectedTemplateId === template.id}
                    onClick={() => setSelectedTemplateId(template.id)}
                    className="h-auto min-h-9 justify-start whitespace-normal px-2 py-1.5 text-left text-[10px] leading-tight"
                  >
                    <span aria-hidden="true">{template.emoji}</span>
                    <span>{template.name}</span>
                  </Button>
                ))}
              </div>

              <div className={`guest-story-preview guest-story-preview--${activeTemplate.id} mx-auto mt-3 flex aspect-[9/16] w-full max-w-[170px] flex-col justify-between rounded-xl p-3`}>
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="guest-story-preview__brand rounded-full border px-1.5 py-0.5 text-[8px] font-black">BUZZ · GUEST CHAT</span>
                    <span className="truncate text-[9px] font-semibold">@{username || "you"}</span>
                  </div>
                  <p className="guest-story-preview__accent mt-4 text-[9px] font-black uppercase">{activeTemplate.kicker}</p>
                  <h2 className="mt-1 text-[17px] font-black leading-tight">{activeTemplate.headline}</h2>
                  <p className="mt-2 text-[10px] leading-snug opacity-90">{activeTemplate.prompt}</p>
                  {activeTemplate.options && (
                    <div className="mt-3 grid grid-cols-2 gap-1">
                      {activeTemplate.options.map((option) => (
                        <span key={option} className="guest-story-preview__panel truncate rounded-md border px-1 py-1 text-center text-[7px] font-bold">{option}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="guest-story-preview__panel rounded-lg border p-2">
                  <p className="guest-story-preview__accent text-[8px] font-black">{activeTemplate.footer}</p>
                  <p className="mt-1 break-all text-[8px] font-semibold">buzzofficial.vercel.app/c/{username || "you"}</p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button type="button" variant="secondary" size="sm" className="h-9 text-[10px]" onClick={downloadStoryImage}>
                  <Download className="h-3.5 w-3.5" /> Save image
                </Button>
                <Button type="button" variant="default" size="sm" className="h-9 text-[10px]" onClick={shareToWhatsApp}>
                  <Share2 className="h-3.5 w-3.5" /> WhatsApp
                </Button>
                <Button type="button" variant="ghost" size="sm" className="col-span-2 h-8 text-[10px]" onClick={copyGuestLink}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Link copied" : "Copy Guest Chat link"}
                </Button>
              </div>
            </div>
          </div>

          {/* Search Box */}
          <div className="p-2.5 border-b-2 border-[#0a0a0a] bg-white">
            <div className="flex items-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] px-3 py-1.5">
              <Search className="h-3.5 w-3.5 text-[#5b5b55]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search confessions by nickname..."
                className="w-full bg-transparent text-xs font-semibold text-[#0a0a0a] outline-none placeholder:text-[#5b5b55]"
              />
            </div>
          </div>

          {/* Threads Scroll List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {filteredThreads.length === 0 ? (
              <div className="p-8 text-center">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-purple-100 text-purple-600 border-2 border-[#0a0a0a]">
                  <Ghost className="h-6 w-6" />
                </div>
                <p className="text-xs font-black text-[#0a0a0a]">No confessions yet</p>
                <p className="mt-1 text-[11px] text-[#5b5b55] leading-relaxed">
                  Post your link to WhatsApp Status or Instagram Bio to receive secret thoughts & ghost voices!
                </p>
                <button
                  onClick={shareToWhatsApp}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0a0a0a] bg-[#25D366] px-4 py-2 text-xs font-black text-white shadow-[0_2px_0_0_#0a0a0a]"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share on Status
                </button>
              </div>
            ) : (
              filteredThreads.map((t) => {
                const isSelected = active === t.id;
                const badge = MYSTERY_BADGES[t.nickname] || { label: "🤫 Secret", bg: "bg-purple-100", text: "text-purple-700" };
                return (
                  <button
                    key={t.id}
                    onClick={() => setActive(t.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 border-[#0a0a0a] p-3 text-left transition-all ${
                      isSelected
                        ? "bg-[#EDE9FE] shadow-[0_3px_0_0_#0a0a0a] -translate-y-0.5"
                        : "bg-white hover:bg-[#FAF9F6] shadow-[0_1.5px_0_0_#0a0a0a]"
                    }`}
                  >
                    <div className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-gradient-to-tr from-purple-500 to-pink-500 text-base text-white shadow-[0_2px_0_0_#0a0a0a] flex-shrink-0">
                      👻
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-black text-[#0a0a0a] truncate">{t.nickname}</p>
                        <span className="text-[10px] font-mono font-medium text-[#5b5b55]">
                          {new Date(t.last_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className={`rounded-md px-1.5 py-0.2 text-[9px] font-extrabold ${badge.bg} ${badge.text}`}>
                          {badge.label}
                        </span>
                        <span className="text-[10px] text-purple-600 font-bold">Tap to read →</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Side: Message Window */}
        <section
          className={`${
            !active ? "hidden md:flex" : "flex"
          } flex-1 flex-col bg-white overflow-hidden`}
        >
          {!activeThread ? (
            <div className="flex flex-1 items-center justify-center bg-[#FAF9F6] p-6 text-center">
              <div className="w-full max-w-sm rounded-3xl border-3 border-[#0a0a0a] bg-white p-7 text-center shadow-[0_6px_0_0_#0a0a0a]">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-tr from-purple-500 to-pink-500 text-white shadow-sm">
                  <Ghost className="h-6 w-6" />
                </div>
                <h2 className="text-sm font-black text-[#0a0a0a]">Pick a Confession to Read</h2>
                <p className="mt-1.5 text-xs text-[#5b5b55] leading-relaxed">
                  Select any anonymous sender on the left to read their message, hear ghost voices, and reply back.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Active Chat Header */}
              <div className="border-b-2 border-[#0a0a0a] bg-[#FAF9F6] px-4 py-2.5 flex items-center justify-between flex-shrink-0 shadow-sm">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setActive(null)}
                    className="md:hidden grid h-8 w-8 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="grid h-9 w-9 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-gradient-to-tr from-purple-500 to-pink-500 text-sm text-white">
                    👻
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-black text-[#0a0a0a]">{activeThread.nickname}</p>
                      <span className="rounded-full bg-purple-100 px-1.5 py-0.2 text-[9px] font-black text-purple-700">
                        ANONYMOUS
                      </span>
                    </div>
                    <p className="text-[10px] font-medium text-[#5b5b55] flex items-center gap-1">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" /> Identity 100% Protected
                    </p>
                  </div>
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F6]/50">
                {msgs.map((m) => {
                  const isGuest = m.from_guest;
                  return (
                    <div key={m.id} className={`flex ${isGuest ? "justify-start" : "justify-end"}`}>
                      <div className="max-w-[85%] sm:max-w-[70%]">
                        <div
                          className={`rounded-2xl px-4 py-3 text-xs font-semibold border-2 border-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] ${
                            isGuest 
                              ? "bg-white text-[#0a0a0a] rounded-bl-xs" 
                              : "bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-br-xs border-purple-900"
                          }`}
                        >
                          <MessageText text={m.text} />
                        </div>
                        <div
                          className={`mt-1 flex items-center gap-1.5 text-[9px] font-mono text-[#5b5b55] ${
                            isGuest ? "justify-start pl-1" : "justify-end pr-1"
                          }`}
                        >
                          <span>{isGuest ? `👻 ${activeThread.nickname}` : "You"}</span>
                          <span>•</span>
                          <span>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reply Input Bar */}
              <div className="border-t-2 border-[#0a0a0a] bg-white p-3 flex items-center gap-2 flex-shrink-0">
                <div className="flex flex-1 items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FAF9F6] px-4 py-2 shadow-[0_2px_0_0_#0a0a0a]">
                  <input
                    value={text}
                    placeholder={`Reply anonymously to ${activeThread.nickname}...`}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && reply()}
                    className="w-full bg-transparent text-xs font-semibold text-[#0a0a0a] outline-none placeholder:text-[#5b5b55]"
                  />
                </div>
                <button
                  onClick={reply}
                  disabled={!text.trim()}
                  className="grid h-10 w-10 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-gradient-to-tr from-purple-600 to-pink-500 text-white shadow-[0_2px_0_0_#0a0a0a] hover:brightness-110 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* QR Code Story Sticker Modal */}
      {showQRModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-xs rounded-3xl border-3 border-[#0a0a0a] bg-white p-5 text-center shadow-[0_8px_0_0_#0a0a0a]">
            <button
              onClick={() => setShowQRModal(false)}
              className="absolute right-3.5 top-3.5 grid h-7 w-7 place-items-center rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] text-[#0a0a0a]"
            >
              <X className="h-4 w-4" />
            </button>
            
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-tr from-purple-600 via-pink-500 to-amber-400 text-white shadow-sm">
              <Ghost className="h-6 w-6" />
            </div>

            <h3 className="text-sm font-black text-[#0a0a0a]">Secret Confession Card</h3>
            <p className="mt-0.5 text-[11px] text-[#5b5b55]">Post this QR to your Status or Story!</p>

            <div className="mt-4 flex justify-center">
              <div className="rounded-2xl border-2 border-[#0a0a0a] bg-white p-3.5 shadow-[0_3px_0_0_#0a0a0a]">
                <QRCodeSVG
                  value={guestLink}
                  size={150}
                  level="H"
                  imageSettings={{
                    src: buzzLogo,
                    height: 32,
                    width: 32,
                    excavate: true,
                  }}
                />
              </div>
            </div>

            <p className="mt-2.5 font-mono text-xs font-black text-[#0a0a0a]">@{username}</p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                onClick={shareToWhatsApp}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#25D366] py-2 text-xs font-black text-white shadow-[0_2px_0_0_#0a0a0a]"
              >
                <Share2 className="h-3.5 w-3.5" /> Share to WhatsApp Status
              </button>
              <button
                onClick={copyGuestLink}
                className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] py-2 text-xs font-black text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]"
              >
                Copy Story Link
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
