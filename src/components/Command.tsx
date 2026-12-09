"use client";
import { Button } from "./ui/Button";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  DoorOpen,
  Gamepad2,
  Ghost,
  Headphones,
  Layers3,
  LockKeyhole,
  Play,
  Settings2,
  Skull,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { chosen, investigators, type InvestigatorId } from "../game/roster";
import { levels } from "@/src/game/rules";
import {
  audioSettings,
  defaults,
  saveSettings,
  wake,
  type Settings,
} from "@/src/game/audio";
const Game = dynamic(() => import("../game/Game"), {
  ssr: false,
  loading: () => <div className="loading">Lighting the archive lanterns…</div>,
});
const Portrait = dynamic(() => import("./Portrait"), { ssr: false });
const Online = dynamic(() => import("./Online"), { ssr: false });
type Panel =
  "" | "levels" | "help" | "settings" | "profile" | "create" | "join";
export default function Command() {
  const [investigator, setInvestigator] = useState<InvestigatorId>("tracker");
  const [panel, setPanel] = useState<Panel>(""),
    [play, setPlay] = useState(false),
    [settings, setSettings] = useState(defaults),
    [name, setName] = useState("Guest Explorer"),
    [session, setSession] = useState(0),
    [room, setRoom] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setSettings(audioSettings());
      setInvestigator(chosen());
      setName(localStorage.getItem("boo-name") || "Guest Explorer");
      const invited =
        new URLSearchParams(location.search).get("room") ||
        localStorage.getItem("boo-room");
      if (invited) {
        setRoom(invited);
        setPanel("join");
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !play &&
        !room &&
        !document.querySelector(".game")
      )
        setPanel("");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [play, room]);
  function change(values: Partial<Settings>) {
    setSettings(saveSettings(values));
  }
  function open(p: Panel) {
    wake();
    setPanel(p);
  }
  function launch() {
    wake();
    setPanel("");
    setSession((i) => i + 1);
    setPlay(true);
  }
  if (play)
    return (
      <Game
        key={session}
        settings={settings}
        leave={() => setPlay(false)}
        replay={launch}
      />
    );
  return (
    <div className="shell">
      <header>
        <div className="topbar">
          <button className="brand" onClick={() => setPanel("")}>
            <Compass className="brandmark" size={30} />
            <span>BooQuest</span>
          </button>
          <nav aria-label="Main navigation">
            <button
              className={!panel ? "active" : ""}
              onClick={() => setPanel("")}
            >
              <Gamepad2 />
              Game Lobby
            </button>
            <button
              className={panel === "levels" ? "active" : ""}
              onClick={() => open("levels")}
            >
              <Layers3 />
              Level Select
            </button>
            <button
              className={panel === "help" ? "active" : ""}
              onClick={() => open("help")}
            >
              <BookOpen />
              How to Play
            </button>
          </nav>
          <div className="topright">
            <button
              className="icon"
              aria-label={settings.muted ? "Unmute" : "Mute"}
              onClick={() => {
                wake();
                change({ muted: !settings.muted });
              }}
            >
              {settings.muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              className="icon"
              aria-label="Settings"
              onClick={() => open("settings")}
            >
              <Settings2 />
            </button>
            <button
              className="avatar"
              aria-label="Player profile"
              onClick={() => open("profile")}
            >
              {panel ? (
                <Ghost size={20} />
              ) : (
                <Portrait compact key={investigator} />
              )}
            </button>
          </div>
        </div>
      </header>
      <main className="lobby">
        <section className="intro">
          <div>
            <div className="kicker">
              <i /> FIELD OPERATIONS
            </div>
            <h1>
              Game Lobby<span>.</span>
            </h1>
          </div>
          <div className="status">
            <i /> SOLO AVAILABLE
          </div>
        </section>
        <section className="hero">
          <div className="embers" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((13 + i * 19) % 100) + "%",
                  top: ((20 + i * 13) % 98) + "%",
                  animationDelay: i * -0.8 + "s",
                }}
              />
            ))}
          </div>
          <div className="heroContent">
            <span className="featured">
              <Skull size={14} /> LEVEL 01 · SURVIVAL HORROR
            </span>
            <h2>
              The Hollow
              <br />
              <em>Archive</em>
            </h2>
            <p>
              Four apparitions stalk the reading rooms. Find the three keys,
              break the seal and reach the escape hatch alive.
            </p>
            <Button variant="primary" onClick={launch}>
              <Play size={17} fill="currentColor" />
              Play Solo
              <ChevronRight size={17} />
            </Button>
          </div>
          <span className="heroStamp">
            <i /> THREAT LEVEL <b>/</b> SEVERE
          </span>
        </section>
        <section className="roster" aria-label="Character selection">
          <div className="sectionHead">
            <div>
              <div className="kicker">
                <i /> PERSONNEL
              </div>
              <h2>Choose your investigator</h2>
            </div>
            <span className="capacity">Solo &amp; co-op</span>
          </div>
          <div className="choices">
            {investigators.map((c, i) => (
              <button
                key={c.id}
                aria-pressed={investigator === c.id}
                className="choice"
                onClick={() => {
                  localStorage.setItem("boo-investigator", c.id);
                  setInvestigator(c.id);
                }}
              >
                <span
                  className="face"
                  style={{ backgroundPosition: i * 50 + "% center" }}
                />
                <span>
                  <small>{c.role}</small>
                  <strong>{c.name}</strong>
                </span>
                {investigator === c.id ? (
                  <Check size={17} />
                ) : (
                  <span className="selectRing" />
                )}
              </button>
            ))}
          </div>
        </section>
        <section className="coop">
          <div className="sectionHead">
            <div>
              <div className="kicker">
                <i /> MULTIPLAYER
              </div>
              <h2>Play together</h2>
            </div>
            <span className="capacity">
              <Users size={14} /> 2–4 explorers
            </span>
          </div>
          <div className="cards">
            <button className="action host" onClick={() => open("create")}>
              <span className="tileIcon">
                <Users />
              </span>
              <div>
                <h3>Create a room</h3>
                <p>Host a private adventure for your friends.</p>
              </div>
              <ChevronRight className="arrow" />
            </button>
            <button className="action join" onClick={() => open("join")}>
              <span className="tileIcon">
                <DoorOpen />
              </span>
              <div>
                <h3>Join a room</h3>
                <p>Enter a room code to join your squad.</p>
              </div>
              <ChevronRight className="arrow" />
            </button>
          </div>
        </section>
        <footer>
          <span>
            <Ghost size={14} /> BooQuest <b>/</b> Explore Together. Escape
            Together.
          </span>
          <span>
            <Headphones size={14} /> Best played with headphones
          </span>
        </footer>
      </main>
      {panel && (
        <div
          className="veil"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !room &&
              !document.querySelector(".game")
            )
              setPanel("");
          }}
        >
          <motion.section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-label={panel}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <button
              aria-label="Close"
              className="close icon"
              onClick={() => setPanel("")}
            >
              <X />
            </button>
            <div className="kicker">
              <i /> BOOQUEST
            </div>
            {panel === "levels" && (
              <>
                <h2>Level select</h2>
                <div className="rows">
                  {levels.map(([title, time], i) => (
                    <button disabled={i > 0} key={title} onClick={launch}>
                      <span>
                        {i ? <LockKeyhole /> : <Compass />} {title}
                      </span>
                      <small>{i ? "Coming Soon" : time + " min · Play"}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            {panel === "help" && (
              <>
                <h2>How to play</h2>
                <p>
                  Find three brass keys and read the librarian’s note. Enter its
                  code at the chest, take the treasure and reach the exit before
                  midnight.
                </p>
                <div className="help">
                  {[
                    ["W A S D", "Move"],
                    ["Drag mouse", "Look around"],
                    ["Scroll", "Adjust zoom"],
                    ["Shift / Space", "Sprint / Jump"],
                    ["E / F", "Interact / Flashlight"],
                    ["I / G", "Inventory / Drop supply"],
                    ["Tab / Esc", "Team / Pause"],
                  ].map(([k, t]) => (
                    <div key={k}>
                      <kbd>{k}</kbd>
                      {t}
                    </div>
                  ))}
                </div>
              </>
            )}
            {panel === "settings" && (
              <>
                <h2>Settings</h2>
                {(["master", "music", "sfx"] as const).map((k) => (
                  <label className="setting" key={k}>
                    {k.toUpperCase()} volume{" "}
                    <input
                      aria-label={k + " volume"}
                      type="range"
                      value={settings[k]}
                      onChange={(e) => change({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
                <label className="setting">
                  Graphics
                  <select
                    value={settings.quality}
                    onChange={(e) => change({ quality: e.target.value })}
                  >
                    {["Auto", "Low", "Medium", "High"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label className="setting">
                  Camera shake
                  <input
                    type="checkbox"
                    checked={settings.shake}
                    onChange={(e) => change({ shake: e.target.checked })}
                  />
                </label>
              </>
            )}
            {panel === "profile" && (
              <>
                <h2>Explorer profile</h2>
                <Portrait />
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    localStorage.setItem(
                      "boo-name",
                      name.trim() || "Guest Explorer",
                    );
                    setPanel("");
                  }}
                >
                  <label>
                    Explorer name
                    <input
                      required
                      maxLength={22}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                  <Button variant="primary">
                    <Check size={17} />
                    Save profile
                  </Button>
                </form>
              </>
            )}
            {(panel === "create" || panel === "join") && (
              <Online
                action={panel}
                invite={room}
                name={name}
                settings={settings}
                close={() => {
                  setRoom("");
                  setPanel("");
                }}
              />
            )}
          </motion.section>
        </div>
      )}
    </div>
  );
}
