import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  CheckCheck,
  Globe,
  KeyRound,
  Lock,
  LockKeyhole,
  MessageCircle,
  Mic,
  Phone,
  QrCode,
  Send,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Video,
  Volume2,
  Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import InstallAppDialog from "@/components/chat/InstallAppDialog";
import buzzLogo from "@/assets/buzz-logo.jpeg";
import { QRCodeSVG } from "qrcode.react";

export type PublicPage =
  | "features"
  | "privacy"
  | "terms"
  | "buzz-web"
  | "download"
  | "guest-chat"
  | "security"
  | "compare"
  | "contact";

// This route list is intentionally exported for BuzzLanding alongside this page component.
// eslint-disable-next-line react-refresh/only-export-components
export const publicPages: PublicPage[] = [
  "features",
  "privacy",
  "terms",
  "buzz-web",
  "download",
  "guest-chat",
  "security",
  "compare",
  "contact",
];

/* Tactile Chat Preview */
const PreviewCard = () => (
  <motion.div
    initial={{ opacity: 0, scale: 0.96 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ duration: 0.35 }}
    className="bz-card max-w-md mx-auto overflow-hidden p-0 shadow-[0_8px_0_0_#0a0a0a] bg-white text-left"
  >
    <div className="flex items-center justify-between border-b-2 border-[#0a0a0a] bg-[#FFF6B8] px-4 py-3">
      <div className="flex items-center gap-2.5">
        <img
          src={buzzLogo}
          alt="Buzz"
          className="h-8 w-8 rounded-lg border-2 border-[#0a0a0a] object-cover shadow-[0_2px_0_0_#0a0a0a]"
        />
        <div>
          <p className="text-xs font-black text-[#0a0a0a]">Ayesha Sharma</p>
          <span className="text-[10px] font-mono font-bold text-emerald-800 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" /> ONLINE
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
          <Phone className="h-3.5 w-3.5" />
        </span>
        <span className="grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
          <Video className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>

    <div className="space-y-3 bz-grid-paper p-4 text-xs font-medium bg-[#fffdf5]">
      <div className="w-fit max-w-[80%] rounded-xl border-2 border-[#0a0a0a] bg-white p-2.5 shadow-[0_2px_0_0_#0a0a0a]">
        Hey! Are we meeting this evening? ☕
      </div>
      <div className="ml-auto w-fit max-w-[80%] rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] p-2.5 text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
        Yes, see you at 6! Bringing everyone along 😊
        <div className="mt-1 flex justify-end font-mono text-[9px] font-bold">
          17:42 <CheckCheck className="ml-1 inline h-3 w-3 text-blue-800" />
        </div>
      </div>
      <div className="w-fit max-w-[80%] rounded-xl border-2 border-[#0a0a0a] bg-[#E2ECFF] p-2.5 shadow-[0_2px_0_0_#0a0a0a] flex items-center gap-2">
        <span>🎤</span>
        <div>
          <span className="font-bold">Ghost Voice Note</span>
          <span className="ml-1 text-[10px] text-purple-900 bg-white/70 px-1 py-0.2 rounded border border-[#0a0a0a]/20">
            Chipmunk
          </span>
        </div>
        <div className="flex items-center gap-0.5 ml-2">
          <span className="h-3 w-0.5 bg-[#0a0a0a] animate-bounce" />
          <span className="h-4 w-0.5 bg-[#0a0a0a] animate-bounce [animation-delay:0.15s]" />
          <span className="h-2 w-0.5 bg-[#0a0a0a] animate-bounce [animation-delay:0.3s]" />
        </div>
      </div>
    </div>

    <div className="flex items-center gap-2 border-t-2 border-[#0a0a0a] bg-[#fffbec] p-3 text-xs text-[#0a0a0a]/60">
      <MessageCircle className="h-4 w-4" />
      <span className="flex-1 font-semibold">Message @ayesha...</span>
      <Mic className="h-4 w-4 text-[#0a0a0a]" />
    </div>
  </motion.div>
);

