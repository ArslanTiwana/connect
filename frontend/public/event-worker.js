// No invitation details, images or sessions are cached by this worker.
self.addEventListener("push", (event) => {
  const data = event.data?.json();
  if (!data || !/^(?:post:|notice:)?[a-f0-9-]{36}$/i.test(data.eventId)) return;
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: "invitation-" + data.eventId,
      data: { eventId: data.eventId },
      requireInteraction: !!data.urgent,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL("/", self.location.origin);
  const id = event.notification.data.eventId;
  if (id.startsWith("notice:")) url.searchParams.set("notice", id.slice(7));
  else if (id.startsWith("post:")) url.searchParams.set("post", id.slice(5));
  else url.searchParams.set("invitation", id);
  event.waitUntil(self.clients.openWindow(url.href));
});
