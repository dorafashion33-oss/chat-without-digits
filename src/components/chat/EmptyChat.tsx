import { 
  Lock, 
  Sparkles, 
  MessageCircle, 
  CircleDot, 
  Phone, 
  Compass, 
  Settings, 
  User, 
  Video, 
  QrCode, 
  ShieldCheck, 
  Camera, 
  Zap, 
  Radio, 
  SlidersHorizontal 
} from "lucide-react";
import BuzzLogoAnimation from "./BuzzLogoAnimation";
import type { NavSection } from "./NavIconBar";

interface EmptyChatProps {
  section?: NavSection;
  username?: string;
  onNavigate?: (section: NavSection) => void;
}

const EmptyChat = ({ section = "streams", username, onNavigate }: EmptyChatProps) => {
  // ─── 1. MOMENTS (WhatsApp Status Style) ───
  if (section === "moments") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 animate-in fade-in duration-300">
        <div className="bz-card max-w-lg p-8 text-center bg-white shadow-[0_8px_0_0_#0a0a0a]">
          {/* Animated Status Ring Graphic */}
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-4 border-dashed border-[#FCE314] animate-[spin_12s_linear_infinite]" />
            <div className="absolute inset-2 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] flex items-center justify-center shadow-inner">
              <Camera className="h-8 w-8 text-[#0a0a0a]" />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] text-xs shadow-[0_2px_0_0_#0a0a0a]">
              ✨
            </span>
          </div>

          <div className="inline-block rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-xs font-bold mb-3 shadow-[0_2px_0_0_#0a0a0a]">
            24-HOUR STATUS UPDATES 📸
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Buzz <span className="bz-squig">Moments</span>
          </h2>

          <p className="mt-3 text-sm font-medium text-[#5b5b55] leading-relaxed">
            Left sidebar se kisi bhi dost ke naam par click karein unke <strong>photos aur video status</strong> dekhne ke liye, ya apna naya Moment share karein.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-left">
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <span className="text-lg">⏳</span>
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">24h Auto-Expiry</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <span className="text-lg">👁️</span>
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">Private Viewers</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <span className="text-lg">HD</span>
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">Photos & Videos</p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t-2 border-[#0a0a0a]/15 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              <Lock className="h-3 w-3" /> Sirf aapke Buzz contacts ko dikhta hai
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ─── 2. CONNECT (WhatsApp Calls Style) ───
  if (section === "connect") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 animate-in fade-in duration-300">
        <div className="bz-card max-w-lg p-8 text-center bg-white shadow-[0_8px_0_0_#0a0a0a]">
          {/* Animated Call Illustration */}
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-3xl border-2 border-[#0a0a0a] bg-[#DCF4E4] rotate-3 shadow-[0_4px_0_0_#0a0a0a]" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
              <Phone className="h-9 w-9 text-[#0a0a0a] animate-pulse" />
            </div>
            <span className="absolute -top-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-xs shadow-[0_2px_0_0_#0a0a0a]">
              ⚡
            </span>
          </div>

          <div className="inline-block rounded-lg border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 font-mono text-xs font-bold mb-3 shadow-[0_2px_0_0_#0a0a0a]">
            CRYSTAL CLEAR HD CALLS 📞
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Buzz <span className="bz-squig">Connect</span>
          </h2>

          <p className="mt-3 text-sm font-medium text-[#5b5b55] leading-relaxed">
            Bina phone number ke seedha desktop se <strong>free high-quality voice aur video calls</strong> karein. Left panel se contact select karein ya call history dekhein.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-left">
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <Zap className="h-5 w-5 mx-auto text-amber-500" />
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">48kHz HD Audio</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <Video className="h-5 w-5 mx-auto text-blue-600" />
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">Screen Share</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <ShieldCheck className="h-5 w-5 mx-auto text-emerald-600" />
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">P2P Encrypted</p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t-2 border-[#0a0a0a]/15 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              <Lock className="h-3 w-3" /> End-to-end encrypted WebRTC calling
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ─── 3. DISCOVER (WhatsApp Channels & Global Explore Style) ───
  if (section === "discover") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 animate-in fade-in duration-300">
        <div className="bz-card max-w-lg p-8 text-center bg-white shadow-[0_8px_0_0_#0a0a0a]">
          {/* Compass / Radar Graphic */}
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] -rotate-6 shadow-[0_4px_0_0_#0a0a0a]" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
              <Compass className="h-9 w-9 text-[#0a0a0a] animate-[spin_10s_ease-in-out_infinite]" />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] text-xs shadow-[0_2px_0_0_#0a0a0a]">
              🇮🇳
            </span>
          </div>

          <div className="inline-block rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-xs font-bold mb-3 shadow-[0_2px_0_0_#0a0a0a]">
            GLOBAL EXPLORE & CHANNELS 🧭
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Discover <span className="bz-squig">People & Circles</span>
          </h2>

          <p className="mt-3 text-sm font-medium text-[#5b5b55] leading-relaxed">
            Kisi bhi Buzz user ko unke <strong>@username</strong> se search karein ya naye groups aur community channels join karein — bina apna mobile number share kiye.
          </p>

          <div className="mt-5 p-3 rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] text-xs font-medium text-[#3b3b35] text-left shadow-[0_2px_0_0_#0a0a0a]">
            💡 <strong>Pro-Tip:</strong> Search bar mein seedha <code className="bg-[#FFF6B8] px-1.5 py-0.5 rounded border border-[#0a0a0a] font-bold">@handle</code> likhein taaki exact profile turant mil jaye.
          </div>

          <div className="mt-6 pt-5 border-t-2 border-[#0a0a0a]/15 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              <Lock className="h-3 w-3" /> Zero phone number disclosure
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ─── 4. SETTINGS (Preferences & Security Style) ───
  if (section === "settings") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 animate-in fade-in duration-300">
        <div className="bz-card max-w-lg p-8 text-center bg-white shadow-[0_8px_0_0_#0a0a0a]">
          {/* Settings Illustration */}
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-2xl border-2 border-[#0a0a0a] bg-[#FAF9F6] rotate-6 shadow-[0_4px_0_0_#0a0a0a]" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8] shadow-[0_2px_0_0_#0a0a0a]">
              <SlidersHorizontal className="h-9 w-9 text-[#0a0a0a]" />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#0a0a0a] text-white text-xs shadow-[0_2px_0_0_#0a0a0a]">
              ⚙️
            </span>
          </div>

          <div className="inline-block rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-xs font-bold mb-3 shadow-[0_2px_0_0_#0a0a0a]">
            PREFERENCES & SECURITY ⚙️
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Buzz <span className="bz-squig">Settings</span>
          </h2>

          <p className="mt-3 text-sm font-medium text-[#5b5b55] leading-relaxed">
            Left panel se apne chat wallpapers, <strong>Secret Vault PIN lock</strong>, background calling ringtones, aur linked devices ko personalize karein.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2 text-left">
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <span className="text-lg">🔐</span>
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">App Lock & PIN</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <span className="text-lg">🎨</span>
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">Chat Themes</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] p-2.5 text-center shadow-[0_2px_0_0_#0a0a0a]">
              <span className="text-lg">🔔</span>
              <p className="text-[11px] font-bold text-[#0a0a0a] mt-1">Call Alerts</p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t-2 border-[#0a0a0a]/15 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              <ShieldCheck className="h-3 w-3" /> All security keys stay strictly on your device
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ─── 5. PROFILE (Your Buzz ID & QR Code Style) ───
  if (section === "profile") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 animate-in fade-in duration-300">
        <div className="bz-card max-w-lg p-8 text-center bg-white shadow-[0_8px_0_0_#0a0a0a]">
          {/* Profile Badge Graphic */}
          <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
            <div className="absolute inset-0 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] shadow-[0_4px_0_0_#0a0a0a]" />
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
              <User className="h-9 w-9 text-[#0a0a0a]" />
            </div>
            <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-xs shadow-[0_2px_0_0_#0a0a0a]">
              🪪
            </span>
          </div>

          <div className="inline-block rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-xs font-bold mb-3 shadow-[0_2px_0_0_#0a0a0a]">
            BUZZ IDENTITY CARD 🪪
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            @{username || "your_handle"} <span className="bz-squig">Profile</span>
          </h2>

          <p className="mt-3 text-sm font-medium text-[#5b5b55] leading-relaxed">
            Left side se apna avatar update karein, bio likhein aur apna <strong>Personal Scan-to-Chat QR code</strong> download karein taaki dost seedha chat shuru kar sakein.
          </p>

          <div className="mt-5 p-3 rounded-xl border-2 border-[#0a0a0a] bg-[#FAF9F6] text-xs font-medium text-[#3b3b35] text-left shadow-[0_2px_0_0_#0a0a0a] flex items-center gap-3">
            <QrCode className="h-8 w-8 text-[#0a0a0a] shrink-0" />
            <div>
              <p className="font-bold text-[#0a0a0a]">Direct Scan-to-Chat QR</p>
              <p className="text-[11px] text-[#5b5b55]">Koi bhi camera se scan karke bina number ke aapse jud sakta hai.</p>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t-2 border-[#0a0a0a]/15 flex items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
              🇮🇳 Official Buzz User Identity
            </span>
          </div>
        </div>
      </div>
    );
  }

  // ─── 6. STREAMS / DEFAULT (WhatsApp Web Chats Style) ───
  return (
    <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 animate-in fade-in duration-300">
      <div className="bz-card max-w-md p-8 text-center bg-white shadow-[0_8px_0_0_#0a0a0a]">
        {/* Animated Brand Logo */}
        <div className="flex justify-center mb-5">
          <BuzzLogoAnimation size="xl" showAura={true} />
        </div>

        <div className="inline-block rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1 font-mono text-xs font-bold mb-3 shadow-[0_2px_0_0_#0a0a0a]">
          CHAT WITHOUT DIGITS 🇮🇳
        </div>

        <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
          Welcome to <span className="bz-squig">Buzz Web</span>
        </h2>

        <p className="mt-3 text-sm font-medium text-[#5b5b55] leading-relaxed">
          Chat karne ke liye left sidebar se kisi conversation ko chunein, ya doston ko unke <strong>@username</strong> se search karke nayi chat shuru karein.
        </p>

        <div className="mt-6 pt-5 border-t-2 border-[#0a0a0a]/15 flex items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] px-3 py-1 text-xs font-bold text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a]">
            <Lock className="h-3 w-3" /> End-to-end encrypted
          </span>
        </div>
      </div>
    </div>
  );
};

export default EmptyChat;
