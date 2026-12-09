/* eslint-disable react-hooks/immutability -- The frame loop and input handlers share a mutable simulation outside React. */
"use client";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BatteryCharging,
  BookOpen,
  Flashlight,
  Gem,
  Heart,
  KeyRound,
  Pause,
  Plus,
  Users,
  Zap,
} from "lucide-react";
import Scene, { initRuntime, type Runtime } from "./Scene";
import {
  advance,
  code,
  objective,
  remaining,
  startQuest,
  type Quest,
} from "./rules";
import { sound, type Settings } from "./audio";
import { balance } from "./config";
import "./game.css";
export type Connection = {
  initial: Quest;
  matchId: string;
  run: (
    rt: Runtime,
    receive: (q: Quest) => void,
    fail: (message: string) => void,
  ) => () => void;
  act: (action: string, value: string) => Promise<Quest>;
  id: string;
};
class Boundary extends Component<
  { children: ReactNode; leave: () => void },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="loading">
        <div>
          <h2>3D graphics unavailable</h2>
          <p>Enable WebGL hardware acceleration to enter the archive.</p>
          <button className="gold" onClick={this.props.leave}>
            Return to lobby
          </button>
        </div>
      </div>
    ) : (
      this.props.children
    );
  }
}
const inventory = [
  "Flashlight",
  "Battery",
  "Brass keys",
  "Puzzle clue",
  "Medical kit",
  "Treasure",
];
export default function Game({
  settings,
  leave,
  replay,
  connection,
}: {
  settings: Settings;
  leave: () => void;
  replay: () => void;
  connection?: Connection;
}) {
  const [rt] = useState(initRuntime),
    [q, setQ] = useState<Quest>(() => connection?.initial || startQuest()),
    [panel, setPanel] = useState(""),
    [message, setMessage] = useState(""),
    [answer, setAnswer] = useState(""),
    [finished, setFinished] = useState<number | null>(null),
    [slot, setSlot] = useState(0),
    [battery, setBattery] = useState(0),
    [ready, setReady] = useState(false),
    [lost, setLost] = useState(false),
    [tick, refresh] = useState(0);
  const qref = useRef(q),
    busy = useRef(false),
    recorded = useRef(false),
    reviveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (reviveTimer.current) clearTimeout(reviveTimer.current);
    },
    [],
  );
  const receive = useCallback((next: Quest) => {
      qref.current = next;
      setQ(next);
    }, []),
    loaded = useCallback(() => setReady(true), []);
  const act = useCallback(
    async (action: string, value = "") => {
      if (busy.current) return;
      busy.current = true;
      try {
        const next = connection
          ? await connection.act(action, value)
          : advance(qref.current, action, value);
        receive(next);
        if (action === "puzzle" && !next.open) {
          setMessage("That combination didn’t click.");
          return;
        }
        if (action === "key" || action === "treasure") rt.pose.pickup = 1;
        sound(
          action === "treasure"
            ? 330
            : action === "puzzle"
              ? 660
              : action === "exit"
                ? 780
                : 550,
          action === "treasure" ? 0.35 : 0.12,
        );
        setPanel("");
      } catch (e) {
        setMessage(e instanceof Error ? e.message : "Interaction failed.");
      } finally {
        busy.current = false;
      }
    },
    [receive, connection, rt],
  );
  useEffect(
    () => connection?.run(rt, receive, setMessage),
    [connection, rt, receive],
  );
  useEffect(() => {
    const id = setInterval(() => {
      refresh((v) => v + 1);
      const quest = qref.current;
      if (quest.status !== "playing") return;
      if (!connection && (remaining(quest) === 0 || rt.pose.hp <= 0))
        receive(advance(quest, "die"));
    }, 160);
    return () => clearInterval(id);
  }, [connection, rt, receive]);
  useEffect(() => {
    if (q.status !== "playing" && !recorded.current) {
      recorded.current = true;
      rt.paused = true;
      rt.pose.celebrate = q.status === "won";
      setFinished(remaining(q));
      sound(q.status === "won" ? 850 : 83, 0.6);
      if (!connection) {
        const prev = JSON.parse(
          localStorage.getItem("boo-progress") ||
            '{"matches":0,"wins":0,"xp":0}',
        );
        prev.matches++;
        if (q.status === "won") {
          prev.wins++;
          prev.xp += 100;
          prev.eligible = 2;
          prev.best = Math.min(prev.best ?? 480, 480 - remaining(q));
        }
        localStorage.setItem("boo-progress", JSON.stringify(prev));
      }
    }
  }, [q, connection, rt]);
  useEffect(() => {
    rt.paused = (!connection && !!panel) || !ready || q.status !== "playing";
    if (panel) rt.pressed.clear();
  }, [rt, panel, ready, q.status, connection]);
  function interact() {
    if (rt.pose.hp <= 0) return;
    const [id, val] = rt.near.split(":");
    if (!id) return;
    if (id === "puzzle") {
      if (q.keys.length !== 3 || !q.clue) {
        setMessage(
          "The chest needs three brass keys and the librarian’s clue.",
        );
        return;
      }
      setAnswer("");
      setPanel("puzzle");
    } else if (id === "clue") {
      void act("clue").then(() => setPanel("clue"));
    } else if (id === "exit" && !q.treasure)
      setMessage("The exit stays sealed until you recover the treasure.");
    else if (id === "battery") {
      if (!rt.supplies.includes(0)) {
        rt.supplies.push(0);
        setBattery((n) => n + 1);
        sound();
      }
    } else if (id === "revive" && !reviveTimer.current) {
      setMessage("Reviving teammate… Stay close.");
      reviveTimer.current = setTimeout(() => {
        reviveTimer.current = null;
        if (rt.near === "revive:" + val && rt.pose.hp > 0) void act(id, val);
      }, balance.reviveSeconds * 1000);
    } else if (id !== "revive") void act(id, val);
  }
  function activateItem(i: number) {
    if (i === 0) {
      rt.pose.light = rt.battery > 0 && !rt.pose.light;
    }
    if (i === 1 && battery) {
      rt.battery = 100;
      setBattery((n) => n - 1);
    }
    if (i === 3 && q.clue) setPanel("clue");
    if (i === 4 && rt.heal && rt.pose.hp > 0 && rt.pose.hp < 100) {
      if (connection) {
        void act("heal");
        return;
      }
      rt.heal--;
      rt.pose.hp = Math.min(100, rt.pose.hp + 50);
      sound(620);
    }
  }
  function drop() {
    if (slot === 1 && battery) {
      setBattery((n) => n - 1);
      rt.supplies = [];
      setMessage("Battery returned to the supply point.");
    }
  }
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (["Space", "Tab", "ArrowDown", "ArrowUp"].includes(e.code))
        e.preventDefault();
      if (e.repeat) return;
      if (e.code === "Escape") {
        setPanel((p) => (p ? "" : "pause"));
        return;
      }
      if (q.status !== "playing") return;
      if (e.code === "KeyI") {
        setPanel((p) => (p === "inventory" ? "" : "inventory"));
        return;
      }
      if (e.code === "Tab") {
        setPanel((p) => (p === "team" ? "" : "team"));
        return;
      }
      if (panel) return;
      rt.pressed.add(e.code);
      if (e.code === "KeyF") activateItem(0);
      if (e.code === "KeyE") interact();
      if (e.code === "KeyG") drop();
      if (/^Digit[1-6]$/.test(e.code)) {
        const i = +e.code.slice(-1) - 1;
        setSlot(i);
        activateItem(i);
      }
    }
    function up(e: KeyboardEvent) {
      rt.pressed.delete(e.code);
    }
    function blur() {
      rt.pressed.clear();
    }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  });
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 3500);
    return () => clearTimeout(t);
  }, [message]);
  const secs = finished ?? remaining(q),
    peers = Object.keys(rt.remotes);
  const amounts = [
    rt.pose.light ? "On" : "Off",
    battery,
    q.keys.length + "/3",
    q.clue ? 1 : 0,
    rt.heal,
    q.treasure ? 1 : 0,
  ];
  return (
    <div
      className="game"
      data-ready={ready}
      data-position={[rt.pose.x.toFixed(2), rt.pose.z.toFixed(2)].join(",")}
      data-altitude={rt.pose.y.toFixed(2)}
      data-peers={peers.length}
      data-peer-position={peers
        .map((id) =>
          [rt.remotes[id].x.toFixed(1), rt.remotes[id].z.toFixed(1)].join(","),
        )
        .join("|")}
      data-host={rt.host}
      data-match={connection?.matchId}
      data-investigator={rt.pose.investigator}
      data-hostiles={rt.ghosts.length}
      data-light={rt.pose.light}
      data-health={rt.pose.hp}
      data-sample={tick}
    >
      <Boundary leave={leave}>
        <Scene
          rt={rt}
          quest={q}
          settings={settings}
          peers={peers}
          onReady={loaded}
          onLost={() => setLost(true)}
        />
      </Boundary>
      {!ready && !lost && (
        <div className="gameLoad">
          Lighting the archive lanterns…{" "}
          <button onClick={leave}>Return to lobby</button>
        </div>
      )}
      <div className="hud objective">
        <small>LEVEL 01 · HOLLOW ARCHIVE</small>
        <strong>{objective(q)}</strong>
        <span>
          <KeyRound />
          {q.keys.length}/3 brass keys
        </span>
      </div>
      <div className="hud timer">
        {connection && <small>{rt.latency} ms</small>}
        {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}{" "}
        <button aria-label="Pause" onClick={() => setPanel("pause")}>
          <Pause size={16} />
        </button>
      </div>
      <div className="vitals">
        {[
          [Heart, rt.pose.hp, "Health"],
          [Zap, rt.stamina, "Stamina"],
          [BatteryCharging, rt.battery, "Battery"],
        ].map(([Icon, val, label]) => {
          const Symbol = Icon as typeof Heart;
          return (
            <span key={String(label)} title={String(label)}>
              <Symbol />
              <progress
                aria-label={String(label)}
                max={100}
                value={Number(val)}
              />
            </span>
          );
        })}
      </div>
      <div className="hotbar">
        {[Flashlight, BatteryCharging, KeyRound, BookOpen, Plus, Gem].map(
          (Icon, i) => (
            <button
              key={i}
              title={inventory[i]}
              className={i === slot ? "selected" : ""}
              onClick={() => {
                setSlot(i);
                activateItem(i);
              }}
            >
              <small>{i + 1}</small>
              <Icon />
              <b>{amounts[i]}</b>
            </button>
          ),
        )}
      </div>
      {rt.prompt && !panel && (
        <button className="prompt" onClick={interact}>
          <kbd>E</kbd> {rt.prompt}
        </button>
      )}
      {message && (
        <div role="status" className="notice">
          {message}
        </div>
      )}
      {rt.pose.hp <= 0 && q.status === "playing" && (
        <div className="prompt">Downed · Spectating your team</div>
      )}
      <div className="touch">
        <div
          className="pad"
          aria-label="Movement joystick"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (!e.buttons) return;
            const r = e.currentTarget.getBoundingClientRect(),
              x = e.clientX - r.left - r.width / 2,
              y = e.clientY - r.top - r.height / 2;
            for (const [k, on] of [
              ["KeyA", x < -9],
              ["KeyD", x > 9],
              ["KeyW", y < -9],
              ["KeyS", y > 9],
            ] as const) {
              if (on) rt.pressed.add(k);
              else rt.pressed.delete(k);
            }
          }}
          onLostPointerCapture={() => rt.pressed.clear()}
        >
          ✥
        </div>
        <div className="touchActs">
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              rt.pressed.add("Space");
            }}
            onLostPointerCapture={() => rt.pressed.delete("Space")}
          >
            Jump
          </button>
          <button
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              rt.pressed.add("ShiftLeft");
            }}
            onLostPointerCapture={() => rt.pressed.delete("ShiftLeft")}
          >
            Sprint
          </button>
          <button onClick={() => activateItem(0)}>Light</button>
          <button onClick={interact}>Use</button>
        </div>
      </div>
      {(q.status !== "playing" || panel || lost) && (
        <div className="gameOverlay">
          <div className="dialog">
            <div className="kicker">BOOQUEST · LEVEL 01</div>
            {lost ? (
              <>
                <h2>Graphics interrupted</h2>
                <button className="gold" onClick={replay}>
                  Reload adventure
                </button>
              </>
            ) : q.status !== "playing" ? (
              <>
                <h2>
                  {q.status === "won"
                    ? "Treasure recovered!"
                    : "Lost in the archive"}
                </h2>
                <p>
                  {480 - secs}s elapsed · {q.keys.length}/3 keys ·{" "}
                  {q.treasure ? "Treasure found" : "Treasure missing"} ·{" "}
                  {rt.rescues} rescued · {q.status === "won" ? 100 : 0} XP
                </p>
                <div className="buttons">
                  <button className="gold" onClick={replay}>
                    Replay Level 1
                  </button>
                  <button className="secondary" onClick={leave}>
                    Return to lobby
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  className="close icon"
                  aria-label="Close"
                  onClick={() => setPanel("")}
                >
                  ✕
                </button>
                {panel === "pause" && (
                  <>
                    <h2>Expedition paused</h2>
                    <p>
                      WASD to move. Hold Space against a book stack to climb.
                      Press E near an object to interact.
                    </p>
                    <div className="buttons">
                      <button className="gold" onClick={() => setPanel("")}>
                        Resume
                      </button>
                      <button className="secondary" onClick={leave}>
                        Return to lobby
                      </button>
                    </div>
                  </>
                )}
                {panel === "inventory" && (
                  <>
                    <h2>Inventory</h2>
                    <div className="rows">
                      {inventory.map((item, i) => (
                        <button
                          key={item}
                          onClick={() => {
                            setSlot(i);
                            activateItem(i);
                          }}
                        >
                          {item}
                          <small>{amounts[i]}</small>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {panel === "team" && (
                  <>
                    <h2>
                      <Users size={22} /> Expedition team
                    </h2>
                    <small>
                      Expedition seed <b data-testid="seed">{q.seed}</b>
                    </small>
                    <p>You · {rt.pose.hp} HP</p>
                    {peers.map((p, i) => (
                      <p key={p}>
                        Explorer {i + 2} · {rt.remotes[p].hp} HP
                      </p>
                    ))}
                  </>
                )}
                {panel === "clue" && (
                  <>
                    <h2>Librarian’s note</h2>
                    <p>
                      “Three keys bind the chest. Turn the dials to{" "}
                      <strong>{code(q.seed)}</strong> to release its secret.”
                    </p>
                    <button className="gold" onClick={() => setPanel("")}>
                      Keep exploring
                    </button>
                  </>
                )}
                {panel === "puzzle" && (
                  <>
                    <h2>Chest combination</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void act("puzzle", answer);
                      }}
                    >
                      <label>
                        Three-digit code
                        <input
                          autoFocus
                          inputMode="numeric"
                          pattern="[0-9]{3}"
                          maxLength={3}
                          required
                          value={answer}
                          onChange={(e) => setAnswer(e.target.value)}
                        />
                      </label>
                      <button className="gold">Unlock chest</button>
                    </form>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
