// src/pages/ClaimUsername.tsx
import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { 
  ArrowRight, Check, X, Shield, Lock, Sparkles, 
  AlertCircle, HelpCircle, Eye, EyeOff, Zap, Flame, UserCheck 
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { setAuthSessionPersistence } from "@/lib/authPersistence";

export default function ClaimUsername() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Live availability states
  const [checking, setChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [availabilityMessage, setAvailabilityMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const cleanHandle = useMemo(() => {
    return username
      .trim()
      .toLowerCase()
      .replace(/^@+/, "")
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_]/g, "")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "");
  }, [username]);

  // Handle suggestions if handle is already taken
  const suggestions = useMemo(() => {
    if (!cleanHandle || isAvailable !== false) return [];
    return [
      `${cleanHandle}_buzz`,
      `${cleanHandle}_01`,
      `the_${cleanHandle}`,
      `${cleanHandle}_in`,
    ].slice(0, 3);
  }, [cleanHandle, isAvailable]);

  // Password strength calculation
  const passwordStrength = useMemo(() => {
    if (!password) return 0;
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 9) score += 1;
    if (/[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
    return score; // 0, 1, 2, 3
  }, [password]);

  // Live availability check (debounced)
  useEffect(() => {
    if (!cleanHandle || cleanHandle.length < 3) {
      setIsAvailable(null);
      setAvailabilityMessage("");
      return;
    }

    const timer = setTimeout(async () => {
      setChecking(true);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("username")
          .eq("username", cleanHandle)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          setIsAvailable(false);
          setAvailabilityMessage(`@${cleanHandle} already taken hai.`);
        } else {
          setIsAvailable(true);
          setAvailabilityMessage(`@${cleanHandle} available hai! 🎉`);
        }
      } catch {
        setIsAvailable(null);
      } finally {
        setChecking(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [cleanHandle]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanHandle.length < 3) {
      setError("Username kam se kam 3 characters ka hona chahiye.");
      return;
    }
    if (password.length < 6) {
      setError("Password kam se kam 6 characters ka rakhein.");
      return;
    }
    if (isAvailable === false) {
      setError("Kripya ek available @username chunein.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // 1. Call Backend Edge Function to claim username with auto-confirmed auth
      const { data: claimData, error: claimErr } = await supabase.functions.invoke("claim-username", {
        body: {
          username: cleanHandle,
          password: password,
          display_name: displayName.trim() || cleanHandle,
        },
      });

      if (claimErr) throw claimErr;
      if (claimData?.error) throw new Error(claimData.error);

      // 2. Frictionless instant login with the auto-confirmed account
      const internalEmail = `${cleanHandle}@buzz.internal`;
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: internalEmail,
        password: password,
      });

      if (loginErr) {
        // Fallback check
        const fallback = await supabase.auth.signInWithPassword({
          email: `${cleanHandle}@buzzofficial.app`,
          password: password,
        });
        if (fallback.error) throw loginErr;
      }

      setAuthSessionPersistence(true);
      toast.success(`🎉 Badhaai ho! @${cleanHandle} claim ho gaya. Welcome to Buzz!`);
      
      setTimeout(() => {
        window.location.href = "/";
      }, 400);
    } catch (err: any) {
      console.error("Claim error:", err);
      setError(err.message || "Username claim nahi ho paya. Dobara koshish karein.");
      toast.error(err.message || "Claim failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#fffdfa] text-[#0a0a0a] flex flex-col justify-between selection:bg-[#FFE135]">
      {/* 🇮🇳 Tiranga Top Animated Ribbon */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808] animate-pulse" />

      {/* Header */}
      <header className="border-b-2 border-[#0a0a0a] bg-white/90 backdrop-blur px-4 py-3 sm:px-8 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-black text-xl tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#0a0a0a] bg-[#FFE135] text-sm shadow-[0_2px_0_0_#0a0a0a]">
              B
            </span>
            <span>buzz<span className="text-[#FF9933]">.</span></span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="text-xs font-bold text-[#5b5b55] hidden sm:inline">Pehle se account hai?</span>
            <Link 
              to="/auth" 
              className="rounded-lg border-2 border-[#0a0a0a] bg-white px-3 py-1.5 text-xs font-black shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8] transition-colors"
            >
              Log In Karein ›
            </Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-6 sm:py-10 flex flex-col justify-center">
        {/* Step Indicator */}
        <div className="mb-5 flex items-center justify-between px-2 text-xs font-black">
          <div className="flex items-center gap-1.5 text-[#138808]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#138808] text-[10px] text-white">1</span>
            <span>Handle</span>
          </div>
          <div className="h-0.5 w-8 bg-[#0a0a0a]/20" />
          <div className={`flex items-center gap-1.5 ${password.length >= 6 ? "text-[#138808]" : "text-[#0a0a0a]"}`}>
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white ${password.length >= 6 ? "bg-[#138808]" : "bg-[#0a0a0a]"}`}>2</span>
            <span>Password</span>
          </div>
          <div className="h-0.5 w-8 bg-[#0a0a0a]/20" />
          <div className="flex items-center gap-1.5 text-[#5b5b55]">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#5b5b55] text-[10px] text-white">3</span>
            <span>Buzz ID</span>
          </div>
        </div>

        {/* Info Banner */}
        <div className="mb-5 rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF8CC] p-3.5 shadow-[0_3px_0_0_#0a0a0a]">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-[#0a0a0a] shrink-0" />
            <p className="text-xs font-bold text-[#0a0a0a] leading-tight">
              <span className="font-black">100% Zero-Phone Identity:</span> Na koi OTP aayega, na mobile number maanga jayega. Sirf apna handle chunein!
            </p>
          </div>
        </div>

        {/* Claim Card */}
        <div className="rounded-3xl border-3 border-[#0a0a0a] bg-white p-5 sm:p-7 shadow-[0_6px_0_0_#0a0a0a]">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0a0a0a] bg-[#E8F5E9] px-3 py-1 text-[11px] font-black text-[#138808] shadow-[0_2px_0_0_#0a0a0a]">
              <Sparkles className="h-3.5 w-3.5" />
              Free Lifetime Username
            </div>
            <h1 className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight text-[#0a0a0a]">
              Claim Your Buzz Handle
            </h1>
            <p className="mt-1 text-xs text-[#5b5b55] font-semibold">
              Yeh handle aapka permanent identity hoga. Log bina number ke aapko Buzz par connect karenge.
            </p>
          </div>

          <form onSubmit={handleClaim} className="space-y-4">
            {/* Step 1: Choose Username */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#0a0a0a]">
                  1. Apna @Username Chunein
                </label>
                {cleanHandle.length >= 3 && !checking && isAvailable === true && (
                  <span className="text-[11px] font-black text-[#138808] flex items-center gap-1">
                    <Check className="h-3.5 w-3.5 stroke-[3]" /> Available
                  </span>
                )}
              </div>
              
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-base text-[#0a0a0a]">
                  @
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="rahul_99"
                  autoFocus
                  required
                  className={`w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fbfbfa] pl-9 pr-10 py-3 text-sm font-black text-[#0a0a0a] placeholder:text-[#aaa] focus:bg-white focus:outline-none focus:ring-2 ${
                    isAvailable === true 
                      ? "border-[#138808] focus:ring-[#138808]" 
                      : isAvailable === false 
                      ? "border-[#D32F2F] focus:ring-[#D32F2F]" 
                      : "focus:ring-[#FFE135]"
                  }`}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {checking && (
                    <div className="h-4 w-4 border-2 border-[#0a0a0a] border-t-transparent rounded-full animate-spin" />
                  )}
                  {!checking && isAvailable === true && (
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#138808] text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </div>
                  )}
                  {!checking && isAvailable === false && (
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#D32F2F] text-white">
                      <X className="h-3 w-3 stroke-[3]" />
                    </div>
                  )}
                </div>
              </div>

              {/* Suggestions if handle taken */}
              {isAvailable === false && suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-black text-[#5b5b55]">Try these:</span>
                  {suggestions.map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => setUsername(sug)}
                      className="rounded-lg border border-[#0a0a0a] bg-[#FFF8CC] px-2 py-0.5 text-[11px] font-bold text-[#0a0a0a] hover:bg-[#FFE135] transition-colors"
                    >
                      @{sug}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Step 2: Display Name */}
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-[#0a0a0a] mb-1">
                2. Display Name (Aapka Asli Naam)
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Rahul Sharma"
                className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fbfbfa] px-3.5 py-2.5 text-sm font-bold text-[#0a0a0a] placeholder:text-[#aaa] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFE135]"
              />
            </div>

            {/* Step 3: Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-black uppercase tracking-wider text-[#0a0a0a]">
                  3. Secret Password Banayein
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="flex items-center gap-1 text-[11px] font-black text-[#5b5b55] hover:text-[#0a0a0a]"
                >
                  {showPassword ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  <span>{showPassword ? "Chupayein" : "Dikhayein"}</span>
                </button>
              </div>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kam se kam 6 characters"
                  required
                  minLength={6}
                  className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fbfbfa] px-3.5 py-2.5 text-sm font-bold text-[#0a0a0a] placeholder:text-[#aaa] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#FFE135]"
                />
              </div>

              {/* Password strength bar */}
              {password.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <div className={`h-1.5 flex-1 rounded-full ${passwordStrength >= 1 ? "bg-[#FF9933]" : "bg-gray-200"}`} />
                  <div className={`h-1.5 flex-1 rounded-full ${passwordStrength >= 2 ? "bg-[#FFE135]" : "bg-gray-200"}`} />
                  <div className={`h-1.5 flex-1 rounded-full ${passwordStrength >= 3 ? "bg-[#138808]" : "bg-gray-200"}`} />
                  <span className="text-[10px] font-bold text-[#5b5b55] ml-1">
                    {passwordStrength === 1 && "Weak"}
                    {passwordStrength === 2 && "Good"}
                    {passwordStrength === 3 && "Strong 🔒"}
                  </span>
                </div>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="rounded-xl border-2 border-[#D32F2F] bg-[#FFEBEE] p-3 text-xs font-bold text-[#D32F2F] flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Live Buzz ID Digital Card Preview */}
            {cleanHandle.length >= 3 && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative overflow-hidden rounded-2xl border-2 border-[#0a0a0a] bg-gradient-to-br from-[#FFFDEB] to-[#FFE135]/30 p-4 shadow-[0_3px_0_0_#0a0a0a]"
              >
                <div className="absolute top-0 right-0 h-1 w-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#0a0a0a] bg-[#FFE135] font-black text-base shadow-[0_2px_0_0_#0a0a0a]">
                      {cleanHandle.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-black text-[#0a0a0a]">
                        {displayName.trim() || cleanHandle}
                      </div>
                      <div className="text-xs font-black text-[#138808]">
                        @{cleanHandle}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-md border border-[#0a0a0a] bg-white px-2 py-0.5 text-[9px] font-black uppercase text-[#0a0a0a] shadow-[0_1px_0_0_#0a0a0a]">
                      Zero-Phone ID
                    </span>
                    <div className="mt-1 text-[9px] font-black text-[#5b5b55]">
                      🇮🇳 Made for India
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || checking || isAvailable === false || cleanHandle.length < 3 || password.length < 6}
              className="w-full mt-2 rounded-xl border-2 border-[#0a0a0a] bg-[#FFE135] py-3.5 text-sm font-black text-[#0a0a0a] shadow-[0_4px_0_0_#0a0a0a] transition-all hover:translate-y-[-1px] hover:shadow-[0_6px_0_0_#0a0a0a] active:translate-y-[2px] active:shadow-[0_1px_0_0_#0a0a0a] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 border-2 border-[#0a0a0a] border-t-transparent rounded-full animate-spin" />
                  <span>Account Create Ho Raha Hai...</span>
                </>
              ) : (
                <>
                  <span>Claim @{cleanHandle || "handle"} & Start Chatting</span>
                  <ArrowRight className="h-4 w-4 stroke-[3]" />
                </>
              )}
            </button>
          </form>

          {/* Quick FAQ / Help */}
          <div className="mt-6 border-t-2 border-[#0a0a0a]/10 pt-4 text-left">
            <h4 className="flex items-center gap-1.5 text-xs font-black text-[#0a0a0a] mb-2">
              <HelpCircle className="h-3.5 w-3.5 text-[#0a0a0a]" />
              Zaroori Baatein (Important):
            </h4>
            <div className="space-y-1.5 text-xs text-[#5b5b55]">
              <p>• <span className="font-bold text-[#0a0a0a]">No Phone / No OTP:</span> Aapka username aur password hi aapki Buzz chaabi hai.</p>
              <p>• <span className="font-bold text-[#0a0a0a]">Password Safe Rakhein:</span> Kisi doosre device me login karne ke liye yahi lagega.</p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t-2 border-[#0a0a0a] bg-white py-3 text-center text-xs font-bold text-[#5b5b55]">
        © 2027 Buzz. The Official Privacy Messenger of India.
      </footer>
    </div>
  );
}
