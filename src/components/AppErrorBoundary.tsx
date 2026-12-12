import React from "react";

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    console.error("Buzz UI failed to render. Use the recovery screen to reload the app.");
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          className="flex min-h-[100dvh] items-center justify-center bg-[#fffbec] p-6 text-[#0a0a0a]"
        >
          <section className="w-full max-w-md rounded-3xl border-2 border-[#0a0a0a] bg-white p-8 text-center shadow-[0_8px_0_0_#0a0a0a]">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl border-2 border-[#0a0a0a] bg-[#FCE314] text-2xl font-black">
              B
            </div>
            <h1 className="text-xl font-black">Buzz abhi load nahi ho paya</h1>
            <p className="mt-2 text-sm leading-6 text-[#4b4b46]">
              Page mein temporary dikkat aayi. Dobara kholkar dekhein. Is screen se aapke messages delete nahi hote.
            </p>
           <button
              type="button"
              onClick={async () => {
                if (typeof window !== "undefined") {
                  try {
                    // Purane chunks aur service worker cache ko completely clear karein
                    if ("caches" in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map((k) => caches.delete(k)));
                    }
                    if ("serviceWorker" in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map((r) => r.unregister()));
                    }
                  } catch {}
                  // Cache-busting URL ke sath reload
                  window.location.href = `/?reload=${Date.now()}`;
                }
              }}
              className="mt-6 w-full rounded-xl border-2 border-[#0a0a0a] bg-[#FCE314] px-4 py-3 text-sm font-black shadow-[0_3px_0_0_#0a0a0a] hover:bg-[#ebd30e] active:translate-y-0.5 transition-all"
            >
              Dobara kholen (Fresh Reload)
            </button>
            <a href="/" className="mt-4 inline-block text-sm font-bold underline underline-offset-4">
              Home par jayein
            </a>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

export default AppErrorBoundary;
