"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { Check, Copy, Ghost, KeyRound, Play, Users } from "lucide-react";
import type { Settings } from "../game/audio";
import {
  identify,
  request,
  type Match,
  type Room,
} from "../multiplayer/client";
import { connect } from "../multiplayer/transport";
import type { Connection } from "../game/Game";
const Portrait = dynamic(() => import("./Portrait"), { ssr: false });
const Game = dynamic(() => import("../game/Game"), { ssr: false });
export default function Online({
  action,
  invite,
  name,
  settings,
  close,
}: {
  action: string;
  invite: string;
  name: string;
  settings: Settings;
  close: () => void;
}) {
  const [username, setName] = useState(name),
    [code, setCode] = useState(invite.length === 6 ? invite : ""),
    [room, setRoom] = useState<Room | null>(null),
    [me, setMe] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [connection, setConnection] = useState<Connection | null>(null),
    [copied, setCopied] = useState(false);
  const active = useRef(false);
  const join = useCallback(
    async (kind: string, roomCode: string, alias: string) => {
      if (active.current) return;
      active.current = true;
      setBusy(true);
      setError("");
      try {
        const uid = await identify(alias.trim());
        setMe(uid);
        localStorage.setItem("boo-name", alias.trim());
        const data = await request<Room>(
          "rooms/" + kind,
          kind === "create" ? {} : { code: roomCode },
        );
        setRoom(data);
        localStorage.setItem("boo-room", data.code);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Room unavailable");
      } finally {
        setBusy(false);
        active.current = false;
      }
    },
    [],
  );
  useEffect(() => {
    if (
      action !== "join" ||
      !invite ||
      localStorage.getItem("boo-room") !== invite
    )
      return;
    const timer = setTimeout(() => void join("join", invite, name), 0);
    return () => clearTimeout(timer);
  }, [action, invite, name, join]);
  const rid = room?.id;
  useEffect(() => {
    if (!rid || connection) return;
    let live = true,
      inflight = false;
    const update = async () => {
      if (inflight) return;
      inflight = true;
      try {
        const next = await request<Room>("rooms/" + rid);
        if (!live) return;
        setRoom(next);
        if (next.matchId && next.status !== "COUNTDOWN") {
          const m = await request<Match>("matches/" + next.matchId);
          if (live) setConnection(connect(m, me));
        }
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : "Reconnecting…");
      } finally {
        inflight = false;
      }
    };
    const t = setInterval(update, 1500);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [rid, me, connection]);
  async function command(op: string, extra = {}) {
    if (!room) return;
    setBusy(true);
    setError("");
    try {
      const next = await request<Room>("rooms/" + op, {
        roomId: room.id,
        ...extra,
      });
      if (op === "leave") {
        localStorage.removeItem("boo-room");
        history.replaceState(null, "", location.pathname);
        close();
      } else {
        setRoom(next);
        if (op === "reset") setConnection(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Room command failed");
    } finally {
      setBusy(false);
    }
  }
  if (connection)
    return createPortal(
      <>
        <Game
          connection={connection}
          settings={settings}
          leave={() => void command("leave")}
          replay={() => {
            if (room?.owner === me) void command("reset");
            else void command("leave");
          }}
        />
        {error && (
          <div className="notice" style={{ zIndex: 30 }}>
            {error}
          </div>
        )}
      </>,
      document.body,
    );
  if (room)
    return (
      <>
        <h2>Expedition party</h2>
        <Portrait />
        <div className="roomCode">
          <div className="kicker">PRIVATE ROOM</div>
          <strong>{room.code}</strong>
          <button
            className="secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  location.origin + "/?room=" + room.code,
                );
                setCopied(true);
              } catch {
                setError("Share this room code with your friends.");
              }
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
            {copied ? "Copied" : "Copy invite"}
          </button>
        </div>
        <div className="rows">
          {room.members.map((p) => (
            <div className="member" key={p.id}>
              <Ghost size={19} />
              {p.name}
              {p.id === room.owner ? " · Host" : ""}
              <small>{p.ready ? "Ready" : "Preparing"}</small>
            </div>
          ))}
        </div>
        <p>
          {room.status === "COUNTDOWN"
            ? "The library doors are opening…"
            : "Two to four explorers must be ready to begin."}
        </p>
        <div className="buttons">
          <button
            className="secondary"
            disabled={busy || room.status !== "WAITING"}
            onClick={() =>
              void command("ready", {
                ready: !room.members.find((p) => p.id === me)?.ready,
              })
            }
          >
            {room.members.find((p) => p.id === me)?.ready
              ? "Unready"
              : "Ready up"}
          </button>
          {room.owner === me && (
            <button
              disabled={
                busy ||
                room.status !== "WAITING" ||
                room.members.length < 2 ||
                !room.members.every((p) => p.ready)
              }
              className="gold"
              onClick={() => void command("start")}
            >
              <Play size={14} />
              Start game
            </button>
          )}
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void command("leave")}
          >
            Leave
          </button>
        </div>
        {error && (
          <p className="danger" role="alert">
            {error}
          </p>
        )}
      </>
    );
  return (
    <>
      <h2>{action === "create" ? "Create a room" : "Join a room"}</h2>
      <p>
        {action === "create"
          ? "Invite up to three friends to investigate the archive."
          : "Enter the six-character code shared by your host."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void join(action, code, username);
        }}
      >
        <label>
          Explorer name
          <input
            required
            maxLength={22}
            value={username}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {action === "join" && (
          <label>
            Room code
            <input
              required
              maxLength={6}
              minLength={6}
              pattern="[A-Z0-9]{6}"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </label>
        )}
        {error && (
          <p className="danger" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="gold">
          {action === "create" ? <Users size={17} /> : <KeyRound size={17} />}
          {busy
            ? "Connecting…"
            : action === "create"
              ? "Create private room"
              : "Join adventure"}
        </button>
      </form>
    </>
  );
}
