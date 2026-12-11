// src/pages/ClaimUsername.tsx
import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { ArrowRight, User, Lock, Eye, EyeOff, Sparkles, Check, X } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import buzzLogo from "@/assets/buzz-logo.jpeg";
import { setAuthSessionPersistence } from "@/lib/authPersistence";

export default function ClaimUsername() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checking, setChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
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

  // Live availability check (debounced)
  useEffect(() => {
    if (!cleanHandle || cleanHandle.length < 3) {
      setIsAvailable(null);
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
        setIsAvailable(!data);
      } catch {
        setIsAvailable(null);
      } finally {
        setChecking(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [cleanHandle]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cleanHandle.length < 3) {
      setError("Username min. 3 characters");
      return;
    }
    if (password.length < 6) {
      setError("Password min. 6 characters");
      return;
    }
    if (isAvailable === false) {
      setError("Username already taken! Choose another");
      return;
    }

    setLoading(true);
    setError("");

    try {
      let registered = false;

      // 1. Pehle Edge Function try karein
      try {
        const { data: claimData, error: claimErr } = await supabase.functions.invoke("claim-username", {
          body: {
            username: cleanHandle,
            password: password,
            display_name: cleanHandle,
          },
        });
        if (!claimErr && !claimData?.error) {
          registered = true;
        }
      } catch {
        // Edge function pending deployment — fallback to direct auth
      }

      // 2. Fallback: Direct Auth creation
      const internalEmail = `${cleanHandle}@buzz.internal`;
      if (!registered) {
        const { error: signUpErr } = await supabase.auth.signUp({
          email: internalEmail,
          password: password,
          options: {
            data: { username: cleanHandle, display_name: cleanHandle },
          },
        });
        if (signUpErr && !signUpErr.message.toLowerCase().includes("already registered")) {
          throw signUpErr;
        }
      }

      // 3. Direct Login
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: internalEmail,
        password: password,
      });

      if (loginErr) {
        const fallback = await supabase.auth.signInWithPassword({
          email: `${cleanHandle}@buzzofficial.app`,
          password: password,
        });
        if (fallback.error) throw loginErr;
      }

      if (loginErr) {
        const fallback = await supabase.auth.signInWithPassword({
          email: `${cleanHandle}@buzzofficial.app`,
          password: password,
        });
        if (fallback.error) throw loginErr;
      }

      setAuthSessionPersistence(true);
      toast.success(`Welcome to Buzz, @${cleanHandle}! 🚀`);
      setTimeout(() => {
        window.location.href = "/";
      }, 300);
    } catch (err: any) {
      setError(err.message || "Failed to claim handle");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bz-grid-paper p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border-4 border-[#0a0a0a] bg-white p-7 shadow-[0_10px_0_0_#0a0a0a]"
      >
        {/* 🇮🇳 Tiranga Top Indicator Ribbon */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#FF9933] via-white to-[#138808]" />

        {/* Squircle Logo matching exact Login Card */}
        <div className="mb-5 flex flex-col items-center text-center">
          <motion.div 
            whileHover={{ scale: 1.05, rotate: -2 }}
            className="relative"
          >
            <div className="rounded-2xl border-2 border-[#0a0a0a] bg-gradient-to-tr from-[#FF9933] via-white to-[#138808] p-1 shadow-[0_4px_0_0_#0a0a0a]">
              <img
                src={buzzLogo}
                alt="Buzz"
                className="h-14 w-14 rounded-xl object-cover"
              />
            </div>
            <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#FCE314] shadow-[0_2px_0_0_#0a0a0a]">
              <Sparkles className="h-3 w-3 text-[#0a0a0a]" />
            </div>
          </motion.div>

          <h1 className="mt-3 flex items-center gap-1.5 text-2xl font-black tracking-tight text-[#0a0a0a]">
            Claim <span className="bz-squig">Buzz</span> IN
          </h1>
          <p className="mt-0.5 text-xs font-mono font-bold uppercase tracking-wider text-[#5b5b55]">
            USERNAME IDENTITY · ZERO DIGITS
          </p>
        </div>

        {/* Claim Form */}
        <form onSubmit={handleClaim} className="space-y-3.5">
          {/* Handle Input with live validation icon */}
          <div className="flex items-center gap-2.5 rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-3 shadow-[0_2px_0_0_#0a0a0a] transition-all focus-within:shadow-[0_4px_0_0_#0a0a0a] focus-within:bg-[#fffdf6]">
            <User className="h-4 w-4 flex-shrink-0 text-[#0a0a0a]" />
            <span className="font-black text-sm text-[#0a0a0a]/60 select-none">@</span>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError("");
              }}
              placeholder="choose_handle"
              className="flex-1 bg-transparent text-sm font-bold text-[#0a0a0a] outline-none placeholder:text-[#0a0a0a]/40"
              autoFocus
              required
            />
            <div className="flex items-center">
              {checking && (
                <div className="h-4 w-4 rounded-full border-2 border-[#0a0a0a] border-t-transparent animate-spin" />
              )}
              {!checking && isAvailable === true && (
                <Check className="h-4 w-4 stroke-[3] text-[#138808]" />
              )}
              {!checking && isAvailable === false && (
                <X className="h-4 w-4 stroke-[3] text-[#D32F2F]" />
              )}
            </div>
          </div>

          {/* Password Input */}
          <div className="flex items-center gap-3 rounded-xl border-2 border-[#0a0a0a] bg-white px-3.5 py-3 shadow-[0_2px_0_0_#0a0a0a] transition-all focus-within:shadow-[0_4px_0_0_#0a0a0a] focus-within:bg-[#fffdf6]">
            <Lock className="h-4 w-4 flex-shrink-0 text-[#0a0a0a]" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              placeholder="Secret password (min. 6)"
              className="flex-1 bg-transparent text-sm font-bold text-[#0a0a0a] outline-none placeholder:text-[#0a0a0a]/40"
              required
              minLength={6}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-[#0a0a0a]/60 hover:text-[#0a0a0a] transition-colors"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {/* Error display */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border-2 border-[#D32F2F] bg-red-50 px-3 py-2 text-xs font-bold text-[#D32F2F] shadow-[0_2px_0_0_#0a0a0a]"
            >
              {error}
            </motion.div>
          )}

          {/* Yellow Action Button */}
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={loading || checking || isAvailable === false}
            className="bz-btn bz-btn-yellow w-full py-3.5 text-sm font-black uppercase tracking-wider shadow-[0_5px_0_0_#0a0a0a] disabled:opacity-50"
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="h-4 w-4 rounded-full border-2 border-[#0a0a0a] border-t-transparent animate-spin" />
                Claiming...
              </div>
            ) : (
              <span className="flex items-center justify-center gap-2 font-black tracking-wider">
                Claim @{cleanHandle || "handle"}
                <ArrowRight className="h-4 w-4 stroke-[3]" />
              </span>
            )}
          </motion.button>
        </form>

        {/* Back to Login link */}
        <p className="mt-5 text-center text-xs font-bold text-[#5b5b55]">
          Already have an account?{" "}
          <Link
            to="/auth"
            className="text-[#0a0a0a] underline underline-offset-4 hover:text-black font-extrabold"
          >
            Log In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
