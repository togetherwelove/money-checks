const defaultNotificationTitle = "알뜰";
const appHome = "/";

self.addEventListener("push", (event) => {
  let payload;
  try {
    payload = event.data?.json();
  } catch {
    return;
  }

  const title = typeof payload?.title === "string" && payload.title.trim()
    ? payload.title
    : defaultNotificationTitle;
  const body = typeof payload?.body === "string" ? payload.body : "";
  const tag = typeof payload?.tag === "string" ? payload.tag : undefined;
  event.waitUntil(self.registration.showNotification(title, { body, tag }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openLedger());
});

async function openLedger() {
  const home = new URL(appHome, self.location.origin).href;
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const existing = windows.find((client) => client.url === home);
  if (existing) await existing.focus();
  else await self.clients.openWindow(home);
}
