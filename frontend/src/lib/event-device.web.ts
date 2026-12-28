import type { Device } from "../../../events";
export function listen(open: (key: string) => void) {
  const params = new URL(window.location.href).searchParams;
  const post = params.get("post");
  const notice = params.get("notice");
  const id = notice || post || params.get("invitation");
  if (id && /^[\da-f-]{36}$/.test(id)) {
    window.history.replaceState(null, "", window.location.pathname);
    open(notice ? "notice:" + id : post ? "post:" + id : id);
  }
  return () => {};
}
export async function device(
  enable: boolean,
  key: () => Promise<string>,
): Promise<Device | undefined> {
  if (
    !("serviceWorker" in navigator) ||
    !("Notification" in window) ||
    !("PushManager" in window)
  )
    throw Error("unsupported");
  if (enable && (await Notification.requestPermission()) !== "granted")
    throw Error("denied");
  await navigator.serviceWorker.register("/event-worker.js");
  const worker = await navigator.serviceWorker.ready;
  let sub = await worker.pushManager.getSubscription();
  if (!sub && enable)
    sub = await worker.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: await key(),
    });
  if (!sub) return;
  const raw = sub.toJSON();
  if (!enable) await sub.unsubscribe();
  if (!raw.keys?.auth || !raw.keys.p256dh) throw Error("unsupported");
  return {
    endpoint: sub.endpoint,
    keys: { auth: raw.keys.auth, p256dh: raw.keys.p256dh },
  };
}
