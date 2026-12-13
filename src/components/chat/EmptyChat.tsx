import { 
  Lock, 
  Sparkles, 
  MessageSquarePlus, 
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
  SlidersHorizontal,
  Link as LinkIcon,
  Monitor,
  AtSign,
  Users,
  Eye,
  Palette,
  Bell,
  Share2
} from "lucide-react";
import { toast } from "sonner";
import BuzzLogoAnimation from "./BuzzLogoAnimation";
import type { NavSection } from "./NavIconBar";

interface EmptyChatProps {
  section?: NavSection;
  username?: string;
  onNavigate?: (section: NavSection) => void;
}

const EmptyChat = ({ section = "streams", username, onNavigate }: EmptyChatProps) => {

  // ─── Helper Functions for Real Working Triggers ───

  // 1. Focus Search bar & optionally prefill `@`
  const triggerSearch = (prefix = "") => {
    const input = document.querySelector<HTMLInputElement>('input[placeholder*="Search"], input[placeholder*="खोजें"]');
    if (input) {
      input.focus();
      if (prefix) {
        input.value = prefix;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      input.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      toast.info("Left sidebar se user chunein 🔍");
    }
  };

  // 2. Open Moments Story Composer
  const triggerNewStory = () => {
    // Find either "+ New Story" button or camera upload button
    const storyBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
      (b) => b.textContent?.includes("New Story") || b.textContent?.includes("नया मोमेंट")
    );
    if (storyBtn) {
      storyBtn.click();
      return;
    }
    // Fallback: trigger file input directly
    const fileInput = document.querySelector<HTMLInputElement>('input[type="file"][accept*="image"]');
    if (fileInput) {
      fileInput.click();
    } else {
      onNavigate?.("moments");
      toast.info("Left sidebar mein '+ New Story' par tap karein 📸");
    }
  };

  // 3. Open My Status Viewer
  const triggerMyStatus = () => {
    const myStatusCard = Array.from(document.querySelectorAll<HTMLElement>("div, button")).find(
      (el) => el.textContent?.includes("My Status") || el.textContent?.includes("मेरा स्टेटस")
    );
    if (myStatusCard) {
      myStatusCard.click();
    } else {
      onNavigate?.("moments");
    }
  };

  // 4. Open New Chat Dialog
  const triggerNewChat = () => {
    // Click the '+' icon button in ChatSidebar header
    const plusBtn = document.querySelector<HTMLButtonElement>('button[title*="New Chat"], button[title*="नयी चैट"]');
    if (plusBtn) {
      plusBtn.click();
    } else {
      triggerSearch();
    }
  };

  // 5. Open Groups View
  const triggerNewGroup = () => {
    const groupToggle = document.querySelector<HTMLButtonElement>('button[title*="Groups"], button[title*="ग्रुप"]');
    if (groupToggle) {
      groupToggle.click();
    } else {
      toast.info("Left sidebar mein Groups icon par tap karein 👥");
    }
  };

  // 6. Open Vault PIN Dialog
  const triggerVaultPin = () => {
    const lockBtn = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
      (b) => b.textContent?.includes("Vault") || b.title?.includes("Lock") || b.title?.includes("Vault")
    );
    if (lockBtn) {
      lockBtn.click();
    } else {
      onNavigate?.("settings");
      toast.info("Settings tab se Secret Vault PIN manage karein 🔒");
    }
  };

  // 7. Copy Direct Link
  const copyProfileLink = () => {
    if (username) {
      const url = `https://buzzofficial.vercel.app/c/${username}`;
      navigator.clipboard.writeText(url);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(25);
      }
      toast.success(`Aapka link copy ho gaya: buzzofficial.vercel.app/c/@${username} 📋`);
    } else {
      toast.info("Username load ho raha hai...");
    }
  };

  // ─── 1. CONNECT (Calls Section) ───
  if (section === "connect") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 py-10 animate-in fade-in duration-300">
        <div className="flex flex-col items-center text-center max-w-md w-full">
          
          <div className="relative mb-8 flex h-44 w-64 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-[#FFFBEA] p-4 shadow-[0_6px_0_0_#0a0a0a]">
            <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
            
            <div className="relative flex flex-col items-center">
              <div className="relative h-24 w-40 rounded-xl border-2 border-[#0a0a0a] bg-white p-2 shadow-inner flex flex-col justify-between overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#0a0a0a]/10 pb-1">
                  <div className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                    <span className="h-1.5 w-1.5 rounded-full bg-yellow-400" />
                    <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                  </div>
                  <span className="text-[9px] font-mono font-bold text-[#0a0a0a]/60">BUZZ HD</span>
                </div>
                <div className="flex items-center justify-center gap-2 py-1">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#128C7E] text-white shadow">
                    <Phone className="h-4 w-4 animate-pulse" />
                  </div>
                  <div className="text-left">
                    <div className="h-2 w-12 rounded bg-[#0a0a0a]/20" />
                    <div className="h-1.5 w-8 rounded bg-[#128C7E]/40 mt-1" />
                  </div>
                </div>
                <div className="text-[8px] font-mono text-center text-[#5b5b55]">48kHz Opus Audio</div>
              </div>
              <div className="h-2.5 w-48 rounded-b-lg border-2 border-t-0 border-[#0a0a0a] bg-[#FCE314] shadow-[0_2px_0_0_#0a0a0a]" />
            </div>

            <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#22c55e] text-white text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
              ⚡
            </span>
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Voice and video calling
          </h2>

          <p className="mt-2.5 text-sm font-medium text-[#5b5b55] leading-relaxed max-w-sm">
            Bina mobile number ke desktop se crystal-clear HD voice, video calls aur screen share karein.
          </p>

          <div className="mt-8 flex items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => {
                  triggerSearch();
                  toast.info("Left sidebar se user select karein call icon par tap karke 📞");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#128C7E] text-white shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#0e7065] active:translate-y-0.5 transition-all"
                title="Start call"
              >
                <Video className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Start call</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => {
                  toast.info("Screen Share live call ke dauran toolbar se one-click par chalu hota hai 🖥️");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
                title="Screen share"
              >
                <Monitor className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Screen share</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={copyProfileLink}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
                title="New call link"
              >
                <LinkIcon className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">New call link</span>
            </div>
          </div>

          <div className="mt-12 flex items-center justify-center gap-2 text-xs font-medium text-[#71716b]">
            <Lock className="h-3.5 w-3.5" />
            <span>Your personal calls are end-to-end encrypted</span>
          </div>

        </div>
      </div>
    );
  }

  // ─── 2. MOMENTS (Status Updates Section) ───
  if (section === "moments") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 py-10 animate-in fade-in duration-300">
        <div className="flex flex-col items-center text-center max-w-md w-full">
          
          <div className="relative mb-8 flex h-44 w-64 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-[#FFFBEA] p-4 shadow-[0_6px_0_0_#0a0a0a]">
            <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
            
            <div className="relative flex h-24 w-24 items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-dashed border-[#FCE314] animate-[spin_12s_linear_infinite]" />
              <div className="absolute inset-2 rounded-full border-2 border-[#0a0a0a] bg-[#FFF6B8] flex items-center justify-center shadow-inner">
                <Camera className="h-9 w-9 text-[#0a0a0a]" />
              </div>
            </div>

            <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
              24h
            </span>
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Buzz Moments & Status
          </h2>

          <p className="mt-2.5 text-sm font-medium text-[#5b5b55] leading-relaxed max-w-sm">
            24 ghante ke liye photos aur videos share karein. Sirf aapke Buzz contacts hi dekh sakte hain.
          </p>

          <div className="mt-8 flex items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={triggerNewStory}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#128C7E] text-white shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#0e7065] active:translate-y-0.5 transition-all"
                title="Post new moment"
              >
                <Camera className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">New moment</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={triggerMyStatus}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
                title="View my status"
              >
                <Eye className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">My status</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => {
                  toast.success("Status Privacy: Sirf aapke connected Buzz contacts ko dikhta hai 🔒");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
                title="Privacy settings"
              >
                <ShieldCheck className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Privacy</span>
            </div>
          </div>

          <div className="mt-12 flex items-center justify-center gap-2 text-xs font-medium text-[#71716b]">
            <Lock className="h-3.5 w-3.5" />
            <span>Moments disappear automatically after 24 hours</span>
          </div>

        </div>
      </div>
    );
  }

  // ─── 3. DISCOVER (Channels & Explore Section) ───
  if (section === "discover") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 py-10 animate-in fade-in duration-300">
        <div className="flex flex-col items-center text-center max-w-md w-full">
          
          <div className="relative mb-8 flex h-44 w-64 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-[#FFFBEA] p-4 shadow-[0_6px_0_0_#0a0a0a]">
            <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
            
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
              <Compass className="h-12 w-12 text-[#0a0a0a] animate-[spin_10s_ease-in-out_infinite]" />
            </div>

            <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#DCF4E4] text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
              🇮🇳
            </span>
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Discover People & Circles
          </h2>

          <p className="mt-2.5 text-sm font-medium text-[#5b5b55] leading-relaxed max-w-sm">
            Kisi bhi Buzz user ko unke unique @username se dhoondhein ya community circles explore karein.
          </p>

          <div className="mt-8 flex items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => triggerSearch("@")}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#128C7E] text-white shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#0e7065] active:translate-y-0.5 transition-all"
                title="Search @handle"
              >
                <AtSign className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Search @handle</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={triggerNewGroup}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
                title="Create or explore groups"
              >
                <Users className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">New group</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => {
                  toast.info("Buzz Channels 25 March 2027 Official Launch par live honge! 🚀");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
                title="Channels"
              >
                <Radio className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Channels</span>
            </div>
          </div>

          <div className="mt-12 flex items-center justify-center gap-2 text-xs font-medium text-[#71716b]">
            <Lock className="h-3.5 w-3.5" />
            <span>Zero phone number disclosure across all searches</span>
          </div>

        </div>
      </div>
    );
  }

  // ─── 4. SETTINGS (Preferences & Security Section) ───
  if (section === "settings") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 py-10 animate-in fade-in duration-300">
        <div className="flex flex-col items-center text-center max-w-md w-full">
          
          <div className="relative mb-8 flex h-44 w-64 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-[#FFFBEA] p-4 shadow-[0_6px_0_0_#0a0a0a]">
            <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
            
            <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
              <SlidersHorizontal className="h-12 w-12 text-[#0a0a0a]" />
            </div>

            <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#0a0a0a] text-white text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
              ⚙️
            </span>
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            Preferences & Security
          </h2>

          <p className="mt-2.5 text-sm font-medium text-[#5b5b55] leading-relaxed max-w-sm">
            Chat wallpapers, Secret Vault PIN lock, background alerts aur linked devices ko personalize karein.
          </p>

          <div className="mt-8 flex items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={triggerVaultPin}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#128C7E] text-white shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#0e7065] active:translate-y-0.5 transition-all"
                title="Vault PIN"
              >
                <Lock className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Vault PIN</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => {
                  onNavigate?.("settings");
                  toast.info("Left sidebar se manpasand Chat Wallpaper ya Theme chunein 🎨");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
                title="Chat themes"
              >
                <Palette className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Chat theme</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => {
                  onNavigate?.("settings");
                  toast.info("Permissions & Alerts settings left panel mein open ho gayi hain 🔔");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
                title="Alerts and notifications"
              >
                <Bell className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Alerts</span>
            </div>
          </div>

          <div className="mt-12 flex items-center justify-center gap-2 text-xs font-medium text-[#71716b]">
            <Lock className="h-3.5 w-3.5" />
            <span>All encryption keys stay strictly on your local browser</span>
          </div>

        </div>
      </div>
    );
  }

  // ─── 5. PROFILE (Your Buzz Identity Section) ───
  if (section === "profile") {
    return (
      <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 py-10 animate-in fade-in duration-300">
        <div className="flex flex-col items-center text-center max-w-md w-full">
          
          <div className="relative mb-8 flex h-44 w-64 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-[#FFFBEA] p-4 shadow-[0_6px_0_0_#0a0a0a]">
            <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
            
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white shadow-[0_2px_0_0_#0a0a0a]">
              <User className="h-12 w-12 text-[#0a0a0a]" />
            </div>

            <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
              🪪
            </span>
          </div>

          <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
            @{username || "your_handle"} Profile
          </h2>

          <p className="mt-2.5 text-sm font-medium text-[#5b5b55] leading-relaxed max-w-sm">
            Aapka unique @username hi aapki pehchan hai. Direct chat ke liye apna personal QR code share karein.
          </p>

          <div className="mt-8 flex items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => onNavigate?.("profile")}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#128C7E] text-white shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#0e7065] active:translate-y-0.5 transition-all"
                title="View My QR"
              >
                <QrCode className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">My QR code</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={copyProfileLink}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
                title="Share handle"
              >
                <Share2 className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Share handle</span>
            </div>

            <div className="flex flex-col items-center gap-2 group">
              <button
                type="button"
                onClick={() => onNavigate?.("profile")}
                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
                title="Edit profile"
              >
                <User className="h-6 w-6" />
              </button>
              <span className="text-xs font-bold text-[#0a0a0a]">Edit profile</span>
            </div>
          </div>

          <div className="mt-12 flex items-center justify-center gap-2 text-xs font-medium text-[#71716b]">
            <Lock className="h-3.5 w-3.5" />
            <span>Official Buzz Identity • Made with pride in India 🇮🇳</span>
          </div>

        </div>
      </div>
    );
  }

  // ─── 6. STREAMS / DEFAULT (Chats Section) ───
  return (
    <div className="flex h-full flex-col items-center justify-center bz-grid-paper px-6 py-10 animate-in fade-in duration-300">
      <div className="flex flex-col items-center text-center max-w-md w-full">
        
        <div className="relative mb-8 flex h-44 w-64 items-center justify-center rounded-3xl border-2 border-[#0a0a0a] bg-[#FFFBEA] p-4 shadow-[0_6px_0_0_#0a0a0a]">
          <div className="absolute top-0 left-0 right-0 h-1.5 rounded-t-3xl bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
          <BuzzLogoAnimation size="xl" showAura={true} />
          <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-xs font-black shadow-[0_2px_0_0_#0a0a0a]">
            🇮🇳
          </span>
        </div>

        <h2 className="text-2xl font-black text-[#0a0a0a] tracking-tight">
          Buzz Web for Desktop
        </h2>

        <p className="mt-2.5 text-sm font-medium text-[#5b5b55] leading-relaxed max-w-sm">
          Phone number disclosure ke bina end-to-end encrypted messaging karein. Kisi conversation ko select karein ya nayi chat shuru karein.
        </p>

        <div className="mt-8 flex items-center justify-center gap-8">
          <div className="flex flex-col items-center gap-2 group">
            <button
              type="button"
              onClick={triggerNewChat}
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#128C7E] text-white shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#0e7065] active:translate-y-0.5 transition-all"
              title="New direct chat"
            >
              <MessageSquarePlus className="h-6 w-6" />
            </button>
            <span className="text-xs font-bold text-[#0a0a0a]">New chat</span>
          </div>

          <div className="flex flex-col items-center gap-2 group">
            <button
              type="button"
              onClick={triggerNewGroup}
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
              title="Create group"
            >
              <Users className="h-6 w-6" />
            </button>
            <span className="text-xs font-bold text-[#0a0a0a]">New group</span>
          </div>

          <div className="flex flex-col items-center gap-2 group">
            <button
              type="button"
              onClick={() => {
                triggerSearch("@");
                toast.info("Username scan ya search karke direct chat shuru karein 🔍");
              }}
              className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] hover:bg-gray-50 active:translate-y-0.5 transition-all"
              title="Scan QR to chat"
            >
              <QrCode className="h-6 w-6" />
            </button>
            <span className="text-xs font-bold text-[#0a0a0a]">Scan QR</span>
          </div>
        </div>

        <div className="mt-12 flex items-center justify-center gap-2 text-xs font-medium text-[#71716b]">
          <Lock className="h-3.5 w-3.5" />
          <span>Your personal messages are end-to-end encrypted</span>
        </div>

      </div>
    </div>
  );
};

export default EmptyChat;
