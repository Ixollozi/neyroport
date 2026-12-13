import { createHash } from "node:crypto";
import type { IronSession } from "iron-session";
import { IDLE_TIMEOUT_MS, PENDING_TIMEOUT_MS, type AdminSessionData } from "./session-options";

type AdminSession = IronSession<AdminSessionData>;

/** Short, non-reversible tag of a password hash: changes whenever the password changes. */
export function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 32);
}

export function markLoggedIn(session: AdminSession, admin: { id: string; email: string; passwordHash: string }) {
  session.isLoggedIn = true;
  session.adminId = admin.id;
  session.email = admin.email;
  session.pwd = passwordFingerprint(admin.passwordHash);
  session.lastSeen = Date.now();
  delete session.pendingAdminId;
  delete session.pendingSince;
}

export function markPending(session: AdminSession, adminId: string) {
  session.isLoggedIn = false;
  delete session.adminId;
  delete session.email;
  delete session.pwd;
  session.pendingAdminId = adminId;
  session.pendingSince = Date.now();
}

export function isPendingFresh(session: AdminSession): boolean {
  return !!session.pendingAdminId && !!session.pendingSince && Date.now() - session.pendingSince <= PENDING_TIMEOUT_MS;
}

/** True when the session has been idle for longer than the allowed window. */
export function isIdleExpired(session: AdminSession, now = Date.now()): boolean {
  return !session.lastSeen || now - session.lastSeen > IDLE_TIMEOUT_MS;
}
