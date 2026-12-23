import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Mic,
  Camera,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Lock,
  User,
  Shield,
  QrCode,
  Copy,
  Check,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Upload,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { enablePush } from "@/lib/push";
import { setupAppPin } from "./AppLockDialog";
type PermState = "idle" | "loading" | "granted" | "denied" | "unsupported";
type PermKey = "notifications" | "microphone" | "camera";

interface OnboardingFlowProps {
  userId: string;
  username: string;
  onComplete: () => void;
}

const TOTAL_STEPS = 7;

const OnboardingFlow = ({ userId, username, onComplete }: OnboardingFlowProps) => {
  const [step, setStep] = useState(0);
  const [permStatus, setPermStatus] = useState<Record<PermKey, PermState>>({
    notifications: "idle",
    microphone: "idle",
    camera: "idle",
  });
  const [permError, setPermError] = useState("");

  // Step 3: Profile
  const [displayName, setDisplayName] = useState(username);
  const [about, setAbout] = useState("Hey there! I am using Buzz.");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 4: Privacy
  const [ghostMode, setGhostMode] = useState(false);
  const [retention, setRetention] = useState<"0" | "30" | "7">("0");

  // Step 5: Identity share
  const [copied, setCopied] = useState(false);
  const profileUrl = `https://buzzofficial.vercel.app/${encodeURIComponent(username)}`;

  // Step 6: Optional App Lock PIN + Final finish
  const [pin, setPin] = useState("");
  const [finishing, setFinishing] = useState(false);

  // Check real current browser permission states on mount
  const checkExistingPermissions = async () => {
    const next: Record<PermKey, PermState> = {
      notifications: "idle",
      microphone: "idle",
      camera: "idle",
    };

    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") next.notifications = "granted";
      else if (Notification.permission === "denied") next.notifications = "denied";
    } else {
      next.notifications = "unsupported";
    }

    if (navigator.permissions?.query) {
      try {
        const mic = await navigator.permissions.query({ name: "microphone" as PermissionName });
        if (mic.state === "granted") next.microphone = "granted";
        else if (mic.state === "denied") next.microphone = "denied";
      } catch {
        // Safari/older browsers fallback to idle
      }
      try {
        const cam = await navigator.permissions.query({ name: "camera" as PermissionName });
        if (cam.state === "granted") next.camera = "granted";
        else if (cam.state === "denied") next.camera = "denied";
      } catch {
        // Safari/older browsers fallback to idle
      }
    }

    setPermStatus(next);
  };

  useEffect(() => {
    void checkExistingPermissions();
  }, []);

  const requestNotification = async () => {
    setPermError("");
    setPermStatus((p) => ({ ...p, notifications: "loading" }));
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermStatus((p) => ({ ...p, notifications: "unsupported" }));
      setPermError("Is browser me Notifications support nahi hai. Chrome/Edge ya latest mobile browser use karein.");
      return;
    }

    const ok = await enablePush(userId);
    if (Notification.permission === "granted") {
      setPermStatus((p) => ({ ...p, notifications: "granted" }));
      if (!ok) {
        toast.info("Notification permission mil gayi. Push sync background me dobara try hoga.");
      }
    } else if (Notification.permission === "denied") {
      setPermStatus((p) => ({ ...p, notifications: "denied" }));
      setPermError("Notifications blocked hain. Address bar ke lock icon se Allow karein aur 'Check Again' dabayein.");
    } else {
      setPermStatus((p) => ({ ...p, notifications: "idle" }));
      setPermError("Aage badhne ke liye Notifications ko Allow karna zaroori hai.");
    }
  };

  const requestMedia = async (key: "microphone" | "camera") => {
    setPermError("");
    setPermStatus((p) => ({ ...p, [key]: "loading" }));
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermStatus((p) => ({ ...p, [key]: "unsupported" }));
      setPermError(`Is browser me ${key} access available nahi hai.`);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia(
        key === "microphone" ? { audio: true } : { video: true }
      );
      // Verify milte hi hardware track turant band karein
      stream.getTracks().forEach((t) => t.stop());
      setPermStatus((p) => ({ ...p, [key]: "granted" }));
    } catch {
      setPermStatus((p) => ({ ...p, [key]: "denied" }));
      setPermError(
        `${key === "microphone" ? "Microphone" : "Camera"} permission deny hui hai. Address bar ke lock icon se Allow karke 'Check Again' dabayein.`
      );
    }
  };

  const handleCheckAgain = async (key: PermKey) => {
    setPermError("");
    if (key === "notifications") {
      await checkExistingPermissions();
      if (typeof window === "undefined" || !("Notification" in window)) {
        setPermStatus((p) => ({ ...p, notifications: "unsupported" }));
        setPermError("Is browser me Notifications support nahi hai. Aap aage badh sakte hain.");
        return;
      }
      if (Notification.permission !== "granted") {
        setPermError("Notifications abhi bhi allowed nahi hain.");
      }
      return;
    }
    await requestMedia(key);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Sirf image file (JPG, PNG, WebP) select karein.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Photo 3 MB se chhoti honi chahiye.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const fileExt = file.name.split(".").pop() || "jpg";
      const filePath = `${userId}/avatar.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        toast.error("Photo upload nahi ho payi. Dobara try karein.");
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const urlWithCache = `${publicUrl}?t=${Date.now()}`;

      await supabase.from("profiles").update({ avatar_url: urlWithCache }).eq("user_id", userId);
      setAvatarUrl(urlWithCache);
      localStorage.setItem("buzz:profile-avatar", urlWithCache);
      localStorage.setItem(`buzz:profile-avatar-${userId}`, urlWithCache);
      toast.success("Profile photo save ho gayi!");
    } catch {
      toast.error("Photo upload karte waqt error aayi.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const saveProfileAndNext = async () => {
    const cleanName = displayName.trim();
    if (cleanName.length < 2) {
      toast.error("Display name kam se kam 2 letters ka hona chahiye.");
      return;
    }

    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: cleanName,
          about: about.trim() || "Hey there! I am using Buzz.",
        })
        .eq("user_id", userId);

      if (error) {
        toast.error("Profile save nahi ho paya. Dobara try karein.");
        return;
      }
      setStep(4);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePrivacyAndNext = () => {
    localStorage.setItem("buzz:ghost_mode", ghostMode ? "true" : "false");
    localStorage.setItem("buzz:retention-policy", retention);
    window.dispatchEvent(new Event("buzz:ghost-mode-change"));
    setStep(5);
  };

  const copyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
      toast.success("Buzz link copy ho gaya!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Link copy nahi ho paya.");
    }
  };

  const handleFinish = async () => {
    const cleanPin = pin.trim();
    if (cleanPin.length > 0 && !/^\d{4}$/.test(cleanPin)) {
      toast.error("App Lock PIN exactly 4 digits ka hona chahiye (ya khali chhod dein).");
      return;
    }

    setFinishing(true);
    try {
      if (cleanPin.length === 4) {
        await setupAppPin(cleanPin);
      }
      const { error } = await supabase.auth.updateUser({
        data: { onboarding_completed: true },
      });

      if (error) {
        toast.error("Setup save nahi ho paya. Dobara try karein.");
        return;
      }

      toast.success("Account setup complete! Welcome to Buzz.");
      onComplete();
    } finally {
      setFinishing(false);
    }
  };

  const permConfig: Record<
    PermKey,
    { title: string; desc: string; icon: typeof Bell; onAllow: () => Promise<void> }
  > = {
    notifications: {
      title: "Allow Notifications",
      desc: "Calls aur naye messages ke instant alerts pane ke liye notifications allow karna zaroori hai.",
      icon: Bell,
      onAllow: requestNotification,
    },
    microphone: {
      title: "Allow Microphone",
      desc: "Voice messages aur voice/video calls ke liye microphone access zaroori hai.",
      icon: Mic,
      onAllow: () => requestMedia("microphone"),
    },
    camera: {
      title: "Allow Camera",
      desc: "Video calls, QR scanning aur Moments ke liye camera access zaroori hai.",
      icon: Camera,
      onAllow: () => requestMedia("camera"),
    },
  };

  const currentPermKey: PermKey | null =
    step === 0 ? "notifications" : step === 1 ? "microphone" : step === 2 ? "camera" : null;

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#fffbec] bz-grid-paper p-4">
      <div className="w-full max-w-md rounded-3xl border-4 border-[#0a0a0a] bg-white p-6 shadow-[0_10px_0_0_#0a0a0a]">
        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-[#5b5b55]">
            <span>Account Setup</span>
            <span>
              Step {step + 1} / {TOTAL_STEPS}
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border-2 border-[#0a0a0a] bg-[#f4f4ee]">
            <div
              className="h-full bg-[#0a0a0a] transition-all duration-300"
              style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </div>

        {/* STEPS 0, 1, 2: Mandatory Permissions Gate */}
        {currentPermKey && (() => {
          const cfg = permConfig[currentPermKey];
          const Icon = cfg.icon;
          const status = permStatus[currentPermKey];
          const isGranted = status === "granted";
          const isLoading = status === "loading";
          const isUnsupported = status === "unsupported";
          const isBlocked = status === "denied";
          const canContinue = isGranted || isUnsupported;

                    return (
            <div className="text-center">
              <div
                className={`mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] transition-colors ${
                  isGranted ? "bg-emerald-400 text-[#0a0a0a]" : "bg-[#FFF6B8] text-[#0a0a0a]"
                }`}
              >
                {isLoading ? (
                  <Loader2 className="h-9 w-9 animate-spin" />
                ) : isGranted ? (
                  <CheckCircle2 className="h-9 w-9" />
                ) : (
                  <Icon className="h-9 w-9" />
                )}
              </div>

              <h2 className="text-xl font-black text-[#0a0a0a]">{cfg.title}</h2>
              <p className="mt-2 text-xs font-medium leading-relaxed text-[#5b5b55]">{cfg.desc}</p>

              <div className="mt-4 rounded-xl border-2 border-[#0a0a0a]/15 bg-[#f9f9f5] px-3 py-2 text-[11px] font-bold text-[#0a0a0a]">
                {isGranted
                  ? "Permission Allowed ✓ — Ab aap Next par ja sakte hain."
                  : isUnsupported
                  ? "Is device/browser par yeh feature supported nahi hai — aap aage badh sakte hain."
                  : "Mandatory Step: Permission allow kiye bina aage nahi badh sakte."}
              </div>

              {permError && !isGranted && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border-2 border-red-600 bg-red-50 p-3 text-left text-[11px] font-semibold text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{permError}</span>
                </div>
              )}

              <div className="mt-6 space-y-2.5">
                {!isGranted && !isBlocked && !isUnsupported && (
                  <button
                    type="button"
                    onClick={cfg.onAllow}
                    disabled={isLoading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#0a0a0a] py-3 text-xs font-black text-white shadow-[0_4px_0_0_rgba(0,0,0,0.2)] disabled:opacity-60"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Permission check ho rahi hai...
                      </>
                    ) : (
                      <>Allow {currentPermKey.charAt(0).toUpperCase() + currentPermKey.slice(1)}</>
                    )}
                  </button>
                )}

                {isBlocked && (
                  <button
                    type="button"
                    onClick={() => handleCheckAgain(currentPermKey)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#FFF6B8] py-3 text-xs font-black text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Check Again
                  </button>
                )}

                {isUnsupported && (
                  <p className="text-[11px] font-semibold text-[#5b5b55]">
                    Baad me kisi supported device se is permission ko on kar sakte hain.
                  </p>
                )}

                <button
                  type="button"
                  disabled={!canContinue}
                  onClick={() => {
                    setPermError("");
                    setStep((s) => s + 1);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-emerald-400 py-3 text-xs font-black text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500 disabled:shadow-none"
                >
                  {isUnsupported ? "Continue Without It" : "Next"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* STEP 3: Profile Setup */}
                {step === 3 && (
          <div>
            <div className="mx-auto mb-3 flex flex-col items-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8] shadow-[0_4px_0_0_#0a0a0a] transition-transform active:translate-y-0.5"
                title="Upload profile photo"
              >
                {uploadingAvatar ? (
                  <Loader2 className="h-7 w-7 animate-spin text-[#0a0a0a]" />
                ) : avatarUrl ? (
                  <img src={avatarUrl} alt="Profile preview" className="h-full w-full object-cover" />
                ) : (
                  <User className="h-8 w-8 text-[#0a0a0a]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="mt-2 inline-flex items-center gap-1 rounded-lg border-2 border-[#0a0a0a] bg-white px-2.5 py-1 text-[10px] font-black text-[#0a0a0a] hover:bg-[#f4f4ee] disabled:opacity-60"
              >
                <Upload className="h-3 w-3" />
                {avatarUrl ? "Change Photo" : "Add Photo (Optional)"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <h2 className="text-center text-xl font-black text-[#0a0a0a]">Set up your profile</h2>
            <p className="mt-1 text-center text-xs text-[#5b5b55]">
              Log aapko @{username} ke sath is naam se dekhenge
            </p>
            <div className="mt-5 space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-black uppercase text-[#0a0a0a]">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-2.5 text-sm font-bold text-[#0a0a0a] outline-none"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-black uppercase text-[#0a0a0a]">
                  About / Bio
                </label>
                <textarea
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  rows={2}
                  className="w-full resize-none rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-2.5 text-xs font-medium text-[#0a0a0a] outline-none"
                  placeholder="Write a short bio..."
                />
              </div>
            </div>

            <button
              type="button"
              onClick={saveProfileAndNext}
              disabled={savingProfile}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#0a0a0a] py-3 text-xs font-black text-white disabled:opacity-60"
            >
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save & Next
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 4: Privacy & Control */}
        {step === 4 && (
          <div>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8]">
              <Shield className="h-7 w-7 text-[#0a0a0a]" />
            </div>
            <h2 className="text-center text-xl font-black text-[#0a0a0a]">Privacy preferences</h2>
            <p className="mt-1 text-center text-xs text-[#5b5b55]">
              Apna visibility aur message retention abhi choose karein
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => setGhostMode((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border-2 border-[#0a0a0a] bg-[#f9f9f5] p-3 text-left"
              >
                <div>
                  <p className="text-xs font-black text-[#0a0a0a]">Ghost Mode</p>
                  <p className="text-[11px] text-[#5b5b55]">
                    Online status, typing aur read ticks hide rakhein
                  </p>
                </div>
                <span
                  className={`rounded-lg border-2 border-[#0a0a0a] px-2.5 py-1 text-[10px] font-black ${
                    ghostMode ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a]"
                  }`}
                >
                  {ghostMode ? "ON" : "OFF"}
                </span>
              </button>

              <div className="rounded-xl border-2 border-[#0a0a0a] bg-[#f9f9f5] p-3">
                <p className="text-xs font-black text-[#0a0a0a]">Message Retention</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                 {(
                    [
                      { id: "0", label: "Forever" },
                      { id: "30", label: "30 Days" },
                      { id: "7", label: "7 Days" },
                    ] as const
                  ).map((opt) => (

                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRetention(opt.id)}
                      className={`rounded-lg border-2 border-[#0a0a0a] py-1.5 text-[11px] font-black ${
                        retention === opt.id ? "bg-[#0a0a0a] text-white" : "bg-white text-[#0a0a0a]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={savePrivacyAndNext}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#0a0a0a] py-3 text-xs font-black text-white"
            >
              Next
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 5: Buzz Identity & QR */}
        {step === 5 && (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8]">
              <QrCode className="h-6 w-6 text-[#0a0a0a]" />
            </div>
            <h2 className="text-xl font-black text-[#0a0a0a]">Your Buzz Identity</h2>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Phone number share kiye bina apna QR ya link friends ko bhejein
            </p>

            <div className="mx-auto mt-4 inline-block rounded-2xl border-2 border-[#0a0a0a] bg-white p-4 shadow-[0_4px_0_0_#0a0a0a]">
              <QRCodeSVG value={profileUrl} size={148} />
            </div>

            <p className="mt-3 font-mono text-xs font-bold text-[#0a0a0a]">@{username}</p>
            <button
              type="button"
              onClick={copyProfileLink}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border-2 border-[#0a0a0a] bg-[#FFF6B8] px-3 py-1.5 text-[11px] font-black text-[#0a0a0a]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy Buzz Link"}
            </button>

            <button
              type="button"
              onClick={() => setStep(6)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-[#0a0a0a] py-3 text-xs font-black text-white"
            >
              Next
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STEP 6: Security & Finish */}
                {step === 6 && (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF6B8]">
              <Lock className="h-7 w-7 text-[#0a0a0a]" />
            </div>
            <h2 className="text-xl font-black text-[#0a0a0a]">Final Security Step</h2>
            <p className="mt-1 text-xs text-[#5b5b55]">
              Chahein toh 4-digit App Lock PIN set karein (optional)
            </p>

            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="•••• (Optional)"
              className="mt-5 w-full rounded-xl border-2 border-[#0a0a0a] bg-white px-4 py-3 text-center font-mono text-lg font-black tracking-[0.5em] text-[#0a0a0a] outline-none"
            />

            <div className="mt-4 flex items-start gap-2 rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-left text-[11px] font-semibold text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Zaroori Yaad Rakhein:</strong> Buzz phone number ya email nahi leta. Apna password safe jagah likh kar rakhein — bhoolne par account recover karna mushkil hoga.
              </span>
            </div>

            <button
              type="button"
              onClick={handleFinish}
              disabled={finishing}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0a0a0a] bg-emerald-400 py-3.5 text-xs font-black text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] disabled:opacity-60"
            >
              {finishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Finish Account Creation
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OnboardingFlow;
