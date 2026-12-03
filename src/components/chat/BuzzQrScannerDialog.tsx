import { useState, useRef, useEffect, useCallback } from "react";
import { Camera, X, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import jsQR from "jsqr";
import type { DbProfile } from "@/hooks/useRealtimeMessages";

interface BuzzQrScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profiles?: DbProfile[];
  onSelectUser: (userId: string) => void;
}

export default function BuzzQrScannerDialog({
  open,
  onOpenChange,
  profiles = [],
  onSelectUser,
}: BuzzQrScannerDialogProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const isScanningRef = useRef(false);

  const stopCamera = useCallback(() => {
    isScanningRef.current = false;
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const handleQrFound = useCallback(
    async (rawText: string) => {
      stopCamera();

      // Extract username from URL or handle
      // Supports: https://buzzofficial.vercel.app/c/prem, /c/@prem, @prem, prem
      let username = rawText.trim();
      if (username.includes("/c/")) {
        username = username.split("/c/")[1];
      }
      username = username.replace(/^@/, "").split("/")[0].split("?")[0].toLowerCase().trim();

      if (!username) {
        toast.error("Invalid Buzz QR code");
        onOpenChange(false);
        return;
      }

      toast.info(`Found @${username}... Opening chat`);

      // 1. Check local profiles first
      const localMatch = profiles.find(
        (p) => p.username.toLowerCase() === username
      );
      if (localMatch) {
        onSelectUser(localMatch.user_id);
        onOpenChange(false);
        return;
      }

      // 2. Query backend for user_id
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("user_id, username, display_name")
          .eq("username", username)
          .maybeSingle();

        if (error || !data) {
          toast.error(`User @${username} not found on Buzz`);
        } else {
          onSelectUser(data.user_id);
          toast.success(`Chat started with @${data.username}`);
        }
      } catch {
        toast.error("Failed to lookup user");
      }
      onOpenChange(false);
    },
    [profiles, onSelectUser, onOpenChange, stopCamera]
  );

  const startScanning = useCallback(async () => {
    setErrorMsg(null);
    setCameraActive(true);
    isScanningRef.current = true;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        await videoRef.current.play();
      }

      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const hasBarcodeDetector = "BarcodeDetector" in window;
      let barcodeDetector: any = null;

      if (hasBarcodeDetector) {
        try {
          barcodeDetector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
        } catch {}
      }

      const scanLoop = async () => {
        if (!isScanningRef.current || !videoRef.current) return;

        if (videoRef.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          const video = videoRef.current;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;

          if (canvas.width > 0 && canvas.height > 0 && ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

            // Fast native BarcodeDetector
            if (barcodeDetector) {
              try {
                const barcodes = await barcodeDetector.detect(canvas);
                if (barcodes.length > 0 && barcodes[0].rawValue) {
                  handleQrFound(barcodes[0].rawValue);
                  return;
                }
              } catch {}
            }

            // Reliable jsQR Fallback
            try {
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "dontInvert",
              });
              if (code && code.data) {
                handleQrFound(code.data);
                return;
              }
            } catch {}
          }
        }

        animationFrameRef.current = requestAnimationFrame(scanLoop);
      };

      animationFrameRef.current = requestAnimationFrame(scanLoop);
    } catch (err: any) {
      stopCamera();
      setErrorMsg(
        err?.name === "NotAllowedError"
          ? "Camera permission denied. Please allow camera access in browser settings."
          : "Unable to access camera on this device."
      );
    }
  }, [handleQrFound, stopCamera]);

  useEffect(() => {
    if (open) {
      startScanning();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, startScanning, stopCamera]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-3xl border-4 border-[#0a0a0a] bg-white p-0 shadow-[0_10px_0_0_#0a0a0a] overflow-hidden">
        {/* 🇮🇳 Tiranga Accent Top */}
        <div className="h-1.5 w-full bg-gradient-to-r from-[#FF9933] via-white to-[#138808] animate-pulse" />

        <DialogHeader className="border-b-2 border-[#0a0a0a] bg-[#FFF6B8] p-3 flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-[#0a0a0a]" />
            <DialogTitle className="text-xs font-black uppercase text-[#0a0a0a]">
              Scan Buzz QR Code
            </DialogTitle>
          </div>
          <button
            onClick={() => onOpenChange(false)}
            className="grid h-7 w-7 place-items-center rounded-lg border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] shadow-[0_2px_0_0_#0a0a0a] active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </DialogHeader>

        <div className="p-4 bz-grid-paper flex flex-col items-center">
          {errorMsg ? (
            <div className="py-8 px-4 text-center space-y-3">
              <div className="grid h-12 w-12 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-red-100 text-red-600 mx-auto">
                <AlertCircle className="h-6 w-6" />
              </div>
              <p className="text-xs font-bold text-red-700">{errorMsg}</p>
              <button
                onClick={startScanning}
                className="bz-btn bz-btn-ink py-2 px-4 text-xs font-black uppercase"
              >
                Retry Camera
              </button>
            </div>
          ) : (
            <>
              <div className="relative w-64 h-64 rounded-2xl border-4 border-[#0a0a0a] overflow-hidden bg-black shadow-[0_4px_0_0_#0a0a0a]">
                <video
                  ref={videoRef}
                  className="w-full h-full object-cover"
                  autoPlay
                  playsInline
                  muted
                />
                {/* Viewfinder Overlay */}
                <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                  <div className="w-48 h-48 border-2 border-white/80 rounded-xl relative">
                    <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-[#FF9933] -mt-1 -ml-1" />
                    <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-[#FF9933] -mt-1 -mr-1" />
                    <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-[#138808] -mb-1 -ml-1" />
                    <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-[#138808] -mb-1 -mr-1" />
                    {/* Laser Scan Animation */}
                    <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse absolute top-1/2" />
                  </div>
                </div>

                {!cameraActive && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white gap-2 text-xs font-bold">
                    <Loader2 className="h-4 w-4 animate-spin" /> Starting camera...
                  </div>
                )}
              </div>

              <div className="mt-3 text-center space-y-1">
                <p className="text-xs font-black text-[#0a0a0a] flex items-center justify-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-yellow-500" /> Point camera at any Buzz QR Code
                </p>
                <p className="text-[10px] font-mono text-[#5b5b55]">
                  Instant direct chat without searching usernames
                </p>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
