/* eslint-disable react-hooks/immutability -- The frame loop and input handlers share a mutable simulation outside React. */
"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Group } from "three";
import {
  keyLocations,
  chest,
  door,
  clue,
  distance,
  type Point,
  type Quest,
} from "./rules";
import { Shadow } from "./world/Actors";
import type { Runtime } from "./Scene";
import { clear, patrols } from "./world/layout";
import { balance } from "./config";
import { detect, nextWaypoint, type GhostState } from "./ai";
import { sound } from "./audio";
const gold = "#f3c669";
function Key({ p }: { p: Point }) {
  const ref = useRef<Group>(null);
  useFrame(({ clock }) => {
    ref.current!.rotation.y = clock.elapsedTime;
    ref.current!.position.y =
      0.72 + Math.sin(clock.elapsedTime * 2 + p[0]) * 0.12;
  });
  return (
    <group position={[p[0], 0.72, p[1]]} ref={ref}>
      <mesh>
        <torusGeometry args={[0.15, 0.047, 8, 18]} />
        <meshStandardMaterial
          color={gold}
          emissive="#986221"
          emissiveIntensity={0.7}
        />
      </mesh>
      <mesh position-y={-0.24}>
        <boxGeometry args={[0.065, 0.3, 0.066]} />
        <meshStandardMaterial color={gold} />
      </mesh>
      <mesh position={[0.055, -0.35, 0]}>
        <boxGeometry args={[0.15, 0.063, 0.07]} />
        <meshStandardMaterial color={gold} />
      </mesh>
    </group>
  );
}
function Hunter({
  rt,
  quest: q,
  index,
}: {
  rt: Runtime;
  quest: Quest;
  index: number;
}) {
  const shadow = useRef<Group>(null),
    patrol = patrols[index],
    brain = useRef({
      state: "IDLE" as GhostState,
      seen: patrol[0],
      whisper: 4,
      t: index * 0.1,
      wait: 2,
      wp: 1,
      goal: patrol[0],
    });
  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.06, delta),
      b = brain.current,
      g = rt.ghosts[index],
      pos: Point = [rt.pose.x, rt.pose.z],
      gp: Point = [g.x, g.z];
    const actors = [rt.pose, ...Object.values(rt.remotes)]
      .filter((p) => p.hp > 0)
      .sort((a, b) => distance(gp, [a.x, a.z]) - distance(gp, [b.x, b.z]));
    const target = actors[0];
    const tp: Point = target ? [target.x, target.z] : pos;
    if (!rt.paused && q.status === "playing") {
      if (rt.host && target) {
        b.t -= dt;
        b.wait -= dt;
        b.whisper -= dt;
        if (b.t <= 0 && b.wait <= 0) {
          b.t = 0.34;
          b.state = detect(
            distance(gp, tp),
            clear(gp, tp),
            target.speed > 3.3,
            0,
            b.state,
            q.treasure,
          );
          if (b.state === "CHASE" && b.whisper <= 0) {
            sound(113, 0.45);
            b.whisper = 5;
          }
          const pursue = ["ATTACK", "CHASE", "INVESTIGATE"].includes(b.state);
          if (distance(gp, patrol[b.wp]) < 0.7)
            b.wp = (b.wp + 1) % patrol.length;
          if (pursue) b.seen = tp;
          b.goal = nextWaypoint(
            gp,
            pursue ? tp : b.state === "SEARCH" ? b.seen : patrol[b.wp],
          );
        }
        const d = distance(gp, b.goal);
        if (d > 0.09 && b.wait <= 0) {
          const s = Math.min(
            d,
            dt * (b.state === "CHASE" ? (q.treasure ? 3.15 : 2.55) : 1.18),
          );
          g.x += ((b.goal[0] - g.x) * s) / d;
          g.z += ((b.goal[1] - g.z) * s) / d;
          g.angle = Math.atan2(b.goal[0] - g.x, b.goal[1] - g.z);
        }
      }
      if (
        !rt.online &&
        rt.nextHit <= 0 &&
        rt.pose.hp > 0 &&
        distance(gp, pos) < 1.12 &&
        clear(gp, pos)
      ) {
        rt.pose.hp = Math.max(0, rt.pose.hp - balance.damage);
        rt.nextHit = balance.attackCooldown;
        b.state = "COOLDOWN";
        b.wait = 1.4;
        sound(92, 0.38);
      }
    }
    shadow.current!.position.set(
      g.x,
      0.12 * Math.sin(clock.elapsedTime * 2),
      g.z,
    );
    shadow.current!.rotation.y = g.angle;
  });
  return (
    <group ref={shadow} scale={[0.8 + index * 0.09, 1.24 + index * 0.1, 0.9]}>
      <Shadow />
    </group>
  );
}
export function QuestObjects({ rt, quest: q }: { rt: Runtime; quest: Quest }) {
  const points = useMemo(() => keyLocations(q.seed), [q.seed]),
    lid = useRef<Group>(null);
  useFrame((_, delta) => {
    const dt = Math.min(0.06, delta),
      pos: Point = [rt.pose.x, rt.pose.z];
    if (!rt.paused) rt.nextHit -= dt;
    lid.current!.rotation.x +=
      ((q.open ? -1.65 : 0) - lid.current!.rotation.x) * Math.min(1, dt * 5);
    const items: { id: string; p: Point; label: string }[] = [
      ...points.flatMap((p, i) =>
        q.keys.includes(i)
          ? []
          : [{ id: "key:" + i, p, label: "Collect brass key" }],
      ),
      { id: "clue", p: clue, label: "Read librarian’s note" },
      {
        id: q.open ? "treasure" : "puzzle",
        p: chest,
        label: q.treasure
          ? "Chest is empty"
          : q.open
            ? "Take cursed treasure"
            : "Inspect combination lock",
      },
      {
        id: "exit",
        p: door,
        label: q.treasure ? "Escape the archive" : "Inspect exit door",
      },
      ...(!rt.supplies.includes(0)
        ? [{ id: "battery", p: [6, 4] as Point, label: "Take battery" }]
        : []),
      ...Object.entries(rt.remotes).flatMap(([id, p]) =>
        p.hp <= 0
          ? [
              {
                id: "revive:" + id,
                p: [p.x, p.z] as Point,
                label: "Revive teammate",
              },
            ]
          : [],
      ),
    ];
    const nearest = items
      .filter((i) => distance(pos, i.p) < 1.75 && clear(pos, i.p, 0.02))
      .sort((a, b) => distance(pos, a.p) - distance(pos, b.p))[0];
    rt.prompt = nearest?.label || "";
    rt.near = nearest?.id || "";
  });
  return (
    <>
      {points.map((p, i) => !q.keys.includes(i) && <Key key={i} p={p} />)}
      {patrols.map((_, i) => (
        <Hunter key={i} index={i} rt={rt} quest={q} />
      ))}
      <mesh
        position={[clue[0], 0.15, clue[1]]}
        rotation={[-Math.PI / 2, 0, 0.25]}
      >
        <planeGeometry args={[0.65, 0.48]} />
        <meshBasicMaterial color="#f0d296" />
      </mesh>
      <group position={[0, 0, -27.8]}>
        <mesh position-y={0.38}>
          <boxGeometry args={[1.45, 0.72, 0.78]} />
          <meshStandardMaterial color="#824f34" />
        </mesh>
        {[-0.47, 0.47].map((x) => (
          <mesh key={x} position={[x, 0.39, 0.01]}>
            <boxGeometry args={[0.12, 0.77, 0.82]} />
            <meshStandardMaterial color={gold} />
          </mesh>
        ))}
        <group ref={lid} position={[0, 0.76, -0.4]}>
          <mesh position-z={0.39}>
            <boxGeometry args={[1.5, 0.21, 0.84]} />
            <meshStandardMaterial color="#af7948" />
          </mesh>
        </group>
        {q.open && !q.treasure && (
          <mesh position-y={0.96}>
            <octahedronGeometry args={[0.31]} />
            <meshBasicMaterial color="#d1aaff" />
          </mesh>
        )}
      </group>
      {!rt.supplies.includes(0) && (
        <mesh position={[6, 0.25, 4]}>
          <cylinderGeometry args={[0.15, 0.15, 0.5, 10]} />
          <meshStandardMaterial color="#a4d9ab" />
        </mesh>
      )}
    </>
  );
}
