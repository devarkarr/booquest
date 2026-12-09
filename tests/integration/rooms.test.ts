import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it } from "vitest";
const db = new PGlite();
const ids = Array.from({ length: 5 }, () => crypto.randomUUID());
beforeAll(async () => {
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create schema realtime;create table auth.users(id uuid primary key);create table realtime.messages(id int);create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('boo.test_user',true),'')::uuid $$; create function realtime.topic() returns text language sql as $$ select ''::text $$;",
  );
  await db.exec(await readFile("supabase/migrations/001_library.sql", "utf8"));
  for (const id of ids)
    await db.query("insert into auth.users values($1)", [id]);
}, 30000);
afterAll(() => db.close());
async function call<T>(
  user: number,
  op: string,
  args: object = {},
): Promise<T> {
  await db.query("select set_config('boo.test_user',$1,false)", [ids[user]]);
  return (
    await db.query<{ data: T }>("select boo_command($1,$2::jsonb) data", [
      op,
      JSON.stringify(args),
    ])
  ).rows[0].data;
}
it("guards capacity, host election, shared inventory and idempotent rewards", async () => {
  const r = await call<{ id: string; code: string }>(0, "create");
  const roomId = r.id;
  await expect(call(1, "room", { roomId })).rejects.toThrow("Membership");
  for (let u = 1; u < 4; u++) await call(u, "join", { code: r.code });
  await expect(call(4, "join", { code: r.code })).rejects.toThrow("full");
  await expect(call(1, "start", { roomId })).rejects.toThrow("owner");
  for (let u = 0; u < 4; u++) await call(u, "ready", { roomId, ready: true });
  const { matchId } = await call<{ matchId: string }>(0, "start", { roomId });
  await db.query(
    "update matches set starts_at=now()-interval '5 seconds' where id=$1",
    [matchId],
  );
  const base = { matchId };
  await expect(
    call(0, "collect", { ...base, action: "treasure" }),
  ).rejects.toThrow("locked");
  for (const key of ["0", "1", "2", "2"])
    await call(1, "collect", { ...base, action: "key", value: key });
  const m = await call<{ seed: number; keys: number[] }>(2, "interact", {
    ...base,
    action: "clue",
  });
  expect(m.keys).toHaveLength(3);
  await expect(call(0, "puzzle", { ...base, value: "000" })).rejects.toThrow(
    "Incorrect",
  );
  await call(1, "puzzle", { ...base, value: String(100 + (m.seed % 900)) });
  await db.query("update host_leases set expires_at=now()-interval '1 second'");
  const lease = await call<{ epoch: number; host: string }>(2, "claim", base);
  expect(lease.epoch).toBe(2);
  expect(lease.host).toBe(ids[2]);
  await expect(
    call(0, "interact", { ...base, action: "damage", value: ids[1], epoch: 1 }),
  ).rejects.toThrow("lease");
  for (const u of [1, 2])
    await call(u, "collect", { ...base, action: "treasure" });
  for (const u of [0, 2]) await call(u, "complete", base);
  expect((await call<{ wins: number; xp: number }>(1, "progress")).xp).toBe(
    100,
  );
  expect(
    (await db.query("select * from reward_transactions")).rows,
  ).toHaveLength(4);
});

it("restricts realtime sender identity and denies anonymous database commands", async () => {
  const { rows } = await db.query<{ room_id: string }>(
    "select room_id from room_members where user_id=$1",
    [ids[0]],
  );
  await db.query("select set_config('boo.test_user',$1,false)", [ids[1]]);
  const topic = "boo:" + rows[0].room_id + ":" + ids[0];
  const auth = await db.query<{ read: boolean; write: boolean }>(
    "select boo_topic($1,false) as read,boo_topic($1,true) as write",
    [topic],
  );
  expect(auth.rows[0]).toEqual({ read: true, write: false });
  await db.query("select set_config('boo.test_user','',false)");
  await expect(db.query("select boo_command('profile')")).rejects.toThrow(
    "Authentication required",
  );
});
