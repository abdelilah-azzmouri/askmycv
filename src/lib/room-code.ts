/** Finds a room code in a typed code or in a join link. Returns "" when there is none. */
export function roomCodeFrom(text: string): string {
  const inLink = /[?&]room=([a-z2-9]{6})(?![a-z0-9])/i.exec(text)?.[1];
  const typed = text.replace(/[\s-]/g, "");
  return (inLink ?? (/^[a-z2-9]{6}$/i.test(typed) ? typed : "")).toUpperCase();
}
