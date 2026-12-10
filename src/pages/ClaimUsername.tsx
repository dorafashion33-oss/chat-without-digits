// src/pages/ClaimUsername.tsx
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, Check, X, Shield, Lock, Sparkles, AlertCircle, HelpCircle } from "lucide-react";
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

  const cleanHandle = username
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");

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
          setAvailabilityMessage(`@${cleanHandle} is already taken! Try adding numbers or '_'`);
        } else {
          setIsAvailable(true);
          setAvailabilityMessage(`@${cleanHandle} is available! 🎉`);
        }
      } catch {
        setIsAvailable(null);
      } finally {
        setChecking(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [cleanHandle]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanHandle.length < 3) {
      setError("Username must be at least 3 characters.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (isAvailable === false) {
      setError("Please choose an available username.");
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

      // 2. Immediate frictionless login with the auto-confirmed account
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
      toast.success(`🎉 Username @${cleanHandle} claimed successfully! Welcome to Buzz!`);
      
      setTimeout(() => {
        window.location.href = "/";
      }, 500);
    } catch (err: any) {
      console.error("Claim error:", err);
      setError(err.message || "Failed to claim username. Please try again.");
      toast.error(err.message || "Failed to claim username.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bz-grid-paper text-[#0a0a0a] flex flex-col justify-between">
      {/* 🇮🇳 Tiranga Top Ribbon */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />

      <header className="border-b-2 border-[#0a0a0a] bg-[#fffbec]/95 backdrop-blur px-4 py-3">
        <div className="mx-auto flex max-w-[1000px] items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#0a0a0a] bg-[#FFF275] font-black text-sm shadow-[0_2px_0_0_#0a0a0a]">
              B
            </div>
            <span className="font-black text-lg tracking-tight">buzz.</span>
          </Link>

          <Link
            to="/auth"
            className="rounded-lg border-2 border-[#0a0a0a] bg-white px-3 py-1.5 text-xs font-black shadow-[0_2px_0_0_#0a0a0a] hover:bg-[#FFF6B8] transition-colors"
          >
            Already have account? Log In
          </Link>
        </div>
      </header>

      <main className="mx-auto my-8 w-full max-w-[920px] px-4">
        {/* Step-by-Step Flow Infographic for Indian Users */}
        <div className="mb-8 rounded-2xl border-2 border-[#0a0a0a] bg-[#FFF275] p-5 shadow-[0_4px_0_0_#0a0a0a]">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#0a0a0a]/70">
            <Sparkles className="h-4 w-4" /> How to Claim (अकाउंट कैसे बनाएं)
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-black text-[#0a0a0a]">
            Claim Your Unique Buzz @handle in 30 Seconds
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-bold text-[#0a0a0a]/80">
            No phone number. No OTP wait. No email verification. Your username is your 100% private identity.
          </p>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-white p-3 shadow-[0_2px_0_0_#0a0a0a]">
              <span className="inline-block rounded-md bg-[#FFF275] px-2 py-0.5 text-[10px] font-black border border-[#0a0a0a]">
                STEP 1
              </span>
              <h4 className="mt-1.5 text-xs font-black">Choose Username</h4>
              <p className="text-[11px] text-[#5b5b55]">3-20 letters/numbers (jaise @rahul, @dora)</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-white p-3 shadow-[0_2px_0_0_#0a0a0a]">
              <span className="inline-block rounded-md bg-[#FFF275] px-2 py-0.5 text-[10px] font-black border border-[#0a0a0a]">
                STEP 2
              </span>
              <h4 className="mt-1.5 text-xs font-black">Set Passcode</h4>
              <p className="text-[11px] text-[#5b5b55]">6+ characters strong secret password</p>
            </div>
            <div className="rounded-xl border-2 border-[#0a0a0a] bg-white p-3 shadow-[0_2px_0_0_#0a0a0a]">
              <span className="inline-block rounded-md bg-[#138808] text-white px-2 py-0.5 text-[10px] font-black">
                STEP 3
              </span>
              <h4 className="mt-1.5 text-xs font-black">Instant Entry 🚀</h4>
              <p className="text-[11px] text-[#5b5b55]">1-tap start chatting with friends</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Claim Form */}
          <div className="md:col-span-7 rounded-2xl border-2 border-[#0a0a0a] bg-white p-6 shadow-[0_4px_0_0_#0a0a0a]">
            <form onSubmit={handleClaim} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-xl border-2 border-red-500 bg-red-50 p-3 text-xs font-bold text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Username Input with live check */}
              <div>
                <label className="block text-xs font-black uppercase text-[#5b5b55] mb-1">
                  1. Desired @Username
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-[#5b5b55]">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="yourname"
                    maxLength={20}
                    className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fafafa] py-3 pl-8 pr-10 text-sm font-black focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0a0a0a]"
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {checking ? (
                      <span className="text-[11px] font-bold text-gray-400">Checking...</span>
                    ) : isAvailable === true ? (
                      <Check className="h-5 w-5 text-emerald-600 stroke-[3]" />
                    ) : isAvailable === false ? (
                      <X className="h-5 w-5 text-red-600 stroke-[3]" />
                    ) : null}
                  </div>
                </div>

                {availabilityMessage && (
                  <p
                    className={`mt-1.5 text-xs font-bold ${
                      isAvailable ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {availabilityMessage}
                  </p>
                )}
              </div>

              {/* Display Name (Optional) */}
              <div>
                <label className="block text-xs font-black uppercase text-[#5b5b55] mb-1">
                  2. Display Name (Optional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={cleanHandle ? cleanHandle : "Your real name or nickname"}
                  className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fafafa] p-3 text-sm font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0a0a0a]"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-black uppercase text-[#5b5b55] mb-1">
                  3. Secret Passcode (Password)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border-2 border-[#0a0a0a] bg-[#fafafa] py-3 pl-3 pr-12 text-sm font-bold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0a0a0a]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-black text-[#5b5b55] hover:text-black"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={loading || checking || (cleanHandle.length >= 3 && isAvailable === false)}
                className="w-full mt-2 rounded-xl border-2 border-[#0a0a0a] bg-[#FFF275] py-3.5 text-sm font-black shadow-[0_4px_0_0_#0a0a0a] hover:bg-[#FFE24A] active:translate-y-0.5 active:shadow-[0_2px_0_0_#0a0a0a] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <span>Claiming & Entering Buzz... 🚀</span>
                ) : (
                  <>
                    <span>Claim @{cleanHandle || "handle"} & Start Chatting</span>
                    <ArrowRight className="h-4 w-4 stroke-[3]" />
                  </>
                )}
              </button>

              <div className="pt-2 text-center text-[11px] font-bold text-[#5b5b55]">
                🔒 100% Free Forever • Made with Pride in India 🇮🇳 • Zero Phone Tracking
              </div>
            </form>
          </div>

          {/* Live Preview Card & Trust Features */}
          <div className="md:col-span-5 space-y-4">
            {/* Live Buzz ID Badge */}
            <div className="rounded-2xl border-2 border-[#0a0a0a] bg-[#fffbec] p-5 shadow-[0_4px_0_0_#0a0a0a]">
              <div className="text-[11px] font-black uppercase text-[#5b5b55]">Your Buzz Identity Preview</div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FF9933] font-black text-xl text-white shadow-[0_2px_0_0_#0a0a0a]">
                  {(cleanHandle || "B").charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-black text-base text-[#0a0a0a]">
                    {displayName.trim() || cleanHandle || "Buzz User"}
                  </h3>
                  <div className="text-xs font-bold text-purple-700">
                    @{cleanHandle || "yourname"}
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#0a0a0a]/30 bg-white p-2.5 text-[11px] font-bold text-[#5b5b55] flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#138808] shrink-0" />
                <span>Friends can search you directly via <strong>@{cleanHandle || "username"}</strong></span>
              </div>
            </div>

            {/* Quick FAQ / Doubts */}
            <div className="rounded-2xl border-2 border-[#0a0a0a] bg-white p-4 shadow-[0_4px_0_0_#0a0a0a] space-y-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-black text-[#0a0a0a]">
                <HelpCircle className="h-4 w-4 text-[#FF9933]" />
                <span>Common Questions</span>
              </div>
              <div>
                <p className="font-black text-[#0a0a0a]">Kiya mujhe phone number dena hoga?</p>
                <p className="text-[11px] text-[#5b5b55]">Kabhi nahi! Buzz me sirf username aur password hi apki identity hai.</p>
              </div>
              <div>
                <p className="font-black text-[#0a0a0a]">Password bhool gaye toh?</p>
                <p className="text-[11px] text-[#5b5b55]">Apna password kisi safe jagah note kar lein kyunki zero-phone privacy ke karan hum koi spam email save nahi karte.</p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t-2 border-[#0a0a0a] bg-white py-4 text-center text-xs font-bold text-[#5b5b55]">
        © 2027 Buzz. The Official Privacy Messenger of India.
      </footer>
    </div>
  );
}
