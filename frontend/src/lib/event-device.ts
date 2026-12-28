import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Device } from "../../../events";
async function notifications() {
  if (Constants.executionEnvironment === "storeClient")
    throw Error("unsupported");
  return import("expo-notifications");
}
export function listen(open: (key: string) => void) {
  let live = true;
  let clean: (() => void) | undefined;
  notifications()
    .then((n) => {
      if (!live) return;
      n.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      const route = (value: unknown) => {
        if (typeof value === "string") {
          open(value);
          n.clearLastNotificationResponse();
        }
      };
      const listener = n.addNotificationResponseReceivedListener((r) =>
        route(r.notification.request.content.data?.eventId),
      );
      clean = () => listener.remove();
      route(
        n.getLastNotificationResponse()?.notification.request.content.data
          ?.eventId,
      );
    })
    .catch(() => {});
  return () => {
    live = false;
    clean?.();
  };
}
export async function device(
  enable: boolean,
  _key: () => Promise<string>,
): Promise<Device | undefined> {
  const id =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId;
  if (!id) throw Error("unsupported");
  const n = await notifications();
  if (Platform.OS === "android") {
    await n.setNotificationChannelAsync("events", {
      name: "Family updates",
      importance: n.AndroidImportance.DEFAULT,
    });
    await n.setNotificationChannelAsync("priority", {
      name: "Priority invitations",
      importance: n.AndroidImportance.MAX,
    });
  }
  const result = enable
    ? await n.requestPermissionsAsync()
    : await n.getPermissionsAsync();
  if (!result.granted) throw Error("denied");
  return { expo: (await n.getExpoPushTokenAsync({ projectId: id })).data };
}
