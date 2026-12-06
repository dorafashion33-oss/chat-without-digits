# Architecture Rules

- Public marketing routes render through `BuzzLanding` and `BuzzPublicPage` so navigation, authentication, and installation stay consistent.
- PWA registration must remain centralized in `src/lib/registerSW.ts` and disabled in development and Lovable previews to prevent stale preview caches.
- App-wide reveal motion is centralized in `MotionFX` so dynamic screens share one reduced-motion-safe behavior.
- Direct and group message forwarding share `MessageForwardDialog` so destination selection and message provenance stay consistent across devices.
- Direct and group chats share an account-scoped ChatThemeProvider and semantic chat-theme CSS tokens; only explicit choices persist locally so navigation and app appearance never reset the selected chat theme.
- Direct and group chat wallpapers render in a fixed layer behind the independently scrolling message list, so selected images stay stable while reading history.
- QR login sends per-request ECDH/AES-GCM encrypted session grants over Realtime, while restore is gated by persistent opt-in or the current browser session, so bearer tokens stay private and unchecked logins expire with the browser session.
- Personal QR scanning and scan-to-chat stay in a dedicated `BuzzQrScannerDialog`, separate from linked-device authorization, so QR actions cannot mix identity lookup with session pairing.
- Root React render errors must show a branded recovery screen, and `index.html` must retain a static startup fallback for entry-script failures.