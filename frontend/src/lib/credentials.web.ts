// Web sessions use the server's HttpOnly cookie exclusively.
export async function restore(): Promise<string | null> {
  return null;
}
export async function remember(_value: string) {
  return;
}
