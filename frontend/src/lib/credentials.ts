import * as SecureStore from "expo-secure-store";
const key = "tc.session";
export function restore() {
  return SecureStore.getItemAsync(key);
}
export function remember(value: string) {
  return (
    value
      ? SecureStore.setItemAsync(key, value, {
          keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        })
      : SecureStore.deleteItemAsync(key)
  ).catch(() => {});
}
