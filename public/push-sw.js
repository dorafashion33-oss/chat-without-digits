// Buzz Web Push & Background Calling Worker
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = { title: "Buzz", body: event.data?.text() };
  }

  const isCall = !!d.call;
  const title = d.title || (isCall ? "Buzz Incoming Call" : "New Buzz Message");
  const options = {
    body: d.body || (isCall ? "Tap to answer incoming call" : "You have a new message"),
    tag: d.tag || (isCall ? "buzz-call" : "buzz-message"),
    renotify: true,
    requireInteraction: isCall, // Call notification stays on screen until answered
    vibrate: isCall
      ? [400, 200, 400, 200, 400, 200, 400, 200, 400] // Ringing vibration
      : [120, 60, 120], // Crisp message buzz
    icon: "/buzz-icon-192.png",
    badge: "/buzz-icon-192.png",
    data: {
      url: "/",
      call: isCall,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow("/");
    })()
  );
});