export default function BuzzPublicPage({
  page,
  onLogin,
}: {
  page: PublicPage;
  onLogin: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  /* ────────── 1. FEATURES PAGE (MULTI-SPECTRUM) ────────── */
  if (page === "features") {
    const categories = [
      {
        title: "🛡️ Privacy & Identity",
        gradientClass: "sarvam-gradient-emerald",
        items: [
          "Zero Phone Numbers: Connect solely via unique @username",
          "Guest Mode Secret Links: anyone can confession-chat without an account",
          "Ghost Voice: In-browser Web Audio filters (Robot, Demon, Chipmunk, Echo)",
          "End-to-end encrypted 1-on-1 conversations",
          "Biometric & PIN App Lock with 2-step verification",
        ],
      },
      {
        title: "⚡ Messaging & Content",
        gradientClass: "sarvam-gradient-sunset",
        items: [
          "24-Hour Moments with live view counters",
          "7 Curated Chat Themes with persistent wallpaper rendering",
          "Direct & Group message forwarding with single dialog",
          "Multi-device instant browser sync via lightweight PWA",
          "Voice messages with browser waveform compression",
        ],
      },
      {
        title: "📞 Realtime Calls & Discovery",
        gradientClass: "sarvam-gradient-ocean",
        items: [
          "Low-latency P2P WebRTC HD Voice and Video calling",
          "Network-aware Ringing (Online) vs Calling (Offline) states",
          "Group calls with multi-party audio/video mixing",
          "Discovery via username search & personal QR code scan",
          "Automated ephemeral cleanup preserving account data",
        ],
      },
    ];

    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-12 text-left">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 text-xs font-black shadow-[0_2px_0_0_#0a0a0a] mb-4">
              <Zap className="h-3.5 w-3.5" />
              <span className="sarvam-gradient-spectrum">100+ FEATURES UNLOCKED</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-black text-[#0a0a0a] leading-[1.05] tracking-tight">
              Stay close.<br />
              <span className="sarvam-gradient-spectrum bz-squig">Your rules.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5b5b55] font-medium leading-relaxed">
              Buzz combines the speed of modern messaging with the privacy of anonymous handles, Guest Mode secret links, and Ghost Voice filters. No numbers leaked. No contact-book uploads.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={onLogin} className="bz-btn bz-btn-yellow px-6 py-3 text-sm font-black">
                Start Chatting Free <ArrowRight className="h-4 w-4 ml-1 inline" />
              </button>
              <InstallAppDialog
                trigger={
                  <button className="bz-btn bz-btn-white px-5 py-3 text-sm font-bold">
                    <ArrowDownToLine className="h-4 w-4 mr-1 inline" /> Install App
                  </button>
                }
              />
            </div>
          </motion.div>
          <PreviewCard />
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {categories.map((cat, i) => (
            <motion.div key={i} whileHover={{ y: -4 }} className="bz-card p-6 shadow-[0_6px_0_0_#0a0a0a] bg-white">
              <h3 className="text-base font-black text-[#0a0a0a] mb-4 border-b-2 border-[#0a0a0a]/15 pb-2">
                <span className={cat.gradientClass}>{cat.title}</span>
              </h3>
              <ul className="space-y-2.5">
                {cat.items.map((it, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs font-medium text-[#0a0a0a]">
                    <span className="text-emerald-700 font-bold shrink-0">✓</span>
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  /* ────────── 2. GUEST CHAT PAGE (NEON BERRY) ────────── */
  if (page === "guest-chat") {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-12 text-left">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-black text-emerald-900 shadow-[0_2px_0_0_#0a0a0a] mb-4">
              🤫 <span className="sarvam-gradient-berry">SECRET ANONYMOUS CHAT</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-black text-[#0a0a0a] leading-[1.05] tracking-tight">
              Secret confessions.<br />
              <span className="sarvam-gradient-berry bz-squig">Zero login required.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5b5b55] font-medium leading-relaxed">
              Every Buzz user gets a permanent personal link: <code className="bg-[#FFF6B8] px-2 py-0.5 rounded font-black border border-[#0a0a0a]">buzzofficial.vercel.app/c/@yourname</code>. Share it on your Instagram bio or WhatsApp status. Anyone can message you without an account!
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={onLogin} className="bz-btn bz-btn-yellow px-7 py-3.5 text-sm font-black">
                Claim Your Secret Link Now <ArrowRight className="h-4 w-4 ml-1 inline" />
              </button>
            </div>
          </motion.div>
          <PreviewCard />
        </div>

        <div className="grid gap-6 sm:grid-cols-4">
          <div className="bz-card p-5 bg-[#FFF6B8] shadow-[0_4px_0_0_#0a0a0a]">
            <span className="text-2xl">🐿️</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-sunset">Chipmunk Filter</span>
            </h4>
            <p className="mt-1 text-xs text-[#0a0a0a]/80">Playful high-pitch voice disguise for funny banter.</p>
          </div>
          <div className="bz-card p-5 bg-[#E2ECFF] shadow-[0_4px_0_0_#0a0a0a]">
            <span className="text-2xl">🤖</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-ocean">Cyborg Robot</span>
            </h4>
            <p className="mt-1 text-xs text-[#0a0a0a]/80">Metallic ring modulation giving futuristic anonymous tone.</p>
          </div>
          <div className="bz-card p-5 bg-[#FFE0EB] shadow-[0_4px_0_0_#0a0a0a]">
            <span className="text-2xl">😈</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-berry">Deep Demon</span>
            </h4>
            <p className="mt-1 text-xs text-[#0a0a0a]/80">Sub-bass low pitch shifting for unrecognizable voice notes.</p>
          </div>
          <div className="bz-card p-5 bg-[#DCF4E4] shadow-[0_4px_0_0_#0a0a0a]">
            <span className="text-2xl">🌌</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-emerald">Cosmic Echo</span>
            </h4>
            <p className="mt-1 text-xs text-[#0a0a0a]/80">Spatial reverberation for atmospheric confessions.</p>
          </div>
        </div>
      </div>
    );
  }

  /* ────────── 3. SECURITY PAGE (BANK-GRADE EMERALD) ────────── */
  if (page === "security") {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-12 text-left">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-black text-emerald-900 shadow-[0_2px_0_0_#0a0a0a] mb-4">
              🔒 <span className="sarvam-gradient-emerald">ROW-LEVEL SECURITY (RLS)</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-black text-[#0a0a0a] leading-[1.05] tracking-tight">
              Cryptographic<br />
              <span className="sarvam-gradient-emerald bz-squig">Data Isolation.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5b5b55] font-medium leading-relaxed">
              Every message, push token, and call signal is strictly gated by database-level Row-Level Security policies. No user can read another person's data without cryptographic session match.
            </p>
            <button onClick={onLogin} className="mt-8 bz-btn bz-btn-yellow px-7 py-3.5 text-sm font-black">
              Get Started Free <ArrowRight className="h-4 w-4 ml-1 inline" />
            </button>
          </motion.div>
          <PreviewCard />
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="bz-card p-6 bg-white shadow-[0_4px_0_0_#0a0a0a]">
            <h3 className="text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-sunset">0 Address Book Scraping</span>
            </h3>
            <p className="mt-1 text-xs text-[#5b5b55]">Buzz never requests permission to read or upload your contact list.</p>
          </div>
          <div className="bz-card p-6 bg-white shadow-[0_4px_0_0_#0a0a0a]">
            <h3 className="text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-ocean">P2P WebRTC HD Calling</span>
            </h3>
            <p className="mt-1 text-xs text-[#5b5b55]">Browser-to-browser direct media streams with no audio/video recording servers.</p>
          </div>
          <div className="bz-card p-6 bg-white shadow-[0_4px_0_0_#0a0a0a]">
            <h3 className="text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-emerald">Ephemeral Auto-Cleanup</span>
            </h3>
            <p className="mt-1 text-xs text-[#5b5b55]">24-hour Moments and inactive guest messages are automatically purged.</p>
          </div>
        </div>
      </div>
    );
  }

  /* ────────── 4. COMPARE PAGE (SUNSET SAFFRON) ────────── */
  if (page === "compare") {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-12 text-left">
        <div>
          <span className="bz-label">
            <span className="sarvam-gradient-spectrum">TRANSPARENT BREAKDOWN</span>
          </span>
          <h1 className="mt-2 text-3xl sm:text-5xl font-black text-[#0a0a0a] tracking-tight">
            Buzz vs <span className="sarvam-gradient-sunset">Traditional Messengers</span>
          </h1>
          <p className="mt-2 text-sm text-[#5b5b55]">
            Why switching to zero-digit messaging protects your UPI, bank accounts, and daily peace of mind.
          </p>
        </div>

        <div className="bz-card p-6 md:p-8 bg-white shadow-[0_8px_0_0_#0a0a0a] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#0a0a0a] bg-[#fffbec]">
                <th className="p-3 font-black">Security Standard</th>
                <th className="p-3 font-black text-[#0a0a0a] bg-[#FFF6B8]">
                  <span className="sarvam-gradient-sunset">Buzz Messaging 🇮🇳</span>
                </th>
                <th className="p-3 font-black text-[#5b5b55]">WhatsApp</th>
                <th className="p-3 font-black text-[#5b5b55]">Telegram</th>
              </tr>
            </thead>
            <tbody className="divide-y border-b-2 border-[#0a0a0a]">
              <tr>
                <td className="p-3 font-bold">Requires Mobile Number?</td>
                <td className="p-3 font-black text-emerald-800 bg-[#FFF6B8]/40">NO (Zero Digits)</td>
                <td className="p-3 text-red-600 font-bold">YES (Mandatory)</td>
                <td className="p-3 text-red-600 font-bold">YES (Mandatory)</td>
              </tr>
              <tr>
                <td className="p-3 font-bold">Anonymous Guest Chat Links?</td>
                <td className="p-3 font-black text-emerald-800 bg-[#FFF6B8]/40">YES (No login needed)</td>
                <td className="p-3 text-red-600 font-bold">NO</td>
                <td className="p-3 text-red-600 font-bold">NO</td>
              </tr>
              <tr>
                <td className="p-3 font-bold">Ghost Voice Filters?</td>
                <td className="p-3 font-black text-emerald-800 bg-[#FFF6B8]/40">YES (4 Pitch Modulators)</td>
                <td className="p-3 text-red-600 font-bold">NO</td>
                <td className="p-3 text-red-600 font-bold">NO</td>
              </tr>
              <tr>
                <td className="p-3 font-bold">Web Works Without Phone Battery?</td>
                <td className="p-3 font-black text-emerald-800 bg-[#FFF6B8]/40">YES (100% Independent)</td>
                <td className="p-3 text-yellow-700 font-bold">Linked multi-device</td>
                <td className="p-3 text-emerald-800 font-bold">YES</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ────────── 5. PRIVACY PAGE (EMERALD GREEN) ────────── */
  if (page === "privacy") {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-16 text-left">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-black text-emerald-900 shadow-[0_2px_0_0_#0a0a0a] mb-4">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span className="sarvam-gradient-emerald">ZERO-PHONE-NUMBER PRIVACY</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-black text-[#0a0a0a] leading-[1.05] tracking-tight">
              Your conversations.<br />
              <span className="sarvam-gradient-emerald bz-squig">100% Private.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5b5b55] font-medium leading-relaxed">
              Traditional chat apps ask for your phone number, upload your entire contact book, and link you to advertisers. Buzz asks for none of that.
            </p>
            <button onClick={onLogin} className="mt-8 bz-btn bz-btn-yellow px-7 py-3.5 text-sm font-black">
              Open Buzz Account <ArrowRight className="h-4 w-4 ml-1 inline" />
            </button>
          </motion.div>
          <PreviewCard />
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="bz-card p-6 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8] mb-4">
              <LockKeyhole className="h-6 w-6 text-[#0a0a0a]" />
            </div>
            <h2 className="text-base font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-sunset">No Phone Number Identity</span>
            </h2>
            <p className="mt-2 text-xs text-[#5b5b55] font-medium leading-relaxed">
              Sign up with just a username and password. You will never receive spam calls, SIM-swap attacks, or phone-linked data leaks.
            </p>
          </div>

          <div className="bz-card p-6 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#E2ECFF] mb-4">
              <Shield className="h-6 w-6 text-[#0a0a0a]" />
            </div>
            <h2 className="text-base font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-ocean">Row-Level Security (RLS)</span>
            </h2>
            <p className="mt-2 text-xs text-[#5b5b55] font-medium leading-relaxed">
              Messages and push tokens are strictly gated by database-level cryptographic policies. Only you and your chat partner can read your messages.
            </p>
          </div>

          <div className="bz-card p-6 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#DCF4E4] mb-4">
              <Sparkles className="h-6 w-6 text-emerald-800" />
            </div>
            <h2 className="text-base font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-emerald">Ephemeral Secret Chats</span>
            </h2>
            <p className="mt-2 text-xs text-[#5b5b55] font-medium leading-relaxed">
              Guest chats are tokenized and automatically expire. Moments vanish after 24 hours. Your digital footprint remains clean.
            </p>
          </div>
        </div>
      </div>
    );
  }

    /* ────────── TERMS OF SERVICE PAGE (LEGAL & COMPLIANCE) ────────── */
  if (page === "terms") {
    return (
      <div className="mx-auto max-w-5xl px-5 py-12 md:py-20 space-y-12 text-left">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3.5 py-1 text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
            <Shield className="h-3.5 w-3.5" />
            <span className="sarvam-gradient-berry">LEGAL & COMMUNITY TRUST</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-[#0a0a0a] tracking-tight">
            Terms of <span className="sarvam-gradient-sunset bz-squig">Service</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#5b5b55] font-semibold">
            Simple, honest terms. Buzz is built on privacy, username identity, and zero tracking.
          </p>
        </div>

        {/* Legal Clauses Bento Cards */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* 1. Identity & Zero Phone Numbers */}
          <div className="bz-card p-6 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
            <div className="flex items-center gap-2 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#FAF089] border border-[#0a0a0a] text-xs font-black">1</span>
              <h3 className="font-black text-sm text-[#0a0a0a]">Zero-Phone-Number Identity</h3>
            </div>
            <p className="text-xs text-[#5b5b55] leading-relaxed font-medium">
              Buzz creates accounts exclusively with unique <strong>@usernames</strong> and passwords. We will never ask for, store, or sell your phone number, SIM identifier, or personal address book.
            </p>
          </div>

          {/* 2. Age & Eligibility */}
          <div className="bz-card p-6 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
            <div className="flex items-center gap-2 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#E2ECFF] border border-[#0a0a0a] text-xs font-black">2</span>
              <h3 className="font-black text-sm text-[#0a0a0a]">Eligibility & Community Age</h3>
            </div>
            <p className="text-xs text-[#5b5b55] leading-relaxed font-medium">
              You must be at least 13 years of age to use Buzz. By using this service, you confirm that you meet this minimum age requirement under applicable digital protection laws.
            </p>
          </div>

          {/* 3. Acceptable Use & Zero Abuse */}
          <div className="bz-card p-6 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
            <div className="flex items-center gap-2 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#DCF4E4] border border-[#0a0a0a] text-xs font-black">3</span>
              <h3 className="font-black text-sm text-[#0a0a0a]">User Conduct & Prohibited Activities</h3>
            </div>
            <p className="text-xs text-[#5b5b55] leading-relaxed font-medium">
              You agree not to use Buzz for harassment, unlawful impersonation, automated spamming, or sharing illegal content. Violations result in immediate username termination.
            </p>
          </div>

          {/* 4. Peer-to-Peer Calls & Privacy */}
          <div className="bz-card p-6 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
            <div className="flex items-center gap-2 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#FFF6B8] border border-[#0a0a0a] text-xs font-black">4</span>
              <h3 className="font-black text-sm text-[#0a0a0a]">WebRTC Calling & Ephemeral Moments</h3>
            </div>
            <p className="text-xs text-[#5b5b55] leading-relaxed font-medium">
              Voice and video calls connect directly peer-to-peer and are never recorded on our servers. Moments (24-hour status stories) automatically expire and are purged from storage.
            </p>
          </div>

          {/* 5. Multi-Device & Account Security */}
          <div className="bz-card p-6 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
            <div className="flex items-center gap-2 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#FCE314] border border-[#0a0a0a] text-xs font-black">5</span>
              <h3 className="font-black text-sm text-[#0a0a0a]">Device Linking & Remote Logout</h3>
            </div>
            <p className="text-xs text-[#5b5b55] leading-relaxed font-medium">
              You can pair secondary devices via QR codes. You are responsible for revoking sessions from public computers using <strong>Settings ➔ Linked Devices</strong>.
            </p>
          </div>

          {/* 6. Indian IT Act Grievance Officer */}
          <div className="bz-card p-6 bg-white border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]">
            <div className="flex items-center gap-2 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#E2ECFF] border border-[#0a0a0a] text-xs font-black">6</span>
              <h3 className="font-black text-sm text-[#0a0a0a]">Grievance & Support Contact</h3>
            </div>
            <p className="text-xs text-[#5b5b55] leading-relaxed font-medium">
              In accordance with the Information Technology Act, 2000 and rules made thereunder, questions or grievances can be addressed directly to our Grievance Desk at{" "}
              <a href="mailto:prasadprem904@gmail.com" className="font-bold underline text-[#0a0a0a]">
                prasadprem904@gmail.com
              </a>
              .
            </p>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="text-center pt-4">
          <button onClick={onLogin} className="bz-btn bz-btn-yellow px-8 py-3 text-xs font-black uppercase">
            Accept & Open Buzz Account ➔
          </button>
        </div>
      </div>
    );
  }

  /* ────────── 6. BUZZ WEB PAGE (OCEAN BLUE) ────────── */
  if (page === "buzz-web") {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-16 text-left">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#E2ECFF] px-3 py-1 text-xs font-black shadow-[0_2px_0_0_#0a0a0a] mb-4">
              <Globe className="h-3.5 w-3.5" />
              <span className="sarvam-gradient-ocean">BROWSER MESSAGING</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-black text-[#0a0a0a] leading-[1.05] tracking-tight">
              Buzz on your<br />
              <span className="sarvam-gradient-ocean bz-squig">Big Screen.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5b5b55] font-medium leading-relaxed">
              Send messages, share large media files, make voice/video calls, and manage groups directly in Chrome, Safari, or Edge without linking your phone.
            </p>
            <div className="mt-8 flex gap-3">
              <button onClick={onLogin} className="bz-btn bz-btn-yellow px-7 py-3.5 text-sm font-black">
                Open Buzz Web <ArrowRight className="h-4 w-4 ml-1 inline" />
              </button>
            </div>
          </motion.div>
          <PreviewCard />
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="bz-card p-6 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <h3 className="font-black text-sm text-[#0a0a0a]">
              <span className="sarvam-gradient-sunset">⚡ Keyboard Productivity</span>
            </h3>
            <p className="mt-1 text-xs text-[#5b5b55] leading-relaxed">
              Enter to send, Shift+Enter for new lines, smooth momentum scrolling, and instant search.
            </p>
          </div>
          <div className="bz-card p-6 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <h3 className="font-black text-sm text-[#0a0a0a]">
              <span className="sarvam-gradient-ocean">📹 In-Browser HD Calls</span>
            </h3>
            <p className="mt-1 text-xs text-[#5b5b55] leading-relaxed">
              WebRTC voice and video calls directly through your browser's mic and camera.
            </p>
          </div>
          <div className="bz-card p-6 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <h3 className="font-black text-sm text-[#0a0a0a]">
              <span className="sarvam-gradient-berry">🔒 Zero Phone Dependency</span>
            </h3>
            <p className="mt-1 text-xs text-[#5b5b55] leading-relaxed">
              Unlike other web messengers, Buzz Web runs independently. Your laptop doesn't need a connected phone.
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ────────── 7. DOWNLOAD PAGE (SUNSET FIRE) ────────── */
  if (page === "download") {
    return (
      <div className="mx-auto max-w-6xl px-5 py-12 md:py-20 space-y-16 text-left">
        <div className="grid gap-12 lg:grid-cols-2 items-center">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 text-xs font-black shadow-[0_2px_0_0_#0a0a0a] mb-4">
              <Smartphone className="h-3.5 w-3.5" />
              <span className="sarvam-gradient-sunset">PWA FOR ALL PLATFORMS</span>
            </div>
            <h1 className="text-4xl sm:text-6xl font-black text-[#0a0a0a] leading-[1.05] tracking-tight">
              Buzz on every<br />
              <span className="sarvam-gradient-sunset bz-squig">single device.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#5b5b55] font-medium leading-relaxed">
              Install Buzz directly from your browser. Ultra-lightweight (under 5MB), instant updates, and zero Play Store / App Store tracking.
            </p>
            <div className="mt-8 flex gap-3">
              <InstallAppDialog
                trigger={
                  <button className="bz-btn bz-btn-yellow px-7 py-3.5 text-sm font-black">
                    <ArrowDownToLine className="h-4 w-4 mr-1 inline" /> Install Buzz Now
                  </button>
                }
              />
              <button onClick={onLogin} className="bz-btn bz-btn-white px-6 py-3.5 text-sm font-bold">
                Open in Browser
              </button>
            </div>
          </motion.div>

          <div className="bz-card p-6 text-center max-w-md mx-auto shadow-[0_8px_0_0_#0a0a0a] bg-white">
            <h3 className="text-sm font-black text-[#0a0a0a] mb-2">
              <span className="sarvam-gradient-spectrum">Scan with Phone to Install</span>
            </h3>
            <div className="inline-block rounded-2xl border-3 border-[#0a0a0a] bg-white p-4 shadow-[0_4px_0_0_#0a0a0a]">
             <QRCodeSVG
               value="https://buzzofficial.vercel.app"
               size={160}
               level="H"
               imageSettings={{
                 src: buzzLogo,
                 height: 34,
                 width: 34,
                 excavate: true,
               }}
             />
            </div>
            <p className="mt-3 text-[11px] font-mono font-bold text-[#5b5b55]">
              https://buzzofficial.vercel.app
            </p>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="bz-card p-5 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <span className="bz-label">ANDROID</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-sunset">Chrome or Brave</span>
            </h4>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Tap 3 dots in Chrome, select <strong>"Install app"</strong> or tap the yellow Install banner.
            </p>
          </div>
          <div className="bz-card p-5 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <span className="bz-label">APPLE iOS</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-berry">Safari on iPhone / iPad</span>
            </h4>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Open in Safari, tap <strong>Share</strong>, and choose <strong>"Add to Home Screen"</strong>.
            </p>
          </div>
          <div className="bz-card p-5 shadow-[0_4px_0_0_#0a0a0a] bg-white">
            <span className="bz-label">DESKTOP</span>
            <h4 className="mt-2 text-sm font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-ocean">Windows / Mac / Linux</span>
            </h4>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Click the install icon in address bar for a standalone desktop window.
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ────────── 8. CONTACT PAGE (NEON BERRY) ────────── */
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 md:py-20 text-left">
      <div className="bz-card p-6 md:p-10 shadow-[0_8px_0_0_#0a0a0a] bg-white">
        <span className="bz-label">BUZZ SUPPORT</span>
        <h1 className="mt-2 text-3xl sm:text-5xl font-black text-[#0a0a0a] tracking-tight">
          Contact <span className="sarvam-gradient-berry">Buzz Team</span> 📬
        </h1>
        <p className="mt-3 text-sm text-[#5b5b55] font-medium">
          Have feedback, feature requests, or questions? Send us a direct note at{" "}
          <a href="mailto:prasadprem904@gmail.com" className="font-bold underline text-[#0a0a0a]">
            prasadprem904@gmail.com
          </a>
          .
        </p>

        <form
          className="mt-8 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            window.location.href = `mailto:prasadprem904@gmail.com?subject=${encodeURIComponent(
              `Buzz inquiry from ${name}`
            )}&body=${encodeURIComponent(`${message}\n\nFrom: ${name}\nReply to: ${email}`)}`;
          }}
        >
          <div>
            <label className="text-xs font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-sunset">Your Name</span>
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahul Verma"
              className="mt-1 w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] p-3 text-xs font-bold outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-ocean">Your Email</span>
            </label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="mt-1 w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] p-3 text-xs font-bold outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-black text-[#0a0a0a]">
              <span className="sarvam-gradient-berry">Message or Feedback</span>
            </label>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what you love or what we should build next..."
              className="mt-1 w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fffbec] p-3 text-xs font-bold outline-none resize-none"
            />
          </div>

          <button type="submit" className="bz-btn bz-btn-yellow w-full py-3.5 text-xs font-black uppercase">
            <Send className="h-4 w-4 mr-1 inline" /> Send Direct Message
          </button>
        </form>
      </div>
    </div>
  );
}
