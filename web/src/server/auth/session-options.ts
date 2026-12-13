import type { SessionOptions } from "iron-session";

export type AdminSessionData = {
  isLoggedIn: boolean;
  adminId?: string;
  email?: string;
  /** Fingerprint of the password hash at login; a password change invalidates the session. */
  pwd?: string;
  /** Last activity (epoch ms), used for the idle timeout. */
  lastSeen?: number;
  /** Password accepted, waiting for the second factor. */
  pendingAdminId?: string;
  pendingSince?: number;
};

export const IDLE_TIMEOUT_MS = 30 * 60_000;
export const PENDING_TIMEOUT_MS = 5 * 60_000;

const DEV_SECRET = "dev-only-session-secret-min-32-chars-long!!";
const envSecret = process.env.SESSION_SECRET?.trim() ?? "";

/**
 * The dev fallback is public (it is in the repo), so anyone could forge an admin
 * cookie with it. In production the admin area fails closed until a real secret is set.
 */
export const sessionSecretInsecure =
  process.env.NODE_ENV === "production" &&
  (envSecret.length < 32 || envSecret === DEV_SECRET);

export const sessionOptions: SessionOptions = {
  password: envSecret.length >= 32 ? envSecret : DEV_SECRET,
  cookieName: "np_admin_session",
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // Absolute lifetime; the idle timeout is enforced separately.
    maxAge: 12 * 60 * 60,
  },
};
