import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/src/types/database";
import { z } from "zod";
const room = z.object({ roomId: z.uuid() }),
  match = z.object({ matchId: z.uuid() });
const routes: Record<string, [string, z.ZodType]> = {
  "POST rooms/create": ["create", z.object({})],
  "POST rooms/join": [
    "join",
    z.object({ code: z.string().regex(/^[A-Z0-9]{6}$/) }),
  ],
  "POST rooms/leave": ["leave", room],
  "POST rooms/ready": ["ready", room.extend({ ready: z.boolean() })],
  "POST rooms/start": ["start", room],
  "POST rooms/reset": ["reset", room],
  "POST matches/heartbeat": ["heartbeat", match],
  "POST matches/host/claim": ["claim", match],
  "POST matches/interact": [
    "interact",
    z.union([
      match.extend({ action: z.literal("clue") }),
      match.extend({
        action: z.literal("damage"),
        value: z.uuid(),
        epoch: z.int().positive(),
      }),
      match.extend({ action: z.literal("heal") }),
    ]),
  ],
  "POST matches/collect": [
    "collect",
    z.union([
      match.extend({
        action: z.literal("key"),
        value: z.enum(["0", "1", "2"]),
      }),
      match.extend({ action: z.literal("treasure") }),
    ]),
  ],
  "POST matches/puzzle": [
    "puzzle",
    match.extend({ value: z.string().regex(/^\d{3}$/) }),
  ],
  "POST matches/revive": ["revive", match.extend({ value: z.uuid() })],
  "POST matches/complete": ["complete", match],
  "GET player/profile": ["profile", z.object({})],
  "PATCH player/profile": [
    "profile_set",
    z.object({ name: z.string().trim().min(1).max(22) }),
  ],
  "GET player/progress": ["progress", z.object({})],
};
async function handle(
  req: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  let route = routes[req.method + " " + path.join("/")],
    body: unknown = {};
  if (
    req.method === "GET" &&
    path.length === 2 &&
    ["rooms", "matches"].includes(path[0])
  ) {
    const isRoom = path[0] === "rooms";
    route = [isRoom ? "room" : "match", isRoom ? room : match];
    body = isRoom ? { roomId: path[1] } : { matchId: path[1] };
  }
  if (!route)
    return Response.json({ error: "Unknown command" }, { status: 404 });
  if (req.method !== "GET") {
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Expected JSON" }, { status: 400 });
    }
  }
  const parsed = route[1].safeParse(body);
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 });
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token)
    return Response.json({ error: "Sign in to enter a room" }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    return Response.json(
      { error: "Configure Supabase to enable cooperative play." },
      { status: 503 },
    );
  const db = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } },
  });
  const { data: identity, error: invalid } = await db.auth.getUser(token);
  if (invalid || !identity.user)
    return Response.json(
      { error: "Your session expired. Sign in again." },
      { status: 401 },
    );
  const { data, error } = await db.rpc("boo_command", {
    op: route[0],
    args: parsed.data as Json,
  });
  if (error) {
    const detail =
      error.code === "PGRST202"
        ? "The room database needs the BooQuest migration."
        : error.code === "P0001"
          ? error.message
          : "The room command could not be completed.";
    return Response.json(
      { error: detail },
      {
        status:
          error.code === "PGRST202"
            ? 503
            : detail === "Too many requests"
              ? 429
              : 409,
      },
    );
  }
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
export { handle as GET, handle as POST, handle as PATCH };
