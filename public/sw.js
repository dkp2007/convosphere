self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("sync", (event) => {
  if (event.tag !== "convosphere-outbox-sync") return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => {
        client.postMessage({ type: "outbox-sync" });
      });
    })
  );
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || "/logo.svg",
      badge: data.badge || "/logo.svg",
      tag: data.tag,
      data: data.data,
      actions: data.actions || [],
      requireInteraction: Boolean(data.requireInteraction),
      silent: Boolean(data.silent),
      vibrate: data.vibrate || [100, 50, 100],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const notificationData = event.notification.data || {};
  const chatId = notificationData.chatId;
  const callSessionId = notificationData.callSessionId;
  const targetUrl = chatId
    ? `/?chat=${encodeURIComponent(chatId)}${callSessionId ? `&call=${encodeURIComponent(callSessionId)}` : ""}`
    : "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existingClient = clients[0];
      if (existingClient) {
        existingClient.focus();
        existingClient.postMessage({
          type: "notification-click",
          notificationData,
          action: event.action || null,
        });
        return existingClient.navigate(targetUrl);
      }

      return self.clients.openWindow(targetUrl);
    })
  );
});
