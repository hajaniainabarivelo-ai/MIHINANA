/**
 * Sessions et authentification (cookies HttpOnly, mots de passe hashes).
 */
import type { Me, Role, User } from "../shared/types";
import { all, nowIso, one, run } from "./db";

const COOKIE_NAME = "mihinana_session";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  return Bun.password.hashSync(password, { algorithm: "argon2id" });
}

export function verifyPassword(password: string, hash: string): boolean {
  try {
    return Bun.password.verifySync(password, hash);
  } catch {
    return false;
  }
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.get("cookie") ?? "";
  const result: Record<string, string> = {};
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (!key) continue;
    result[key] = decodeURIComponent(rest.join("="));
  }
  return result;
}

export function createSession(userId: number): { token: string; cookie: string } {
  const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000).toISOString();
  run("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)", [token, userId, expires]);
  const cookie = `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 3600}`;
  return { token, cookie };
}

export function destroySession(req: Request): string {
  const token = parseCookies(req)[COOKIE_NAME];
  if (token) run("DELETE FROM sessions WHERE token = ?", [token]);
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

type UserRow = User & { password_hash?: string; created_at?: string };

export function currentUser(req: Request): UserRow | null {
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token) return null;
  const session = one<{ user_id: number; expires_at: string }>(
    "SELECT user_id, expires_at FROM sessions WHERE token = ?",
    [token],
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    run("DELETE FROM sessions WHERE token = ?", [token]);
    return null;
  }
  return one<User>("SELECT * FROM users WHERE id = ?", [session.user_id]);
}

export function meFor(req: Request): Me | null {
  const user = currentUser(req);
  if (!user) return null;
  const favorites = all<{ restaurant_id: number }>(
    "SELECT restaurant_id FROM favorites WHERE user_id = ?",
    [user.id],
  ).map((row) => row.restaurant_id);
  const courier =
    user.role === "livreur"
      ? one<{ vehicle: string; available: number; verified: number }>(
          "SELECT vehicle, available, verified FROM couriers WHERE user_id = ?",
          [user.id],
        )
      : null;
  const publicUser: User = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    avatar: user.avatar,
    city: user.city,
    language: user.language,
    theme: user.theme,
    createdAt: user.created_at ?? user.createdAt,
  };
  return {
    user: publicUser,
    favorites,
    courier: courier
      ? { vehicle: courier.vehicle, available: Boolean(courier.available), verified: Boolean(courier.verified) }
      : null,
  };
}

export function canManageRestaurant(user: User | null, ownerId: number | null): boolean {
  if (!user) return false;
  return user.role === "admin" || (user.role === "restaurateur" && ownerId === user.id);
}

export function hasRole(user: User | null, ...roles: Role[]): boolean {
  return Boolean(user && roles.includes(user.role));
}

export { COOKIE_NAME, SESSION_DAYS };
