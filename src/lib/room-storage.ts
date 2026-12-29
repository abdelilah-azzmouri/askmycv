import type { RoomAccess } from "./api";

// Keeps the access to the current room on this device, so that a page refresh does not lose it.
type Role = "host" | "candidate";
const key = (role: Role) => `askmycv-${role}-room`;

export function loadAccess(role: Role): RoomAccess | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key(role)) ?? "null");
    return saved?.code && saved?.token ? saved : null;
  } catch {
    return null;
  }
}

export function saveAccess(role: Role, access: RoomAccess | null) {
  try {
    if (access) localStorage.setItem(key(role), JSON.stringify(access));
    else localStorage.removeItem(key(role));
  } catch {
    // Private browsing without storage: the room works until the page is refreshed.
  }
}
