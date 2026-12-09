import { scarves } from "../game/config";
import { clear } from "../game/world/layout";
import { z } from "zod";
import type { Connection } from "../game/Game";
import { database, request, type Match } from "./client";
const pos = z.number().min(-48).max(48);
const packet = z.object({
  match: z.uuid(),
  seq: z.number().int().nonnegative(),
  stream: z.uuid(),
  sent: z.number(),
  pose: z.object({
    x: pos,
    y: pos,
    z: pos,
    yaw: z.number(),
    speed: z.number().min(0).max(12),
    light: z.boolean(),
    hp: z.number(),
    investigator: z.enum(["tracker", "archivist", "warden"]).optional(),
    pickup: z.number().optional(),
    celebrate: z.boolean().optional(),
  }),
  ghosts: z
    .array(z.object({ x: pos, z: pos, angle: z.number() }))
    .length(4)
    .optional(),
  epoch: z.number().int(),
});
export function connect(initial: Match, id: string): Connection {
  let current = initial,
    version = 0;
  const listeners = new Set<(s: Match) => void>();
  const apply = (s: Match) => {
    if (s.serverTime < version) return current;
    version = s.serverTime;
    current = s;
    listeners.forEach((fn) => fn(s));
    return s;
  };
  const normalized = (s: Match) => ({
    ...s,
    end: Date.now() + (s.end - s.serverTime),
  });
  return {
    initial: normalized(initial),
    matchId: initial.id,
    id,
    act: async (action, value) => {
      const route = (
        {
          key: "collect",
          treasure: "collect",
          puzzle: "puzzle",
          exit: "complete",
          revive: "revive",
          clue: "interact",
          heal: "interact",
        } as Record<string, string>
      )[action];
      if (!route) throw new Error("Unknown interaction");
      return normalized(
        apply(
          await request<Match>("matches/" + route, {
            matchId: initial.id,
            action,
            value,
          }),
        ),
      );
    },
    run(rt, receive, fail) {
      rt.online = true;
      Object.keys(initial.players)
        .sort()
        .forEach((uid, i) => (rt.colors[uid] = scarves[i % 4]));
      rt.localColor = rt.colors[id];
      const db = database();
      let running = true,
        seq = 0,
        polling = false,
        online = false,
        leaseEnd = 0;
      const stream = crypto.randomUUID();
      const last = new Map<
          string,
          { stream: string; seq: number; time: number }
        >(),
        localHits = new Map<string, number>();
      const sync = (s: Match) => {
        if (!running) return;
        rt.host = s.host === id;
        leaseEnd = performance.now() + s.expires - s.serverTime;
        rt.pose.hp = s.players[id].hp;
        rt.heal = s.players[id].medkit ? 1 : 0;
        rt.rescues = s.players[id].rescues;
        Object.entries(rt.remotes).forEach(([uid, p]) => {
          p.hp = s.players[uid]?.hp ?? 0;
        });
        receive(normalized(s));
      };
      listeners.add(sync);
      sync(initial);
      const channels = Object.keys(initial.players).map((uid) => {
        const channel = db.channel("boo:" + initial.roomId + ":" + uid, {
          config: {
            private: true,
            broadcast: { self: false },
            presence: { key: id },
          },
        });
        channel.on("broadcast", { event: "frame" }, ({ payload }) => {
          if (uid === id) return;
          const valid = packet.safeParse(payload);
          if (!valid.success || valid.data.match !== initial.id) return;
          const p = valid.data,
            prior = last.get(uid);
          if (prior && prior.stream === p.stream && prior.seq >= p.seq) return;
          last.set(uid, {
            stream: p.stream,
            seq: p.seq,
            time: performance.now(),
          });
          rt.remotes[uid] = { ...p.pose, hp: current.players[uid].hp };
          if (
            uid === current.host &&
            p.epoch === current.epoch &&
            p.ghosts &&
            performance.now() < leaseEnd
          )
            p.ghosts.forEach((ghost, i) => Object.assign(rt.ghosts[i], ghost));
        });
        channel.subscribe((status) => {
          if (uid === id) {
            online = status === "SUBSCRIBED";
            if (online) void channel.track({ id, match: initial.id });
          }
        });
        return { uid, channel };
      });
      const own = channels.find((c) => c.uid === id)!.channel;
      const frames = setInterval(() => {
        if (!online) return;
        const now = performance.now();
        if (now >= leaseEnd) rt.host = false;
        for (const [uid, v] of last) {
          if (now - v.time > 3500) delete rt.remotes[uid];
        }
        void own.send({
          type: "broadcast",
          event: "frame",
          payload: {
            match: initial.id,
            seq: ++seq,
            stream,
            sent: Date.now(),
            pose: rt.pose,
            epoch: current.epoch,
            ...(rt.host ? { ghosts: rt.ghosts } : {}),
          },
        });
        if (rt.host && current.status === "playing") {
          for (const [uid, p] of [
            [id, rt.pose],
            ...Object.entries(rt.remotes),
          ] as const) {
            if (
              p.hp > 0 &&
              rt.ghosts.some(
                (g) =>
                  Math.hypot(p.x - g.x, p.z - g.z) < 1.05 &&
                  clear([p.x, p.z], [g.x, g.z]),
              ) &&
              now > (localHits.get(uid) ?? 0)
            ) {
              localHits.set(uid, now + 4300);
              void request<Match>("matches/interact", {
                matchId: initial.id,
                action: "damage",
                value: uid,
                epoch: current.epoch,
              })
                .then(apply)
                .catch(() => {});
            }
          }
        }
      }, 100);
      const heartbeat = setInterval(async () => {
        if (polling || !running) return;
        polling = true;
        try {
          const before = performance.now();
          const s = await request<Match>("matches/heartbeat", {
            matchId: initial.id,
          });
          rt.latency = Math.round(performance.now() - before);
          apply(s);
        } catch (e) {
          if (running) fail(e instanceof Error ? e.message : "Reconnecting…");
        } finally {
          polling = false;
        }
      }, 1500);
      return () => {
        running = false;
        listeners.delete(sync);
        clearInterval(frames);
        clearInterval(heartbeat);
        channels.forEach(({ channel }) => void db.removeChannel(channel));
      };
    },
  };
}
