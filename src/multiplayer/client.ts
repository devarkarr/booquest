import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Quest } from "../game/rules";
let client: SupabaseClient | undefined;
export function database() {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new Error("Configure Supabase to enable private rooms.");
  return (client = createClient(url, key));
}
export async function identify(name: string) {
  const db = database();
  let session = (await db.auth.getSession()).data.session;
  if (!session) {
    const result = await db.auth.signInAnonymously();
    if (result.error) throw new Error(result.error.message);
    session = result.data.session;
  }
  if (!session) throw new Error("Guest login unavailable.");
  await request("player/profile", { name }, "PATCH");
  return session.user.id;
}
export async function request<T>(
  path: string,
  body?: object,
  method?: string,
): Promise<T> {
  const session = (await database().auth.getSession()).data.session;
  if (!session) throw new Error("Guest session unavailable.");
  const res = await fetch("/api/" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Connection failed");
  return data;
}
export type Room = {
  id: string;
  owner: string;
  code: string;
  status: string;
  matchId: string | null;
  members: { id: string; name: string; ready: boolean }[];
};
export type Match = Quest & {
  id: string;
  roomId: string;
  host: string;
  epoch: number;
  expires: number;
  serverTime: number;
  players: Record<string, { hp: number; rescues: number; medkit: boolean }>;
};
